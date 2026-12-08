// backend/services/notifications.js
// -----------------------------------------------------------------------------
// Notifications internes, stockées dans la collection « notifications ».
// Une notification vise soit un utilisateur (destinataireId), soit un rôle
// (cibleRole : admin, formateur, collaborateur, ou « all »). L'état « lu » est
// propre à chaque utilisateur (luPar), il n'est plus global.
// -----------------------------------------------------------------------------
const { collection } = require('../store');

const notifications = collection('notifications');
const CIBLES = ['all', 'admin', 'formateur', 'collaborateur'];

// Compatibilité avec les anciennes notifications (targetRole, targetUserId, read).
function normaliser(n) {
    return {
        ...n,
        destinataireId: n.destinataireId ?? n.targetUserId ?? null,
        cibleRole: n.cibleRole ?? n.targetRole ?? null,
        luPar: Array.isArray(n.luPar) ? n.luPar : [],
    };
}

function concerne(n, user) {
    const x = normaliser(n);
    if (x.destinataireId != null) return String(x.destinataireId) === String(user.id);
    if (!x.cibleRole) return false;
    return x.cibleRole === 'all' || x.cibleRole === user.role;
}

function presenter(n, user) {
    const x = normaliser(n);
    return {
        id: x.id, titre: x.titre, message: x.message, type: x.type || 'info',
        lien: x.lien || null, createdAt: x.createdAt, createdBy: x.createdBy || null,
        cibleRole: x.cibleRole, destinataireId: x.destinataireId,
        read: x.luPar.some((u) => String(u) === String(user.id)) || (x.read === true && x.luPar.length === 0 && x.destinataireId != null),
    };
}

function mesNotifications(user) {
    return notifications.all()
        .filter((n) => concerne(n, user))
        .map((n) => presenter(n, user))
        .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
}

function creer({ titre, message, type = 'info', lien = null, destinataireId = null, cibleRole = null, createdBy = null }) {
    return notifications.insert({ titre, message, type, lien, destinataireId, cibleRole, createdBy, luPar: [] });
}

const notifierUtilisateur = (userId, titre, message, opts = {}) => creer({ ...opts, titre, message, destinataireId: userId });
const notifierAdmins = (titre, message, opts = {}) => creer({ ...opts, titre, message, cibleRole: 'admin' });

function marquerLue(id, user) {
    const n = notifications.findById(id);
    if (!n || !concerne(n, user)) return false;
    const luPar = normaliser(n).luPar;
    if (!luPar.some((u) => String(u) === String(user.id))) notifications.update(n.id, { luPar: [...luPar, user.id] });
    return true;
}

function toutMarquerLu(user) {
    notifications.all().filter((n) => concerne(n, user)).forEach((n) => {
        const luPar = normaliser(n).luPar;
        if (!luPar.some((u) => String(u) === String(user.id))) notifications.update(n.id, { luPar: [...luPar, user.id] });
    });
}

module.exports = { notifications, CIBLES, concerne, mesNotifications, creer, notifierUtilisateur, notifierAdmins, marquerLue, toutMarquerLu };
