// backend/routes/notificationsRoutes.js
const express = require('express');
const path = require('path');
const fs = require('fs');
const jwt = require('jsonwebtoken');

const router = express.Router();
const { JWT_SECRET } = require('../config');
const { DATA_DIR } = require('../store'); // DATA_DIR configurable (tests, déploiement)
const FILE = path.join(DATA_DIR, 'notifications.json');

if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
if (!fs.existsSync(FILE)) fs.writeFileSync(FILE, JSON.stringify([]));

const readJSON = () => {
    try {
        if (!fs.existsSync(FILE)) return [];
        const d = fs.readFileSync(FILE, 'utf8');
        return d.trim() ? JSON.parse(d) : [];
    } catch { return []; }
};
const writeJSON = (data) => fs.writeFileSync(FILE, JSON.stringify(data, null, 2));

const auth = (req, res, next) => {
    try {
        const h = req.headers.authorization;
        if (!h || !h.startsWith('Bearer ')) return res.status(401).json({ success: false, message: 'Token manquant' });
        req.user = jwt.verify(h.split(' ')[1], JWT_SECRET);
        next();
    } catch { return res.status(401).json({ success: false, message: 'Token invalide' }); }
};

// GET notifications (admin: toutes, client: les siennes)
router.get('/', auth, (req, res) => {
    const list = readJSON();
    const mine = req.user.role === 'admin'
        ? list
        : list.filter(n => n.userId === req.user.id || n.targetRole === 'client' || n.targetRole === 'all');
    mine.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    res.json({ success: true, notifications: mine, total: mine.length });
});

// GET count non lues
router.get('/unread-count', auth, (req, res) => {
    const list = readJSON();
    const mine = req.user.role === 'admin'
        ? list
        : list.filter(n => n.userId === req.user.id || n.targetRole === 'client' || n.targetRole === 'all');
    const count = mine.filter(n => !n.read).length;
    res.json({ success: true, unreadCount: count });
});

// POST créer notification (admin)
router.post('/', auth, (req, res) => {
    try {
        const { titre, message, targetRole, targetUserId, type } = req.body;
        if (!titre || !message) return res.status(400).json({ success: false, message: 'Titre et message requis' });

        const list = readJSON();
        const notif = {
            id: Date.now(),
            titre,
            message,
            type: type || 'info',
            targetRole: targetRole || 'all',
            targetUserId: targetUserId || null,
            userId: req.user.id,
            createdBy: req.user.name,
            read: false,
            createdAt: new Date().toISOString(),
        };
        list.push(notif);
        writeJSON(list);
        res.status(201).json({ success: true, notification: notif });
    } catch (e) {
        res.status(500).json({ success: false, message: e.message });
    }
});

// PUT mark as read
router.put('/:id/read', auth, (req, res) => {
    const list = readJSON();
    const idx = list.findIndex(n => n.id === parseInt(req.params.id));
    if (idx === -1) return res.status(404).json({ success: false, message: 'Introuvable' });
    list[idx].read = true;
    writeJSON(list);
    res.json({ success: true });
});

// PUT mark all as read
router.put('/read-all', auth, (req, res) => {
    const list = readJSON();
    list.forEach(n => {
        if (req.user.role === 'admin' || n.userId === req.user.id || n.targetRole === 'client' || n.targetRole === 'all') {
            n.read = true;
        }
    });
    writeJSON(list);
    res.json({ success: true });
});

// DELETE
router.delete('/:id', auth, (req, res) => {
    if (req.user.role !== 'admin') return res.status(403).json({ success: false, message: 'Non autorisé' });
    const list = readJSON();
    const idx = list.findIndex(n => n.id === parseInt(req.params.id));
    if (idx === -1) return res.status(404).json({ success: false, message: 'Introuvable' });
    list.splice(idx, 1);
    writeJSON(list);
    res.json({ success: true });
});

module.exports = router;