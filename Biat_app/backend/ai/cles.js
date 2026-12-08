// backend/ai/cles.js — chiffrement des clés API des fournisseurs (AES-256-GCM).
// La clé maître vient de la variable d'environnement AI_KEYS_MASTER_KEY : elle
// n'est jamais stockée avec les données. Sans elle, aucune clé ne peut être
// enregistrée ni déchiffrée.
const crypto = require('crypto');
const { AIError } = require('./erreurs');

let cleDerivee = null;
function cleMaitre() {
    const brute = process.env.AI_KEYS_MASTER_KEY;
    if (!brute || brute.length < 32) {
        throw new AIError('CLE_MAITRE_ABSENTE',
            'AI_KEYS_MASTER_KEY doit être définie dans backend/.env (32 caractères minimum) pour enregistrer des clés API.',
            { status: 500 });
    }
    if (!cleDerivee) cleDerivee = crypto.scryptSync(brute, 'octogo-ai-cles-api', 32);
    return cleDerivee;
}

const cleMaitreConfiguree = () => {
    try { cleMaitre(); return true; } catch { return false; }
};

function chiffrer(texte) {
    const iv = crypto.randomBytes(12);
    const c = crypto.createCipheriv('aes-256-gcm', cleMaitre(), iv);
    const donnees = Buffer.concat([c.update(String(texte), 'utf8'), c.final()]);
    return ['v1', iv.toString('base64'), c.getAuthTag().toString('base64'), donnees.toString('base64')].join(':');
}

function dechiffrer(paquet) {
    const [v, iv, tag, donnees] = String(paquet || '').split(':');
    if (v !== 'v1') throw new AIError('CLE_ILLISIBLE', 'Clé API enregistrée illisible : saisissez-la à nouveau.', { status: 500 });
    try {
        const d = crypto.createDecipheriv('aes-256-gcm', cleMaitre(), Buffer.from(iv, 'base64'));
        d.setAuthTag(Buffer.from(tag, 'base64'));
        return Buffer.concat([d.update(Buffer.from(donnees, 'base64')), d.final()]).toString('utf8');
    } catch (e) {
        if (e instanceof AIError) throw e;
        throw new AIError('CLE_ILLISIBLE', 'Clé API impossible à déchiffrer (AI_KEYS_MASTER_KEY a-t-elle changé ?). Saisissez-la à nouveau.', { status: 500 });
    }
}

// Ce que l'interface peut afficher : les 4 derniers caractères seulement.
const indice = (cle) => (cle && cle.length > 8 ? `…${cle.slice(-4)}` : '…');

module.exports = { chiffrer, dechiffrer, indice, cleMaitreConfiguree };
