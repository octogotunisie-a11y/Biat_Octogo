// backend/Routes/adminUsersRoutes.js — gestion des comptes par l'administrateur.
// Monté sur /api/admin dans server.js, derrière authenticate + requireRole('admin').
const express = require('express');
const { journaliser, audit } = require('../security/audit');
const { hacher, controlerPolitique } = require('../security/password');
const { ROLES, STATUTS, ROLES_VALIDES, STATUTS_VALIDES, ROLES_INSCRIPTION, LIBELLES_STATUT, MATRICE_ACCES, MESSAGES_STATUT } = require('../security/roles');
const { notifierUtilisateur } = require('../services/notifications');
const { envoyer, smtpConfigure } = require('../services/mailer');
const { APP_URL } = require('../config');
const C = require('../services/comptes');

const router = express.Router();

const adminsActifs = () => C.users.all().filter((u) => u.role === ROLES.ADMIN && (u.status || STATUTS.ACTIF) === STATUTS.ACTIF);
const estDernierAdmin = (u) => u.role === ROLES.ADMIN && adminsActifs().length <= 1 && (u.status || STATUTS.ACTIF) === STATUTS.ACTIF;

// GET /api/admin/users?role=&status=&q=&departement=
router.get('/users', (req, res) => {
    const { role, status, q, departement } = req.query;
    const recherche = String(q || '').trim().toLowerCase();
    let liste = C.users.all().map(C.presenter);
    if (role) liste = liste.filter((u) => u.role === role);
    if (status) liste = liste.filter((u) => u.status === status);
    if (departement) liste = liste.filter((u) => (u.profil.departement || '') === departement);
    if (recherche) {
        liste = liste.filter((u) => [u.name, u.email, u.profil.departement, u.profil.fonction, u.profil.specialite, u.profil.matricule]
            .some((v) => String(v || '').toLowerCase().includes(recherche)));
    }
    liste.sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
    const tous = C.users.all();
    const compte = (f) => tous.filter(f).length;
    res.json({
        success: true,
        users: liste,
        total: liste.length,
        compteurs: {
            total: tous.length,
            actifs: compte((u) => (u.status || STATUTS.ACTIF) === STATUTS.ACTIF),
            enAttente: compte((u) => u.status === STATUTS.EN_ATTENTE),
            suspendus: compte((u) => u.status === STATUTS.SUSPENDU),
            refuses: compte((u) => u.status === STATUTS.REFUSE),
            archives: compte((u) => u.status === STATUTS.ARCHIVE),
            parRole: Object.fromEntries(ROLES_VALIDES.map((r) => [r, compte((u) => u.role === r)])),
        },
        departements: [...new Set(tous.map((u) => u.profil && u.profil.departement).filter(Boolean))].sort(),
    });
});

// GET /api/admin/users/:id — fiche + historique d'activité
router.get('/users/:id', (req, res) => {
    const u = C.users.findById(req.params.id);
    if (!u) return res.status(404).json({ success: false, message: 'Utilisateur introuvable.' });
    const historique = audit.all()
        .filter((a) => String(a.cible) === String(u.id) || String(a.acteurId) === String(u.id))
        .slice(-100).reverse();
    res.json({ success: true, user: C.presenter(u), historique });
});

// POST /api/admin/users — création d'un compte de n'importe quel rôle (admin compris).
router.post('/users', async (req, res) => {
    const b = req.body || {};
    const role = b.role;
    const erreurs = C.validerSaisie(role, b, { motDePasseRequis: false });
    if (erreurs.length) return res.status(400).json({ success: false, message: erreurs[0], erreurs });
    const email = C.normaliserEmail(b.email);
    if (C.emailExiste(email)) return res.status(409).json({ success: false, message: 'Un compte existe déjà avec cette adresse e-mail.' });
    if (!b.password && !smtpConfigure()) {
        return res.status(400).json({ success: false, message: 'SMTP non configuré : indiquez un mot de passe initial.' });
    }
    const statut = STATUTS_VALIDES.includes(b.status) ? b.status : STATUTS.ACTIF;
    const user = C.creerCompte(role, b, statut);
    journaliser(req, 'compte.cree_par_admin', { cible: user.id, details: { role, statut } });

    let invitation = false;
    if (!b.password) {
        const jeton = C.creerJetonReinitialisation(user.id);
        try {
            await envoyer({
                to: user.email,
                subject: 'Octogo AI — activation de votre compte',
                text: `Bonjour ${user.prenom},\n\nUn compte Octogo AI a été créé pour vous. Choisissez votre mot de passe avec ce lien (valable 1 heure) :\n${APP_URL}/reinitialiser-mot-de-passe?token=${jeton}`,
            });
            invitation = true;
        } catch (e) {
            console.error('❌ Envoi invitation :', e.message);
        }
    }
    res.status(201).json({ success: true, user: C.presenter(user), invitation, message: 'Compte créé.' });
});

