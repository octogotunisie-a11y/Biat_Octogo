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
    };
    if (!m.titre) erreurs.push('Le titre est obligatoire.');
    if (b.rolesAutorises === undefined) m.rolesAutorises = [...KB.LECTEURS];
    return { m, erreurs };
}

// Vue d'un document : jamais le chemin de stockage.
function presenter(d, user) {
    const v = {
        id: d.id, racineId: d.racineId, version: d.version, titre: d.titre, description: d.description,
        categorie: d.categorie, tags: d.tags || [], rolesAutorises: d.rolesAutorises || KB.LECTEURS, statut: d.statut,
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
        ? { titre: racine.titre, description: racine.description, categorie: racine.categorie, tags: racine.tags, rolesAutorises: racine.rolesAutorises, ...req.body }
        : req.body;
    const { m, erreurs } = lireMeta(source);
    if (erreurs.length) throw new ErreurExtraction(erreurs[0]);

    const stockage = KB.enregistrerFichier(req.file.buffer, ext);
    const versions = racine ? KB.documents().find((d) => d.racineId === racine.racineId) : [];
    const doc = KB.documents().insert({
        ...m,
        racineId: null,
        version: racine ? Math.max(...versions.map((d) => d.version || 1)) + 1 : 1,
        statut: estAdmin ? 'publie' : 'en_attente',
        fichier: { nomOriginal, format: ext, taille: req.file.size, sha256, stockage },
        nbExtraits: extraits.length,
        caracteres,
        depose: { par: req.user.id, nom: nomCompte(req.compte), role: req.user.role, le: new Date().toISOString() },
        decision: estAdmin ? { par: req.user.id, nom: nomCompte(req.compte), decision: 'publie', le: new Date().toISOString(), commentaire: 'Dépôt administrateur' } : null,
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
