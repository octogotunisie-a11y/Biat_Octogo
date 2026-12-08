// backend/config.js
// -----------------------------------------------------------------------------
// Configuration centralisée, lue depuis les variables d'environnement (.env).
// Voir .env.example pour la liste des variables.
// -----------------------------------------------------------------------------
require('dotenv').config();

const NODE_ENV = process.env.NODE_ENV || 'development';
const IS_PROD = NODE_ENV === 'production';

// Ancienne valeur écrite en dur dans le code. Tolérée uniquement en développement
// pour ne pas invalider les sessions existantes ; interdite en production.
const LEGACY_DEV_SECRET = 'neuro_science_secret_key_2024';

let JWT_SECRET = process.env.JWT_SECRET;
if (!JWT_SECRET) {
    if (IS_PROD) {
        throw new Error('JWT_SECRET doit être défini en production (voir .env.example).');
    }
    console.warn('⚠ JWT_SECRET non défini : secret de développement utilisé. À définir dans backend/.env.');
    JWT_SECRET = LEGACY_DEV_SECRET;
}

module.exports = {
    NODE_ENV,
    IS_PROD,
    PORT: Number(process.env.PORT) || 5000,
    JWT_SECRET,
    JWT_EXPIRES_IN: process.env.JWT_EXPIRES_IN || '8h',
    // Adresse publique du frontend, utilisée dans les liens envoyés par e-mail.
    APP_URL: (process.env.APP_URL || 'http://localhost:5173').replace(/\/$/, ''),
    // Activation automatique des comptes collaborateurs à l'inscription.
    // Les formateurs passent toujours par une validation administrateur.
    // Toute inscription publique attend la validation d'un administrateur, sauf si
    // AUTO_ACTIVER_COLLABORATEURS=true (collaborateurs d'un domaine autorisé).
    AUTO_ACTIVER_COLLABORATEURS: process.env.AUTO_ACTIVER_COLLABORATEURS === 'true',
    // Domaines d'e-mail professionnels acceptés pour l'activation automatique
    // (ex. "biat.com.tn,octogo.tn"). Vide = aucun filtrage par domaine.
    // Phase 1 : l'IA est désactivée. Aucun appel à un fournisseur externe n'est
    // possible et aucune clé ne peut être saisie tant que IA_ACTIVEE n'est pas
    // explicitement passé à true (phase 2, après accord de la DSI).
    IA_ACTIVEE: String(process.env.IA_ACTIVEE || 'false').toLowerCase() === 'true',
    DOMAINES_PROFESSIONNELS: (process.env.DOMAINES_PROFESSIONNELS || '')
        .split(',').map((d) => d.trim().toLowerCase()).filter(Boolean),
};