// PUT /api/admin/users/:id — identité, profil professionnel, rôle.
router.put('/users/:id', (req, res) => {
    const u = C.users.findById(req.params.id);
    if (!u) return res.status(404).json({ success: false, message: 'Utilisateur introuvable.' });
    const b = req.body || {};
    const modifs = {};

    if (b.role !== undefined && b.role !== u.role) {
        if (!ROLES_VALIDES.includes(b.role)) return res.status(400).json({ success: false, message: 'Rôle invalide.' });
        if (String(u.id) === String(req.user.id)) return res.status(400).json({ success: false, message: 'Vous ne pouvez pas modifier votre propre rôle.' });
        if (estDernierAdmin(u)) return res.status(400).json({ success: false, message: 'Impossible : c\'est le dernier administrateur actif.' });
        modifs.role = b.role;
        modifs.tokenVersion = (u.tokenVersion || 0) + 1;
    }
    if (b.email !== undefined) {
        const email = C.normaliserEmail(b.email);
        if (C.emailExiste(email, u.id)) return res.status(409).json({ success: false, message: 'Adresse e-mail déjà utilisée.' });
        modifs.email = email;
    }
    if (b.prenom !== undefined) modifs.prenom = C.txt(b.prenom, 80);
    if (b.nom !== undefined) modifs.nom = C.txt(b.nom, 80);
    if (modifs.prenom !== undefined || modifs.nom !== undefined) {
        modifs.name = `${modifs.prenom ?? u.prenom ?? ''} ${modifs.nom ?? u.nom ?? ''}`.trim();
    }
    const roleFinal = modifs.role || u.role;
    if (roleFinal === ROLES.COLLABORATEUR || roleFinal === ROLES.FORMATEUR) {
        modifs.profil = { ...(u.profil || {}), ...C.profilDepuis(roleFinal, { ...(u.profil || {}), ...b }) };
    }
    const maj = C.users.update(u.id, modifs);
    journaliser(req, modifs.role ? 'compte.role_modifie' : 'compte.modifie', {
        cible: u.id, details: { champs: Object.keys(modifs).filter((k) => k !== 'tokenVersion'), ancienRole: u.role, nouveauRole: maj.role },
    });
    res.json({ success: true, user: C.presenter(maj), message: 'Compte mis à jour.' });
});

// PATCH /api/admin/users/:id/status { status }
router.patch('/users/:id/status', (req, res) => {
    const u = C.users.findById(req.params.id);
    if (!u) return res.status(404).json({ success: false, message: 'Utilisateur introuvable.' });
    const { status } = req.body || {};
    if (!STATUTS_VALIDES.includes(status)) return res.status(400).json({ success: false, message: 'Statut invalide.' });
    if (status !== STATUTS.ACTIF) {
        if (String(u.id) === String(req.user.id)) return res.status(400).json({ success: false, message: 'Vous ne pouvez pas désactiver votre propre compte.' });
        if (estDernierAdmin(u)) return res.status(400).json({ success: false, message: 'Impossible : c\'est le dernier administrateur actif.' });
    }
    const maj = C.users.update(u.id, (x) => ({
        status,
        tokenVersion: status === STATUTS.ACTIF ? (x.tokenVersion || 0) : (x.tokenVersion || 0) + 1,
        ...(status === STATUTS.ACTIF && x.status === STATUTS.EN_ATTENTE ? { valideLe: new Date().toISOString(), validePar: req.user.id } : {}),
    }));
    journaliser(req, 'compte.statut_modifie', { cible: u.id, details: { ancien: u.status || STATUTS.ACTIF, nouveau: status } });
    if ((u.status || STATUTS.ACTIF) !== status) {
        notifierUtilisateur(u.id, 'Statut de votre compte', `Votre compte est désormais : ${LIBELLES_STATUT[status] || status}.`, { type: status === STATUTS.ACTIF ? 'success' : 'warning' });
    }
    res.json({ success: true, user: C.presenter(maj), message: 'Statut mis à jour.' });
});

