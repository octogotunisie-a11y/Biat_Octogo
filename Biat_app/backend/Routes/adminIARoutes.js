// backend/Routes/adminIARoutes.js — Paramètres IA (administrateur uniquement).
// Monté sur /api/admin/ai derrière authenticate + requireRole('admin').
// Les clés API sont reçues ici, chiffrées aussitôt, et ne sont jamais renvoyées.
const express = require('express');
const { TYPES } = require('../ai/providers');
const { fournisseurs, modeles, lireReglages, ecrireReglages, presenterFournisseur } = require('../ai/config');
const { chiffrer, indice, cleMaitreConfiguree } = require('../ai/cles');
const conso = require('../ai/consommation');
const ia = require('../ai/service');
const { AIError } = require('../ai/erreurs');
const { TACHES, TACHE_EMBEDDINGS } = require('../ai/taches');
const { journaliser } = require('../security/audit');
const { etatModules } = require('../ai/modules');

const router = express.Router();
const txt = (v, max = 300) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const nombreOuNull = (v) => (v === '' || v === null || v === undefined ? null : (Number.isFinite(Number(v)) && Number(v) >= 0 ? Number(v) : NaN));

const erreurIA = (res, e) => {
    if (e instanceof AIError) return res.status(e.status).json({ success: false, code: e.code, message: e.message });
    console.error('❌ Paramètres IA :', e.message);
    return res.status(500).json({ success: false, message: 'Erreur serveur.' });
};

// Phase 1 (IA_ACTIVEE=false) : la page Paramètres IA est en lecture seule.
// Aucune clé ne peut être saisie, aucun fournisseur créé, testé ou essayé.
// Seule la lecture de l'état et l'acquittement d'une alerte restent possibles.
router.use((req, res, next) => {
    if (ia.iaActivee() || req.method === 'GET') return next();
    if (req.method === 'PUT' && /^\/alerts\/[^/]+\/read$/.test(req.path)) return next();
    return res.status(503).json({ success: false, code: 'IA_NON_ACTIVEE', message: ia.MESSAGE_NON_ACTIVEE });
});

// GET /api/admin/ai/etat — tout ce qu'affiche la page Paramètres IA.
router.get('/etat', (req, res) => {
    res.json({
        success: true,
        iaActivee: ia.iaActivee(),
        modules: etatModules(),
        cleMaitreConfiguree: cleMaitreConfiguree(),
        types: Object.entries(TYPES).map(([code, t]) => ({ code, libelle: t.libelle, urlDefaut: t.urlDefaut, cleRequise: t.cleRequise })),
        fournisseurs: fournisseurs.all().map(presenterFournisseur),
        modeles: modeles.all(),
        reglages: lireReglages(),
        taches: [...TACHES, TACHE_EMBEDDINGS],
        consommation: conso.resume(),
        alertes: conso.alertesActives(),
    });
});

// ---------------- Fournisseurs ----------------
function validerFournisseur(b, creation) {
    const f = {};
    if (creation || b.type !== undefined) {
        if (!TYPES[b.type]) return { erreur: 'Type de fournisseur invalide.' };
        f.type = b.type;
    }
    if (creation || b.nom !== undefined) {
        f.nom = txt(b.nom, 80);
        if (!f.nom) return { erreur: 'Le nom est obligatoire.' };
    }
    if (b.baseUrl !== undefined) {
        f.baseUrl = txt(b.baseUrl, 300).replace(/\/+$/, '');
        if (f.baseUrl && !/^https?:\/\/[^\s]+$/i.test(f.baseUrl)) return { erreur: 'URL de base invalide (http:// ou https://).' };
    }
    if (b.actif !== undefined) f.actif = Boolean(b.actif);
    return { f };
}

router.post('/providers', (req, res) => {
    try {
        const b = req.body || {};
        const { f, erreur } = validerFournisseur(b, true);
        if (erreur) return res.status(400).json({ success: false, message: erreur });
        if (TYPES[f.type].cleRequise && !txt(b.cle, 500)) return res.status(400).json({ success: false, message: 'La clé API est obligatoire pour ce fournisseur.' });
        if (f.type === 'compatible_openai' && !f.baseUrl) return res.status(400).json({ success: false, message: 'L\'URL de base est obligatoire pour un service compatible OpenAI.' });
        const cle = txt(b.cle, 500);
        const cree = fournisseurs.insert({
            ...f, actif: f.actif !== false,
            cleChiffree: cle ? chiffrer(cle) : null, cleIndice: cle ? indice(cle) : null,
            statut: null,
        });
        journaliser(req, 'ia.fournisseur_ajoute', { cible: cree.id, details: { nom: cree.nom, type: cree.type } });
        res.status(201).json({ success: true, fournisseur: presenterFournisseur(cree) });
    } catch (e) { erreurIA(res, e); }
});

