// backend/routes/formationsRoutes.js (remplace l'ancien)
const express = require('express');
const path = require('path');
const fs = require('fs');
const jwt = require('jsonwebtoken');

const router = express.Router();
const JWT_SECRET = 'neuro_science_secret_key_2024';
const DATA_DIR = path.join(__dirname, '..', 'data');
const FILE = path.join(DATA_DIR, 'formations.json');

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
    res.json({ success: true, formations: list, total: list.length });
});

router.post('/', auth, (req, res) => {
    try {
        const {
            nom, code, programmeId, entreprise, formateur,
            dateDebut, dateFin, horaires, lieu, salle, duree,
            participantsIds, groupe, statut, observations
        } = req.body;
        if (!nom) return res.status(400).json({ success: false, message: 'Nom requis' });

        const list = readJSON();
        const formation = {
            id: Date.now(),
            nom,
            code: code || `F-${Date.now()}`,
            programmeId: programmeId || null,
            entreprise: entreprise || '',
            formateur: formateur || '',
            dateDebut: dateDebut || null,
            dateFin: dateFin || null,
            horaires: horaires || '',
            lieu: lieu || '',
            salle: salle || '',
            duree: duree || '',
            participantsIds: participantsIds || [],
            groupe: groupe || '',
            statut: statut || 'planifiee',
            observations: observations || '',
            sessions: [],
            createdBy: req.user.id,
            createdAt: new Date().toISOString(),
        };
        list.push(formation);
        writeJSON(list);
        res.status(201).json({ success: true, formation });
    } catch (e) {
        res.status(500).json({ success: false, message: e.message });
    }
});

router.put('/:id', auth, (req, res) => {
    const list = readJSON();
    const idx = list.findIndex(f => f.id === parseInt(req.params.id));
    if (idx === -1) return res.status(404).json({ success: false, message: 'Introuvable' });
    const allowed = ['nom', 'code', 'programmeId', 'entreprise', 'formateur', 'dateDebut', 'dateFin', 'horaires', 'lieu', 'salle', 'duree', 'participantsIds', 'groupe', 'statut', 'observations', 'sessions'];
    allowed.forEach(k => { if (req.body[k] !== undefined) list[idx][k] = req.body[k]; });
    writeJSON(list);
    res.json({ success: true, formation: list[idx] });
});

router.delete('/:id', auth, (req, res) => {
    const list = readJSON();
    const idx = list.findIndex(f => f.id === parseInt(req.params.id));
    if (idx === -1) return res.status(404).json({ success: false, message: 'Introuvable' });
    list.splice(idx, 1);
    writeJSON(list);
    res.json({ success: true });
});

module.exports = router;