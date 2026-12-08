// backend/Routes/kbRoutes.js
// -----------------------------------------------------------------------------
// Knowledge Bank BIAT — monté sur /api/kb derrière `authenticate`.
//
//   Admin          : dépose (publié directement), valide ou rejette les contributions,
//                    archive, gère les versions, relance les embeddings.
//   Formateur      : contribue (dépôt en attente de validation), consulte, cherche, interroge.
//   Collaborateur  : consulte, cherche et interroge les documents publiés qui lui sont ouverts.
// -----------------------------------------------------------------------------
const express = require('express');
const multer = require('multer');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { requireRole } = require('../middleware/auth');
const { journaliser } = require('../security/audit');
const { FORMATS, extraire, ErreurExtraction } = require('../kb/extraction');
const KB = require('../kb/service');
const ai = require('../ai/service');
const { AIError } = require('../ai/erreurs');

const router = express.Router();
const admin = requireRole('admin');
const contributeur = requireRole('admin', 'formateur');
const lecteur = requireRole('admin', 'formateur', 'collaborateur');

const TAILLE_MAX = Number(process.env.KB_TAILLE_MAX_MO || 20) * 1024 * 1024;
const televersement = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: TAILLE_MAX, files: 1 },
}).single('fichier');

// Multer avec des messages d'erreur lisibles.
const recevoirFichier = (req, res, next) => televersement(req, res, (err) => {
    if (!err) return next();
    const message = err.code === 'LIMIT_FILE_SIZE' ? `Fichier trop volumineux (maximum ${TAILLE_MAX / 1024 / 1024} Mo).` : 'Envoi du fichier impossible.';
    return res.status(400).json({ success: false, message });
});

const texte = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const liste = (v) => {
    if (Array.isArray(v)) return v;
    if (typeof v !== 'string' || !v.trim()) return [];
    try { const j = JSON.parse(v); if (Array.isArray(j)) return j; } catch { /* liste séparée par des virgules */ }
    return v.split(',');
};
const nomCompte = (u) => (u ? `${u.prenom || ''} ${u.nom || ''}`.trim() || u.name || u.email : '');

function lireMeta(b) {
    const erreurs = [];
    const m = {
        titre: texte(b.titre, 200),
        description: texte(b.description, 2000),
        categorie: texte(b.categorie, 80),
        tags: [...new Set(liste(b.tags).map((t) => texte(String(t), 40)).filter(Boolean))].slice(0, 20),
        rolesAutorises: [...new Set(liste(b.rolesAutorises).map(String).filter((r) => KB.LECTEURS.includes(r)))],
        domaine: texte(b.domaine, 80),
        visibilite: KB.VISIBILITES[b.visibilite] ? b.visibilite : 'global',
        formationIds: [...new Set(liste(b.formationIds).map(Number).filter((x) => Number.isFinite(x) && x > 0))].slice(0, 50),
        groupeIds: [...new Set(liste(b.groupeIds).map(Number).filter((x) => Number.isFinite(x) && x > 0))].slice(0, 50),
    };
    if (m.visibilite === 'partage' && !m.formationIds.length && !m.groupeIds.length) erreurs.push('Choisissez au moins une formation ou un groupe pour un document partagé.');
    if (!m.titre) erreurs.push('Le titre est obligatoire.');
    if (b.rolesAutorises === undefined) m.rolesAutorises = [...KB.LECTEURS];
    return { m, erreurs };
}

// Vue d'un document : jamais le chemin de stockage.
function presenter(d, user) {
    const v = {
        id: d.id, racineId: d.racineId, version: d.version, titre: d.titre, description: d.description,
        categorie: d.categorie, tags: d.tags || [], rolesAutorises: d.rolesAutorises || KB.LECTEURS, statut: d.statut,
        domaine: d.domaine || '', visibilite: d.visibilite || 'global', formationIds: d.formationIds || [], groupeIds: d.groupeIds || [],
        source: d.source || null,
        fichier: { nom: d.fichier.nomOriginal, format: d.fichier.format, taille: d.fichier.taille },
        nbExtraits: d.nbExtraits, caracteres: d.caracteres, depose: d.depose, decision: d.decision || null,
        createdAt: d.createdAt, updatedAt: d.updatedAt,
    };
    if (user.role === 'admin' || (d.depose && d.depose.par === user.id)) {
        v.embeddings = d.embeddings || { etat: 'absent' };
    }
    return v;
}