// ---------------------------------------------------------------------------
// Demandes d'accès (inscriptions publiques en attente)
// Le rôle attribué est décidé ici, par le serveur : uniquement collaborateur ou
// formateur (jamais administrateur), par défaut le rôle demandé.
// ---------------------------------------------------------------------------
router.get('/demandes', (req, res) => {
    const statut = req.query.status || STATUTS.EN_ATTENTE;
    const liste = C.users.all()
        .filter((u) => u.origine === 'inscription' || u.roleDemande || u.status === STATUTS.EN_ATTENTE || u.status === STATUTS.REFUSE || (statut === STATUTS.SUSPENDU && u.status === STATUTS.SUSPENDU && u.role !== 'admin'))
        .filter((u) => statut === 'toutes' || (u.status || STATUTS.ACTIF) === statut)
        .map((u) => ({ ...C.presenter(u), roleDemande: u.roleDemande || u.role, motifRefus: u.motifRefus || null, valideLe: u.valideLe || null, refuseLe: u.refuseLe || null }))
        .sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
    res.json({ success: true, demandes: liste, total: liste.length });
});

router.post('/demandes/:id/approuver', (req, res) => {
    const u = C.users.findById(req.params.id);
    if (!u) return res.status(404).json({ success: false, message: 'Demande introuvable.' });
    if (![STATUTS.EN_ATTENTE, STATUTS.REFUSE].includes(u.status)) {
        return res.status(409).json({ success: false, message: 'Cette demande n\'est pas en attente.' });
    }
    const role = (req.body && req.body.role) || u.roleDemande || u.role;
    if (!ROLES_INSCRIPTION.includes(role)) {
        return res.status(400).json({ success: false, message: 'Rôle attribuable : collaborateur ou formateur uniquement.' });
    }
    const maj = C.users.update(u.id, (x) => ({
        role, status: STATUTS.ACTIF, valideLe: new Date().toISOString(), validePar: req.user.id,
        motifRefus: null, tokenVersion: (x.tokenVersion || 0) + 1,
    }));
    journaliser(req, 'compte.demande_approuvee', { cible: u.id, details: { roleDemande: u.roleDemande || u.role, roleAttribue: role } });
    notifierUtilisateur(u.id, 'Accès approuvé', `Votre demande d'accès a été approuvée. Vous pouvez vous connecter en tant que ${role === ROLES.FORMATEUR ? 'Formateur' : 'Collaborateur'}.`, { type: 'success' });
    res.json({ success: true, user: C.presenter(maj), message: 'Demande approuvée : le compte est actif.' });
});

router.post('/demandes/:id/refuser', (req, res) => {
    const u = C.users.findById(req.params.id);
    if (!u) return res.status(404).json({ success: false, message: 'Demande introuvable.' });
    if (u.status !== STATUTS.EN_ATTENTE) return res.status(409).json({ success: false, message: 'Cette demande n\'est pas en attente.' });
    const motif = String((req.body && req.body.motif) || '').trim().slice(0, 500) || null;
    const maj = C.users.update(u.id, (x) => ({
        status: STATUTS.REFUSE, refuseLe: new Date().toISOString(), refusePar: req.user.id, motifRefus: motif,
        tokenVersion: (x.tokenVersion || 0) + 1,
    }));
    journaliser(req, 'compte.demande_refusee', { cible: u.id, details: { motif } });
    notifierUtilisateur(u.id, 'Demande d\'accès refusée', MESSAGES_STATUT.refuse + (motif ? ` Motif : ${motif}` : ''), { type: 'warning' });
    res.json({ success: true, user: C.presenter(maj), message: 'Demande refusée.' });
});

// Paramètres et permissions : rôles, matrice d'accès appliquée par le serveur
// et répartition des comptes par statut (lecture seule).
router.get('/permissions', (req, res) => {
    const tous = C.users.all();
    const parStatut = Object.fromEntries(STATUTS_VALIDES.map((s) => [s, tous.filter((u) => (u.status || STATUTS.ACTIF) === s).length]));
    const parRole = Object.fromEntries(ROLES_VALIDES.map((r) => [r, tous.filter((u) => u.role === r).length]));
    res.json({
        success: true,
        roles: [
            { code: 'admin', libelle: 'Administrateur', attribution: 'Par un administrateur uniquement (jamais par inscription)' },
            { code: 'formateur', libelle: 'Formateur', attribution: 'Inscription puis validation par un administrateur' },
            { code: 'collaborateur', libelle: 'Collaborateur', attribution: 'Inscription puis validation par un administrateur' },
            { code: 'client', libelle: 'Client (site vitrine, hérité)', attribution: 'Compte existant' },
        ],
        statuts: STATUTS_VALIDES.map((s) => ({ code: s, libelle: LIBELLES_STATUT[s] || s, message: MESSAGES_STATUT[s] || null })),
        matrice: MATRICE_ACCES,
        parStatut, parRole,
    });
});

