// backend/Routes/generationIARoutes.js
// -----------------------------------------------------------------------------
// Atelier de génération IA (administrateurs) : programmes et contenus
// pédagogiques générés à partir de sources, versionnés, revus et validés par un
// humain, puis transformés en programme et en formation (brouillon).
// Monté sur /api/generation-ia derrière authenticate + requireRole('admin').
// -----------------------------------------------------------------------------
const express = require('express');
const multer = require('multer');
const path = require('path');
const { collection } = require('../store');
const { journaliser } = require('../security/audit');
const { FORMATS, extraire, ErreurExtraction } = require('../kb/extraction');
const { decouper } = require('../kb/recherche');
const KB = require('../kb/service');
const ai = require('../ai/service');
const { AIError } = require('../ai/erreurs');
const G = require('../generation/service');

const router = express.Router();
const TAILLE_MAX = Number(process.env.KB_TAILLE_MAX_MO || 20) * 1024 * 1024;
const recevoir = (req, res, next) => multer({ storage: multer.memoryStorage(), limits: { fileSize: TAILLE_MAX, files: 5 } })
    .array('fichiers', 5)(req, res, (err) => {
        if (!err) return next();
        return res.status(400).json({ success: false, message: err.code === 'LIMIT_FILE_SIZE' ? `Fichier trop volumineux (maximum ${TAILLE_MAX / 1024 / 1024} Mo).` : err.code === 'LIMIT_UNEXPECTED_FILE' || err.code === 'LIMIT_FILE_COUNT' ? '5 fichiers au maximum.' : 'Envoi des fichiers impossible.' });
    });

const QUATRE_YEUX = () => String(process.env.VALIDATION_QUATRE_YEUX || 'false').toLowerCase() === 'true';
const texte = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const nomCompte = (u) => (u ? `${u.prenom || ''} ${u.nom || ''}`.trim() || u.name || u.email : '');
const idsKB = (v) => {
    let l = v;
    if (typeof v === 'string') { try { l = JSON.parse(v); } catch { l = v.split(','); } }
    return [...new Set((Array.isArray(l) ? l : []).map(Number).filter(Number.isFinite))].slice(0, 20);
};

const erreur = (res, e, extra = {}) => {
    if (e instanceof AIError) return res.status(e.status || 502).json({ success: false, code: e.code, message: e.message, ...extra });
    if (e instanceof ErreurExtraction) return res.status(400).json({ success: false, message: e.message, ...extra });
    console.error('❌ Génération IA :', e.message);
    return res.status(500).json({ success: false, message: 'Erreur interne.', ...extra });
};

const resume = (g) => {
    const v = g.versions[g.versions.length - 1];
    return {
        id: g.id, type: g.type, typeContenu: g.parametres.typeContenu || null, titre: g.titre, statut: g.statut,
        nbVersions: g.versions.length, derniereVersion: v ? { numero: v.numero, origine: v.origine, modele: v.modele, le: v.le } : null,
        derniereErreur: g.derniereErreur || null, validation: g.validation || null, liens: g.liens || {}, createdAt: g.createdAt, updatedAt: g.updatedAt,
    };
};

// ── Lecture ──────────────────────────────────────────────────────────────────
router.get('/options', (req, res) => {
    res.json({
        success: true,
        iaActivee: ai.iaActivee(),
        iaProgramme: ai.estConfiguree('programme'),
        iaContenu: ai.estConfiguree('contenu'),
        typesContenu: G.TYPES_CONTENU,
        formats: Object.keys(FORMATS),
        quatreYeux: QUATRE_YEUX(),
        documentsKB: KB.documents().all().filter((d) => d.statut === 'publie')
            .map((d) => ({ id: d.id, titre: d.titre, categorie: d.categorie || '', nbExtraits: d.nbExtraits })),
    });
});

router.get('/', (req, res) => {
    const l = G.generations().all().sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt))).map(resume);
    res.json({ success: true, generations: l, total: l.length });
});

