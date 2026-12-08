// backend/Routes/comptesRoutes.js — inscription, connexion, mot de passe, profil.
// Monté sur /api dans server.js.
const express = require('express');
const { authenticate, signerJeton } = require('../middleware/auth');
const { verifier, hacher, controlerPolitique } = require('../security/password');
const { journaliser } = require('../security/audit');
const { ROLES, STATUTS, ROLES_INSCRIPTION, ACCUEIL_PAR_ROLE, MESSAGES_STATUT } = require('../security/roles');
const { notifierAdmins } = require('../services/notifications');
const { envoyer, smtpConfigure } = require('../services/mailer');
const { APP_URL, IS_PROD } = require('../config');
const C = require('../services/comptes');

const router = express.Router();

// Fil d'activité historique du tableau de bord admin (data/activity.json), conservé.
const { collection } = require('../store');
const activite = collection('activity');
function noterActivite(userId, type, details = {}) {
    try {
        const liste = activite.all();
        liste.push({ id: Date.now(), userId, type, timestamp: new Date().toISOString(), details });
        if (liste.length > 500) liste.splice(0, liste.length - 500);
        activite.replaceAll(liste);
    } catch (e) { /* le journal d'audit reste la référence */ }
}

// ---------------------------------------------------------------------------
// Limitation des tentatives de connexion : 5 échecs par e-mail et IP / 15 min.
// ---------------------------------------------------------------------------
const FENETRE_MS = 15 * 60 * 1000;
const MAX_ECHECS = 5;
const echecs = new Map();
const cleTentative = (req, email) => `${req.ip}|${email}`;
function bloque(cle) {
    const e = echecs.get(cle);
    if (!e) return false;
    if (Date.now() - e.debut > FENETRE_MS) { echecs.delete(cle); return false; }
    return e.n >= MAX_ECHECS;
}
function noterEchec(cle) {
    const e = echecs.get(cle);
    if (!e || Date.now() - e.debut > FENETRE_MS) echecs.set(cle, { n: 1, debut: Date.now() });
    else e.n++;
}

// ---------------------------------------------------------------------------
// POST /api/auth/register — uniquement Collaborateur ou Formateur.
// ---------------------------------------------------------------------------
router.post('/auth/register', (req, res) => {
    const b = req.body || {};
    const role = b.role;
    if (!ROLES_INSCRIPTION.includes(role)) {
        return res.status(400).json({ success: false, message: 'Choisissez un compte Collaborateur ou Formateur.' });
    }
    const erreurs = C.validerSaisie(role, b, { inscription: true });
    if (erreurs.length) return res.status(400).json({ success: false, message: erreurs[0], erreurs });

    const email = C.normaliserEmail(b.email);
    if (C.emailExiste(email)) {
        return res.status(409).json({ success: false, message: 'Un compte existe déjà avec cette adresse e-mail.' });
    }
    const statut = C.statutInscription(role, email);
    // Le rôle demandé est conservé comme demande ; le rôle définitif est confirmé
    // par l'administrateur à l'approbation (jamais « admin »).
    const user = C.users.update(C.creerCompte(role, b, statut).id, { origine: 'inscription', roleDemande: role });
    journaliser(req, 'compte.inscription', { acteur: user, cible: user.id, details: { role, statut } });
    noterActivite(user.id, 'register', { name: user.name, email: user.email, role });
    if (statut !== STATUTS.ACTIF) {
        notifierAdmins('Nouvelle demande d\'accès', `${user.name} (${user.email}) demande un compte ${role === ROLES.FORMATEUR ? 'Formateur' : 'Collaborateur'}.`, { type: 'demande_acces', lien: '/admin/demandes' });
    }

    if (statut !== STATUTS.ACTIF) {
        return res.status(201).json({
            success: true, enAttente: true, statut,
            message: 'Votre demande d\'accès est enregistrée. Votre compte sera utilisable dès qu\'un administrateur BIAT l\'aura approuvé.',
        });
    }
    const actif = C.users.update(user.id, { lastLogin: new Date().toISOString(), loginCount: 1 });
    const token = signerJeton(actif);
    res.status(201).json({ success: true, token, user: C.presenter(actif), redirect: ACCUEIL_PAR_ROLE[role], message: 'Inscription réussie' });
});