// POST /api/admin/users/:id/reset-password { password? }
// Avec password : l'admin fixe un mot de passe provisoire. Sans : lien envoyé par e-mail.
router.post('/users/:id/reset-password', async (req, res) => {
    const u = C.users.findById(req.params.id);
    if (!u) return res.status(404).json({ success: false, message: 'Utilisateur introuvable.' });
    const { password } = req.body || {};
    if (password) {
        const err = controlerPolitique(password);
        if (err) return res.status(400).json({ success: false, message: err });
        C.users.update(u.id, (x) => ({ password: hacher(password), tokenVersion: (x.tokenVersion || 0) + 1 }));
        journaliser(req, 'motdepasse.fixe_par_admin', { cible: u.id });
        return res.json({ success: true, message: 'Mot de passe provisoire enregistré. Communiquez-le de façon sécurisée.' });
    }
    if (!smtpConfigure()) {
        return res.status(400).json({ success: false, message: 'SMTP non configuré : saisissez un mot de passe provisoire.' });
    }
    const jeton = C.creerJetonReinitialisation(u.id);
    try {
        await envoyer({
            to: u.email,
            subject: 'Octogo AI — réinitialisation de votre mot de passe',
            text: `Bonjour ${u.prenom || u.name},\n\nUn administrateur a demandé la réinitialisation de votre mot de passe. Lien valable 1 heure :\n${APP_URL}/reinitialiser-mot-de-passe?token=${jeton}`,
        });
    } catch (e) {
        return res.status(502).json({ success: false, message: 'L\'e-mail n\'a pas pu être envoyé : vérifiez la configuration SMTP.' });
    }
    journaliser(req, 'motdepasse.lien_envoye_par_admin', { cible: u.id });
    res.json({ success: true, message: 'Lien de réinitialisation envoyé.' });
});

// DELETE /api/admin/users/:id — archivage (conservation des données et de l'historique).
// La suppression définitive relèvera de la politique de conservation validée par la DSI.
router.delete('/users/:id', (req, res) => {
    const u = C.users.findById(req.params.id);
    if (!u) return res.status(404).json({ success: false, message: 'Utilisateur introuvable.' });
    if (String(u.id) === String(req.user.id)) return res.status(400).json({ success: false, message: 'Vous ne pouvez pas archiver votre propre compte.' });
    if (estDernierAdmin(u)) return res.status(400).json({ success: false, message: 'Impossible : c\'est le dernier administrateur actif.' });
    const maj = C.users.update(u.id, (x) => ({ status: STATUTS.ARCHIVE, archiveLe: new Date().toISOString(), tokenVersion: (x.tokenVersion || 0) + 1 }));
    journaliser(req, 'compte.archive', { cible: u.id });
    res.json({ success: true, user: C.presenter(maj), message: 'Compte archivé.' });
});

// GET /api/admin/audit?action=&userId=&limit=
router.get('/audit', (req, res) => {
    const { action, userId } = req.query;
    const limit = Math.min(parseInt(req.query.limit, 10) || 200, 1000);
    let liste = audit.all();
    if (action) liste = liste.filter((a) => String(a.action).startsWith(action));
    if (userId) liste = liste.filter((a) => String(a.acteurId) === String(userId) || String(a.cible) === String(userId));
    if (req.query.module) liste = liste.filter((a) => (a.module || String(a.action).split('.')[0]) === req.query.module);
    if (req.query.resultat) liste = liste.filter((a) => (a.resultat || 'succes') === req.query.resultat);
    const noms = Object.fromEntries(C.users.all().map((u) => [String(u.id), `${u.prenom || ''} ${u.nom || ''}`.trim() || u.name || u.email]));
    res.json({
        success: true,
        total: liste.length,
        modules: [...new Set(audit.all().map((a) => a.module || String(a.action).split('.')[0]))].sort(),
        entrees: liste.slice(-limit).reverse().map((a) => ({ ...a, module: a.module || String(a.action).split('.')[0], resultat: a.resultat || 'succes', acteurNom: noms[String(a.acteurId)] || null, cibleNom: noms[String(a.cible)] || null })),
    });
});

module.exports = router;
