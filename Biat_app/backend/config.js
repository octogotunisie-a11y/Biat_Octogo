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
};