router.get('/:id', (req, res) => {
    const g = G.generations().findById(req.params.id);
    if (!g) return res.status(404).json({ success: false, message: 'Génération introuvable' });
    const fichiers = G.sourcesDe(g.id).all().map((s) => ({ nom: s.nom, format: s.format, caracteres: s.caracteres }));
    res.json({ success: true, generation: { ...g, fichiers } });
});

// ── Création et génération ───────────────────────────────────────────────────
router.post('/', recevoir, async (req, res) => {
    const b = req.body || {};
    const type = b.type === 'contenu' ? 'contenu' : 'programme';
    const parametres = {
        theme: texte(b.theme, 500),
        publicCible: texte(b.publicCible, 500),
        niveau: texte(b.niveau, 50),
        dureeHeures: Number(b.dureeHeures) > 0 ? Math.min(Number(b.dureeHeures), 500) : null,
        modalite: ['presentiel', 'distanciel', 'hybride'].includes(b.modalite) ? b.modalite : '',
        objectifsMetier: texte(b.objectifsMetier, 3000),
        contraintes: texte(b.contraintes, 2000),
        typeContenu: type === 'contenu' ? (G.TYPES_CONTENU[b.typeContenu] ? b.typeContenu : 'support') : null,
        nbQuestions: type === 'contenu' && b.typeContenu === 'quiz' ? Math.min(Math.max(Number(b.nbQuestions) || 10, 3), 40) : null,
        consignes: texte(b.consignes, 3000),
        kbIds: idsKB(b.kbIds),
    };
    if (!parametres.theme) return res.status(400).json({ success: false, message: 'Indiquez le thème ou le sujet.' });
    if (!ai.iaActivee()) return res.status(503).json({ success: false, code: 'IA_NON_ACTIVEE', message: ai.MESSAGE_NON_ACTIVEE });
    if (!ai.estConfiguree(type)) {
        return res.status(503).json({ success: false, code: 'IA_NON_CONFIGUREE', message: 'Aucun modèle IA n\'est configuré pour cette fonctionnalité (Paramètres IA › Fonctionnalités).' });
    }
    // Extraction des fichiers avant toute création : un fichier illisible bloque la demande.
    const fichiers = [];
    try {
        for (const f of req.files || []) {
            const nom = path.basename(Buffer.from(f.originalname, 'latin1').toString('utf8')).slice(0, 200);
            const ext = (path.extname(nom).slice(1) || '').toLowerCase();
            if (!FORMATS[ext]) throw new ErreurExtraction(`« ${nom} » : format non pris en charge.`);
            const { sections, caracteres } = await extraire(f.buffer, ext).catch((e) => { throw new ErreurExtraction(`« ${nom} » : ${e.message}`); });
            fichiers.push({ nom, format: ext, caracteres, extraits: decouper(sections) });
        }
    } catch (e) { return erreur(res, e); }

    const titre = type === 'programme' ? `Programme — ${parametres.theme}` : `${G.TYPES_CONTENU[parametres.typeContenu]} — ${parametres.theme}`;
    const gen = G.generations().insert({ type, titre: titre.slice(0, 300), statut: 'brouillon', parametres, versions: [], creePar: { id: req.user.id, nom: nomCompte(req.compte) }, liens: {} });
    if (fichiers.length) G.sourcesDe(gen.id).replaceAll(fichiers.map((f, i) => ({ id: i + 1, ...f })));
    journaliser(req, 'generation.creation', { cible: { type: 'generation', id: gen.id }, details: { type, fichiers: fichiers.length, documentsKB: parametres.kbIds.length } });
    try {
        const maj = await G.generer(gen, req.user);
        const v = maj.versions[maj.versions.length - 1];
        const titreFinal = type === 'programme' && v.contenu.titre ? v.contenu.titre : maj.titre;
        const fin = G.generations().update(gen.id, { titre: titreFinal, derniereErreur: null });
        journaliser(req, 'generation.version_ia', { cible: { type: 'generation', id: gen.id }, details: { version: v.numero, modele: v.modele } });
        res.status(201).json({ success: true, generation: fin });
    } catch (e) {
        G.generations().update(gen.id, { derniereErreur: e.message });
        erreur(res, e, { generationId: gen.id });
    }
});

