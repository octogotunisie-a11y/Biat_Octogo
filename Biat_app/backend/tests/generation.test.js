// Tests d'intégration : génération IA de programmes et de contenus
// (sources, versions, validation humaine, transformation en programme et formation).
const { test, before, after } = require('node:test');
const assert = require('node:assert');
const { spawn, execFileSync } = require('node:child_process');
const http = require('node:http');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const fab = require('./outils/fichiers');

const PORT = 5204;
const PORT_FAUX = 5205;
const BASE = `http://127.0.0.1:${PORT}/api`;
const DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'octogo-gen-'));
const STORAGE_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'octogo-gen-fichiers-'));
const CLE = 'sk-gen-test-0123456789';
const ENV = { ...process.env, PORT: String(PORT), DATA_DIR, STORAGE_DIR, JWT_SECRET: 'secret-de-test-uniquement', NODE_ENV: 'test', IA_ACTIVEE: 'true', AI_KEYS_MASTER_KEY: 'cle-maitre-de-test-uniquement-0123456789', VALIDATION_QUATRE_YEUX: 'true' };
let serveur; let faux;
const j = {}; const ids = {};
const recus = [];

const PROGRAMME = {
    titre: 'Maîtriser la LCB-FT en agence', objectifGeneral: 'Appliquer les obligations de vigilance.',
    objectifsPedagogiques: ['Identifier une opération atypique', 'Rédiger une déclaration de soupçon'],
    publicCible: 'Chargés de clientèle', prerequis: 'Aucun', dureeHeures: 7, modalite: 'presentiel',
    modules: [
        { titre: 'Cadre et obligations', dureeHeures: 3, objectifs: ['Connaître le cadre'], contenus: ['Vigilance'], methodes: ['Exposé'], evaluation: 'Quiz', sources: [1] },
        { titre: 'Déclaration de soupçon', dureeHeures: 4, objectifs: ['Déclarer'], contenus: ['CTAF'], methodes: ['Cas pratique'], evaluation: 'Cas', sources: [2] },
    ],
    evaluation: { avant: 'Positionnement', pendant: 'Quiz', apres: 'Suivi à 3 mois' }, pointsAVerifier: ['Seuils internes'],
};

const appel = async (methode, chemin, corps, jeton = j.ada) => {
    const r = await fetch(BASE + chemin, {
        method: methode,
        headers: { 'Content-Type': 'application/json', ...(jeton ? { Authorization: `Bearer ${jeton}` } : {}) },
        body: corps ? JSON.stringify(corps) : undefined,
    });
    return { status: r.status, body: await r.json().catch(() => ({})) };
};
const formulaire = async (chemin, champs, fichiers = [], jeton = j.ada) => {
    const fd = new FormData();
    for (const [k, v] of Object.entries(champs)) fd.append(k, Array.isArray(v) ? JSON.stringify(v) : String(v));
    for (const [buffer, nom] of fichiers) fd.append('fichiers', new Blob([buffer]), nom);
    const r = await fetch(BASE + chemin, { method: 'POST', headers: { Authorization: `Bearer ${jeton}` }, body: fd });
    return { status: r.status, body: await r.json().catch(() => ({})) };
};

before(async () => {
    faux = http.createServer((req, res) => {
        let b = ''; req.on('data', (c) => { b += c; });
        req.on('end', () => {
            res.setHeader('Content-Type', 'application/json');
            const corps = b ? JSON.parse(b) : {};
            if (req.url.endsWith('/chat/completions')) {
                recus.push(corps);
                const demande = corps.messages.map((m) => m.content).join('\n');
                let contenu;
                if (demande.includes('PANNE_JSON')) contenu = 'Désolé, voici une réponse sans JSON.';
                else if (corps.response_format) {
                    contenu = JSON.stringify(demande.includes('Corrige-la') ? { ...PROGRAMME, titre: 'Maîtriser la LCB-FT en agence (révisé)' } : PROGRAMME);
                } else contenu = '## Question 1\nQui reçoit la déclaration de soupçon ?\nA. La BCT B. La CTAF C. Le client D. L\'agence\nRéponse : B [1]\n\n## Points à vérifier\nAucun';
                return res.end(JSON.stringify({ choices: [{ message: { content: contenu }, finish_reason: 'stop' }], usage: { prompt_tokens: 900, completion_tokens: 400 } }));
            }
            res.statusCode = 404; res.end('{}');
        });
    }).listen(PORT_FAUX);

    const creerAdmin = (prenom, email) => execFileSync(process.execPath, [path.join(__dirname, '..', 'scripts', 'create-admin.js')], {
        env: { ...ENV, ADMIN_PRENOM: prenom, ADMIN_NOM: 'Admin', ADMIN_EMAIL: email, ADMIN_PASSWORD: 'AdminTest123' }, stdio: 'pipe',
    });
    creerAdmin('Ada', 'ada@test.local');
    creerAdmin('Bob', 'bob@test.local');
    serveur = spawn(process.execPath, [path.join(__dirname, '..', 'server.js')], { env: ENV, stdio: 'pipe' });
    for (let i = 0; i < 50; i++) {
        try { await fetch(`${BASE}/test`); break; } catch { await new Promise((r) => setTimeout(r, 100)); }
    }
    j.ada = (await appel('POST', '/auth/login', { email: 'ada@test.local', password: 'AdminTest123' }, null)).body.token;
    j.bob = (await appel('POST', '/auth/login', { email: 'bob@test.local', password: 'AdminTest123' }, null)).body.token;
    const c = await appel('POST', '/admin/users', { role: 'collaborateur', prenom: 'Cora', nom: 'Test', email: 'cora@test.local', password: 'MotDePasse123', departement: 'A', fonction: 'B' });
    j.cora = (await appel('POST', '/auth/login', { email: 'cora@test.local', password: 'MotDePasse123' }, null)).body.token;
    assert.ok(c.body.user);
    // Une source de la Knowledge Bank.
    const fd = new FormData();
    fd.append('fichier', new Blob([await fab.pdf(['Vigilance constante sur les opérations.', 'La déclaration de soupçon est adressée à la CTAF.'])]), 'lcb.pdf');
    fd.append('titre', 'Procédure LCB-FT');
    const kb = await (await fetch(`${BASE}/kb/documents`, { method: 'POST', headers: { Authorization: `Bearer ${j.ada}` }, body: fd })).json();
    ids.kb = kb.document.id;
});

