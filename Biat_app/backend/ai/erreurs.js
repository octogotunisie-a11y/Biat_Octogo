// backend/ai/erreurs.js — erreurs normalisées du moteur IA.
// Les messages sont destinés à l'utilisateur ; ils ne contiennent jamais de clé.
class AIError extends Error {
    constructor(code, message, { status = 502, reessayable = false } = {}) {
        super(message);
        this.code = code;
        this.status = status;
        this.reessayable = reessayable; // vrai : le modèle de secours peut être tenté
    }
}

// Convertit un statut HTTP de fournisseur en erreur normalisée.
function depuisStatut(status, detail = '') {
    const d = String(detail || '').slice(0, 300);
    if (status === 401 || status === 403) return new AIError('CLE_INVALIDE', 'Clé API refusée par le fournisseur.', { status: 502 });
    if (status === 404) return new AIError('MODELE_INTROUVABLE', `Modèle ou adresse introuvable chez le fournisseur. ${d}`.trim(), { status: 502 });
    if (status === 429) return new AIError('LIMITE_FOURNISSEUR', 'Limite de débit ou de crédit atteinte chez le fournisseur.', { status: 503, reessayable: true });
    if (status >= 500) return new AIError('FOURNISSEUR_INDISPONIBLE', 'Le fournisseur IA est momentanément indisponible.', { status: 503, reessayable: true });
    return new AIError('REQUETE_REFUSEE', `Requête refusée par le fournisseur (${status}). ${d}`.trim(), { status: 502 });
}

module.exports = { AIError, depuisStatut };
