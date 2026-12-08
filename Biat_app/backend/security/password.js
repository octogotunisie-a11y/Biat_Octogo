// backend/security/password.js — hachage et politique des mots de passe.
const bcrypt = require('bcryptjs');

const COUT = 12;

const estHache = (valeur) => typeof valeur === 'string' && /^\$2[aby]\$\d{2}\$/.test(valeur);

const hacher = (motDePasse) => bcrypt.hashSync(String(motDePasse), COUT);

const verifier = (motDePasse, hash) => {
    if (!estHache(hash)) return false; // aucun mot de passe en clair n'est accepté
    return bcrypt.compareSync(String(motDePasse), hash);
};

// Renvoie un message d'erreur, ou null si le mot de passe est conforme.
function controlerPolitique(motDePasse) {
    const mdp = String(motDePasse || '');
    if (mdp.length < 10) return 'Le mot de passe doit contenir au moins 10 caractères.';
    if (!/[a-z]/.test(mdp) || !/[A-Z]/.test(mdp) || !/\d/.test(mdp)) {
        return 'Le mot de passe doit contenir une minuscule, une majuscule et un chiffre.';
    }
    return null;
}

module.exports = { hacher, verifier, estHache, controlerPolitique };
