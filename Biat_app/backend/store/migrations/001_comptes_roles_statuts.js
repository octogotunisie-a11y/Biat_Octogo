// Migration 001 — comptes, rôles et statuts.
// - Ajoute le statut "actif" et la version de jeton aux comptes existants.
// - Hache en bcrypt les mots de passe encore stockés en clair.
// - Réécrit la sauvegarde .bak pour qu'aucun mot de passe en clair n'y reste.
// Aucun compte n'est supprimé, aucun rôle existant n'est modifié.
const { collection } = require('../index');
const { hacher, estHache } = require('../../security/password');

module.exports.up = () => {
    const users = collection('users');
    let haches = 0;
    let completes = 0;
    const liste = users.all().map((u) => {
        const n = { ...u };
        if (!n.status) { n.status = 'actif'; completes++; }
        if (typeof n.tokenVersion !== 'number') n.tokenVersion = 0;
        if (typeof n.email === 'string') n.email = n.email.trim().toLowerCase();
        if (n.password && !estHache(n.password)) { n.password = hacher(n.password); haches++; }
        return n;
    });
    users.replaceAll(liste);
    users.replaceAll(liste); // la seconde écriture remplace aussi le .bak
    return { comptes: liste.length, motsDePasseHaches: haches, statutsAjoutes: completes };
};
