// backend/Routes/fichiersRoutes.js
// -----------------------------------------------------------------------------
// Documents centralisés — monté sur /api/fichiers derrière `authenticate`.
// Les trois rôles y ont un espace personnel et voient les documents partagés
// avec eux. Les droits sont contrôlés à chaque appel (services/documents.js).
//
// L'ancien module /api/documents reste en place ; ses fichiers sont repris en
// lecture dans ce module par la migration 004, sans être déplacés.
// -----------------------------------------------------------------------------
const express = require('express');
const multer = require('multer');
const fs = require('fs');
const crypto = require('crypto');
const { requireRole } = require('../middleware/auth');
const { journaliser } = require('../security/audit');
const D = require('../services/documents');
const N = require('../services/notifications');
const P = require('../services/pedagogie');
const { collection } = require('../store');

const router = express.Router();
const admin = requireRole('admin');
const refus = (res, code, message, extra = {}) => res.status(code).json({ success: false, message, ...extra });

const TAILLE_MAX_MO = Number(process.env.DOCUMENTS_TAILLE_MAX_MO || 25);
const NB_MAX = 20;
const reception = (champ, nb) => {
    const m = multer({ storage: multer.memoryStorage(), limits: { fileSize: TAILLE_MAX_MO * 1024 * 1024, files: nb } });
    const h = nb === 1 ? m.single(champ) : m.array(champ, nb);
    return (req, res, next) => h(req, res, (err) => {
        if (!err) return next();
        if (err.code === 'LIMIT_FILE_SIZE') return refus(res, 400, `Fichier trop volumineux (maximum ${TAILLE_MAX_MO} Mo par fichier).`);
        if (err.code === 'LIMIT_FILE_COUNT' || err.code === 'LIMIT_UNEXPECTED_FILE') return refus(res, 400, `Au plus ${nb} fichier(s) par envoi.`);
        return refus(res, 400, 'Envoi du fichier impossible.');
    });
};
const nomRecu = (f) => D.nomPropre(Buffer.from(f.originalname, 'latin1').toString('utf8'));
const asciiNom = (n) => n.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^\x20-\x7e]/g, '_').replace(/"/g, '');

function chargerFichier(req, res, next) {
    const f = D.fichiers().findById(req.params.id);
    if (!f || !D.peutLire(f, req.user)) return refus(res, 404, 'Document introuvable');
    req.fichier = f;
    next();
}
function proprietaire(req, res, next) {
    if (!D.peutModifier(req.fichier, req.user)) return refus(res, 403, 'Seul le propriétaire du document ou un administrateur peut faire cette opération.');
    next();
}

function dossierAutorise(dossierId, user) {
    if (!dossierId) return null;
    const d = D.dossiers().findById(dossierId);
    if (!d) return { erreur: 'Dossier introuvable.' };
    if (!D.memeId(d.proprietaireId, user.id)) return { erreur: 'Ce dossier ne vous appartient pas.' };
    return { dossier: d };
}

// ── Métadonnées ──────────────────────────────────────────────────────────────
router.get('/meta', (req, res) => {
    const per = req.user.role === 'collaborateur' ? { formations: [], groupes: [] } : {
        formations: P.formationsDe(req.user).map((f) => ({ id: f.id, titre: f.titre })),
        groupes: (req.user.role === 'admin' ? collection('groupes').all() : collection('groupes').all().filter((g) => D.contexte(req.user).mesGroupes.has(String(g.id)))).map((g) => ({ id: g.id, nom: g.nom })),
    };
    res.json({
        success: true, categories: D.CATEGORIES, formats: Object.fromEntries(Object.entries(D.FORMATS).map(([k, v]) => [k, v.libelle])),
        tailleMaxMo: TAILLE_MAX_MO, nbMax: NB_MAX, ...per,
    });
});

// ── Liste ────────────────────────────────────────────────────────────────────
// espace : mes (mes documents), partages (partagés avec moi), global, corbeille, tous (admin)
router.get('/', (req, res) => {
    const u = req.user;
    const espace = String(req.query.espace || 'mes');
    const q = String(req.query.q || '').toLowerCase().trim();
    const ctx = D.contexte(u);
    let liste = D.fichiers().all();
    if (espace === 'corbeille') liste = liste.filter((f) => f.statut === 'corbeille' && (u.role === 'admin' || D.memeId(f.proprietaireId, u.id)));
    else {
        liste = liste.filter((f) => f.statut === 'actif');
        if (espace === 'mes') liste = liste.filter((f) => D.memeId(f.proprietaireId, u.id));
        else if (espace === 'partages') liste = liste.filter((f) => !D.memeId(f.proprietaireId, u.id) && f.global !== 'approuve' && D.peutLire(f, u, ctx));
        else if (espace === 'global') liste = liste.filter((f) => f.global === 'approuve' || (u.role === 'admin' && f.global === 'en_attente'));
        else if (espace === 'tous' && u.role === 'admin') { /* tout */ } else liste = liste.filter((f) => D.peutLire(f, u, ctx));
    }
    if (req.query.dossierId !== undefined && espace === 'mes') {
        const dId = req.query.dossierId === 'racine' || req.query.dossierId === '' ? null : String(req.query.dossierId);
        if (!q) liste = liste.filter((f) => (f.dossierId ? String(f.dossierId) : null) === dId);
    }
    if (req.query.extension) liste = liste.filter((f) => String(req.query.extension).split(',').includes(f.extension));
    if (req.query.type) liste = liste.filter((f) => (D.FORMATS[f.extension] || {}).libelle === req.query.type);
    if (req.query.categorie) liste = liste.filter((f) => f.categorie === req.query.categorie);
    if (req.query.formationId) liste = liste.filter((f) => (f.liens || []).some((l) => l.module === 'formation' && D.memeId(l.id, req.query.formationId)) || (f.partages || []).some((p) => p.type === 'formation' && D.memeId(p.id, req.query.formationId)));
    if (q) liste = liste.filter((f) => `${f.nom} ${f.description || ''} ${f.categorie || ''} ${(f.tags || []).join(' ')}`.toLowerCase().includes(q));
    const tri = ['nom', 'date', 'taille', 'type'].includes(req.query.tri) ? req.query.tri : 'date';
    const sens = req.query.ordre === 'asc' ? 1 : -1;
    const vues = liste.map((f) => D.presenter(f, u));
    vues.sort((a, b) => {
        let r = 0;
        if (tri === 'nom') r = a.nom.localeCompare(b.nom, 'fr');
        else if (tri === 'taille') r = a.taille - b.taille;
        else if (tri === 'type') r = a.extension.localeCompare(b.extension);
        else r = String(a.modifieLe).localeCompare(String(b.modifieLe));
        return r * sens;
    });
    const parPage = Math.min(Math.max(Number(req.query.parPage) || 20, 1), 100);
    const page = Math.max(Number(req.query.page) || 1, 1);
    const dossiersVus = espace === 'mes' ? D.dossiers().find((d) => D.memeId(d.proprietaireId, u.id)).map((d) => ({ id: d.id, nom: d.nom, parentId: d.parentId || null, nbDocuments: D.fichiers().find((f) => f.statut === 'actif' && D.memeId(f.dossierId, d.id)).length })) : [];
    res.json({ success: true, documents: vues.slice((page - 1) * parPage, page * parPage), total: vues.length, page, parPage, pages: Math.max(1, Math.ceil(vues.length / parPage)), dossiers: dossiersVus });
});

// Sélecteur de documents existants (réutilisation dans les autres modules).
router.get('/selecteur', (req, res) => {
    const q = String(req.query.q || '').toLowerCase().trim();
    const ctx = D.contexte(req.user);
    const liste = D.fichiers().all().filter((f) => f.statut === 'actif' && D.peutLire(f, req.user, ctx))
        .filter((f) => !q || `${f.nom} ${f.categorie || ''}`.toLowerCase().includes(q))
        .map((f) => D.presenter(f, req.user))
        .sort((a, b) => String(b.modifieLe).localeCompare(String(a.modifieLe)))
        .slice(0, 200);
    res.json({ success: true, documents: liste });
});

// Supports d'une formation (pour « Mes formations »).
router.get('/formation/:formationId', (req, res) => {
    const f = collection('formations').findById(req.params.formationId);
    if (!f) return refus(res, 404, 'Formation introuvable');
    if (!P.formationsDe(req.user).some((x) => D.memeId(x.id, f.id))) return refus(res, 403, 'Vous n\'avez pas accès à cette formation.');
    const liste = D.fichiers().all().filter((x) => x.statut === 'actif'
        && ((x.liens || []).some((l) => l.module === 'formation' && D.memeId(l.id, f.id)) || (x.partages || []).some((p) => p.type === 'formation' && D.memeId(p.id, f.id))))
        .map((x) => D.presenter(x, req.user));
    res.json({ success: true, documents: liste });
});

router.get('/statistiques', admin, (req, res) => {
    const tous = D.fichiers().all();
    const actifs = tous.filter((f) => f.statut === 'actif');
    const taille = actifs.reduce((s, f) => s + ((D.versionCourante(f) || {}).taille || 0), 0);
    const parType = {};
    actifs.forEach((f) => { const t = (D.FORMATS[f.extension] || {}).libelle || f.extension; parType[t] = (parType[t] || 0) + 1; });
    res.json({ success: true, total: actifs.length, corbeille: tous.length - actifs.length, taille, parType, globalEnAttente: actifs.filter((f) => f.global === 'en_attente').length });
});

// ── Dossiers ─────────────────────────────────────────────────────────────────
router.get('/dossiers', (req, res) => {
    res.json({ success: true, dossiers: D.dossiers().find((d) => D.memeId(d.proprietaireId, req.user.id)) });
});
router.post('/dossiers', (req, res) => {
    const nom = D.nomPropre((req.body || {}).nom).slice(0, 120);
    if (!nom) return refus(res, 400, 'Le nom du dossier est obligatoire.');
    const parentId = (req.body || {}).parentId || null;
    if (parentId && dossierAutorise(parentId, req.user).erreur) return refus(res, 400, 'Dossier parent introuvable.');
    if (D.dossiers().findOne((d) => D.memeId(d.proprietaireId, req.user.id) && String(d.parentId || '') === String(parentId || '') && d.nom.toLowerCase() === nom.toLowerCase())) return refus(res, 409, 'Un dossier porte déjà ce nom ici.');
    const d = D.dossiers().insert({ nom, parentId, proprietaireId: req.user.id });
    journaliser(req, 'documents.dossier_creation', { cible: { type: 'dossier', id: d.id }, details: { module: 'documents', nom } });
    res.status(201).json({ success: true, dossier: d });
});
router.patch('/dossiers/:id', (req, res) => {
    const r = dossierAutorise(req.params.id, req.user);
    if (r.erreur) return refus(res, 404, r.erreur);
    const nom = D.nomPropre((req.body || {}).nom).slice(0, 120);
    if (!nom) return refus(res, 400, 'Le nom du dossier est obligatoire.');
    res.json({ success: true, dossier: D.dossiers().update(r.dossier.id, { nom }) });
});
router.delete('/dossiers/:id', (req, res) => {
    const r = dossierAutorise(req.params.id, req.user);
    if (r.erreur) return refus(res, 404, r.erreur);
    const contenu = D.fichiers().find((f) => D.memeId(f.dossierId, r.dossier.id)).length + D.dossiers().find((d) => D.memeId(d.parentId, r.dossier.id)).length;
    if (contenu) return refus(res, 409, 'Ce dossier n\'est pas vide : déplacez ou supprimez d\'abord son contenu.');
    D.dossiers().remove(r.dossier.id);
    res.json({ success: true });
});

// ── Import ───────────────────────────────────────────────────────────────────
router.post('/', reception('fichiers', NB_MAX), (req, res) => {
    const recus = req.files || [];
    if (!recus.length) return refus(res, 400, 'Aucun fichier reçu.');
    const b = req.body || {};
    const dos = dossierAutorise(b.dossierId || null, req.user);
    if (dos && dos.erreur) return refus(res, 400, dos.erreur);
    const categorie = D.CATEGORIES.includes(b.categorie) ? b.categorie : 'Autre';
    const crees = []; const rejets = [];
    for (const f of recus) {
        const nom = nomRecu(f);
        const ext = D.extensionDe(nom);
        const err = D.controlerContenu(f.buffer, ext);
        if (err) { rejets.push({ nom, message: err }); continue; }
        const stockageId = D.enregistrerContenu(f.buffer);
        const sha256 = crypto.createHash('sha256').update(f.buffer).digest('hex');
        const fiche = D.fichiers().insert({
            nom, extension: ext, categorie, description: D.texte(b.description, 2000), tags: [],
            proprietaireId: req.user.id, dossierId: dos && dos.dossier ? dos.dossier.id : null, statut: 'actif',
            global: 'non', partages: [], liens: [],
            versionCourante: 1, versions: [{ numero: 1, nom, taille: f.size, sha256, stockageId, date: new Date().toISOString(), parId: req.user.id }],
        });
        D.tracer(fiche.id, 'ajout', req.user, { nom, taille: f.size });
        crees.push(D.presenter(fiche, req.user));
    }
    if (crees.length) journaliser(req, 'documents.import', { details: { module: 'documents', nombre: crees.length, rejets: rejets.length } });
    if (!crees.length) return refus(res, 400, rejets[0].message, { rejets });
    res.status(201).json({ success: true, documents: crees, rejets, message: `${crees.length} document(s) importé(s)${rejets.length ? `, ${rejets.length} refusé(s)` : ''}.` });
});

// ── Fiche ────────────────────────────────────────────────────────────────────
router.get('/:id', chargerFichier, (req, res) => res.json({ success: true, document: D.presenter(req.fichier, req.user, { detail: true }) }));

function envoyerContenu(req, res, inline) {
    const f = req.fichier;
    if (f.statut !== 'actif' && !D.peutModifier(f, req.user)) return refus(res, 404, 'Document introuvable');
    const c = D.lireContenu(f, req.query.version || null);
    if (!c) return refus(res, 410, 'Le contenu de ce document est absent du stockage.');
    const fmt = D.FORMATS[f.extension] || {};
    const nom = c.version.nom || f.nom;
    res.setHeader('Content-Type', fmt.mime || 'application/octet-stream');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Disposition', `${inline && fmt.apercu ? 'inline' : 'attachment'}; filename="${asciiNom(nom)}"; filename*=UTF-8''${encodeURIComponent(nom)}`);
    if (!inline) {
        D.tracer(f.id, 'telechargement', req.user, { version: c.version.numero });
        journaliser(req, 'documents.telechargement', { cible: { type: 'fichier', id: f.id }, details: { module: 'documents' } });
    }
    fs.createReadStream(c.chemin).pipe(res);
}
router.get('/:id/telecharger', chargerFichier, (req, res) => envoyerContenu(req, res, false));
router.get('/:id/apercu', chargerFichier, (req, res) => envoyerContenu(req, res, true));

// Renommer, classer, déplacer, décrire.
router.patch('/:id', chargerFichier, proprietaire, (req, res) => {
    const f = req.fichier; const b = req.body || {};
    const m = {}; const actions = [];
    if (b.nom !== undefined) {
        let nom = D.nomPropre(b.nom);
        if (!nom) return refus(res, 400, 'Le nom est obligatoire.');
        if (D.extensionDe(nom) !== f.extension) nom = `${nom}.${f.extension}`; // l'extension ne change pas
        if (nom !== f.nom) { m.nom = nom; actions.push(['renommage', { ancien: f.nom, nouveau: nom }]); }
    }
    if (b.categorie !== undefined) {
        if (!D.CATEGORIES.includes(b.categorie)) return refus(res, 400, 'Catégorie inconnue.');
        if (b.categorie !== f.categorie) { m.categorie = b.categorie; actions.push(['modification', { categorie: b.categorie }]); }
    }
    if (b.description !== undefined) { m.description = D.texte(b.description, 2000); actions.push(['modification', { description: true }]); }
    if (b.tags !== undefined) m.tags = [...new Set((Array.isArray(b.tags) ? b.tags : String(b.tags).split(',')).map((t) => D.texte(String(t), 40)).filter(Boolean))].slice(0, 20);
    if (b.dossierId !== undefined) {
        if (!D.memeId(f.proprietaireId, req.user.id)) return refus(res, 403, 'Seul le propriétaire range ce document dans ses dossiers.');
        const dos = dossierAutorise(b.dossierId || null, req.user);
        if (dos && dos.erreur) return refus(res, 400, dos.erreur);
        m.dossierId = dos && dos.dossier ? dos.dossier.id : null;
        actions.push(['deplacement', { dossierId: m.dossierId }]);
    }
    const maj = D.fichiers().update(f.id, m);
    actions.forEach(([a, d]) => D.tracer(f.id, a, req.user, d));
    journaliser(req, 'documents.modification', { cible: { type: 'fichier', id: f.id }, details: { module: 'documents', champs: Object.keys(m) } });
    res.json({ success: true, document: D.presenter(maj, req.user, { detail: true }) });
});

// Nouvelle version : l'ancienne reste téléchargeable.
router.post('/:id/versions', chargerFichier, proprietaire, reception('fichier', 1), (req, res) => {
    const f = req.fichier;
    if (!req.file) return refus(res, 400, 'Aucun fichier reçu.');
    const nom = nomRecu(req.file);
    const ext = D.extensionDe(nom);
    if (ext !== f.extension && !(['jpg', 'jpeg'].includes(ext) && ['jpg', 'jpeg'].includes(f.extension))) return refus(res, 400, `La nouvelle version doit être un fichier ${f.extension.toUpperCase()}.`);
    const err = D.controlerContenu(req.file.buffer, ext);
    if (err) return refus(res, 400, err);
    const numero = Math.max(0, ...(f.versions || []).map((v) => v.numero)) + 1;
    const v = { numero, nom, taille: req.file.size, sha256: crypto.createHash('sha256').update(req.file.buffer).digest('hex'), stockageId: D.enregistrerContenu(req.file.buffer), date: new Date().toISOString(), parId: req.user.id };
    const maj = D.fichiers().update(f.id, { versions: [...(f.versions || []), v], versionCourante: numero });
    D.tracer(f.id, 'nouvelle_version', req.user, { numero });
    journaliser(req, 'documents.nouvelle_version', { cible: { type: 'fichier', id: f.id }, details: { module: 'documents', numero } });
    res.status(201).json({ success: true, document: D.presenter(maj, req.user, { detail: true }) });
});

// Partages (utilisateurs, rôles, formations, groupes) et demande de visibilité globale.
router.put('/:id/partages', chargerFichier, proprietaire, (req, res) => {
    const f = req.fichier; const b = req.body || {};
    const r = D.nettoyerPartages(b.partages, req.user);
    if (r.erreur) return refus(res, 400, r.erreur);
    const m = { partages: r.partages };
    if (b.global !== undefined) {
        if (b.global === true) m.global = req.user.role === 'admin' ? 'approuve' : (f.global === 'approuve' ? 'approuve' : 'en_attente');
        else m.global = 'non';
    }
    const avant = new Set(D.destinatairesDe(f.partages || []));
    const maj = D.fichiers().update(f.id, m);
    const nouveaux = D.destinatairesDe(r.partages).filter((id) => !avant.has(id) && !D.memeId(id, req.user.id));
    for (const id of nouveaux) N.notifierUtilisateur(id, 'Nouveau document', `Le document « ${f.nom} » a été partagé avec vous.`, { type: 'document', lien: `/${(collection('users').findById(id) || {}).role || 'collaborateur'}/documents?espace=partages`, createdBy: req.user.id });
    if (m.global === 'en_attente' && f.global !== 'en_attente') N.notifierAdmins('Document proposé en accès global', `« ${f.nom} » attend votre validation pour être visible par tous.`, { type: 'document', lien: '/admin/documents?espace=global' });
    D.tracer(f.id, 'partage', req.user, { partages: r.partages.length, global: maj.global });
    journaliser(req, 'documents.partage', { cible: { type: 'fichier', id: f.id }, details: { module: 'documents', partages: r.partages.length, global: maj.global, notifies: nouveaux.length } });
    res.json({ success: true, document: D.presenter(maj, req.user, { detail: true }), notifies: nouveaux.length });
});

router.post('/:id/global/decision', admin, chargerFichier, (req, res) => {
    const approuver = (req.body || {}).approuver === true;
    const maj = D.fichiers().update(req.fichier.id, { global: approuver ? 'approuve' : 'non' });
    D.tracer(req.fichier.id, 'global', req.user, { approuve: approuver });
    N.notifierUtilisateur(req.fichier.proprietaireId, approuver ? 'Document validé' : 'Document non retenu', `« ${req.fichier.nom} » ${approuver ? 'est désormais visible par tous les utilisateurs' : 'n\'a pas été retenu pour un accès global'}.`, { type: 'document', lien: null });
    journaliser(req, 'documents.global', { cible: { type: 'fichier', id: req.fichier.id }, details: { module: 'documents', approuve: approuver } });
    res.json({ success: true, document: D.presenter(maj, req.user, { detail: true }) });
});

// Réutilisation dans les autres modules : un lien rend le document lisible
// par les membres concernés (formation, groupe) sans le copier.
function controlerLien(module, id, user) {
    if (!D.MODULES_LIEN.includes(module)) return 'Module inconnu.';
    if (module === 'formation') {
        const f = collection('formations').findById(id);
        if (!f) return 'Formation introuvable.';
        if (!P.peutPiloter(f, user)) return 'Vous n\'intervenez pas sur cette formation.';
    } else if (module === 'groupe') {
        const g = collection('groupes').findById(id);
        if (!g) return 'Groupe introuvable.';
        if (user.role !== 'admin' && !D.contexte(user).mesGroupes.has(String(g.id))) return 'Vous ne suivez pas ce groupe.';
    } else if (module === 'quiz') {
        const q = collection('quiz').findById(id);
        if (!q || !require('../services/quiz').peutGerer(q, user)) return 'Quiz introuvable.';
    } else if (module === 'activite') {
        const a = collection('activites').findById(id);
        if (!a) return 'Activité introuvable.';
        const f = collection('formations').findById(a.formationId);
        if (!f || !P.peutPiloter(f, user)) return 'Vous n\'intervenez pas sur cette formation.';
    } else if (module === 'kb') {
        if (!collection('kb_documents').findById(id)) return 'Document de la Knowledge Bank introuvable.';
    }
    return null;
}

router.post('/:id/liens', requireRole('admin', 'formateur'), chargerFichier, (req, res) => {
    const f = req.fichier;
    const module = String((req.body || {}).module || '');
    const id = Number((req.body || {}).id);
    const err = controlerLien(module, id, req.user);
    if (err) return refus(res, 400, err);
    if ((f.liens || []).some((l) => l.module === module && D.memeId(l.id, id))) return res.json({ success: true, document: D.presenter(f, req.user, { detail: true }), deja: true });
    const maj = D.fichiers().update(f.id, { liens: [...(f.liens || []), { module, id, parId: req.user.id, le: new Date().toISOString() }] });
    let notifies = 0;
    if (module === 'formation' || module === 'groupe') {
        const dest = D.destinatairesDe([{ type: module, id }]).filter((x) => !D.memeId(x, req.user.id));
        dest.forEach((uid) => N.notifierUtilisateur(uid, 'Nouveau document', `Un nouveau support est disponible : « ${f.nom} » (${D.libelleLien({ module, id })}).`, { type: 'document', lien: '/collaborateur/formations', createdBy: req.user.id }));
        notifies = dest.length;
    }
    D.tracer(f.id, 'liaison', req.user, { module, id });
    journaliser(req, 'documents.liaison', { cible: { type: 'fichier', id: f.id }, details: { module: 'documents', vers: module, id, notifies } });
    res.status(201).json({ success: true, document: D.presenter(maj, req.user, { detail: true }), notifies });
});

router.delete('/:id/liens/:module/:cible', requireRole('admin', 'formateur'), chargerFichier, (req, res) => {
    const f = req.fichier;
    const err = controlerLien(req.params.module, req.params.cible, req.user);
    if (err && req.user.role !== 'admin') return refus(res, 403, err);
    const liens = (f.liens || []).filter((l) => !(l.module === req.params.module && D.memeId(l.id, req.params.cible)));
    const maj = D.fichiers().update(f.id, { liens });
    D.tracer(f.id, 'deliaison', req.user, { module: req.params.module, id: req.params.cible });
    res.json({ success: true, document: D.presenter(maj, req.user, { detail: true }) });
});

// Corbeille : refusée tant que le document est utilisé ailleurs.
router.delete('/:id', chargerFichier, proprietaire, (req, res) => {
    const f = req.fichier;
    if (f.statut !== 'actif') return refus(res, 409, 'Ce document est déjà à la corbeille.');
    const refs = D.references(f);
    if (refs.length) return refus(res, 409, `Ce document est utilisé ailleurs (${refs.map((r) => r.libelle).join(', ')}). Retirez d'abord ces liens.`, { references: refs });
    const maj = D.fichiers().update(f.id, { statut: 'corbeille', supprimeLe: new Date().toISOString(), supprimePar: req.user.id });
    D.tracer(f.id, 'corbeille', req.user);
    journaliser(req, 'documents.corbeille', { cible: { type: 'fichier', id: f.id }, details: { module: 'documents', nom: f.nom } });
    res.json({ success: true, document: D.presenter(maj, req.user), message: 'Document placé à la corbeille. Il peut être restauré.' });
});

router.post('/:id/restaurer', chargerFichier, proprietaire, (req, res) => {
    if (req.fichier.statut !== 'corbeille') return refus(res, 409, 'Ce document n\'est pas à la corbeille.');
    const maj = D.fichiers().update(req.fichier.id, { statut: 'actif', supprimeLe: null });
    D.tracer(req.fichier.id, 'restauration', req.user);
    res.json({ success: true, document: D.presenter(maj, req.user) });
});

// Suppression définitive : administrateur, document à la corbeille et sans référence.
router.delete('/:id/definitif', admin, chargerFichier, (req, res) => {
    const f = req.fichier;
    if (f.statut !== 'corbeille') return refus(res, 409, 'Placez d\'abord le document à la corbeille.');
    const refs = D.references(f);
    if (refs.length) return refus(res, 409, 'Ce document est encore référencé : il ne peut pas être supprimé définitivement.', { references: refs });
    D.tracer(f.id, 'purge', req.user, { nom: f.nom });
    D.purger(f);
    journaliser(req, 'documents.purge', { cible: { type: 'fichier', id: f.id }, details: { module: 'documents', nom: f.nom } });
    res.json({ success: true });
});

module.exports = router;
