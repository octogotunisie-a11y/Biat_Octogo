// backend/Routes/notificationsRoutes.js
// Monté sur /api/notifications derrière authenticate (server.js) : req.user est
// relu depuis les données (rôle et statut à jour).
// Chaque utilisateur ne voit que ses notifications (personnelles ou adressées à
// son rôle). Seul un administrateur peut en envoyer ou en supprimer.
const express = require('express');
const N = require('../services/notifications');
const { requireRole } = require('../middleware/auth');
const { journaliser } = require('../security/audit');
const { collection } = require('../store');

const router = express.Router();
const users = collection('users');

router.get('/', (req, res) => {
    const liste = N.mesNotifications(req.user);
    res.json({ success: true, notifications: liste, total: liste.length });
});

router.get('/unread-count', (req, res) => {
    res.json({ success: true, unreadCount: N.mesNotifications(req.user).filter((n) => !n.read).length });
});

// Historique des envois (administrateur) : toutes les notifications émises.
router.get('/envoyees', requireRole('admin'), (req, res) => {
    // Noms lisibles : destinataire d'une notification personnelle et auteur
    // (certains services enregistrent l'identifiant de l'auteur, d'autres son nom).
    const nomDe = (id) => { const u = id != null ? users.findById(id) : null; return u ? (u.name || u.email) : null; };
    const liste = N.notifications.all()
        .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
        .map((n) => ({
            ...n,
            destinataireNom: n.destinataireId ? (nomDe(n.destinataireId) || 'Compte supprimé') : null,
            auteurNom: n.createdBy == null ? null : (nomDe(n.createdBy) || (/^\d+$/.test(String(n.createdBy)) ? 'Système' : String(n.createdBy))),
        }));
    res.json({ success: true, notifications: liste });
});

router.post('/', requireRole('admin'), (req, res) => {
    const { titre, message, type, lien } = req.body || {};
    const cibleRole = req.body.cibleRole || req.body.targetRole || null;
    const destinataireId = req.body.destinataireId || req.body.targetUserId || null;
    if (!titre || !String(titre).trim() || !message || !String(message).trim()) {
        return res.status(400).json({ success: false, message: 'Le titre et le message sont obligatoires.' });
    }
    if (destinataireId) {
        if (!users.findById(destinataireId)) return res.status(404).json({ success: false, message: 'Destinataire introuvable.' });
    } else if (!N.CIBLES.includes(cibleRole || 'all')) {
        return res.status(400).json({ success: false, message: `Cible invalide (${N.CIBLES.join(', ')}).` });
    }
    const n = N.creer({
        titre: String(titre).trim().slice(0, 200), message: String(message).trim().slice(0, 2000),
        type: ['info', 'success', 'warning', 'alert'].includes(type) ? type : 'info',
        lien: typeof lien === 'string' && lien.startsWith('/') ? lien : null,
        destinataireId: destinataireId || null, cibleRole: destinataireId ? null : (cibleRole || 'all'),
        createdBy: req.user.name,
    });
    journaliser(req, 'notification.envoi', { cible: n.id, details: { cibleRole: n.cibleRole, destinataireId: n.destinataireId } });
    res.status(201).json({ success: true, notification: n });
});

router.put('/read-all', (req, res) => {
    N.toutMarquerLu(req.user);
    res.json({ success: true });
});

router.put('/:id/read', (req, res) => {
    if (!N.marquerLue(req.params.id, req.user)) return res.status(404).json({ success: false, message: 'Notification introuvable.' });
    res.json({ success: true });
});

router.delete('/:id', requireRole('admin'), (req, res) => {
    const n = N.notifications.findById(req.params.id);
    if (!n) return res.status(404).json({ success: false, message: 'Notification introuvable.' });
    N.notifications.remove(n.id);
    journaliser(req, 'notification.suppression', { cible: n.id });
    res.json({ success: true });
});

module.exports = router;