// Extrait le texte, crée la fiche et ses extraits. Renvoie la fiche ou lève une erreur lisible.
async function creerVersion(req, { racine = null }) {
    if (!req.file) throw new ErreurExtraction('Aucun fichier reçu.');
    const nomOriginal = path.basename(Buffer.from(req.file.originalname, 'latin1').toString('utf8')).slice(0, 200);
    const ext = (path.extname(nomOriginal).slice(1) || '').toLowerCase();
    if (!FORMATS[ext]) throw new ErreurExtraction(`Format non pris en charge. Formats acceptés : ${Object.keys(FORMATS).join(', ')}.`);
    const { sections, caracteres } = await extraire(req.file.buffer, ext);
    const extraits = KB.decouper(sections);
    const sha256 = crypto.createHash('sha256').update(req.file.buffer).digest('hex');
    const doublon = KB.documents().findOne((d) => d.fichier.sha256 === sha256 && d.statut !== 'rejete');
    if (doublon) throw new ErreurExtraction(`Ce fichier est déjà présent dans la Knowledge Bank (« ${doublon.titre} »).`);

    const estAdmin = req.user.role === 'admin';
    // Une nouvelle version reprend la fiche de la version précédente, sauf champs fournis.
    const source = racine
        ? { titre: racine.titre, description: racine.description, categorie: racine.categorie, tags: racine.tags, rolesAutorises: racine.rolesAutorises, domaine: racine.domaine, visibilite: racine.visibilite, formationIds: racine.formationIds, groupeIds: racine.groupeIds, ...req.body }
        : req.body;
    const { m, erreurs } = lireMeta(source);
    if (erreurs.length) throw new ErreurExtraction(erreurs[0]);

    // Un formateur ne partage qu'avec ses formations et ses groupes.
    if (!estAdmin && m.visibilite === 'partage') {
        const D = require('../services/documents');
        const ctx = D.contexte(req.user);
        if (m.formationIds.some((id) => !ctx.mesFormations.has(String(id))) || m.groupeIds.some((id) => !ctx.mesGroupes.has(String(id)))) {
            throw new ErreurExtraction('Vous ne pouvez partager qu\'avec vos formations et vos groupes.');
        }
    }
    const stockage = KB.enregistrerFichier(req.file.buffer, ext);
    const versions = racine ? KB.documents().find((d) => d.racineId === racine.racineId) : [];
    const doc = KB.documents().insert({
        ...m,
        racineId: null,
        version: racine ? Math.max(...versions.map((d) => d.version || 1)) + 1 : 1,
        // Seule la visibilité globale passe par la validation de l'administrateur.
        statut: estAdmin || m.visibilite !== 'global' ? 'publie' : 'en_attente',
        source: req.source || null,
        fichier: { nomOriginal, format: ext, taille: req.file.size, sha256, stockage },
        nbExtraits: extraits.length,
        caracteres,
        depose: { par: req.user.id, nom: nomCompte(req.compte), role: req.user.role, le: new Date().toISOString() },
        decision: estAdmin || m.visibilite !== 'global' ? { par: req.user.id, nom: nomCompte(req.compte), decision: 'publie', le: new Date().toISOString(), commentaire: estAdmin ? 'Dépôt administrateur' : 'Visibilité restreinte : pas de validation requise' } : null,
        embeddings: { etat: 'absent' },
    });
    const fiche = KB.documents().update(doc.id, { racineId: racine ? racine.racineId : doc.id });
    KB.extraitsDe(doc.id).replaceAll(extraits.map((e) => ({ id: e.ordre + 1, ...e, embedding: null, modele: null })));
    return fiche;
}

// Publication d'une version : archive la version publiée précédente, lance les embeddings.
function apresPublication(doc, user) {
    for (const d of KB.documents().find((x) => x.racineId === doc.racineId && x.id !== doc.id && x.statut === 'publie')) {
        KB.documents().update(d.id, { statut: 'archive' });
    }
    setImmediate(() => KB.calculerEmbeddings(doc.id, user).catch(() => {}));
}

const erreurIA = (res, e) => {
    if (e instanceof AIError) return res.status(e.status || 502).json({ success: false, code: e.code, message: e.message });
    console.error('❌ Knowledge Bank :', e.message);
    return res.status(500).json({ success: false, message: 'Erreur interne.' });
};

