// backend/security/audit.js — journal d'audit des actions importantes.
// Ne jamais y écrire de mot de passe, de jeton ni de clé API.
const { collection, nouvelId } = require('../store');

const audit = collection('audit_logs');
const MAX_ENTREES = 20000;
const CHAMPS_INTERDITS = /pass|token|secret|cle|key/i;

function nettoyer(details) {
    const propre = {};
    for (const [k, v] of Object.entries(details || {})) {
        if (CHAMPS_INTERDITS.test(k)) continue;
        propre[k] = v;
    }
    return propre;
}

// Module déduit du préfixe de l'action (« quiz.envoi » → quiz) si non précisé.
// resultat : « succes » par défaut, « echec » pour une tentative refusée.
function journaliser(req, action, { cible = null, details = {}, acteur = null, module = null, resultat = 'succes' } = {}) {
    try {
        const liste = audit.all();
        liste.push({
            id: nouvelId(),
            date: new Date().toISOString(),
            action,
            module: module || (details && details.module) || String(action).split('.')[0],
            resultat,
            acteurId: acteur ? acteur.id : (req && req.user ? req.user.id : null),
            acteurRole: acteur ? acteur.role : (req && req.user ? req.user.role : null),
            cible,
            details: nettoyer(details),
            ip: req ? (req.ip || null) : null,
        });
        if (liste.length > MAX_ENTREES) liste.splice(0, liste.length - MAX_ENTREES);
        audit.replaceAll(liste);
    } catch (e) {
        console.error('❌ Journal d\'audit :', e.message);
    }
}

module.exports = { journaliser, audit };
