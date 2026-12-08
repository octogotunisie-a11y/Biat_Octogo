// backend/routes/collaborateursRoutes.js
const express = require('express');
const path = require('path');
const fs = require('fs');
const jwt = require('jsonwebtoken');

const router = express.Router();
const { JWT_SECRET } = require('../config');
const { DATA_DIR } = require('../store'); // DATA_DIR configurable (tests, déploiement)
const FILE = path.join(DATA_DIR, 'collaborateurs.json');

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

// GET tous les collaborateurs (admin) ou son propre profil (client)
router.get('/', auth, (req, res) => {
    const list = readJSON();
    if (req.user.role !== 'admin') {
        const me = list.filter(c => c.userId === req.user.id);
        return res.json({ success: true, collaborateurs: me, total: me.length });
    }
    res.json({ success: true, collaborateurs: list, total: list.length });
});

// GET un collaborateur
router.get('/:id', auth, (req, res) => {
    const list = readJSON();
    const item = list.find(c => c.id === parseInt(req.params.id));
    if (!item) return res.status(404).json({ success: false, message: 'Introuvable' });
    if (req.user.role !== 'admin' && item.userId !== req.user.id) {
        return res.status(403).json({ success: false, message: 'Non autorisé' });
    }
    res.json({ success: true, collaborateur: item });
});

// POST création
router.post('/', auth, (req, res) => {
    try {
        if (req.user.role !== 'admin') return res.status(403).json({ success: false, message: 'Non autorisé' });
        const {
            nom, prenom, email, telephone, matricule,
            departement, direction, fonction, manager,
            dateEmbauche, statut
        } = req.body;
        if (!nom || !prenom || !email) {
            return res.status(400).json({ success: false, message: 'Nom, prénom et email requis' });
        }

        const list = readJSON();
        if (list.some(c => c.email && c.email.toLowerCase() === email.toLowerCase())) {
            return res.status(400).json({ success: false, message: 'Email déjà utilisé' });
        }

        const collaborateur = {
            id: Date.now(),
            userId: null, // lié si inscription
            nom, prenom, email: email.toLowerCase(),
            telephone: telephone || '',
            matricule: matricule || '',
            departement: departement || '',
            direction: direction || '',
            fonction: fonction || '',
            manager: manager || '',
            dateEmbauche: dateEmbauche || null,
            statut: statut || 'actif',
            formations: [],
            competences: [],
            certifications: [],
            createdBy: req.user.id,
            createdAt: new Date().toISOString(),
        };

        list.push(collaborateur);
        writeJSON(list);
        res.status(201).json({ success: true, collaborateur });
    } catch (e) { res.status(500).json({ success: false, message: e.message }); }
});

// PUT mise à jour
router.put('/:id', auth, (req, res) => {
    if (req.user.role !== 'admin') return res.status(403).json({ success: false, message: 'Non autorisé' });
    const list = readJSON();
    const idx = list.findIndex(c => c.id === parseInt(req.params.id));
    if (idx === -1) return res.status(404).json({ success: false, message: 'Introuvable' });

    const allowed = ['nom', 'prenom', 'email', 'telephone', 'matricule', 'departement', 'direction', 'fonction', 'manager', 'dateEmbauche', 'statut', 'formations', 'competences', 'certifications'];
    allowed.forEach(k => { if (req.body[k] !== undefined) list[idx][k] = req.body[k]; });
    list[idx].updatedAt = new Date().toISOString();

    writeJSON(list);
    res.json({ success: true, collaborateur: list[idx] });
});

// DELETE
router.delete('/:id', auth, (req, res) => {
    if (req.user.role !== 'admin') return res.status(403).json({ success: false, message: 'Non autorisé' });
    const list = readJSON();
    const idx = list.findIndex(c => c.id === parseInt(req.params.id));
    if (idx === -1) return res.status(404).json({ success: false, message: 'Introuvable' });
    list.splice(idx, 1);
    writeJSON(list);
    res.json({ success: true });
});

// POST import CSV
router.post('/import', auth, (req, res) => {
    if (req.user.role !== 'admin') return res.status(403).json({ success: false, message: 'Non autorisé' });
    try {
        const { rows } = req.body;
        if (!Array.isArray(rows) || rows.length === 0) {
            return res.status(400).json({ success: false, message: 'Aucune ligne' });
        }
        const list = readJSON();
        let imported = 0, duplicates = 0;
        rows.forEach(r => {
            const email = (r.email || '').trim().toLowerCase();
            if (email && list.some(c => (c.email || '').toLowerCase() === email)) {
                duplicates++;
                return;
            }
            list.push({
                id: Date.now() + Math.floor(Math.random() * 10000),
                userId: null,
                nom: r.nom || '',
                prenom: r.prenom || '',
                email,
                telephone: r.telephone || '',
                matricule: r.matricule || '',
                departement: r.departement || '',
                direction: r.direction || '',
                fonction: r.fonction || '',
                manager: r.manager || '',
                dateEmbauche: r.dateEmbauche || null,
                statut: 'actif',
                formations: [],
                competences: [],
                certifications: [],
                createdBy: req.user.id,
                createdAt: new Date().toISOString(),
            });
            imported++;
        });
        writeJSON(list);
        res.json({ success: true, imported, duplicates, total: list.length });
    } catch (e) { res.status(500).json({ success: false, message: e.message }); }
});

module.exports = router;