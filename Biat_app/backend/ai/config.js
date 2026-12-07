// backend/ai/config.js — configuration IA stockée dans les données JSON :
// fournisseurs (clé chiffrée), modèles, modèle par défaut, modèle par
// fonctionnalité, quotas. Modifiable depuis Paramètres IA, sans toucher au code.
const { collection } = require('../store');

const fournisseurs = collection('ai_providers');
const modeles = collection('ai_models');
const reglages = collection('ai_settings');

const REGLAGES_DEFAUT = {
    modeleDefautId: null,
    routes: {}, // { [tache]: { principalId, secoursId } }
    quotas: {
        requetesParMois: null,
        coutParMois: null,
        requetesParUtilisateurParJour: null,
        seuilAlerte: 80, // % du quota mensuel déclenchant une alerte
    },
    devise: 'USD',
    maxTokensDefaut: 4000,
};

function lireReglages() {
    const r = reglages.findOne(() => true);
    if (!r) return { ...REGLAGES_DEFAUT, quotas: { ...REGLAGES_DEFAUT.quotas } };
    return { ...REGLAGES_DEFAUT, ...r, quotas: { ...REGLAGES_DEFAUT.quotas, ...(r.quotas || {}) }, routes: r.routes || {} };
}

function ecrireReglages(modifs) {
    const r = reglages.findOne(() => true);
    if (!r) return reglages.insert({ ...REGLAGES_DEFAUT, ...modifs });
    return reglages.update(r.id, modifs);
}

// Fournisseur tel qu'il peut être montré à l'interface : jamais la clé.
function presenterFournisseur(f) {
    if (!f) return null;
    const { cleChiffree, ...reste } = f;
    return { ...reste, cleEnregistree: Boolean(cleChiffree) };
}

module.exports = { fournisseurs, modeles, lireReglages, ecrireReglages, presenterFournisseur, REGLAGES_DEFAUT };
