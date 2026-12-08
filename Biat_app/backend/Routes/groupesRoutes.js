// backend/routes/groupesRoutes.js
const express = require('express');
const path = require('path');
const fs = require('fs');
const jwt = require('jsonwebtoken');

const router = express.Router();
const { JWT_SECRET } = require('../config');
const { DATA_DIR } = require('../store'); // DATA_DIR configurable (tests, déploiement)
const FILE = path.join(DATA_DIR, 'groupes.json');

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
    res.json({ success: true, groupes: list, total: list.length });
});

router.post('/', auth, (req, res) => {
    try {
        const { nom, description, formationId, participantsIds } = req.body;
        if (!nom) return res.status(400).json({ success: false, message: 'Nom requis' });
        const list = readJSON();
        const groupe = {
            id: Date.now(),
            nom,
            description: description || '',
            formationId: formationId || null,
            participantsIds: participantsIds || [],
            createdBy: req.user.id,
            createdAt: new Date().toISOString(),
        };
        list.push(groupe);
        writeJSON(list);
        res.status(201).json({ success: true, groupe });
    } catch (e) {
        res.status(500).json({ success: false, message: e.message });
    }
});

router.put('/:id', auth, (req, res) => {
    const list = readJSON();
    const idx = list.findIndex(g => g.id === parseInt(req.params.id));
    if (idx === -1) return res.status(404).json({ success: false, message: 'Introuvable' });
    const allowed = ['nom', 'description', 'formationId', 'participantsIds'];
    allowed.forEach(k => { if (req.body[k] !== undefined) list[idx][k] = req.body[k]; });
    writeJSON(list);
    res.json({ success: true, groupe: list[idx] });
});

router.delete('/:id', auth, (req, res) => {
    const list = readJSON();
    const idx = list.findIndex(g => g.id === parseInt(req.params.id));
    if (idx === -1) return res.status(404).json({ success: false, message: 'Introuvable' });
    list.splice(idx, 1);
    writeJSON(list);
    res.json({ success: true });
});

module.exports = router;