// Tests d'intégration : comptes, rôles et permissions.
// Lancement : npm test (données de test isolées dans un dossier temporaire,
// les données réelles de backend/data ne sont pas touchées par ces routes).
const { test, before, after } = require('node:test');
const assert = require('node:assert');
const { spawn, execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const PORT = 5197;
const BASE = `http://127.0.0.1:${PORT}/api`;
const DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'octogo-test-'));
const ENV = { ...process.env, PORT: String(PORT), DATA_DIR, JWT_SECRET: 'secret-de-test-uniquement', NODE_ENV: 'test' };
let serveur;

const appel = async (methode, chemin, corps, jeton) => {
    const r = await fetch(BASE + chemin, {
        method: methode,
        headers: { 'Content-Type': 'application/json', ...(jeton ? { Authorization: `Bearer ${jeton}` } : {}) },
        body: corps ? JSON.stringify(corps) : undefined,
    });
    return { status: r.status, body: await r.json().catch(() => ({})) };
};

before(async () => {
    // Un compte historique en clair, pour vérifier la migration.
    fs.writeFileSync(path.join(DATA_DIR, 'users.json'), JSON.stringify([
        { id: 1, email: 'ancien@test.local', password: 'Ancien1234', name: 'Ancien Client', role: 'client' },
    ]));
    execFileSync(process.execPath, [path.join(__dirname, '..', 'scripts', 'create-admin.js')], {
        env: { ...ENV, ADMIN_PRENOM: 'Ada', ADMIN_NOM: 'Admin', ADMIN_EMAIL: 'admin@test.local', ADMIN_PASSWORD: 'AdminTest123' },
        stdio: 'pipe',
    });
    serveur = spawn(process.execPath, [path.join(__dirname, '..', 'server.js')], { env: ENV, stdio: 'pipe' });
    for (let i = 0; i < 50; i++) {
        try { await fetch(`${BASE}/test`); return; } catch { await new Promise((r) => setTimeout(r, 100)); }
    }
    throw new Error('Le serveur de test ne démarre pas');
});

after(() => { serveur && serveur.kill(); fs.rmSync(DATA_DIR, { recursive: true, force: true }); });

test('migration : mots de passe hachés, compte historique toujours utilisable', async () => {
    const users = JSON.parse(fs.readFileSync(path.join(DATA_DIR, 'users.json'), 'utf8'));
    assert.ok(users.every((u) => /^\$2[aby]\$/.test(u.password)));
    assert.ok(!fs.readFileSync(path.join(DATA_DIR, 'users.json.bak'), 'utf8').includes('Ancien1234'));
    const r = await appel('POST', '/auth/login', { email: 'ancien@test.local', password: 'Ancien1234' });
    assert.strictEqual(r.status, 200);
    assert.strictEqual(r.body.redirect, '/dashboard-client');
});

test("l'inscription publique refuse le rôle admin", async () => {
    const r = await appel('POST', '/auth/register', { role: 'admin', prenom: 'X', nom: 'Y', email: 'x@test.local', password: 'Motdepasse1' });
    assert.strictEqual(r.status, 400);
});