router.put('/providers/:id', (req, res) => {
    try {
        const existant = fournisseurs.findById(req.params.id);
        if (!existant) return res.status(404).json({ success: false, message: 'Fournisseur introuvable.' });
        const b = req.body || {};
        const { f, erreur } = validerFournisseur(b, false);
        if (erreur) return res.status(400).json({ success: false, message: erreur });
        const cle = txt(b.cle, 500);
        if (cle) { f.cleChiffree = chiffrer(cle); f.cleIndice = indice(cle); f.statut = null; }
        if (b.supprimerCle === true) { f.cleChiffree = null; f.cleIndice = null; f.statut = null; }
        const maj = fournisseurs.update(existant.id, f);
        journaliser(req, 'ia.fournisseur_modifie', { cible: existant.id, details: { champs: Object.keys(f).filter((k) => k !== 'cleChiffree'), cleChangee: Boolean(cle) } });
        res.json({ success: true, fournisseur: presenterFournisseur(maj) });
    } catch (e) { erreurIA(res, e); }
});

router.delete('/providers/:id', (req, res) => {
    const existant = fournisseurs.findById(req.params.id);
    if (!existant) return res.status(404).json({ success: false, message: 'Fournisseur introuvable.' });
    if (modeles.all().some((m) => String(m.providerId) === String(existant.id))) {
        return res.status(409).json({ success: false, message: 'Supprimez d\'abord les modèles de ce fournisseur.' });
    }
    fournisseurs.remove(existant.id);
    journaliser(req, 'ia.fournisseur_supprime', { cible: existant.id, details: { nom: existant.nom } });
    res.json({ success: true });
});

// POST /api/admin/ai/providers/:id/test — vérifie la clé et l'URL (sans consommer de tokens).
router.post('/providers/:id/test', async (req, res) => {
    const f = fournisseurs.findById(req.params.id);
    if (!f) return res.status(404).json({ success: false, message: 'Fournisseur introuvable.' });
    try {
        const liste = await ia.testerFournisseur(f);
        const statut = { ok: true, message: `Connexion réussie (${liste.length} modèle(s) disponible(s)).`, testeLe: new Date().toISOString() };
        fournisseurs.update(f.id, { statut });
        journaliser(req, 'ia.fournisseur_teste', { cible: f.id, details: { ok: true } });
        res.json({ success: true, statut, modelesDisponibles: liste });
    } catch (e) {
        const statut = { ok: false, message: e instanceof AIError ? e.message : 'Échec de la connexion.', code: e.code || null, testeLe: new Date().toISOString() };
        fournisseurs.update(f.id, { statut });
        journaliser(req, 'ia.fournisseur_teste', { cible: f.id, details: { ok: false, code: statut.code } });
        res.status(200).json({ success: false, statut, message: statut.message });
    }
});

// ---------------- Modèles ----------------
function validerModele(b, creation) {
    const m = {};
    if (creation || b.providerId !== undefined) {
        if (!fournisseurs.findById(b.providerId)) return { erreur: 'Fournisseur invalide.' };
        m.providerId = fournisseurs.findById(b.providerId).id;
    }
    if (creation || b.modele !== undefined) {
        m.modele = txt(b.modele, 150);
        if (!m.modele) return { erreur: 'L\'identifiant du modèle est obligatoire.' };
    }
    if (b.libelle !== undefined) m.libelle = txt(b.libelle, 120);
    if (creation || b.usage !== undefined) {
        m.usage = b.usage === 'embeddings' ? 'embeddings' : 'texte';
    }
    for (const k of ['prixEntree', 'prixSortie', 'maxTokens']) {
        if (b[k] !== undefined) {
            const n = nombreOuNull(b[k]);
            if (Number.isNaN(n)) return { erreur: `Valeur numérique invalide : ${k}.` };
            m[k] = n;
        }
    }
    if (b.actif !== undefined) m.actif = Boolean(b.actif);
    return { m };
}

router.post('/models', (req, res) => {
    const { m, erreur } = validerModele(req.body || {}, true);
    if (erreur) return res.status(400).json({ success: false, message: erreur });
    const cree = modeles.insert({ actif: true, libelle: '', prixEntree: null, prixSortie: null, maxTokens: null, ...m });
    const r = lireReglages();
    if (!r.modeleDefautId && cree.usage === 'texte') ecrireReglages({ modeleDefautId: cree.id }); // premier modèle = défaut
    journaliser(req, 'ia.modele_ajoute', { cible: cree.id, details: { modele: cree.modele } });
    res.status(201).json({ success: true, modele: cree });
});

router.put('/models/:id', (req, res) => {
    const existant = modeles.findById(req.params.id);
    if (!existant) return res.status(404).json({ success: false, message: 'Modèle introuvable.' });
    const { m, erreur } = validerModele(req.body || {}, false);
    if (erreur) return res.status(400).json({ success: false, message: erreur });
    const maj = modeles.update(existant.id, m);
    journaliser(req, 'ia.modele_modifie', { cible: existant.id, details: { champs: Object.keys(m) } });
    res.json({ success: true, modele: maj });
});

