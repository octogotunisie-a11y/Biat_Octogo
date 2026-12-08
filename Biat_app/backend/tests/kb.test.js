// Tests d'intégration : Knowledge Bank (dépôts, droits, versions, recherche, questions).
// Documents fictifs générés à la volée ; fournisseur IA local de test.
const { test, before, after } = require('node:test');
const assert = require('node:assert');
const { spawn, execFileSync } = require('node:child_process');
const http = require('node:http');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const fab = require('./outils/fichiers');

const PORT = 5202;
const PORT_FAUX = 5203;
const BASE = `http://127.0.0.1:${PORT}/api`;
const DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'octogo-kb-'));
const STORAGE_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'octogo-kb-fichiers-'));
const CLE = 'sk-kb-test-0123456789';
const ENV = { ...process.env, PORT: String(PORT), DATA_DIR, STORAGE_DIR, JWT_SECRET: 'secret-de-test-uniquement', NODE_ENV: 'test', IA_ACTIVEE: 'true', AI_KEYS_MASTER_KEY: 'cle-maitre-de-test-uniquement-0123456789' };
let serveur; let faux;
const j = {}; const ids = {};
const appelsChat = [];
let pdfLcb;

// Embeddings de test : sac de mots haché sur 256 dimensions (proximité lexicale réelle).
const vecteur = (t) => {
    const v = new Array(256).fill(0);
    for (const m of t.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').split(/[^a-z0-9]+/).filter((x) => x.length > 2)) {
        let h = 0; for (const c of m) h = (h * 31 + c.charCodeAt(0)) % 256; v[h] += 1;
    }
    return v;
};

const appel = async (methode, chemin, corps, jeton) => {
    const r = await fetch(BASE + chemin, {
        method: methode,
        headers: { 'Content-Type': 'application/json', ...(jeton ? { Authorization: `Bearer ${jeton}` } : {}) },
        body: corps ? JSON.stringify(corps) : undefined,
    });
    return { status: r.status, body: await r.json().catch(() => ({})) };
};
const deposer = async (chemin, jeton, buffer, nom, champs = {}) => {
    const fd = new FormData();
    fd.append('fichier', new Blob([buffer]), nom);
    for (const [k, v] of Object.entries(champs)) fd.append(k, Array.isArray(v) ? JSON.stringify(v) : v);
    const r = await fetch(BASE + chemin, { method: 'POST', headers: { Authorization: `Bearer ${jeton}` }, body: fd });
    return { status: r.status, body: await r.json().catch(() => ({})) };
};
const attendre = (ms) => new Promise((r) => setTimeout(r, ms));

before(async () => {
    faux = http.createServer((req, res) => {
        let b = ''; req.on('data', (c) => { b += c; });
        req.on('end', () => {
            res.setHeader('Content-Type', 'application/json');
            if (req.headers.authorization !== `Bearer ${CLE}`) { res.statusCode = 401; return res.end('{}'); }
            const corps = b ? JSON.parse(b) : {};
            if (req.url.endsWith('/embeddings')) {
                return res.end(JSON.stringify({ data: corps.input.map((t, i) => ({ index: i, embedding: vecteur(t) })), usage: { prompt_tokens: 10 } }));
            }
            if (req.url.endsWith('/chat/completions')) {
                appelsChat.push(corps);
                return res.end(JSON.stringify({ choices: [{ message: { content: 'La déclaration de soupçon est adressée à la CTAF [1].' }, finish_reason: 'stop' }], usage: { prompt_tokens: 300, completion_tokens: 20 } }));
            }
            res.statusCode = 404; res.end('{}');
        });
    }).listen(PORT_FAUX);

    execFileSync(process.execPath, [path.join(__dirname, '..', 'scripts', 'create-admin.js')], {
        env: { ...ENV, ADMIN_PRENOM: 'Ada', ADMIN_NOM: 'Admin', ADMIN_EMAIL: 'ada@test.local', ADMIN_PASSWORD: 'AdminTest123' }, stdio: 'pipe',
    });
    serveur = spawn(process.execPath, [path.join(__dirname, '..', 'server.js')], { env: ENV, stdio: 'pipe' });
    for (let i = 0; i < 50; i++) {
        try { await fetch(`${BASE}/test`); break; } catch { await attendre(100); }
    }
    j.ada = (await appel('POST', '/auth/login', { email: 'ada@test.local', password: 'AdminTest123' })).body.token;
    for (const [role, prenom, profil] of [
        ['formateur', 'Fanny', { specialite: 'Conformité', domainesExpertise: ['LCB-FT'] }],
        ['collaborateur', 'Cora', { departement: 'Agences', fonction: 'Conseillère' }],
    ]) {
        const r = await appel('POST', '/admin/users', { role, prenom, nom: 'Test', email: `${prenom.toLowerCase()}@test.local`, password: 'MotDePasse123', ...profil }, j.ada);
        ids[prenom] = r.body.user.id;
        j[prenom] = (await appel('POST', '/auth/login', { email: `${prenom.toLowerCase()}@test.local`, password: 'MotDePasse123' })).body.token;
    }
});