// ── Lecture ──────────────────────────────────────────────────────────────────
router.get('/etat', lecteur, (req, res) => {
    const docs = KB.documents().all();
    res.json({
        success: true,
        iaActivee: ai.iaActivee(),
        rechercheSemantique: ai.estConfiguree('embeddings'),
        assistantDisponible: ai.estConfiguree('knowledge_bank'),
        formats: Object.keys(FORMATS),
        tailleMaxMo: TAILLE_MAX / 1024 / 1024,
        compteurs: req.user.role === 'admin'
            ? Object.fromEntries(KB.STATUTS_DOC.map((s) => [s, docs.filter((d) => d.statut === s).length]))
            : undefined,
        categories: [...new Set(docs.filter((d) => KB.peutLire(d, req.user) && d.categorie).map((d) => d.categorie))].sort(),
    });
});

router.get('/documents', lecteur, (req, res) => {
    const q = String(req.query.q || '').trim().toLowerCase();
    const statut = String(req.query.statut || '');
    const categorie = String(req.query.categorie || '');
    const mes = req.query.mes === '1';
    const docs = KB.documents().all()
        .filter((d) => KB.peutLire(d, req.user))
        // Hors admin : versions publiées, plus ses propres contributions.
        .filter((d) => req.user.role === 'admin' || d.statut === 'publie' || (d.depose && d.depose.par === req.user.id))
        .filter((d) => !statut || d.statut === statut)
        .filter((d) => !categorie || d.categorie === categorie)
        .filter((d) => !mes || (d.depose && d.depose.par === req.user.id))
        .filter((d) => !req.query.visibilite || (d.visibilite || 'global') === req.query.visibilite)
        .filter((d) => !req.query.domaine || d.domaine === req.query.domaine)
        .filter((d) => !req.query.formationId || (d.formationIds || []).map(String).includes(String(req.query.formationId)))
        .filter((d) => !req.query.auteurId || (d.depose && String(d.depose.par) === String(req.query.auteurId)))
        .filter((d) => !req.query.format || d.fichier.format === req.query.format)
        .filter((d) => !q || [d.titre, d.description, d.categorie, ...(d.tags || [])].join(' ').toLowerCase().includes(q))
        .sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)))
        .map((d) => presenter(d, req.user));
    res.json({ success: true, documents: docs, total: docs.length });
});

router.get('/documents/:id', lecteur, (req, res) => {
    const d = KB.documents().findById(req.params.id);
    if (!d || !KB.peutLire(d, req.user)) return res.status(404).json({ success: false, message: 'Document introuvable' });
    const versions = KB.documents().find((x) => x.racineId === d.racineId && KB.peutLire(x, req.user))
        .sort((a, b) => b.version - a.version)
        .map((x) => ({ id: x.id, version: x.version, statut: x.statut, fichier: x.fichier.nomOriginal, depose: x.depose, decision: x.decision }));
    const v = presenter(d, req.user);
    if (req.user.role === 'admin' || (d.depose && d.depose.par === req.user.id)) {
        v.apercu = KB.extraitsDe(d.id).all().slice(0, 3).map((e) => ({ reference: e.reference, texte: e.texte.slice(0, 400) }));
    }
    res.json({ success: true, document: v, versions });
});

router.get('/documents/:id/fichier', lecteur, (req, res) => {
    const d = KB.documents().findById(req.params.id);
    if (!d || !KB.peutLire(d, req.user)) return res.status(404).json({ success: false, message: 'Document introuvable' });
    const chemin = KB.cheminFichier(d);
    if (!fs.existsSync(chemin)) return res.status(410).json({ success: false, message: 'Fichier absent du stockage' });
    journaliser(req, 'kb.telechargement', { cible: { type: 'kb_document', id: d.id } });
    res.setHeader('Content-Type', FORMATS[d.fichier.format].mime);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.download(chemin, d.fichier.nomOriginal);
});

// ── Recherche et questions ───────────────────────────────────────────────────
router.get('/recherche', lecteur, async (req, res) => {
    const q = String(req.query.q || '').trim().slice(0, 500);
    if (q.length < 2) return res.status(400).json({ success: false, message: 'Saisissez au moins deux caractères.' });
    try {
        const r = await KB.rechercher({ q, user: req.user, k: 10, categorie: String(req.query.categorie || '') });
        res.json({ success: true, ...r });
    } catch (e) { erreurIA(res, e); }
});

router.post('/question', lecteur, async (req, res) => {
    const question = String((req.body || {}).question || '').trim().slice(0, 2000);
    if (question.length < 5) return res.status(400).json({ success: false, message: 'Posez une question plus précise.' });
    if (!ai.iaActivee()) return res.status(503).json({ success: false, code: 'IA_NON_ACTIVEE', message: ai.MESSAGE_NON_ACTIVEE });
    try {
        const r = await KB.repondre({ question, user: req.user });
        // Le contenu de la question n'est pas journalisé, seulement le fait.
        journaliser(req, 'kb.question', { details: { sources: r.sources.length, mode: r.mode } });
        res.json({ success: true, ...r });
    } catch (e) { erreurIA(res, e); }
});

