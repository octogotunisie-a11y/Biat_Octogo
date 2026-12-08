// backend/routes/formateursRoutes.js
const express = require('express');
const path = require('path');
const fs = require('fs');
const jwt = require('jsonwebtoken');

const router = express.Router();
const { JWT_SECRET } = require('../config');
const { DATA_DIR } = require('../store'); // DATA_DIR configurable (tests, déploiement)
const FILE = path.join(DATA_DIR, 'formateurs.json');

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

// GET tous les formateurs (accessible aux clients aussi pour consulter les profils)
router.get('/', auth, (req, res) => {
    const list = readJSON();
    res.json({ success: true, formateurs: list, total: list.length });
});

router.get('/:id', auth, (req, res) => {
    const list = readJSON();
    const item = list.find(f => f.id === parseInt(req.params.id));
    if (!item) return res.status(404).json({ success: false, message: 'Introuvable' });
    res.json({ success: true, formateur: item });
});

// POST création (admin)
router.post('/', auth, (req, res) => {
    if (req.user.role !== 'admin') return res.status(403).json({ success: false, message: 'Non autorisé' });
    try {
        const {
            nom, prenom, email, telephone, specialite, domaineExpertise,
            anneesExperience, certifications, methodesPedagogiques,
            formationsAnimees, disponibilite, statut, biographie,
            userId // si le formateur est aussi un user inscrit
        } = req.body;
        if (!nom || !prenom) return res.status(400).json({ success: false, message: 'Nom et prénom requis' });

        const list = readJSON();
        const formateur = {
            id: Date.now(),
            userId: userId || null,
            nom, prenom,
            email: email || '',
            telephone: telephone || '',
            specialite: specialite || '',
            domaineExpertise: domaineExpertise || [],
            anneesExperience: anneesExperience || 0,
            certifications: certifications || [],
            methodesPedagogiques: methodesPedagogiques || '',
            biographie: biographie || '',
            formationsAnimees: formationsAnimees || [], // ids de formations
            disponibilite: disponibilite || 'disponible',
            statut: statut || 'actif',
            createdBy: req.user.id,
            createdAt: new Date().toISOString(),
        };
        list.push(formateur);
        writeJSON(list);
        res.status(201).json({ success: true, formateur });
    } catch (e) { res.status(500).json({ success: false, message: e.message }); }
});

router.put('/:id', auth, (req, res) => {
    if (req.user.role !== 'admin') return res.status(403).json({ success: false, message: 'Non autorisé' });
    const list = readJSON();
    const idx = list.findIndex(f => f.id === parseInt(req.params.id));
    if (idx === -1) return res.status(404).json({ success: false, message: 'Introuvable' });

    const allowed = ['nom', 'prenom', 'email', 'telephone', 'specialite', 'domaineExpertise', 'anneesExperience', 'certifications', 'methodesPedagogiques', 'biographie', 'formationsAnimees', 'disponibilite', 'statut'];
    allowed.forEach(k => { if (req.body[k] !== undefined) list[idx][k] = req.body[k]; });
    list[idx].updatedAt = new Date().toISOString();

    writeJSON(list);
    res.json({ success: true, formateur: list[idx] });
});

router.delete('/:id', auth, (req, res) => {
    if (req.user.role !== 'admin') return res.status(403).json({ success: false, message: 'Non autorisé' });
    const list = readJSON();
    const idx = list.findIndex(f => f.id === parseInt(req.params.id));
    if (idx === -1) return res.status(404).json({ success: false, message: 'Introuvable' });
    list.splice(idx, 1);
    writeJSON(list);
    res.json({ success: true });
});

module.exports = router;