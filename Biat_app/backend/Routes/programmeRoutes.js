// backend/routes/programmesRoutes.js
const express = require('express');
const path = require('path');
const fs = require('fs');
const jwt = require('jsonwebtoken');

const router = express.Router();
const { JWT_SECRET } = require('../config');
const { DATA_DIR } = require('../store'); // DATA_DIR configurable (tests, déploiement)
const FILE = path.join(DATA_DIR, 'programmes.json');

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
  res.json({ success: true, programmes: list, total: list.length });
});

router.get('/:id', auth, (req, res) => {
  const list = readJSON();
  const item = list.find(p => p.id === parseInt(req.params.id));
  if (!item) return res.status(404).json({ success: false, message: 'Introuvable' });
  res.json({ success: true, programme: item });
});

router.post('/', auth, (req, res) => {
  try {
    const {
      titre, objectifs, publicCible, prerequis, duree,
      nbParticipants, formateur, methodes, modules, evaluation,
      statut, documentsSources
    } = req.body;

    if (!titre) return res.status(400).json({ success: false, message: 'Titre requis' });

    const list = readJSON();
    const programme = {
      id: Date.now(),
      titre,
      objectifs: objectifs || '',
      publicCible: publicCible || '',
      prerequis: prerequis || '',
      duree: duree || '',
      nbParticipants: nbParticipants || 0,
      formateur: formateur || '',
      methodes: methodes || '',
      modules: modules || [],
      evaluation: evaluation || '',
      statut: statut || 'brouillon',
      documentsSources: documentsSources || [],
      createdBy: req.user.id,
      createdByName: req.user.name,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    list.push(programme);
    writeJSON(list);
    res.status(201).json({ success: true, programme });
  } catch (e) {
    res.status(500).json({ success: false, message: e.message });
  }
});

router.put('/:id', auth, (req, res) => {
  const list = readJSON();
  const idx = list.findIndex(p => p.id === parseInt(req.params.id));
  if (idx === -1) return res.status(404).json({ success: false, message: 'Introuvable' });

  const allowed = ['titre', 'objectifs', 'publicCible', 'prerequis', 'duree', 'nbParticipants', 'formateur', 'methodes', 'modules', 'evaluation', 'statut', 'documentsSources'];
  allowed.forEach(k => { if (req.body[k] !== undefined) list[idx][k] = req.body[k]; });
  list[idx].updatedAt = new Date().toISOString();
  writeJSON(list);
  res.json({ success: true, programme: list[idx] });
});

router.delete('/:id', auth, (req, res) => {
  const list = readJSON();
  const idx = list.findIndex(p => p.id === parseInt(req.params.id));
  if (idx === -1) return res.status(404).json({ success: false, message: 'Introuvable' });
  list.splice(idx, 1);
  writeJSON(list);
  res.json({ success: true });
});

module.exports = router;