const modifiable = (g) => ['brouillon', 'rejete'].includes(g.statut);

router.post('/:id/regenerer', async (req, res) => {
    const g = G.generations().findById(req.params.id);
    if (!g) return res.status(404).json({ success: false, message: 'Génération introuvable' });
    if (!modifiable(g)) return res.status(409).json({ success: false, message: 'Rejetez ou repassez la génération en brouillon pour la modifier.' });
    if (!ai.iaActivee()) return res.status(503).json({ success: false, code: 'IA_NON_ACTIVEE', message: ai.MESSAGE_NON_ACTIVEE });
    const consigne = texte((req.body || {}).consigne, 2000);
    try {
        const maj = await G.generer(g, req.user, { consigneRevision: consigne });
        G.generations().update(g.id, { derniereErreur: null });
        const v = maj.versions[maj.versions.length - 1];
        journaliser(req, 'generation.version_ia', { cible: { type: 'generation', id: g.id }, details: { version: v.numero, modele: v.modele, revision: !!consigne } });
        res.json({ success: true, generation: G.generations().findById(g.id) });
    } catch (e) {
        G.generations().update(g.id, { derniereErreur: e.message });
        erreur(res, e);
    }
});

// Correction humaine : nouvelle version, la version IA reste dans l'historique.
router.post('/:id/versions', (req, res) => {
    const g = G.generations().findById(req.params.id);
    if (!g) return res.status(404).json({ success: false, message: 'Génération introuvable' });
    if (!modifiable(g)) return res.status(409).json({ success: false, message: 'Rejetez ou repassez la génération en brouillon pour la modifier.' });
    let contenu;
    try {
        contenu = g.type === 'programme' ? G.normaliserProgramme((req.body || {}).contenu) : texte((req.body || {}).contenu, 200000);
    } catch {
        return res.status(400).json({ success: false, message: 'Programme incomplet : un titre et au moins un module sont nécessaires.' });
    }
    if (!contenu) return res.status(400).json({ success: false, message: 'Le contenu est vide.' });
    const precedente = g.versions[g.versions.length - 1];
    const version = {
        numero: g.versions.length + 1, origine: 'humain', contenu, consigne: texte((req.body || {}).commentaire, 500) || null,
        modele: null, sources: precedente ? precedente.sources : [], par: req.user.id, parNom: nomCompte(req.compte), le: new Date().toISOString(),
    };
    const maj = G.generations().update(g.id, (x) => ({ versions: [...x.versions, version], titre: g.type === 'programme' ? contenu.titre : x.titre, statut: 'brouillon' }));
    journaliser(req, 'generation.version_humaine', { cible: { type: 'generation', id: g.id }, details: { version: version.numero } });
    res.json({ success: true, generation: maj });
});