after(() => {
    serveur && serveur.kill(); faux && faux.close();
    fs.rmSync(DATA_DIR, { recursive: true, force: true }); fs.rmSync(STORAGE_DIR, { recursive: true, force: true });
});

test('sans IA configurée : refus explicite, rien n\'est créé', async () => {
    const r = await formulaire('/generation-ia', { type: 'programme', theme: 'LCB-FT' });
    assert.strictEqual(r.status, 503);
    assert.strictEqual(r.body.code, 'IA_NON_CONFIGUREE');
    assert.strictEqual((await appel('GET', '/generation-ia')).body.total, 0);
});

test('réservé aux administrateurs', async () => {
    assert.strictEqual((await appel('GET', '/generation-ia', null, j.cora)).status, 403);
});

test('génération d\'un programme à partir d\'un document KB : sources numérotées transmises et conservées', async () => {
    const p = await appel('POST', '/admin/ai/providers', { nom: 'Local', type: 'compatible_openai', baseUrl: `http://127.0.0.1:${PORT_FAUX}/v1`, cle: CLE });
    await appel('POST', '/admin/ai/models', { providerId: p.body.fournisseur.id, modele: 'chat-test', libelle: 'Chat test' });
    const r = await formulaire('/generation-ia', { type: 'programme', theme: 'LCB-FT en agence', publicCible: 'Chargés de clientèle', dureeHeures: 7, kbIds: [ids.kb] });
    assert.strictEqual(r.status, 201, JSON.stringify(r.body));
    const g = r.body.generation;
    ids.prog = g.id;
    assert.strictEqual(g.titre, 'Maîtriser la LCB-FT en agence');
    assert.strictEqual(g.versions.length, 1);
    assert.strictEqual(g.versions[0].origine, 'ia');
    assert.strictEqual(g.versions[0].modele, 'Chat test');
    assert.strictEqual(g.versions[0].sources[0].titre, 'Procédure LCB-FT');
    assert.strictEqual(g.versions[0].sources[0].reference, 'p. 1');
    const envoye = recus.at(-1).messages.map((m) => m.content).join('\n');
    assert.ok(envoye.includes('[2] Procédure LCB-FT (p. 2)'));
    assert.ok(envoye.includes('CTAF'));
});

test('contenu (quiz) à partir d\'un fichier déposé ; fichier illisible refusé', async () => {
    const docx = await fab.docx(['Le correspondant conformité transmet la déclaration à la CTAF.']);
    const r = await formulaire('/generation-ia', { type: 'contenu', typeContenu: 'quiz', nbQuestions: 5, theme: 'Déclaration de soupçon' }, [[docx, 'note.docx']]);
    assert.strictEqual(r.status, 201, JSON.stringify(r.body));
    assert.match(r.body.generation.versions[0].contenu, /CTAF/);
    assert.strictEqual(r.body.generation.versions[0].sources[0].titre, 'note.docx');
    ids.quiz = r.body.generation.id;
    const d = await appel('GET', `/generation-ia/${ids.quiz}`);
    assert.deepStrictEqual(d.body.generation.fichiers.map((f) => f.nom), ['note.docx']);
    const mauvais = await formulaire('/generation-ia', { type: 'contenu', theme: 'X' }, [[Buffer.from('pas un pdf'), 'faux.pdf']]);
    assert.strictEqual(mauvais.status, 400);
});

