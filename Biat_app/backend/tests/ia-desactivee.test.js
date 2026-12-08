// Phase 1 : IA non activée (IA_ACTIVEE absent ou false).
// Vérifie qu'aucun appel IA n'est possible, qu'aucune clé ne peut être saisie,
// que chaque module annonce « IA non activée — intégration prévue » et que les
// fonctions sans IA (recherche par mots-clés) restent disponibles.
const { test, before, after } = require('node:test');
const assert = require('node:assert');
const { spawn, execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const PORT = 5206;
const BASE = `http://127.0.0.1:${PORT}/api`;
const DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'octogo-noia-'));
const STORAGE_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'octogo-noia-st-'));
const ENV = { ...process.env, PORT: String(PORT), DATA_DIR, STORAGE_DIR, JWT_SECRET: 'secret-test', NODE_ENV: 'test', AI_KEYS_MASTER_KEY: 'cle-maitre-de-test-uniquement-0123456789' };
delete ENV.IA_ACTIVEE;
let serveur; let jetonAdmin; let jetonCollab;

const appel = async (methode, chemin, corps, jeton = jetonAdmin) => {
    const r = await fetch(BASE + chemin, {
        method: methode,
        headers: { 'Content-Type': 'application/json', ...(jeton ? { Authorization: `Bearer ${jeton}` } : {}) },
        body: corps ? JSON.stringify(corps) : undefined,
    });
    return { status: r.status, body: await r.json().catch(() => ({})) };
};

before(async () => {
    execFileSync(process.execPath, [path.join(__dirname, '..', 'scripts', 'create-admin.js')], {
        env: { ...ENV, ADMIN_PRENOM: 'Ada', ADMIN_NOM: 'Admin', ADMIN_EMAIL: 'admin@test.local', ADMIN_PASSWORD: 'AdminTest123' }, stdio: 'pipe',
    });
    serveur = spawn(process.execPath, [path.join(__dirname, '..', 'server.js')], { env: ENV, stdio: 'pipe' });
    for (let i = 0; i < 50; i++) {
        try { await fetch(`${BASE}/test`); break; } catch { await new Promise((r) => setTimeout(r, 100)); }
    }
    jetonAdmin = (await appel('POST', '/auth/login', { email: 'admin@test.local', password: 'AdminTest123' }, null)).body.token;
    await appel('POST', '/auth/register', { role: 'collaborateur', prenom: 'C', nom: 'D', email: 'c@test.local', password: 'Collab12345' }, null);
    const demande = (await appel('GET', '/admin/demandes', null, jetonAdmin)).body.demandes.find((u) => u.email === 'c@test.local');
    await appel('POST', `/admin/demandes/${demande.id}/approuver`, {}, jetonAdmin);
    jetonCollab = (await appel('POST', '/auth/login', { email: 'c@test.local', password: 'Collab12345' }, null)).body.token;
    assert.ok(jetonCollab);
});

after(() => {
    serveur && serveur.kill();
    fs.rmSync(DATA_DIR, { recursive: true, force: true });
    fs.rmSync(STORAGE_DIR, { recursive: true, force: true });
});

test('les six modules OCTOGO AI ENGINE sont annoncés « non activée »', async () => {
    assert.strictEqual((await appel('GET', '/ai/etat', null, null)).status, 401);
    const r = await appel('GET', '/ai/etat', null, jetonCollab);
    assert.strictEqual(r.status, 200);
    assert.strictEqual(r.body.iaActivee, false);
    assert.match(r.body.message, /IA non activée — intégration prévue/);
    assert.deepStrictEqual(r.body.modules.map((m) => m.code), ['generation', 'knowledge', 'evaluation', 'analytics', 'assistant', 'learning']);
    assert.ok(r.body.modules.every((m) => m.etat === 'non_activee'));
});

test('Paramètres IA en lecture seule : aucune clé ne peut être saisie', async () => {
    const etat = await appel('GET', '/admin/ai/etat');
    assert.strictEqual(etat.status, 200);
    assert.strictEqual(etat.body.iaActivee, false);
    for (const [m, c, b] of [
        ['POST', '/admin/ai/providers', { nom: 'X', type: 'compatible_openai', baseUrl: 'http://127.0.0.1:1/v1', cle: 'sk-ne-doit-pas-etre-stockee' }],
        ['POST', '/admin/ai/models', { nom: 'm' }],
        ['PUT', '/admin/ai/settings', {}],
        ['POST', '/admin/ai/essai', { message: 'Bonjour' }],
    ]) {
        const r = await appel(m, c, b);
        assert.strictEqual(r.status, 503, `${m} ${c}`);
        assert.strictEqual(r.body.code, 'IA_NON_ACTIVEE');
    }
    const fichier = path.join(DATA_DIR, 'ai_providers.json');
    const contenu = fs.existsSync(fichier) ? fs.readFileSync(fichier, 'utf8') : '';
    assert.ok(!contenu.includes('sk-ne-doit-pas-etre-stockee'));
    assert.strictEqual((await appel('GET', '/admin/ai/etat')).body.fournisseurs.length, 0);
});

test('Knowledge Bank : question à l\'assistant refusée, recherche par mots-clés disponible', async () => {
    const etat = await appel('GET', '/kb/etat', null, jetonCollab);
    assert.strictEqual(etat.body.iaActivee, false);
    assert.strictEqual(etat.body.assistantDisponible, false);
    const q = await appel('POST', '/kb/question', { question: 'Quelle est la procédure KYC ?' }, jetonCollab);
    assert.strictEqual(q.status, 503);
    assert.strictEqual(q.body.code, 'IA_NON_ACTIVEE');
    const s = await appel('GET', '/kb/recherche?q=procedure', null, jetonCollab);
    assert.strictEqual(s.status, 200);
    assert.strictEqual(s.body.mode, 'mots_cles');
});

test('Génération IA : aucune génération possible, rien n\'est créé', async () => {
    const o = await appel('GET', '/generation-ia/options');
    assert.strictEqual(o.body.iaActivee, false);
    const fd = new FormData();
    fd.append('type', 'programme'); fd.append('theme', 'Conformité');
    const r = await fetch(`${BASE}/generation-ia`, { method: 'POST', headers: { Authorization: `Bearer ${jetonAdmin}` }, body: fd });
    assert.strictEqual(r.status, 503);
    assert.strictEqual((await r.json()).code, 'IA_NON_ACTIVEE');
    assert.strictEqual((await appel('GET', '/generation-ia')).body.generations.length, 0);
});