// ---------------------------------------------------------------------------
// POST /api/auth/login
// ---------------------------------------------------------------------------
router.post('/auth/login', (req, res) => {
    const email = C.normaliserEmail((req.body || {}).email);
    const password = (req.body || {}).password;
    if (!email || !password) return res.status(400).json({ success: false, code: 'CHAMPS_MANQUANTS', message: 'Saisissez votre adresse e-mail et votre mot de passe.' });

    const cle = cleTentative(req, email);
    if (bloque(cle)) {
        return res.status(429).json({ success: false, code: 'TROP_DE_TENTATIVES', message: 'Trop de tentatives. Réessayez dans 15 minutes.' });
    }
    const user = C.users.findOne((u) => String(u.email || '').trim().toLowerCase() === email);
    // Messages distincts demandés par la direction de projet : compte inexistant /
    // mot de passe incorrect. Les tentatives restent limitées (5 / 15 min).
    if (!user) {
        noterEchec(cle);
        journaliser(req, 'connexion.echec', { details: { email, motif: 'compte_inexistant' } });
        return res.status(401).json({ success: false, code: 'COMPTE_INEXISTANT', message: 'Aucun compte ne correspond à cette adresse e-mail. Vérifiez-la ou créez une demande d\'accès.' });
    }
    if (!verifier(password, user.password)) {
        noterEchec(cle);
        journaliser(req, 'connexion.echec', { cible: user.id, details: { email, motif: 'mot_de_passe' } });
        return res.status(401).json({ success: false, code: 'IDENTIFIANTS_INCORRECTS', message: 'Mot de passe incorrect.' });
    }
    echecs.delete(cle);
    const statut = user.status || STATUTS.ACTIF;
    if (statut !== STATUTS.ACTIF) {
        journaliser(req, 'connexion.refusee', { acteur: user, cible: user.id, details: { statut } });
        return res.status(403).json({ success: false, code: 'COMPTE_' + statut.toUpperCase(), message: MESSAGES_STATUT[statut] });
    }
    const maj = C.users.update(user.id, { lastLogin: new Date().toISOString(), loginCount: (user.loginCount || 0) + 1 });
    journaliser(req, 'connexion.reussie', { acteur: user, cible: user.id });
    noterActivite(user.id, 'login', { email: user.email });
    res.json({ success: true, token: signerJeton(maj), user: C.presenter(maj), redirect: ACCUEIL_PAR_ROLE[maj.role] || '/', message: 'Connexion réussie' });
});

// POST /api/auth/logout — révoque toutes les sessions ouvertes du compte.
router.post('/auth/logout', authenticate, (req, res) => {
    C.users.update(req.user.id, (u) => ({ tokenVersion: (u.tokenVersion || 0) + 1 }));
    journaliser(req, 'deconnexion', { cible: req.user.id });
    res.json({ success: true });
});

// ---------------------------------------------------------------------------
// Mot de passe oublié / réinitialisation
// ---------------------------------------------------------------------------
const MESSAGE_OUBLI = 'Si un compte actif correspond à cette adresse, un e-mail de réinitialisation a été envoyé.';

router.post('/auth/forgot-password', async (req, res) => {
    const email = C.normaliserEmail((req.body || {}).email);
    const user = email ? C.users.findOne((u) => String(u.email || '').toLowerCase() === email) : null;
    if (!user || (user.status || STATUTS.ACTIF) !== STATUTS.ACTIF) return res.json({ success: true, message: MESSAGE_OUBLI });

    const jeton = C.creerJetonReinitialisation(user.id);
    const lien = `${APP_URL}/reinitialiser-mot-de-passe?token=${jeton}`;
    journaliser(req, 'motdepasse.demande', { acteur: user, cible: user.id });
    if (!smtpConfigure()) {
        if (!IS_PROD) console.log(`[DEV] SMTP non configuré. Lien de réinitialisation pour ${email} : ${lien}`);
        return res.json({ success: true, message: MESSAGE_OUBLI });
    }
    try {
        await envoyer({
            to: user.email,
            subject: 'Octogo AI — réinitialisation de votre mot de passe',
            text: `Bonjour ${user.prenom || user.name},\n\nPour choisir un nouveau mot de passe, ouvrez ce lien (valable 1 heure) :\n${lien}\n\nSi vous n'êtes pas à l'origine de cette demande, ignorez ce message.`,
        });
    } catch (e) {
        console.error('❌ Envoi e-mail de réinitialisation :', e.message);
    }
    res.json({ success: true, message: MESSAGE_OUBLI });
});

