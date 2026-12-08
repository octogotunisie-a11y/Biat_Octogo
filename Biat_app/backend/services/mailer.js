// backend/services/mailer.js — envoi d'e-mails transactionnels (SMTP du .env).
const nodemailer = require('nodemailer');

function transport() {
    const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS } = process.env;
    if (!SMTP_HOST || !SMTP_USER || !SMTP_PASS) return null;
    const port = parseInt(SMTP_PORT || '587', 10);
    return nodemailer.createTransport({ host: SMTP_HOST, port, secure: port === 465, auth: { user: SMTP_USER, pass: SMTP_PASS } });
}

const smtpConfigure = () => transport() !== null;

async function envoyer({ to, subject, text, html }) {
    const t = transport();
    if (!t) throw new Error('SMTP non configuré');
    await t.sendMail({ from: process.env.SMTP_FROM || process.env.SMTP_USER, to, subject, text, html });
}

module.exports = { envoyer, smtpConfigure };