// ── Dépôts et versions ───────────────────────────────────────────────────────
router.post('/documents', contributeur, recevoirFichier, async (req, res) => {
    try {
        const d = await creerVersion(req, {});
        journaliser(req, req.user.role === 'admin' ? 'kb.depot' : 'kb.contribution', { cible: { type: 'kb_document', id: d.id }, details: { titre: d.titre, format: d.fichier.format } });
        if (d.statut === 'publie') apresPublication(d, req.user);
        res.status(201).json({ success: true, document: presenter(d, req.user) });
    } catch (e) {
        if (e instanceof ErreurExtraction) return res.status(400).json({ success: false, message: e.message });
        console.error('❌ Dépôt Knowledge Bank :', e.message);
        res.status(500).json({ success: false, message: 'Erreur interne lors du dépôt.' });
    }
});

// Réutilisation d'un document existant de « Mes documents » : le contenu est
// relu depuis le stockage central (sans nouveau téléversement) et la fiche
// garde la trace de sa source ; le document d'origine ne peut alors plus être
// supprimé tant que cette fiche existe.
router.post('/documents/depuis-fichier', contributeur, async (req, res) => {
    const D = require('../services/documents');
    const f = D.fichiers().findById((req.body || {}).fichierId);
    if (!f || f.statut !== 'actif' || !D.peutLire(f, req.user)) return res.status(404).json({ success: false, message: 'Document introuvable' });
    const c = D.lireContenu(f);
    if (!c) return res.status(410).json({ success: false, message: 'Le contenu de ce document est absent du stockage.' });
    const buffer = c.buffer();
    req.file = { buffer, size: buffer.length, originalname: Buffer.from(f.nom, 'utf8').toString('latin1') };
    req.body = { titre: f.nom.replace(/\.[^.]+$/, ''), ...req.body };
    req.source = { fichierId: f.id, version: c.version.numero };
    try {
        const d = await creerVersion(req, {});
        D.tracer(f.id, 'liaison', req.user, { module: 'kb', id: d.id });
        journaliser(req, 'kb.depuis_document', { cible: { type: 'kb_document', id: d.id }, details: { fichierId: f.id } });
        if (d.statut === 'publie') apresPublication(d, req.user);
        res.status(201).json({ success: true, document: presenter(d, req.user) });
    } catch (e) {
        if (e instanceof ErreurExtraction) return res.status(400).json({ success: false, message: e.message });
        console.error('❌ Knowledge Bank depuis un document :', e.message);
        res.status(500).json({ success: false, message: 'Erreur interne lors du dépôt.' });
    }
});

router.post('/documents/:id/versions', contributeur, recevoirFichier, async (req, res) => {
    const racine = KB.documents().findById(req.params.id);
    if (!racine || !KB.peutLire(racine, req.user)) return res.status(404).json({ success: false, message: 'Document introuvable' });
    if (req.user.role !== 'admin' && !(racine.depose && racine.depose.par === req.user.id)) {
        return res.status(403).json({ success: false, message: 'Seul l\'auteur du document ou un administrateur peut proposer une nouvelle version.' });
    }
    try {
        const d = await creerVersion(req, { racine });
        journaliser(req, 'kb.nouvelle_version', { cible: { type: 'kb_document', id: d.id }, details: { racineId: d.racineId, version: d.version } });
        if (d.statut === 'publie') apresPublication(d, req.user);
        res.status(201).json({ success: true, document: presenter(d, req.user) });
    } catch (e) {
        if (e instanceof ErreurExtraction) return res.status(400).json({ success: false, message: e.message });
        console.error('❌ Version Knowledge Bank :', e.message);
        res.status(500).json({ success: false, message: 'Erreur interne lors du dépôt.' });
    }
});

// ── Administration ───────────────────────────────────────────────────────────
router.put('/documents/:id', admin, (req, res) => {
    const d = KB.documents().findById(req.params.id);
    if (!d) return res.status(404).json({ success: false, message: 'Document introuvable' });
    const { m, erreurs } = lireMeta({ titre: d.titre, ...req.body });
    if (erreurs.length) return res.status(400).json({ success: false, message: erreurs[0] });
    if (req.body.rolesAutorises === undefined) m.rolesAutorises = d.rolesAutorises;
    const maj = KB.documents().update(d.id, m);
    journaliser(req, 'kb.modification', { cible: { type: 'kb_document', id: d.id }, details: { champs: Object.keys(req.body || {}) } });
    res.json({ success: true, document: presenter(maj, req.user) });
});