after(() => {
    serveur && serveur.kill(); faux && faux.close();
    fs.rmSync(DATA_DIR, { recursive: true, force: true }); fs.rmSync(STORAGE_DIR, { recursive: true, force: true });
});

test('dépôt admin d\'un PDF : publié, extraits avec numéros de page, fichier privé', async () => {
    const buffer = pdfLcb = await fab.pdf([
        'Procédure LCB-FT. Toute opération inhabituelle fait l\'objet d\'un examen renforcé.',
        'La déclaration de soupçon est transmise à la CTAF par le correspondant conformité.',
    ]);
    const r = await deposer('/kb/documents', j.ada, buffer, 'procedure-lcbft.pdf', { titre: 'Procédure LCB-FT', categorie: 'Conformité', tags: ['LCB-FT', 'CTAF'] });
    assert.strictEqual(r.status, 201, JSON.stringify(r.body));
    assert.strictEqual(r.body.document.statut, 'publie');
    assert.ok(r.body.document.nbExtraits >= 1);
    assert.strictEqual(r.body.document.fichier.stockage, undefined);
    ids.lcb = r.body.document.id;
    assert.strictEqual(fs.readdirSync(path.join(STORAGE_DIR, 'kb')).length, 1);
    // L'ancien accès statique /uploads n'existe plus.
    assert.strictEqual((await fetch(`http://127.0.0.1:${PORT}/uploads/documents/x.pdf`)).status, 404);
});

test('formats et contenus refusés : extension, signature, doublon', async () => {
    assert.strictEqual((await deposer('/kb/documents', j.ada, Buffer.from('MZ...'), 'outil.exe', { titre: 'X' })).status, 400);
    const faux = await deposer('/kb/documents', j.ada, Buffer.from('pas un pdf'), 'faux.pdf', { titre: 'X' });
    assert.strictEqual(faux.status, 400);
    assert.match(faux.body.message, /ne correspond pas/);
    const d = await deposer('/kb/documents', j.ada, pdfLcb, 'copie.pdf', { titre: 'Copie' });
    assert.strictEqual(d.status, 400);
    assert.match(d.body.message, /déjà présent/);
});

test('sans IA configurée : recherche par mots-clés, question refusée sans réponse inventée', async () => {
    const r = await appel('GET', `/kb/recherche?q=${encodeURIComponent('déclaration de soupçon')}`, null, j.Cora);
    assert.strictEqual(r.status, 200);
    assert.strictEqual(r.body.mode, 'mots_cles');
    assert.strictEqual(r.body.resultats[0].documentId, ids.lcb);
    assert.strictEqual(r.body.resultats[0].reference, 'p. 2');
    const q = await appel('POST', '/kb/question', { question: 'À qui transmettre une déclaration de soupçon ?' }, j.Cora);
    assert.strictEqual(q.status, 503);
    assert.strictEqual(q.body.code, 'IA_NON_CONFIGUREE');
});

