// backend/middleware/auth.js — authentification et contrôle des rôles côté serveur.
// Le rôle et le statut sont relus dans les données à chaque requête : un compte
// suspendu ou dont le rôle a changé perd ses droits immédiatement, quel que soit
// le contenu de son jeton.
const jwt = require('jsonwebtoken');
const { JWT_SECRET, JWT_EXPIRES_IN } = require('../config');
const { collection } = require('../store');
const { STATUTS, MESSAGES_STATUT } = require('../security/roles');

const users = collection('users');

function signerJeton(user) {
    return jwt.sign(
        { id: user.id, email: user.email, role: user.role, name: user.name, tv: user.tokenVersion || 0 },
        JWT_SECRET,
        { expiresIn: JWT_EXPIRES_IN }
    );
}

function authenticate(req, res, next) {
    const h = req.headers.authorization || '';
    if (!h.startsWith('Bearer ')) {
        return res.status(401).json({ success: false, code: 'NON_AUTHENTIFIE', message: 'Connexion requise.' });
    }
    let charge;
    try {
        charge = jwt.verify(h.slice(7), JWT_SECRET);
    } catch {
        return res.status(401).json({ success: false, code: 'JETON_INVALIDE', message: 'Session expirée, reconnectez-vous.' });
    }
    const user = users.findById(charge.id);
    if (!user || (user.tokenVersion || 0) !== (charge.tv || 0)) {
        return res.status(401).json({ success: false, code: 'JETON_REVOQUE', message: 'Session expirée, reconnectez-vous.' });
    }
    const statut = user.status || STATUTS.ACTIF;
    if (statut !== STATUTS.ACTIF) {
        return res.status(403).json({ success: false, code: 'COMPTE_' + statut.toUpperCase(), message: MESSAGES_STATUT[statut] || 'Compte inactif.' });
    }
    req.user = { id: user.id, email: user.email, role: user.role, name: user.name };
    req.compte = user;
    next();
}

// Usage : router.get('/x', authenticate, requireRole('admin'), handler)
const requireRole = (...roles) => (req, res, next) => {
    if (!req.user) return res.status(401).json({ success: false, code: 'NON_AUTHENTIFIE', message: 'Connexion requise.' });
    if (!roles.includes(req.user.role)) {
        return res.status(403).json({ success: false, code: 'ACCES_REFUSE', message: 'Accès non autorisé pour votre rôle.' });
    }
    next();
};

module.exports = { authenticate, requireRole, signerJeton };