// ── Validation humaine ───────────────────────────────────────────────────────
router.post('/:id/transition', (req, res) => {
    const g = G.generations().findById(req.params.id);
    if (!g) return res.status(404).json({ success: false, message: 'Génération introuvable' });
    const action = String((req.body || {}).action || '');
    const commentaire = texte((req.body || {}).commentaire, 1000);
    const regles = { soumettre: [['brouillon', 'rejete'], 'en_revision'], valider: [['en_revision'], 'valide'], rejeter: [['en_revision'], 'rejete'] };
    if (!regles[action]) return res.status(400).json({ success: false, message: 'Action inconnue' });
    const [depuis, vers] = regles[action];
    if (!depuis.includes(g.statut)) return res.status(409).json({ success: false, message: 'Action impossible dans l\'état actuel.' });
    if (!g.versions.length) return res.status(400).json({ success: false, message: 'Aucune version à soumettre.' });
    if (action === 'rejeter' && !commentaire) return res.status(400).json({ success: false, message: 'Un motif est obligatoire pour rejeter.' });
    const entree = { action, par: req.user.id, parNom: nomCompte(req.compte), le: new Date().toISOString(), commentaire, version: g.versions.length };
    if (action === 'valider' && QUATRE_YEUX()) {
        const soumission = [...(g.revue || [])].reverse().find((h) => h.action === 'soumettre');
        if (soumission && soumission.par === req.user.id) return res.status(403).json({ success: false, message: 'Validation à quatre yeux : un autre administrateur doit valider.' });
    }
    const modifs = { statut: vers, revue: [...(g.revue || []), entree] };
    if (action === 'valider') modifs.validation = { version: g.versions.length, par: req.user.id, parNom: entree.parNom, le: entree.le };
    const maj = G.generations().update(g.id, modifs);
    journaliser(req, `generation.${action}`, { cible: { type: 'generation', id: g.id }, details: { version: g.versions.length } });
    res.json({ success: true, generation: maj });
});

// ── Transformation en programme et en formation ──────────────────────────────
router.post('/:id/creer-programme', (req, res) => {
    const g = G.generations().findById(req.params.id);
    if (!g) return res.status(404).json({ success: false, message: 'Génération introuvable' });
    if (g.type !== 'programme') return res.status(400).json({ success: false, message: 'Seul un programme peut être transformé.' });
    if (g.statut !== 'valide') return res.status(409).json({ success: false, message: 'Le programme doit d\'abord être validé.' });
    if (g.liens && g.liens.programmeId) return res.status(409).json({ success: false, message: 'Le programme a déjà été créé.' });
    const v = g.versions[g.validation.version - 1];
    const p = v.contenu;
    const origine = { generationId: g.id, version: v.numero, modele: v.modele, validePar: g.validation.parNom, valideLe: g.validation.le };
    const programme = collection('programmes').insert({
        titre: p.titre, objectifs: p.objectifsPedagogiques.join('\n'), objectifGeneral: p.objectifGeneral, publicCible: p.publicCible,
        prerequis: p.prerequis, duree: p.dureeHeures ? `${p.dureeHeures} h` : '', dureeHeures: p.dureeHeures, modalite: p.modalite,
        modules: p.modules, evaluation: [p.evaluation.avant && `Avant : ${p.evaluation.avant}`, p.evaluation.pendant && `Pendant : ${p.evaluation.pendant}`, p.evaluation.apres && `Après : ${p.evaluation.apres}`].filter(Boolean).join('\n'),
        statut: 'valide', documentsSources: v.sources.map((s) => ({ numero: s.numero, titre: s.titre, reference: s.reference })),
        origineIA: origine, createdBy: req.user.id, createdByName: nomCompte(req.compte),
    });
    const liens = { programmeId: programme.id };
    if ((req.body || {}).formation) {
        const f = collection('formations').insert({
            titre: p.titre, nom: p.titre, code: `F-${new Date().getFullYear()}-${String(Date.now()).slice(-5)}`, description: p.objectifGeneral,
            objectifs: p.objectifsPedagogiques, publicCible: p.publicCible, prerequis: p.prerequis, domaine: '', modalite: p.modalite,
            dureeHeures: p.dureeHeures, programmeId: programme.id, sessions: [], formateurIds: [], participantIds: [], capacite: null,
            observations: `Créée depuis le programme généré par IA (version ${v.numero}, validée par ${origine.validePar}).`,
            statut: 'brouillon', createdBy: req.user.id, origineIA: origine,
            historique: [{ statut: 'brouillon', action: 'creation', par: req.user.id, parNom: nomCompte(req.compte), le: new Date().toISOString(), commentaire: 'Depuis un programme généré par IA et validé' }],
        });
        liens.formationId = f.id;
    }
    const maj = G.generations().update(g.id, { liens });
    journaliser(req, 'generation.creer_programme', { cible: { type: 'generation', id: g.id }, details: liens });
    res.status(201).json({ success: true, generation: maj, ...liens });
});

