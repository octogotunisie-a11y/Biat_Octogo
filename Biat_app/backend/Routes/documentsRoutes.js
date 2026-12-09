// backend/routes/documentsRoutes.js
const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const jwt = require('jsonwebtoken');

const router = express.Router();
const { JWT_SECRET } = require('../config');

const { DATA_DIR } = require('../store'); // DATA_DIR configurable (tests, déploiement)
const DOCS_DIR = path.join(__dirname, '..', 'uploads', 'documents');
const DOCS_FILE = path.join(DATA_DIR, 'documents.json');

// Créer les dossiers si absents
if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
if (!fs.existsSync(DOCS_DIR)) fs.mkdirSync(DOCS_DIR, { recursive: true });
if (!fs.existsSync(DOCS_FILE)) fs.writeFileSync(DOCS_FILE, JSON.stringify([]));

// ================= HELPERS =================
const readJSON = (file) => {
  try {
    if (!fs.existsSync(file)) return [];
    const data = fs.readFileSync(file, 'utf8');
    return data.trim() ? JSON.parse(data) : [];
  } catch (e) {
    console.error('❌ Read JSON:', e.message);
    return [];
  }
};

const writeJSON = (file, data) => {
  try {
    fs.writeFileSync(file, JSON.stringify(data, null, 2));
    return true;
  } catch (e) {
    console.error('❌ Write JSON:', e.message);
    return false;
  }
};

// server.js monte déjà middleware/auth.js (jeton + compte relu en base) devant ce
// routeur : on réutilise req.user. Le contrôle local ne sert que si le routeur est
// monté seul (tests), et ne remplace jamais un req.user déjà vérifié.
const authenticate = (req, res, next) => {
  if (req.user) return next();
  try {
    const header = req.headers.authorization;
    if (!header || !header.startsWith('Bearer ')) {
      return res.status(401).json({ success: false, message: 'Token non fourni' });
    }
    req.user = jwt.verify(header.split(' ')[1], JWT_SECRET);
    next();
  } catch (e) {
    return res.status(401).json({ success: false, message: 'Token invalide' });
  }
};

// Seuls le propriétaire du document et un administrateur y ont accès.
const peutAcceder = (user, doc) => user.role === 'admin' || doc.userId === user.id;

// ================= MULTER =================
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, DOCS_DIR),
  filename: (req, file, cb) => {
    const unique = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, `${unique}${path.extname(file.originalname)}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 20 * 1024 * 1024 }, // 20 MB
  fileFilter: (req, file, cb) => {
    const allowed = ['.pdf', '.doc', '.docx', '.xls', '.xlsx', '.ppt', '.pptx', '.png', '.jpg', '.jpeg', '.txt', '.csv'];
    const ext = path.extname(file.originalname).toLowerCase();
    if (allowed.includes(ext)) cb(null, true);
    else cb(new Error('Type de fichier non autorisé'));
  },
});

// ================= ROUTES =================

// GET /api/documents — liste
router.get('/', authenticate, (req, res) => {
  try {
    const docs = readJSON(DOCS_FILE);
    const filtered = req.user.role === 'admin'
      ? docs
      : docs.filter(d => d.userId === req.user.id);
    res.json({ success: true, documents: filtered, total: filtered.length });
  } catch (e) {
    res.status(500).json({ success: false, message: e.message });
  }
});

// POST /api/documents/upload — upload multiple
router.post('/upload', authenticate, upload.array('files', 10), (req, res) => {
  try {
    if (!req.files || req.files.length === 0) {
      return res.status(400).json({ success: false, message: 'Aucun fichier fourni' });
    }
    const docs = readJSON(DOCS_FILE);
    const categorie = req.body.categorie || 'autres';
    const created = [];

    req.files.forEach(file => {
      const doc = {
        id: Date.now() + Math.floor(Math.random() * 1000),
        nom: req.body.nom || file.originalname,
        nomOriginal: file.originalname,
        type: path.extname(file.originalname).replace('.', '').toUpperCase(),
        taille: file.size,
        categorie,
        chemin: `/uploads/documents/${file.filename}`,
        fileName: file.filename,
        userId: req.user.id,
        userName: req.user.name,
        userEmail: req.user.email,
        createdAt: new Date().toISOString(),
      };
      docs.push(doc);
      created.push(doc);
    });

    writeJSON(DOCS_FILE, docs);
    res.status(201).json({ success: true, documents: created, message: `${created.length} document(s) uploadé(s)` });
  } catch (e) {
    console.error('❌ Upload:', e.message);
    res.status(500).json({ success: false, message: e.message });
  }
});

// GET /api/documents/:id/download — télécharger
router.get('/:id/download', authenticate, (req, res) => {
  try {
    const docs = readJSON(DOCS_FILE);
    const doc = docs.find(d => d.id === parseInt(req.params.id));
    // 404 plutôt que 403 : ne pas révéler l'existence d'un document d'autrui.
    if (!doc || !peutAcceder(req.user, doc)) return res.status(404).json({ success: false, message: 'Document introuvable' });

    const filePath = path.join(__dirname, '..', doc.chemin);
    if (!fs.existsSync(filePath)) {
      return res.status(404).json({ success: false, message: 'Fichier physique introuvable' });
    }

    res.download(filePath, doc.nomOriginal || doc.nom);
  } catch (e) {
    res.status(500).json({ success: false, message: e.message });
  }
});

// DELETE /api/documents/:id
router.delete('/:id', authenticate, (req, res) => {
  try {
    const docs = readJSON(DOCS_FILE);
    const idx = docs.findIndex(d => d.id === parseInt(req.params.id));
    if (idx === -1) return res.status(404).json({ success: false, message: 'Document introuvable' });

    const doc = docs[idx];
    if (req.user.role !== 'admin' && doc.userId !== req.user.id) {
      return res.status(403).json({ success: false, message: 'Non autorisé' });
    }

    const filePath = path.join(__dirname, '..', doc.chemin);
    if (fs.existsSync(filePath)) fs.unlinkSync(filePath);

    docs.splice(idx, 1);
    writeJSON(DOCS_FILE, docs);
    res.json({ success: true, message: 'Document supprimé' });
  } catch (e) {
    res.status(500).json({ success: false, message: e.message });
  }
});

// PUT /api/documents/:id/rename
router.put('/:id/rename', authenticate, (req, res) => {
  try {
    const { nom } = req.body;
    if (!nom) return res.status(400).json({ success: false, message: 'Nom requis' });

    const docs = readJSON(DOCS_FILE);
    const idx = docs.findIndex(d => d.id === parseInt(req.params.id));
    if (idx === -1 || !peutAcceder(req.user, docs[idx])) return res.status(404).json({ success: false, message: 'Document introuvable' });

    docs[idx].nom = String(nom).trim().slice(0, 200);
    writeJSON(DOCS_FILE, docs);
    res.json({ success: true, document: docs[idx] });
  } catch (e) {
    res.status(500).json({ success: false, message: e.message });
  }
});

module.exports = router;