router.delete('/models/:id', (req, res) => {
    const existant = modeles.findById(req.params.id);
    if (!existant) return res.status(404).json({ success: false, message: 'Modèle introuvable.' });
    const r = lireReglages();
    const id = String(existant.id);
    const utilise = String(r.modeleDefautId) === id
        || Object.values(r.routes).some((x) => String(x.principalId) === id || String(x.secoursId) === id);
    if (utilise) return res.status(409).json({ success: false, message: 'Ce modèle est utilisé (par défaut ou par une fonctionnalité). Changez d\'abord l\'affectation.' });
    modeles.remove(existant.id);
    journaliser(req, 'ia.modele_supprime', { cible: existant.id, details: { modele: existant.modele } });
    res.json({ success: true });
});

// ---------------- Réglages : défaut, routes par fonctionnalité, quotas ----------------
router.put('/settings', (req, res) => {
    const b = req.body || {};
    const modifs = {};
    const idValide = (id, usage) => {
        if (id === null || id === '' || id === undefined) return null;
        const m = modeles.findById(id);
        if (!m) throw new Error('Modèle inconnu.');
        if (usage && (m.usage || 'texte') !== usage) throw new Error(usage === 'embeddings' ? 'Ce modèle n\'est pas un modèle d\'embeddings.' : 'Un modèle d\'embeddings ne peut pas générer de texte.');
        return m.id;
    };
    try {
        if (b.modeleDefautId !== undefined) modifs.modeleDefautId = idValide(b.modeleDefautId, 'texte');
        if (b.routes !== undefined) {
            const routes = {};
            for (const t of [...TACHES, TACHE_EMBEDDINGS]) {
                const r = (b.routes || {})[t.code];
                if (!r) continue;
                const usage = t.code === 'embeddings' ? 'embeddings' : 'texte';
                const principalId = idValide(r.principalId, usage);
                const secoursId = idValide(r.secoursId, usage);
                if (principalId || secoursId) routes[t.code] = { principalId, secoursId };
            }
            modifs.routes = routes;
        }
        if (b.quotas !== undefined) {
            const q = {};
            for (const k of ['requetesParMois', 'coutParMois', 'requetesParUtilisateurParJour', 'seuilAlerte']) {
                const n = nombreOuNull(b.quotas[k]);
                if (Number.isNaN(n)) throw new Error(`Quota invalide : ${k}.`);
                q[k] = n;
            }
            if (q.seuilAlerte !== null && (q.seuilAlerte < 1 || q.seuilAlerte > 100)) throw new Error('Le seuil d\'alerte doit être entre 1 et 100 %.');
            if (q.seuilAlerte === null) q.seuilAlerte = 80;
            modifs.quotas = q;
        }
        if (b.devise !== undefined) modifs.devise = txt(b.devise, 5).toUpperCase() || 'USD';
        if (b.maxTokensDefaut !== undefined) {
            const n = nombreOuNull(b.maxTokensDefaut);
            if (!n || Number.isNaN(n)) throw new Error('Nombre maximal de tokens invalide.');
            modifs.maxTokensDefaut = Math.round(n);
        }
    } catch (e) {
        return res.status(400).json({ success: false, message: e.message });
    }
    ecrireReglages(modifs);
    journaliser(req, 'ia.reglages_modifies', { details: { champs: Object.keys(modifs) } });
    res.json({ success: true, reglages: lireReglages() });
});

// ---------------- Consommation ----------------
router.get('/usage', (req, res) => {
    const depuis = req.query.depuis ? new Date(req.query.depuis) : null;
    const jusqua = req.query.jusqua ? new Date(req.query.jusqua) : null;
    if ((depuis && Number.isNaN(depuis.getTime())) || (jusqua && Number.isNaN(jusqua.getTime()))) {
        return res.status(400).json({ success: false, message: 'Dates invalides.' });
    }
    res.json({ success: true, consommation: conso.resume({ depuis: depuis ? depuis.toISOString() : conso.debutMois(), jusqua: jusqua ? jusqua.toISOString() : null }) });
});

router.put('/alerts/:id/read', (req, res) => {
    const a = conso.alertes.update(req.params.id, { lue: true });
    if (!a) return res.status(404).json({ success: false, message: 'Alerte introuvable.' });
    res.json({ success: true });
});

// ---------------- Essai ----------------
// POST /api/admin/ai/essai { tache?, modeleId?, message } — vérifie une configuration de bout en bout.
router.post('/essai', async (req, res) => {
    const message = txt((req.body || {}).message, 4000);
    if (!message) return res.status(400).json({ success: false, message: 'Saisissez un message d\'essai.' });
    try {
        const r = await ia.executer({
            tache: (req.body || {}).tache || 'essai',
            modeleId: (req.body || {}).modeleId || null,
            system: 'Tu es l\'assistant de la plateforme de formation Octogo AI. Réponds en français, brièvement.',
            messages: [{ role: 'user', content: message }],
            maxTokens: 800,
            user: req.user,
        });
        res.json({ success: true, resultat: r });
    } catch (e) { erreurIA(res, e); }
});

module.exports = router;