test('contribution d\'un formateur : en attente, invisible des collaborateurs, puis validée', async () => {
    const r = await deposer('/kb/documents', j.Fanny, await fab.docx(['Guide d\'accueil en agence', 'Le conseiller vérifie la pièce d\'identité du client.']), 'accueil.docx', { titre: 'Guide d\'accueil', categorie: 'Réseau' });
    assert.strictEqual(r.status, 201);
    assert.strictEqual(r.body.document.statut, 'en_attente');
    ids.accueil = r.body.document.id;
    assert.ok(!(await appel('GET', '/kb/documents', null, j.Cora)).body.documents.some((d) => d.id === ids.accueil));
    assert.strictEqual((await appel('GET', `/kb/documents/${ids.accueil}`, null, j.Cora)).status, 404);
    assert.ok((await appel('GET', '/kb/documents?mes=1', null, j.Fanny)).body.documents.some((d) => d.id === ids.accueil));
    assert.strictEqual((await appel('POST', `/kb/documents/${ids.accueil}/decision`, { decision: 'rejeter' }, j.ada)).status, 400);
    assert.strictEqual((await appel('POST', `/kb/documents/${ids.accueil}/decision`, { decision: 'publier' }, j.Fanny)).status, 403);
    const v = await appel('POST', `/kb/documents/${ids.accueil}/decision`, { decision: 'publier' }, j.ada);
    assert.strictEqual(v.body.document.statut, 'publie');
    assert.ok((await appel('GET', '/kb/documents', null, j.Cora)).body.documents.some((d) => d.id === ids.accueil));
    const n = await appel('GET', '/notifications', null, j.Fanny);
    assert.ok(n.body.notifications.some((x) => x.titre === 'Contribution publiée'));
});

test('document réservé aux formateurs : ni liste, ni recherche, ni téléchargement pour un collaborateur', async () => {
    const r = await deposer('/kb/documents', j.ada, await fab.pptx([['Grille d\'évaluation des formateurs', 'Critère confidentiel : animation']]), 'grille.pptx', { titre: 'Grille formateurs', rolesAutorises: ['formateur'] });
    ids.grille = r.body.document.id;
    assert.strictEqual((await appel('GET', `/kb/documents/${ids.grille}`, null, j.Cora)).status, 404);
    assert.strictEqual((await fetch(`${BASE}/kb/documents/${ids.grille}/fichier`, { headers: { Authorization: `Bearer ${j.Cora}` } })).status, 404);
    const s = await appel('GET', '/kb/recherche?q=grille%20evaluation%20formateurs', null, j.Cora);
    assert.ok(!s.body.resultats.some((x) => x.documentId === ids.grille));
    const sf = await appel('GET', '/kb/recherche?q=grille%20evaluation%20formateurs', null, j.Fanny);
    assert.strictEqual(sf.body.resultats[0].documentId, ids.grille);
    assert.strictEqual(sf.body.resultats[0].reference, 'diapositive 1');
});

test('téléchargement authentifié du fichier d\'origine', async () => {
    const r = await fetch(`${BASE}/kb/documents/${ids.lcb}/fichier`, { headers: { Authorization: `Bearer ${j.Cora}` } });
    assert.strictEqual(r.status, 200);
    assert.strictEqual(r.headers.get('content-type'), 'application/pdf');
    assert.ok((await r.arrayBuffer()).byteLength > 500);
    assert.strictEqual((await fetch(`${BASE}/kb/documents/${ids.lcb}/fichier`)).status, 401);
});

