// Tests d'intégration du moteur IA central et des Paramètres IA.
// Un petit serveur local « compatible OpenAI » sert de fournisseur de test :
// aucun appel externe, aucune clé réelle.
const { test, before, after } = require('node:test');
const assert = require('node:assert');
const http = require('node:http');
const { spawn, execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const PORT = 5198;
const PORT_FAUX = 5199;
const BASE = `http://127.0.0.1:${PORT}/api`;
const DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'octogo-ia-'));
const CLE_TEST = 'sk-test-0123456789abcdef';
const ENV = { ...process.env, PORT: String(PORT), DATA_DIR, JWT_SECRET: 'secret-test', NODE_ENV: 'test', IA_ACTIVEE: 'true', AI_KEYS_MASTER_KEY: 'cle-maitre-de-test-uniquement-0123456789' };
let serveur; let faux; let jetonAdmin; let jetonCollab;
const recues = [];

const appel = async (methode, chemin, corps, jeton = jetonAdmin) => {
    const r = await fetch(BASE + chemin, {
        method: methode,
        headers: { 'Content-Type': 'application/json', ...(jeton ? { Authorization: `Bearer ${jeton}` } : {}) },
        body: corps ? JSON.stringify(corps) : undefined,
    });
    return { status: r.status, body: await r.json().catch(() => ({})) };
};

before(async () => {
    // Fournisseur de test : /v1 répond, /panne renvoie 500.
    faux = http.createServer((req, res) => {
        let b = ''; req.on('data', (c) => { b += c; });
        req.on('end', () => {
            recues.push({ url: req.url, auth: req.headers.authorization, corps: b ? JSON.parse(b) : null });
            res.setHeader('Content-Type', 'application/json');
            if (req.headers.authorization !== `Bearer ${CLE_TEST}`) { res.statusCode = 401; return res.end('{"error":{"message":"bad key"}}'); }
            if (req.url.startsWith('/panne')) { res.statusCode = 500; return res.end('{}'); }
            if (req.url.endsWith('/models')) return res.end(JSON.stringify({ data: [{ id: 'modele-test' }, { id: 'modele-test-2' }] }));
            if (req.url.endsWith('/chat/completions')) {
                return res.end(JSON.stringify({ model: 'modele-test', choices: [{ message: { content: 'Bonjour, ceci est la réponse du fournisseur de test.' }, finish_reason: 'stop' }], usage: { prompt_tokens: 1000, completion_tokens: 500 } }));
            }
            res.statusCode = 404; res.end('{}');
        });
    }).listen(PORT_FAUX);

    execFileSync(process.execPath, [path.join(__dirname, '..', 'scripts', 'create-admin.js')], {
        env: { ...ENV, ADMIN_PRENOM: 'Ada', ADMIN_NOM: 'Admin', ADMIN_EMAIL: 'admin@test.local', ADMIN_PASSWORD: 'AdminTest123' }, stdio: 'pipe',
    });
    serveur = spawn(process.execPath, [path.join(__dirname, '..', 'server.js')], { env: ENV, stdio: 'pipe' });
    for (let i = 0; i < 50; i++) {
        try { await fetch(`${BASE}/test`); break; } catch { await new Promise((r) => setTimeout(r, 100)); }
    }
    jetonAdmin = (await appel('POST', '/auth/login', { email: 'admin@test.local', password: 'AdminTest123' }, null)).body.token;
    // Inscription (en attente) puis approbation par l'administrateur, puis connexion.
    await appel('POST', '/auth/register', { role: 'collaborateur', prenom: 'C', nom: 'D', email: 'c@test.local', password: 'Collab12345' }, null);
    const demande = (await appel('GET', '/admin/demandes', null, jetonAdmin)).body.demandes.find((u) => u.email === 'c@test.local');
    await appel('POST', `/admin/demandes/${demande.id}/approuver`, {}, jetonAdmin);
    jetonCollab = (await appel('POST', '/auth/login', { email: 'c@test.local', password: 'Collab12345' }, null)).body.token;
    assert.ok(jetonCollab);
});

after(() => { serveur && serveur.kill(); faux && faux.close(); fs.rmSync(DATA_DIR, { recursive: true, force: true }); });

let fournisseurId; let fournisseurPanneId; let modeleId; let modelePanneId;

test('sans configuration : erreur explicite, aucune réponse simulée', async () => {
    const r = await appel('POST', '/admin/ai/essai', { message: 'Bonjour' });
    assert.strictEqual(r.status, 503);
    assert.strictEqual(r.body.code, 'IA_NON_CONFIGUREE');
});

test('un collaborateur ne peut pas accéder aux Paramètres IA', async () => {
    assert.strictEqual((await appel('GET', '/admin/ai/etat', null, jetonCollab)).status, 403);
});