test('inscription collaborateur : en attente, admin notifié, approbation par l\'admin', async () => {
    const r = await appel('POST', '/auth/register', {
        role: 'collaborateur', prenom: 'Cora', nom: 'Collab', email: 'cora@test.local', password: 'Collab12345',
        confirmation: 'Collab12345', telephone: '+216 71 000 000',
    });
    assert.strictEqual(r.status, 201);
    assert.strictEqual(r.body.enAttente, true);
    assert.strictEqual(r.body.token, undefined);
    assert.strictEqual(r.body.user, undefined);
    const l = await appel('POST', '/auth/login', { email: 'cora@test.local', password: 'Collab12345' });
    assert.strictEqual(l.status, 403);
    assert.strictEqual(l.body.code, 'COMPTE_EN_ATTENTE');

    const admin = (await appel('POST', '/auth/login', { email: 'admin@test.local', password: 'AdminTest123' })).body;
    const notifs = await appel('GET', '/notifications', null, admin.token);
    assert.ok(notifs.body.notifications.some((n) => n.message.includes('cora@test.local') && n.lien === '/admin/demandes'));
    const demandes = await appel('GET', '/admin/demandes', null, admin.token);
    const cora = demandes.body.demandes.find((u) => u.email === 'cora@test.local');
    assert.strictEqual(cora.roleDemande, 'collaborateur');
    assert.strictEqual(cora.profil.telephone, '+216 71 000 000');
    // Le serveur refuse d'attribuer le rôle admin à une demande.
    assert.strictEqual((await appel('POST', `/admin/demandes/${cora.id}/approuver`, { role: 'admin' }, admin.token)).status, 400);
    const ok = await appel('POST', `/admin/demandes/${cora.id}/approuver`, {}, admin.token);
    assert.strictEqual(ok.status, 200);
    assert.strictEqual(ok.body.user.status, 'actif');

    const c = await appel('POST', '/auth/login', { email: 'cora@test.local', password: 'Collab12345' });
    assert.strictEqual(c.status, 200);
    assert.strictEqual(c.body.redirect, '/collaborateur/dashboard');
    assert.strictEqual(c.body.user.password, undefined);
    const mes = await appel('GET', '/notifications', null, c.body.token);
    assert.ok(mes.body.notifications.some((n) => n.titre === 'Accès approuvé'));
    // Les notifications des administrateurs ne sont pas visibles par un collaborateur.
    assert.ok(!mes.body.notifications.some((n) => n.lien === '/admin/demandes'));
    assert.strictEqual((await appel('POST', '/notifications', { titre: 'x', message: 'y' }, c.body.token)).status, 403);
});

test('inscription : confirmation différente, e-mail en double, téléphone invalide', async () => {
    const base = { role: 'formateur', prenom: 'X', nom: 'Y', email: 'x@test.local', password: 'Valide12345' };
    let r = await appel('POST', '/auth/register', { ...base, confirmation: 'Autre12345' });
    assert.strictEqual(r.status, 400);
    assert.match(r.body.message, /ne correspondent pas/);
    r = await appel('POST', '/auth/register', { ...base, telephone: 'abc' });
    assert.strictEqual(r.status, 400);
    r = await appel('POST', '/auth/register', { ...base, email: 'cora@test.local' });
    assert.strictEqual(r.status, 409);
});

test('connexion : compte inexistant et mot de passe incorrect ont des messages distincts', async () => {
    const a = await appel('POST', '/auth/login', { email: 'personne@test.local', password: 'Quelconque123' });
    assert.strictEqual(a.status, 401);
    assert.strictEqual(a.body.code, 'COMPTE_INEXISTANT');
    const b = await appel('POST', '/auth/login', { email: 'admin@test.local', password: 'Mauvais12345' });
    assert.strictEqual(b.status, 401);
    assert.strictEqual(b.body.code, 'IDENTIFIANTS_INCORRECTS');
});

