// backend/routes/emailsRoutes.js
const express = require('express');
const path = require('path');
const fs = require('fs');
const jwt = require('jsonwebtoken');
const nodemailer = require('nodemailer');

const router = express.Router();
const { JWT_SECRET } = require('../config');
const { DATA_DIR } = require('../store'); // DATA_DIR configurable (tests, déploiement)
const FILE = path.join(DATA_DIR, 'emails.json');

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

// Transporter SMTP depuis .env (ou fallback)
const createTransporter = () => {
    const host = process.env.SMTP_HOST;
    const port = parseInt(process.env.SMTP_PORT || '587');
    const user = process.env.SMTP_USER;
    const pass = process.env.SMTP_PASS;

    if (!host || !user || !pass) {
        return null; // SMTP non configuré
    }

    return nodemailer.createTransport({
        host,
        port,
        secure: port === 465,
        auth: { user, pass },
    });
};

// GET statut SMTP
router.get('/status', auth, (req, res) => {
    const transporter = createTransporter();
    res.json({
        success: true,
        configured: !!transporter,
        smtpHost: process.env.SMTP_HOST ? '***configuré***' : null,
        fromEmail: process.env.SMTP_FROM || null,
    });
});

// GET historique
router.get('/history', auth, (req, res) => {
    const list = readJSON();
    const mine = req.user.role === 'admin' ? list : list.filter(e => e.userId === req.user.id);
    mine.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    res.json({ success: true, emails: mine, total: mine.length });
});

// POST envoyer email
router.post('/send', auth, async (req, res) => {
    try {
        const { to, subject, body, formationId, requestId } = req.body;
        if (!to || !subject || !body) {
            return res.status(400).json({ success: false, message: 'Destinataire, sujet et message requis' });
        }

        const transporter = createTransporter();
        const email = {
            id: Date.now(),
            userId: req.user.id,
            userName: req.user.name,
            to,
            subject,
            body,
            formationId: formationId || null,
            requestId: requestId || null,
            status: 'pending',
            error: null,
            createdAt: new Date().toISOString(),
        };

        if (!transporter) {
            email.status = 'failed';
            email.error = 'SMTP non configuré (voir .env)';
            const list = readJSON();
            list.push(email);
            writeJSON(list);
            return res.status(503).json({
                success: false,
                message: 'SMTP non configuré. Ajoutez SMTP_HOST, SMTP_USER, SMTP_PASS dans .env',
                email,
            });
        }

        try {
            const info = await transporter.sendMail({
                from: process.env.SMTP_FROM || process.env.SMTP_USER,
                to,
                subject,
                html: body.replace(/\n/g, '<br>'),
                text: body,
            });
            email.status = 'sent';
            email.messageId = info.messageId;
        } catch (err) {
            email.status = 'failed';
            email.error = err.message;
        }

        const list = readJSON();
        list.push(email);
        writeJSON(list);

        if (email.status === 'sent') {
            res.json({ success: true, message: 'Email envoyé', email });
        } else {
            res.status(500).json({ success: false, message: email.error || 'Erreur envoi', email });
        }
    } catch (e) {
        res.status(500).json({ success: false, message: e.message });
    }
});

// DELETE email historique
router.delete('/:id', auth, (req, res) => {
    const list = readJSON();
    const idx = list.findIndex(e => e.id === parseInt(req.params.id));
    if (idx === -1) return res.status(404).json({ success: false, message: 'Introuvable' });
    list.splice(idx, 1);
    writeJSON(list);
    res.json({ success: true });
});

module.exports = router;