router.post('/documents/:id/decision', admin, (req, res) => {
    const d = KB.documents().findById(req.params.id);
    if (!d) return res.status(404).json({ success: false, message: 'Document introuvable' });
    const decision = String((req.body || {}).decision || '');
    const commentaire = String((req.body || {}).commentaire || '').trim().slice(0, 1000);
    if (!['publier', 'rejeter'].includes(decision)) return res.status(400).json({ success: false, message: 'Décision inconnue' });
    if (d.statut !== 'en_attente') return res.status(409).json({ success: false, message: 'Ce document n\'est pas en attente de validation.' });
    if (decision === 'rejeter' && !commentaire) return res.status(400).json({ success: false, message: 'Un motif est obligatoire pour rejeter une contribution.' });
    const statut = decision === 'publier' ? 'publie' : 'rejete';
    const maj = KB.documents().update(d.id, { statut, decision: { par: req.user.id, nom: nomCompte(req.compte), decision: statut, le: new Date().toISOString(), commentaire } });
    if (statut === 'publie') apresPublication(maj, req.user);
    if (d.depose && d.depose.par) {
        require('../store').collection('notifications').insert({
            titre: statut === 'publie' ? 'Contribution publiée' : 'Contribution non retenue',
            message: statut === 'publie' ? `Votre document « ${d.titre} » est publié dans la Knowledge Bank.` : `Votre document « ${d.titre} » n'a pas été retenu. Motif : ${commentaire}`,
            type: 'knowledge_bank', targetRole: null, targetUserId: d.depose.par, userId: d.depose.par, createdBy: 'Octogo', read: false,
        });
    }
    journaliser(req, `kb.${decision}`, { cible: { type: 'kb_document', id: d.id } });
    res.json({ success: true, document: presenter(maj, req.user) });
});

router.post('/documents/:id/archiver', admin, (req, res) => {
    const d = KB.documents().findById(req.params.id);
    if (!d) return res.status(404).json({ success: false, message: 'Document introuvable' });
    if (d.statut !== 'publie') return res.status(409).json({ success: false, message: 'Seul un document publié peut être archivé.' });
    const maj = KB.documents().update(d.id, { statut: 'archive' });
    journaliser(req, 'kb.archivage', { cible: { type: 'kb_document', id: d.id } });
    res.json({ success: true, document: presenter(maj, req.user) });
});

router.post('/documents/:id/embeddings', admin, async (req, res) => {
    const d = KB.documents().findById(req.params.id);
    if (!d) return res.status(404).json({ success: false, message: 'Document introuvable' });
    if (d.statut !== 'publie') return res.status(409).json({ success: false, message: 'Seuls les documents publiés sont indexés.' });
    if (!ai.iaActivee()) return res.status(503).json({ success: false, code: 'IA_NON_ACTIVEE', message: ai.MESSAGE_NON_ACTIVEE });
    if (!ai.estConfiguree('embeddings')) return res.status(503).json({ success: false, message: 'Aucun modèle d\'embeddings n\'est configuré (Paramètres IA › Fonctionnalités).' });
    await KB.calculerEmbeddings(d.id, req.user);
    const maj = KB.documents().findById(d.id);
    journaliser(req, 'kb.embeddings', { cible: { type: 'kb_document', id: d.id }, details: { etat: maj.embeddings.etat } });
    res.json({ success: true, document: presenter(maj, req.user) });
});

router.delete('/documents/:id', contributeur, (req, res) => {
    const d = KB.documents().findById(req.params.id);
    if (!d || !KB.peutLire(d, req.user)) return res.status(404).json({ success: false, message: 'Document introuvable' });
    const auteur = d.depose && d.depose.par === req.user.id;
    if (req.user.role !== 'admin' && !(auteur && d.statut === 'en_attente')) {
        return res.status(403).json({ success: false, message: 'Vous ne pouvez retirer que vos contributions en attente.' });
    }
    if (d.statut === 'publie') return res.status(409).json({ success: false, message: 'Archivez d\'abord le document publié.' });
    KB.supprimerDonnees(d);
    KB.documents().remove(d.id);
    journaliser(req, 'kb.suppression', { cible: { type: 'kb_document', id: d.id }, details: { titre: d.titre } });
    res.json({ success: true });
});

module.exports = router;