test('réponse IA illisible : erreur, aucune version inventée', async () => {
    const r = await formulaire('/generation-ia', { type: 'programme', theme: 'PANNE_JSON' });
    assert.strictEqual(r.status, 502);
    assert.strictEqual(r.body.code, 'REPONSE_INVALIDE');
    const g = await appel('GET', `/generation-ia/${r.body.generationId}`);
    assert.strictEqual(g.body.generation.versions.length, 0);
    assert.ok(g.body.generation.derniereErreur);
});

test('versions : régénération avec consigne puis correction humaine, l\'historique est conservé', async () => {
    const r = await appel('POST', `/generation-ia/${ids.prog}/regenerer`, { consigne: 'Ajoute un cas pratique.' });
    assert.strictEqual(r.status, 200);
    assert.strictEqual(r.body.generation.versions.length, 2);
    assert.strictEqual(r.body.generation.versions[1].consigne, 'Ajoute un cas pratique.');
    const corrige = { ...r.body.generation.versions[1].contenu, titre: 'LCB-FT en agence : vigilance et déclaration' };
    const h = await appel('POST', `/generation-ia/${ids.prog}/versions`, { contenu: corrige, commentaire: 'Titre ajusté' });
    assert.strictEqual(h.status, 200);
    assert.strictEqual(h.body.generation.versions.length, 3);
    assert.strictEqual(h.body.generation.versions[2].origine, 'humain');
    assert.strictEqual(h.body.generation.titre, 'LCB-FT en agence : vigilance et déclaration');
    assert.strictEqual((await appel('POST', `/generation-ia/${ids.prog}/versions`, { contenu: { titre: 'Sans modules' } })).status, 400);
});

test('validation humaine à quatre yeux, puis contenu figé', async () => {
    assert.strictEqual((await appel('POST', `/generation-ia/${ids.prog}/creer-programme`)).status, 409);
    assert.strictEqual((await appel('POST', `/generation-ia/${ids.prog}/transition`, { action: 'soumettre' })).status, 200);
    assert.strictEqual((await appel('POST', `/generation-ia/${ids.prog}/transition`, { action: 'valider' })).status, 403);
    assert.strictEqual((await appel('POST', `/generation-ia/${ids.prog}/transition`, { action: 'rejeter' }, j.bob)).status, 400);
    const v = await appel('POST', `/generation-ia/${ids.prog}/transition`, { action: 'valider' }, j.bob);
    assert.strictEqual(v.body.generation.statut, 'valide');
    assert.strictEqual(v.body.generation.validation.version, 3);
    assert.strictEqual((await appel('POST', `/generation-ia/${ids.prog}/regenerer`, {})).status, 409);
    assert.strictEqual((await appel('DELETE', `/generation-ia/${ids.prog}`)).status, 409);
});

test('programme validé → programme et formation en brouillon, avec traçabilité IA', async () => {
    const r = await appel('POST', `/generation-ia/${ids.prog}/creer-programme`, { formation: true });
    assert.strictEqual(r.status, 201);
    const prog = (await appel('GET', '/programmes')).body.programmes.find((p) => p.id === r.body.programmeId);
    assert.strictEqual(prog.titre, 'LCB-FT en agence : vigilance et déclaration');
    assert.strictEqual(prog.origineIA.version, 3);
    assert.strictEqual(prog.origineIA.validePar, 'Bob Admin');
    const f = await appel('GET', `/formations/${r.body.formationId}`);
    assert.strictEqual(f.body.formation.statut, 'brouillon');
    assert.strictEqual(f.body.formation.programmeId, r.body.programmeId);
    assert.strictEqual(f.body.formation.dureeHeures, 7);
    assert.strictEqual((await appel('POST', `/generation-ia/${ids.prog}/creer-programme`)).status, 409);
});

test('export Markdown : mention IA, validation et sources', async () => {
    const r = await fetch(`${BASE}/generation-ia/${ids.prog}/export?version=3`, { headers: { Authorization: `Bearer ${j.ada}` } });
    const t = await r.text();
    assert.strictEqual(r.status, 200);
    assert.match(t, /Validé par Bob Admin/);
    assert.match(t, /## Module 2 — Déclaration de soupçon/);
    assert.match(t, /\[1\] Procédure LCB-FT \(p\. 1\)/);
    const v1 = await (await fetch(`${BASE}/generation-ia/${ids.prog}/export?version=1`, { headers: { Authorization: `Bearer ${j.ada}` } })).text();
    assert.match(v1, /Généré par IA \(Chat test\)/);
    assert.match(v1, /Non validé/);
});

test('audit : générations et validations tracées', async () => {
    const actions = JSON.stringify((await appel('GET', '/admin/audit')).body);
    for (const a of ['generation.creation', 'generation.version_ia', 'generation.version_humaine', 'generation.valider', 'generation.creer_programme']) {
        assert.ok(actions.includes(a), `${a} absent`);
    }
});