router.post('/auth/reset-password', (req, res) => {
    const { token, password } = req.body || {};
    const err = controlerPolitique(password);
    if (err) return res.status(400).json({ success: false, message: err });
    const user = C.consommerJetonReinitialisation(token);
    if (!user) return res.status(400).json({ success: false, message: 'Lien invalide ou expiré. Refaites une demande.' });
    C.users.update(user.id, (u) => ({ password: hacher(password), tokenVersion: (u.tokenVersion || 0) + 1 }));
    journaliser(req, 'motdepasse.reinitialise', { acteur: user, cible: user.id });
    res.json({ success: true, message: 'Mot de passe modifié. Vous pouvez vous connecter.' });
});

// ---------------------------------------------------------------------------
// Profil de l'utilisateur connecté
// ---------------------------------------------------------------------------
router.get('/users/me', authenticate, (req, res) => {
    res.json({ success: true, user: C.presenter(req.compte), redirect: ACCUEIL_PAR_ROLE[req.compte.role] });
});

router.put('/users/me', authenticate, (req, res) => {
    const b = req.body || {};
    const u = req.compte;
    const modifs = {};
    if (b.prenom !== undefined) modifs.prenom = C.txt(b.prenom, 80);
    if (b.nom !== undefined) modifs.nom = C.txt(b.nom, 80);
    if (modifs.prenom !== undefined || modifs.nom !== undefined) {
        const prenom = modifs.prenom ?? u.prenom ?? '';
        const nom = modifs.nom ?? u.nom ?? '';
        if (!prenom || !nom) return res.status(400).json({ success: false, message: 'Le prénom et le nom sont obligatoires.' });
        modifs.name = `${prenom} ${nom}`.trim();
    } else if (b.name) {
        modifs.name = C.txt(b.name, 160); // comptes existants (site vitrine)
    }
    // Champs historiques du site vitrine, conservés.
    for (const k of ['phone', 'company', 'matriculeFiscale']) if (b[k] !== undefined) modifs[k] = C.txt(b[k], 120);
    if (u.role === ROLES.COLLABORATEUR || u.role === ROLES.FORMATEUR) {
        modifs.profil = { ...(u.profil || {}), ...C.profilDepuis(u.role, { ...(u.profil || {}), ...b }) };
    }
    if (modifs.name) modifs.avatar = `https://ui-avatars.com/api/?name=${encodeURIComponent(modifs.name)}&background=1B3A6B&color=fff`;
    const maj = C.users.update(u.id, modifs);
    journaliser(req, 'profil.modifie', { cible: u.id, details: { champs: Object.keys(modifs) } });
    res.json({ success: true, message: 'Profil mis à jour', user: C.presenter(maj) });
});

router.put('/users/me/password', authenticate, (req, res) => {
    const { currentPassword, newPassword } = req.body || {};
    if (!currentPassword || !newPassword) return res.status(400).json({ success: false, message: 'Mots de passe requis.' });
    if (!verifier(currentPassword, req.compte.password)) {
        return res.status(401).json({ success: false, message: 'Mot de passe actuel incorrect.' });
    }
    const err = controlerPolitique(newPassword);
    if (err) return res.status(400).json({ success: false, message: err });
    const maj = C.users.update(req.compte.id, (u) => ({ password: hacher(newPassword), tokenVersion: (u.tokenVersion || 0) + 1 }));
    journaliser(req, 'motdepasse.change', { cible: req.compte.id });
    // Nouveau jeton : les autres sessions sont révoquées, celle-ci continue.
    res.json({ success: true, message: 'Mot de passe changé', token: signerJeton(maj) });
});

module.exports = router;
