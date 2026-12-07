// backend/routes/participantsRoutes.js
const express = require('express');
const path = require('path');
const fs = require('fs');
const jwt = require('jsonwebtoken');

const router = express.Router();
const { JWT_SECRET } = require('../config');
const { DATA_DIR } = require('../store'); // DATA_DIR configurable (tests, déploiement)
const FILE = path.join(DATA_DIR, 'participants.json');

if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
if (!fs.existsSync(FILE)) fs.writeFileSync(FILE, JSON.stringify([]));

const readJSON = () => {
  try {
    if (!fs.existsSync(FILE)) return [];
    const d = fs.readFileSync(FILE, 'utf8');
    return d.trim() ? JSON.parse(d) : [];
  } catch { return []; }
};

const writeJSON = (data) => {
  fs.writeFileSync(FILE, JSON.stringify(data, null, 2));
};

const auth = (req, res, next) => {
  try {
    const h = req.headers.authorization;
    if (!h || !h.startsWith('Bearer ')) return res.status(401).json({ success: false, message: 'Token manquant' });
    req.user = jwt.verify(h.split(' ')[1], JWT_SECRET);
    next();
  } catch { return res.status(401).json({ success: false, message: 'Token invalide' }); }
};

// GET liste
router.get('/', auth, (req, res) => {
  const list = readJSON();
  res.json({ success: true, participants: list, total: list.length });
});

// POST ajout
router.post('/', auth, (req, res) => {
  try {
    const { nom, prenom, email, telephone, societe, fonction, departement, matricule, statut } = req.body;
    if (!nom || !prenom) return res.status(400).json({ success: false, message: 'Nom et prénom requis' });

    const list = readJSON();

    // Détection doublon sur email
    if (email && list.some(p => p.email && p.email.toLowerCase() === email.toLowerCase())) {
      return res.status(400).json({ success: false, message: 'Email déjà utilisé' });
    }

    const participant = {
      id: Date.now(),
      nom, prenom, email: email || '', telephone: telephone || '',
      societe: societe || '', fonction: fonction || '',
      departement: departement || '', matricule: matricule || '',
      statut: statut || 'actif',
      createdAt: new Date().toISOString(),
      createdBy: req.user.id,
    };
    list.push(participant);
    writeJSON(list);
    res.status(201).json({ success: true, participant });
  } catch (e) {
    res.status(500).json({ success: false, message: e.message });
  }
});

// PUT update
router.put('/:id', auth, (req, res) => {
  const list = readJSON();
  const idx = list.findIndex(p => p.id === parseInt(req.params.id));
  if (idx === -1) return res.status(404).json({ success: false, message: 'Participant introuvable' });

  const allowed = ['nom', 'prenom', 'email', 'telephone', 'societe', 'fonction', 'departement', 'matricule', 'statut'];
  allowed.forEach(k => { if (req.body[k] !== undefined) list[idx][k] = req.body[k]; });
  writeJSON(list);
  res.json({ success: true, participant: list[idx] });
});

// DELETE
router.delete('/:id', auth, (req, res) => {
  const list = readJSON();
  const idx = list.findIndex(p => p.id === parseInt(req.params.id));
  if (idx === -1) return res.status(404).json({ success: false, message: 'Introuvable' });
  list.splice(idx, 1);
  writeJSON(list);
  res.json({ success: true, message: 'Supprimé' });
});

// POST import CSV (parsing côté serveur)
router.post('/import', auth, (req, res) => {
  try {
    const { rows } = req.body; // tableau d'objets déjà parsé côté client
    if (!Array.isArray(rows) || rows.length === 0) {
      return res.status(400).json({ success: false, message: 'Aucune ligne à importer' });
    }
    const list = readJSON();
    let imported = 0;
    let duplicates = 0;

    rows.forEach(row => {
      const email = (row.email || '').trim().toLowerCase();
      if (email && list.some(p => (p.email || '').toLowerCase() === email)) {
        duplicates++;
        return;
      }
      list.push({
        id: Date.now() + Math.floor(Math.random() * 10000),
        nom: row.nom || '',
        prenom: row.prenom || '',
        email,
        telephone: row.telephone || '',
        societe: row.societe || '',
        fonction: row.fonction || '',
        departement: row.departement || '',
        matricule: row.matricule || '',
        statut: 'actif',
        createdAt: new Date().toISOString(),
        createdBy: req.user.id,
      });
      imported++;
    });

    writeJSON(list);
    res.json({ success: true, imported, duplicates, total: list.length });
  } catch (e) {
    res.status(500).json({ success: false, message: e.message });
  }
});

module.exports = router;