test('ajout d\'un fournisseur : clé chiffrée, jamais renvoyée', async () => {
    const r = await appel('POST', '/admin/ai/providers', { nom: 'Test', type: 'compatible_openai', baseUrl: `http://127.0.0.1:${PORT_FAUX}/v1`, cle: CLE_TEST });
    assert.strictEqual(r.status, 201);
    fournisseurId = r.body.fournisseur.id;
    assert.strictEqual(r.body.fournisseur.cleChiffree, undefined);
    assert.strictEqual(r.body.fournisseur.cleIndice, '…cdef');
    const brut = fs.readFileSync(path.join(DATA_DIR, 'ai_providers.json'), 'utf8');
    assert.ok(!brut.includes(CLE_TEST), 'clé en clair dans le fichier');
    const etat = await appel('GET', '/admin/ai/etat');
    assert.ok(!JSON.stringify(etat.body).includes(CLE_TEST));
    assert.ok(!JSON.stringify(etat.body).includes('cleChiffree'));
});

test('test de connexion : liste des modèles du fournisseur', async () => {
    const r = await appel('POST', `/admin/ai/providers/${fournisseurId}/test`);
    assert.strictEqual(r.body.success, true);
    assert.deepStrictEqual(r.body.modelesDisponibles.map((m) => m.id), ['modele-test', 'modele-test-2']);
});

test('ajout d\'un modèle : devient le modèle par défaut', async () => {
    const r = await appel('POST', '/admin/ai/models', { providerId: fournisseurId, modele: 'modele-test', libelle: 'Modèle test', prixEntree: 2, prixSortie: 10 });
    assert.strictEqual(r.status, 201);
    modeleId = r.body.modele.id;
    const etat = await appel('GET', '/admin/ai/etat');
    assert.strictEqual(etat.body.reglages.modeleDefautId, modeleId);
});

test('essai : vraie réponse du fournisseur, consommation et coût enregistrés', async () => {
    const r = await appel('POST', '/admin/ai/essai', { message: 'Bonjour' });
    assert.strictEqual(r.status, 200);
    assert.match(r.body.resultat.texte, /fournisseur de test/);
    assert.strictEqual(r.body.resultat.usage.coutEstime, 0.007); // 1000×2/1e6 + 500×10/1e6
    const derniere = recues.filter((x) => x.url.endsWith('/chat/completions')).pop();
    assert.strictEqual(derniere.corps.model, 'modele-test');
    const u = await appel('GET', '/admin/ai/usage');
    assert.strictEqual(u.body.consommation.totaux.reussies, 1);
    assert.strictEqual(u.body.consommation.totaux.tokensEntree, 1000);
    const brut = fs.readFileSync(path.join(DATA_DIR, 'ai_usage.json'), 'utf8');
    assert.ok(!brut.includes('Bonjour'), 'le contenu ne doit pas être journalisé');
});

test('bascule sur le modèle de secours quand le principal est en panne', async () => {
    fournisseurPanneId = (await appel('POST', '/admin/ai/providers', { nom: 'Panne', type: 'compatible_openai', baseUrl: `http://127.0.0.1:${PORT_FAUX}/panne`, cle: CLE_TEST })).body.fournisseur.id;
    modelePanneId = (await appel('POST', '/admin/ai/models', { providerId: fournisseurPanneId, modele: 'modele-panne' })).body.modele.id;
    const s = await appel('PUT', '/admin/ai/settings', { routes: { programme: { principalId: modelePanneId, secoursId: modeleId } } });
    assert.strictEqual(s.status, 200);
    const r = await appel('POST', '/admin/ai/essai', { message: 'Test', tache: 'programme' });
    assert.strictEqual(r.status, 200);
    assert.strictEqual(r.body.resultat.secours, true);
    assert.strictEqual(r.body.resultat.modele.id, modeleId);
});

test('clé refusée par le fournisseur : erreur sans bascule ni simulation', async () => {
    await appel('PUT', `/admin/ai/providers/${fournisseurId}`, { cle: 'sk-mauvaise-cle-123456' });
    const r = await appel('POST', '/admin/ai/essai', { message: 'Bonjour' });
    assert.strictEqual(r.status, 502);
    assert.strictEqual(r.body.code, 'CLE_INVALIDE');
    await appel('PUT', `/admin/ai/providers/${fournisseurId}`, { cle: CLE_TEST });
});

test('un modèle utilisé ne peut pas être supprimé', async () => {
    assert.strictEqual((await appel('DELETE', `/admin/ai/models/${modeleId}`)).status, 409);
});

test('quota mensuel atteint : requête refusée avant l\'appel au fournisseur, alerte créée', async () => {
    const avant = recues.length;
    const nb = (await appel('GET', '/admin/ai/usage')).body.consommation.totaux.requetes;
    await appel('PUT', '/admin/ai/settings', { quotas: { requetesParMois: nb, seuilAlerte: 80 } });
    const r = await appel('POST', '/admin/ai/essai', { message: 'Bonjour' });
    assert.strictEqual(r.status, 429);
    assert.strictEqual(r.body.code, 'QUOTA_ATTEINT');
    assert.strictEqual(recues.length, avant);
    await appel('PUT', '/admin/ai/settings', { quotas: { requetesParMois: nb + 1, seuilAlerte: 50 } });
    await appel('POST', '/admin/ai/essai', { message: 'Bonjour' });
    const etat = await appel('GET', '/admin/ai/etat');
    assert.ok(etat.body.alertes.length >= 1);
});