// ── Export Markdown d'une version ────────────────────────────────────────────
function programmeEnMarkdown(p) {
    const l = [`# ${p.titre}`, '', p.objectifGeneral, '', `**Public :** ${p.publicCible || '—'}  `, `**Prérequis :** ${p.prerequis || '—'}  `, `**Durée :** ${p.dureeHeures || '—'} h · **Modalité :** ${p.modalite}`, '', '## Objectifs pédagogiques', ...p.objectifsPedagogiques.map((o) => `- ${o}`), ''];
    p.modules.forEach((m, i) => {
        l.push(`## Module ${i + 1} — ${m.titre}${m.dureeHeures ? ` (${m.dureeHeures} h)` : ''}`);
        if (m.objectifs.length) l.push('**Objectifs :**', ...m.objectifs.map((o) => `- ${o}`));
        if (m.contenus.length) l.push('**Contenus :**', ...m.contenus.map((o) => `- ${o}`));
        if (m.methodes.length) l.push(`**Méthodes :** ${m.methodes.join(', ')}`);
        if (m.evaluation) l.push(`**Évaluation :** ${m.evaluation}`);
        if (m.sources.length) l.push(`**Sources :** ${m.sources.map((s) => `[${s}]`).join(' ')}`);
        l.push('');
    });
    l.push('## Évaluation', `- Avant : ${p.evaluation.avant || '—'}`, `- Pendant : ${p.evaluation.pendant || '—'}`, `- Après : ${p.evaluation.apres || '—'}`, '');
    if (p.pointsAVerifier.length) l.push('## Points à vérifier', ...p.pointsAVerifier.map((o) => `- ${o}`), '');
    return l.join('\n');
}

router.get('/:id/export', (req, res) => {
    const g = G.generations().findById(req.params.id);
    if (!g) return res.status(404).json({ success: false, message: 'Génération introuvable' });
    const n = Number(req.query.version) || g.versions.length;
    const v = g.versions[n - 1];
    if (!v) return res.status(404).json({ success: false, message: 'Version introuvable' });
    const corps = g.type === 'programme' ? programmeEnMarkdown(v.contenu) : v.contenu;
    const valide = g.validation && g.validation.version === v.numero;
    const entete = [
        `> ${v.origine === 'ia' ? `Généré par IA (${v.modele})` : `Version corrigée par ${v.parNom || 'un administrateur'}`} — version ${v.numero} du ${new Date(v.le).toLocaleDateString('fr-FR')}.`,
        `> ${valide ? `Validé par ${g.validation.parNom} le ${new Date(g.validation.le).toLocaleDateString('fr-FR')}.` : 'Non validé : document de travail.'}`,
        '',
    ].join('\n');
    const sources = v.sources.length ? `\n\n## Sources\n${v.sources.map((s) => `[${s.numero}] ${s.titre}${s.reference ? ` (${s.reference})` : ''}`).join('\n')}\n` : '';
    const nom = `${g.titre.replace(/[^\p{L}\p{N} _-]/gu, '').slice(0, 80).trim() || 'generation'} - v${v.numero}.md`;
    journaliser(req, 'generation.export', { cible: { type: 'generation', id: g.id }, details: { version: v.numero } });
    res.setHeader('Content-Type', 'text/markdown; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename*=UTF-8''${encodeURIComponent(nom)}`);
    res.send(entete + corps + sources);
});

router.delete('/:id', (req, res) => {
    const g = G.generations().findById(req.params.id);
    if (!g) return res.status(404).json({ success: false, message: 'Génération introuvable' });
    if (g.statut === 'valide') return res.status(409).json({ success: false, message: 'Une génération validée est conservée pour la traçabilité.' });
    G.supprimer(g);
    journaliser(req, 'generation.suppression', { cible: { type: 'generation', id: g.id } });
    res.json({ success: true });
});

module.exports = router;
