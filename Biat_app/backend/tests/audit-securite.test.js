// Tests de non-régression de l'audit (décembre 2026) : accès aux anciens
// documents (/api/documents), erreurs toujours en JSON, notifications envoyées
// lisibles. Données fictives dans des dossiers temporaires.
const { test, before, after } = require('node:test');
const assert = require('node:assert');
const { spawn, execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const PORT = 5233;
const BASE = `http://127.0.0.1:${PORT}/api`;
const DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'octogo-audit-'));
const STORAGE_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'octogo-audit-st-'));
const ENV = { ...process.env, PORT: String(PORT), DATA_DIR, STORAGE_DIR, JWT_SECRET: 'secret-de-test-uniquement', NODE_ENV: 'test' };
for (const k of ['IA_ACTIVEE', 'SMTP_HOST', 'SMTP_USER', 'SMTP_PASS']) delete ENV[k];
let serveur;
const j = {}; const ids = {};
const fichiersCrees = [];

const appel = async (methode, chemin, corps, jeton, brut) => {
    const estForm = corps instanceof FormData;
    const r = await fetch(BASE + chemin, {
        method: methode,
        headers: { ...(estForm || (!corps && brut === undefined) ? {} : { 'Content-Type': 'application/json' }), ...(jeton ? { Authorization: `Bearer ${jeton}` } : {}) },
        body: brut !== undefined ? brut : (corps ? (estForm ? corps : JSON.stringify(corps)) : undefined),
    });
    const type = r.headers.get('content-type') || '';
    return { status: r.status, type, body: type.includes('json') ? await r.json() : await r.text() };
};
const connexion = async (email, password = 'MotDePasse123') => (await appel('POST', '/auth/login', { email, password })).body.token;

before(async () => {
    execFileSync(process.execPath, [path.join(__dirname, '..', 'scripts', 'create-admin.js')], {
        env: { ...ENV, ADMIN_PRENOM: 'Ada', ADMIN_NOM: 'Admin', ADMIN_EMAIL: 'ada@test.local', ADMIN_PASSWORD: 'AdminTest123' }, stdio: 'pipe',
    });
    serveur = spawn(process.execPath, [path.join(__dirname, '..', 'server.js')], { env: ENV, stdio: 'pipe' });
    for (let i = 0; i < 80; i++) {
        try { await fetch(`${BASE}/test`); break; } catch { await new Promise((r) => setTimeout(r, 100)); }
    }
    j.ada = await connexion('ada@test.local', 'AdminTest123');
    for (const prenom of ['Cora', 'Carl']) {
        const r = await appel('POST', '/admin/users', { role: 'collaborateur', prenom, nom: 'Test', email: `${prenom.toLowerCase()}@test.local`, password: 'MotDePasse123', departement: 'Agences', fonction: 'Conseiller' }, j.ada);
        assert.strictEqual(r.status, 201, JSON.stringify(r.body));
        ids[prenom] = r.body.user.id;
        j[prenom] = await connexion(`${prenom.toLowerCase()}@test.local`);
    }
});

after(async () => {
    if (serveur) { const fin = new Promise((r) => serveur.once('exit', r)); serveur.kill(); await fin; }
    // L'ancien module enregistre ses fichiers dans backend/uploads/documents : on retire ceux du test.
    for (const f of fichiersCrees) fs.rmSync(path.join(__dirname, '..', f), { force: true });
    fs.rmSync(DATA_DIR, { recursive: true, force: true });
    fs.rmSync(STORAGE_DIR, { recursive: true, force: true });
});

test('anciens documents : seul le propriétaire (ou un admin) télécharge et renomme', async () => {
    const fd = new FormData();
    fd.append('files', new Blob(['note de test']), 'note-cora.txt');
    const up = await appel('POST', '/documents/upload', fd, j.Cora);
    assert.strictEqual(up.status, 201, JSON.stringify(up.body));
    const doc = (up.body.documents || [])[0];
    assert.ok(doc && doc.id);
    if (doc.chemin) fichiersCrees.push(doc.chemin);

    assert.strictEqual((await appel('GET', `/documents/${doc.id}/download`, null, j.Cora)).status, 200, 'propriétaire');
    assert.strictEqual((await appel('GET', `/documents/${doc.id}/download`, null, j.ada)).status, 200, 'administrateur');
    assert.strictEqual((await appel('GET', `/documents/${doc.id}/download`, null, j.Carl)).status, 404, 'un autre collaborateur ne télécharge pas');
    assert.strictEqual((await appel('PUT', `/documents/${doc.id}/rename`, { nom: 'piraté' }, j.Carl)).status, 404, 'un autre collaborateur ne renomme pas');
    assert.strictEqual((await appel('DELETE', `/documents/${doc.id}`, null, j.Carl)).status, 403, 'un autre collaborateur ne supprime pas');
    const liste = await appel('GET', '/documents', null, j.Carl);
    assert.strictEqual(liste.body.documents.length, 0, 'la liste ne montre que ses propres documents');
    const ren = await appel('PUT', `/documents/${doc.id}/rename`, { nom: 'Note Cora' }, j.Cora);
    assert.strictEqual(ren.status, 200);
    assert.strictEqual(ren.body.document.nom, 'Note Cora');
});

test('erreurs : JSON mal formé → 400 en JSON, sans pile d\'appels', async () => {
    const r = await appel('POST', '/auth/login', null, null, '{mal formé');
    assert.strictEqual(r.status, 400);
    assert.ok(r.type.includes('json'), 'réponse JSON');
    assert.strictEqual(r.body.code, 'JSON_INVALIDE');
    assert.ok(!JSON.stringify(r.body).includes('node_modules'), 'aucun chemin du serveur');
});

test('notifications envoyées : destinataire et auteur affichés par leur nom', async () => {
    const r = await appel('POST', '/notifications', { titre: 'Info', message: 'Bonjour', destinataireId: ids.Cora }, j.ada);
    assert.strictEqual(r.status, 201);
    const env = await appel('GET', '/notifications/envoyees', null, j.ada);
    const n = env.body.notifications.find((x) => x.id === r.body.notification.id);
    assert.strictEqual(n.destinataireNom, 'Cora Test');
    assert.strictEqual(n.auteurNom, 'Ada Admin');
    assert.strictEqual((await appel('GET', '/notifications/envoyees', null, j.Cora)).status, 403);
});