test('avec IA : embeddings calculés, recherche hybride, réponse citée limitée aux sources autorisées', async () => {
    const p = await appel('POST', '/admin/ai/providers', { nom: 'Local', type: 'compatible_openai', baseUrl: `http://127.0.0.1:${PORT_FAUX}/v1`, cle: CLE }, j.ada);
    const fid = p.body.fournisseur.id;
    await appel('POST', '/admin/ai/models', { providerId: fid, modele: 'chat-test', libelle: 'Chat test' }, j.ada);
    const e = await appel('POST', '/admin/ai/models', { providerId: fid, modele: 'emb-test', libelle: 'Embeddings test', usage: 'embeddings' }, j.ada);
    await appel('PUT', '/admin/ai/settings', { routes: { embeddings: { principalId: e.body.modele.id } } }, j.ada);
    for (const id of [ids.lcb, ids.accueil, ids.grille]) {
        const r = await appel('POST', `/kb/documents/${id}/embeddings`, null, j.ada);
        assert.strictEqual(r.body.document.embeddings.etat, 'ok');
    }
    const s = await appel('GET', `/kb/recherche?q=${encodeURIComponent('soupçon CTAF')}`, null, j.Cora);
    assert.strictEqual(s.body.mode, 'hybride');
    assert.strictEqual(s.body.resultats[0].documentId, ids.lcb);

    const q = await appel('POST', '/kb/question', { question: 'À qui transmettre une déclaration de soupçon ?' }, j.Cora);
    assert.strictEqual(q.status, 200, JSON.stringify(q.body));
    assert.match(q.body.reponse, /CTAF \[1\]/);
    assert.strictEqual(q.body.sources[0].documentId, ids.lcb);
    const envoye = JSON.stringify(appelsChat.at(-1));
    assert.ok(envoye.includes('CTAF'));
    assert.ok(!envoye.includes('Critère confidentiel'), 'un document non autorisé a été envoyé au modèle');
});

test('question hors sujet : le modèle n\'est pas appelé', async () => {
    const avant = appelsChat.length;
    const q = await appel('POST', '/kb/question', { question: 'Quelle est la recette du couscous ?' }, j.Cora);
    assert.strictEqual(q.status, 200);
    assert.strictEqual(q.body.reponse, null);
    assert.strictEqual(appelsChat.length, avant);
});

test('nouvelle version : la précédente est archivée et sort des recherches', async () => {
    const buffer = await fab.pdf(['Procédure LCB-FT, version 2. La déclaration de soupçon est transmise à la CTAF sous 24 heures.']);
    const r = await deposer(`/kb/documents/${ids.lcb}/versions`, j.ada, buffer, 'procedure-lcbft-v2.pdf', {});
    assert.strictEqual(r.status, 201, JSON.stringify(r.body));
    assert.strictEqual(r.body.document.version, 2);
    assert.strictEqual(r.body.document.titre, 'Procédure LCB-FT');
    await attendre(300);
    const ancien = await appel('GET', `/kb/documents/${ids.lcb}`, null, j.ada);
    assert.strictEqual(ancien.body.document.statut, 'archive');
    assert.strictEqual(ancien.body.versions.length, 2);
    const s = await appel('GET', '/kb/recherche?q=declaration%20soupcon', null, j.Cora);
    assert.ok(s.body.resultats.every((x) => x.documentId !== ids.lcb));
    assert.ok(s.body.resultats.some((x) => x.documentId === r.body.document.id));
});

test('droits et audit : un collaborateur ne dépose pas ; questions journalisées sans leur contenu', async () => {
    assert.strictEqual((await deposer('/kb/documents', j.Cora, Buffer.from('Note'), 'note.txt', { titre: 'Note' })).status, 403);
    const a = await appel('GET', '/admin/audit', null, j.ada);
    const brut = JSON.stringify(a.body);
    assert.ok(brut.includes('kb.question'));
    assert.ok(!brut.includes('déclaration de soupçon ?'));
});
