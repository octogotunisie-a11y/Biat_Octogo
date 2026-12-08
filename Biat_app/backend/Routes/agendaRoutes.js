// backend/routes/agendaRoutes.js
const express = require('express');
const path = require('path');
const fs = require('fs');
const jwt = require('jsonwebtoken');

const router = express.Router();
const { JWT_SECRET } = require('../config');
const { DATA_DIR } = require('../store'); // DATA_DIR configurable (tests, déploiement)
const FILE = path.join(DATA_DIR, 'agenda.json');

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

router.get('/', auth, (req, res) => {
    const list = readJSON();
    const mine = req.user.role === 'admin' ? list : list.filter(e => e.userId === req.user.id || e.visibleToClients);
    res.json({ success: true, events: mine, total: mine.length });
});

router.post('/', auth, (req, res) => {
    try {
        const { titre, date, heureDebut, heureFin, lieu, type, description, formationId, visibleToClients } = req.body;
        if (!titre || !date) return res.status(400).json({ success: false, message: 'Titre et date requis' });

        const list = readJSON();

        // Détection conflit (même date + même salle)
        const conflit = list.find(e =>
            e.date === date &&
            e.lieu === lieu &&
            lieu &&
            ((e.heureDebut < (heureFin || '23:59') && (e.heureFin || '23:59') > (heureDebut || '00:00')))
        );

        const event = {
            id: Date.now(),
            titre, date,
            heureDebut: heureDebut || '09:00',
            heureFin: heureFin || '17:00',
            lieu: lieu || '',
            type: type || 'formation',
            description: description || '',
            formationId: formationId || null,
            visibleToClients: !!visibleToClients,
            userId: req.user.id,
            createdBy: req.user.id,
            createdAt: new Date().toISOString(),
            conflit: conflit ? `Conflit avec "${conflit.titre}"` : null,
        };
        list.push(event);
        writeJSON(list);
        res.status(201).json({ success: true, event, conflit: event.conflit });
    } catch (e) {
        res.status(500).json({ success: false, message: e.message });
    }
});

router.put('/:id', auth, (req, res) => {
    const list = readJSON();
    const idx = list.findIndex(e => e.id === parseInt(req.params.id));
    if (idx === -1) return res.status(404).json({ success: false, message: 'Introuvable' });
    const allowed = ['titre', 'date', 'heureDebut', 'heureFin', 'lieu', 'type', 'description', 'visibleToClients'];
    allowed.forEach(k => { if (req.body[k] !== undefined) list[idx][k] = req.body[k]; });
    writeJSON(list);
    res.json({ success: true, event: list[idx] });
});

router.delete('/:id', auth, (req, res) => {
    const list = readJSON();
    const idx = list.findIndex(e => e.id === parseInt(req.params.id));
    if (idx === -1) return res.status(404).json({ success: false, message: 'Introuvable' });
    list.splice(idx, 1);
    writeJSON(list);
    res.json({ success: true });
});

module.exports = router;