test('demande refusée : connexion refusée avec un message clair', async () => {
    await appel('POST', '/auth/register', { role: 'formateur', prenom: 'Rita', nom: 'Refus', email: 'rita@test.local', password: 'Refuse12345' });
    const admin = (await appel('POST', '/auth/login', { email: 'admin@test.local', password: 'AdminTest123' })).body;
    const rita = (await appel('GET', '/admin/demandes', null, admin.token)).body.demandes.find((u) => u.email === 'rita@test.local');
    const r = await appel('POST', `/admin/demandes/${rita.id}/refuser`, { motif: 'Hors périmètre' }, admin.token);
    assert.strictEqual(r.status, 200);
    const l = await appel('POST', '/auth/login', { email: 'rita@test.local', password: 'Refuse12345' });
    assert.strictEqual(l.status, 403);
    assert.strictEqual(l.body.code, 'COMPTE_REFUSE');
    assert.match(l.body.message, /n'a pas été approuvée/);
    const perms = await appel('GET', '/admin/permissions', null, admin.token);
    assert.strictEqual(perms.status, 200);
    assert.ok(perms.body.matrice.length > 5);
    assert.strictEqual(perms.body.parStatut.refuse, 1);
});

test('inscription formateur : en attente, connexion refusée avant validation', async () => {
    const r = await appel('POST', '/auth/register', {
        role: 'formateur', prenom: 'Fred', nom: 'Form', email: 'fred@test.local', password: 'Formateur123',
        specialite: 'Conformité', domainesExpertise: 'LCB-FT, KYC',
    });
    assert.strictEqual(r.status, 201);
    assert.strictEqual(r.body.enAttente, true);
    const l = await appel('POST', '/auth/login', { email: 'fred@test.local', password: 'Formateur123' });
    assert.strictEqual(l.status, 403);
    assert.strictEqual(l.body.code, 'COMPTE_EN_ATTENTE');
});

test('mot de passe faible refusé', async () => {
    const r = await appel('POST', '/auth/register', {
        role: 'collaborateur', prenom: 'A', nom: 'B', email: 'faible@test.local', password: 'abc', departement: 'X', fonction: 'Y',
    });
    assert.strictEqual(r.status, 400);
});

test("un collaborateur n'accède pas aux routes admin", async () => {
    const { body } = await appel('POST', '/auth/login', { email: 'cora@test.local', password: 'Collab12345' });
    for (const chemin of ['/admin/users', '/admin/stats', '/users', '/formations', '/participants', '/groupes', '/programmes']) {
        const r = await appel('GET', chemin, null, body.token);
        assert.strictEqual(r.status, 403, chemin);
    }
});

test("l'admin valide le formateur, puis le suspend : la session est coupée", async () => {
    const admin = (await appel('POST', '/auth/login', { email: 'admin@test.local', password: 'AdminTest123' })).body;
    assert.strictEqual(admin.redirect, '/admin/dashboard');
    const liste = await appel('GET', '/admin/users?role=formateur', null, admin.token);
    const fred = liste.body.users.find((u) => u.email === 'fred@test.local');
    assert.strictEqual((await appel('PATCH', `/admin/users/${fred.id}/status`, { status: 'actif' }, admin.token)).status, 200);

    const f = await appel('POST', '/auth/login', { email: 'fred@test.local', password: 'Formateur123' });
    assert.strictEqual(f.status, 200);
    assert.strictEqual(f.body.redirect, '/formateur/dashboard');
    assert.strictEqual((await appel('GET', '/users/me', null, f.body.token)).status, 200);

    await appel('PATCH', `/admin/users/${fred.id}/status`, { status: 'suspendu' }, admin.token);
    assert.strictEqual((await appel('GET', '/users/me', null, f.body.token)).status, 401);
});

test("l'admin ne peut pas se suspendre ni retirer le dernier admin", async () => {
    const admin = (await appel('POST', '/auth/login', { email: 'admin@test.local', password: 'AdminTest123' })).body;
    const r = await appel('PATCH', `/admin/users/${admin.user.id}/status`, { status: 'suspendu' }, admin.token);
    assert.strictEqual(r.status, 400);
});

test("journal d'audit : aucune donnée secrète", async () => {
    const admin = (await appel('POST', '/auth/login', { email: 'admin@test.local', password: 'AdminTest123' })).body;
    const r = await appel('GET', '/admin/audit', null, admin.token);
    assert.ok(r.body.total > 0);
    const brut = JSON.stringify(r.body);
    assert.ok(!brut.includes('AdminTest123') && !brut.includes('Collab12345') && !brut.includes('$2'));
});

test('connexion bloquée après 5 échecs', async () => {
    for (let i = 0; i < 5; i++) await appel('POST', '/auth/login', { email: 'cora@test.local', password: 'mauvais' });
    const r = await appel('POST', '/auth/login', { email: 'cora@test.local', password: 'Collab12345' });
    assert.strictEqual(r.status, 429);
});
