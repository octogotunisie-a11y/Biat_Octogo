// backend/services/comptes.js — règles métier des comptes (validation, création,
// présentation). Partagé par l'inscription publique et la gestion administrateur.
const crypto = require('crypto');
const { collection } = require('../store');
const { hacher, controlerPolitique } = require('../security/password');
const { ROLES, STATUTS, ROLES_VALIDES } = require('../security/roles');
const { AUTO_ACTIVER_COLLABORATEURS, DOMAINES_PROFESSIONNELS } = require('../config');

const users = collection('users');
const resets = collection('password_resets');

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const txt = (v, max = 200) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const liste = (v) => (Array.isArray(v) ? v : String(v || '').split(','))
    .map((x) => txt(String(x), 80)).filter(Boolean).slice(0, 30);

const normaliserEmail = (e) => txt(e, 254).toLowerCase();
const emailExiste = (email, saufId = null) =>
    users.all().some((u) => String(u.email || '').trim().toLowerCase() === email && String(u.id) !== String(saufId));

// Champs de profil propres à chaque rôle.
function profilDepuis(role, b = {}) {
    if (role === ROLES.COLLABORATEUR) {
        return {
            societe: txt(b.societe, 120),
            departement: txt(b.departement, 120),
            fonction: txt(b.fonction, 120),
            matricule: txt(b.matricule, 40),
            telephone: txt(b.telephone, 30),
        };
    }
    if (role === ROLES.FORMATEUR) {
        return {
            specialite: txt(b.specialite, 120),
            domainesExpertise: liste(b.domainesExpertise),
            experience: txt(b.experience, 2000),
            presentation: txt(b.presentation, 4000),
            competences: liste(b.competences),
            telephone: txt(b.telephone, 30),
        };
    }
    return {};
}

// Renvoie la liste des erreurs de saisie (tableau vide si tout est valide).
// inscription : true pour l'inscription publique (champs de profil facultatifs,
// confirmation du mot de passe contrôlée côté serveur).
function validerSaisie(role, b, { motDePasseRequis = true, inscription = false } = {}) {
    const erreurs = [];
    if (!ROLES_VALIDES.includes(role)) erreurs.push('Rôle invalide.');
    if (!txt(b.prenom)) erreurs.push('Le prénom est obligatoire.');
    if (!txt(b.nom)) erreurs.push('Le nom est obligatoire.');
    const email = normaliserEmail(b.email);
    if (!EMAIL_RE.test(email)) erreurs.push('Adresse e-mail invalide.');
    if (motDePasseRequis || b.password) {
        const err = controlerPolitique(b.password);
        if (err) erreurs.push(err);
        if (inscription && b.confirmation !== undefined && b.confirmation !== b.password) erreurs.push('Les deux mots de passe ne correspondent pas.');
    }
    if (b.telephone && !/^[+0-9 ().-]{6,30}$/.test(String(b.telephone))) erreurs.push('Numéro de téléphone invalide.');
    if (inscription) return erreurs;
    if (role === ROLES.COLLABORATEUR) {
        if (!txt(b.departement)) erreurs.push('Le département ou service est obligatoire.');
        if (!txt(b.fonction)) erreurs.push('La fonction est obligatoire.');
    }
    if (role === ROLES.FORMATEUR) {
        if (!txt(b.specialite)) erreurs.push('La spécialité est obligatoire.');
        if (liste(b.domainesExpertise).length === 0) erreurs.push('Indiquez au moins un domaine d\'expertise.');
    }
    return erreurs;
}

const domaineProfessionnel = (email) =>
    DOMAINES_PROFESSIONNELS.length === 0 || DOMAINES_PROFESSIONNELS.includes(email.split('@')[1]);

// Statut initial d'un compte créé par l'inscription publique.
function statutInscription(role, email) {
    if (role === ROLES.COLLABORATEUR && AUTO_ACTIVER_COLLABORATEURS && domaineProfessionnel(email)) return STATUTS.ACTIF;
    return STATUTS.EN_ATTENTE;
}

function creerCompte(role, b, statut) {
    const prenom = txt(b.prenom, 80);
    const nom = txt(b.nom, 80);
    const name = `${prenom} ${nom}`.trim();
    return users.insert({
        prenom, nom, name,
        email: normaliserEmail(b.email),
        password: b.password ? hacher(b.password) : null,
        role,
        status: statut,
        tokenVersion: 0,
        profil: profilDepuis(role, b),
        avatar: null, // pas de service d'avatars externe : il recevrait le nom du collaborateur
        lastLogin: null,
        loginCount: 0,
    });
}

// Ce qui peut sortir vers le frontend : jamais le hash ni la version de jeton.
function presenter(u) {
    if (!u) return null;
    const { password, tokenVersion, ...reste } = u;
    return { ...reste, status: u.status || STATUTS.ACTIF, profil: u.profil || {} };
}

// Lien de réinitialisation à usage unique, valable 1 heure. Seul le hash est stocké.
function creerJetonReinitialisation(userId) {
    const jeton = crypto.randomBytes(32).toString('hex');
    const hash = crypto.createHash('sha256').update(jeton).digest('hex');
    const encours = resets.all().filter((r) => !(String(r.userId) === String(userId) && !r.utilise));
    resets.replaceAll(encours);
    resets.insert({ userId, hash, expireLe: new Date(Date.now() + 3600 * 1000).toISOString(), utilise: false });
    return jeton;
}

function consommerJetonReinitialisation(jeton) {
    const hash = crypto.createHash('sha256').update(String(jeton || '')).digest('hex');
    const r = resets.findOne((x) => x.hash === hash && !x.utilise);
    if (!r || new Date(r.expireLe) < new Date()) return null;
    resets.update(r.id, { utilise: true });
    return users.findById(r.userId);
}

module.exports = {
    users, normaliserEmail, emailExiste, profilDepuis, validerSaisie, statutInscription,
    creerCompte, presenter, creerJetonReinitialisation, consommerJetonReinitialisation, txt,
};
