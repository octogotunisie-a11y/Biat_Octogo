// Tests d'intégration : formations (cycle de vie, validation, affectations, droits).
// Données fictives dans un dossier temporaire ; backend/data n'est pas touché.
const { test, before, after } = require('node:test');
const assert = require('node:assert');
const { spawn, execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const PORT = 5201;
const BASE = `http://127.0.0.1:${PORT}/api`;
const DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'octogo-formations-'));
const ENV = { ...process.env, PORT: String(PORT), DATA_DIR, JWT_SECRET: 'secret-de-test-uniquement', NODE_ENV: 'test', VALIDATION_QUATRE_YEUX: 'true' };
let serveur;
const j = {}; // jetons
const ids = {};

const appel = async (methode, chemin, corps, jeton) => {
    const r = await fetch(BASE + chemin, {
        method: methode,
        headers: { 'Content-Type': 'application/json', ...(jeton ? { Authorization: `Bearer ${jeton}` } : {}) },
        body: corps ? JSON.stringify(corps) : undefined,
    });
    return { status: r.status, body: await r.json().catch(() => ({})) };
};
const connexion = async (email, password) => (await appel('POST', '/auth/login', { email, password })).body.token;

before(async () => {
    // Une formation au format historique, pour vérifier la migration 002.
    fs.writeFileSync(path.join(DATA_DIR, 'formations.json'), JSON.stringify([
        { id: 1000, nom: 'Ancienne formation', statut: 'planifiee', dateDebut: '2026-03-02', horaires: '09:00-12:30', lieu: 'Tunis', participantsIds: [5], sessions: [] },
    ]));
    const creerAdmin = (prenom, email) => execFileSync(process.execPath, [path.join(__dirname, '..', 'scripts', 'create-admin.js')], {
        env: { ...ENV, ADMIN_PRENOM: prenom, ADMIN_NOM: 'Admin', ADMIN_EMAIL: email, ADMIN_PASSWORD: 'AdminTest123' }, stdio: 'pipe',
    });
    creerAdmin('Ada', 'ada@test.local');
    creerAdmin('Bob', 'bob@test.local');
    serveur = spawn(process.execPath, [path.join(__dirname, '..', 'server.js')], { env: ENV, stdio: 'pipe' });
    for (let i = 0; i < 50; i++) {
        try { await fetch(`${BASE}/test`); break; } catch { await new Promise((r) => setTimeout(r, 100)); }
    }
    j.ada = await connexion('ada@test.local', 'AdminTest123');
    j.bob = await connexion('bob@test.local', 'AdminTest123');
    const comptes = [
        ['formateur', 'Fanny', 'fanny@test.local', { specialite: 'Conformité', domainesExpertise: ['LCB-FT'] }],
        ['collaborateur', 'Cora', 'cora@test.local', { departement: 'Agences', fonction: 'Chargée de clientèle' }],
        ['collaborateur', 'Carl', 'carl@test.local', { departement: 'Crédit', fonction: 'Analyste' }],
    ];
    for (const [role, prenom, email, profil] of comptes) {
        const r = await appel('POST', '/admin/users', { role, prenom, nom: 'Test', email, password: 'MotDePasse123', ...profil }, j.ada);
        assert.strictEqual(r.status, 201, JSON.stringify(r.body));
        ids[prenom] = r.body.user.id;
        j[prenom] = await connexion(email, 'MotDePasse123');
    }
});

after(() => { serveur && serveur.kill(); fs.rmSync(DATA_DIR, { recursive: true, force: true }); });

test('migration 002 : ancienne formation convertie sans perte', async () => {
    const r = await appel('GET', '/formations/1000', null, j.ada);
    assert.strictEqual(r.status, 200);
    const f = r.body.formation;
    assert.strictEqual(f.titre, 'Ancienne formation');
    assert.strictEqual(f.statut, 'publiee');
    assert.strictEqual(f.sessions[0].heureDebut, '09:00');
    assert.deepStrictEqual(f.participantsIds, [5]); // champ historique conservé
});

test('création en brouillon, fiche incomplète refusée à la soumission', async () => {
    const r = await appel('POST', '/formations', { titre: 'Lutte anti-blanchiment', modalite: 'presentiel' }, j.ada);
    assert.strictEqual(r.status, 201);
    assert.strictEqual(r.body.formation.statut, 'brouillon');
    ids.f = r.body.formation.id;
    const s = await appel('POST', `/formations/${ids.f}/transition`, { action: 'soumettre' }, j.ada);
    assert.strictEqual(s.status, 400);
    assert.ok(s.body.manques.includes('au moins une session'));
});

test('contrôles : horaires, comptes inexistants, capacité', async () => {
    let r = await appel('PUT', `/formations/${ids.f}`, { sessions: [{ date: '2026-12-20', heureDebut: '14:00', heureFin: '09:00' }] }, j.ada);
    assert.strictEqual(r.status, 400);
    r = await appel('PUT', `/formations/${ids.f}`, { formateurIds: [ids.Cora] }, j.ada); // une collaboratrice n'est pas formatrice
    assert.strictEqual(r.status, 400);
    r = await appel('PUT', `/formations/${ids.f}`, { capacite: 1, participantIds: [ids.Cora, ids.Carl] }, j.ada);
    assert.strictEqual(r.status, 400);
    assert.match(r.body.message, /Capacité/);
});

test('soumission puis validation à quatre yeux', async () => {
    const complet = {
        description: 'Obligations de vigilance et déclaration de soupçon.',
        objectifs: ['Identifier une opération suspecte', 'Appliquer la procédure interne'],
        dureeHeures: 7, capacite: 10,
        formateurIds: [ids.Fanny], participantIds: [ids.Cora],
        sessions: [{ date: '2026-12-20', heureDebut: '09:00', heureFin: '12:30', lieu: 'Siège', formateurId: ids.Fanny }],
    };
    assert.strictEqual((await appel('PUT', `/formations/${ids.f}`, complet, j.ada)).status, 200);
    assert.strictEqual((await appel('POST', `/formations/${ids.f}/transition`, { action: 'soumettre' }, j.ada)).status, 200);
    // Figée pendant la validation.
    assert.strictEqual((await appel('PUT', `/formations/${ids.f}`, { titre: 'Autre' }, j.ada)).status, 409);
    // Ada a soumis : elle ne peut pas valider.
    assert.strictEqual((await appel('POST', `/formations/${ids.f}/transition`, { action: 'valider' }, j.ada)).status, 403);
    const v = await appel('POST', `/formations/${ids.f}/transition`, { action: 'valider' }, j.bob);
    assert.strictEqual(v.status, 200);
    assert.strictEqual(v.body.formation.statut, 'publiee');
    assert.deepStrictEqual(v.body.formation.historique.map((h) => h.action), ['creation', 'soumettre', 'valider']);
});

test('rejet sans commentaire refusé ; transition impossible refusée', async () => {
    const r = await appel('POST', `/formations/${ids.f}/transition`, { action: 'cloturer' }, j.ada);
    assert.strictEqual(r.status, 409);
    const a = await appel('POST', `/formations/${ids.f}/transition`, { action: 'annuler' }, j.ada);
    assert.strictEqual(a.status, 400);
});

test('après publication : contenu verrouillé, logistique modifiable, notification envoyée', async () => {
    assert.strictEqual((await appel('PUT', `/formations/${ids.f}`, { description: 'Changée' }, j.ada)).status, 409);
    const r = await appel('PUT', `/formations/${ids.f}`, { participantIds: [ids.Cora, ids.Carl] }, j.ada);
    assert.strictEqual(r.status, 200);
    const n = await appel('GET', '/notifications', null, j.Carl);
    assert.ok(n.body.notifications.some((x) => x.titre === 'Nouvelle formation'));
});

test('espaces : le formateur et les collaborateurs voient leurs formations, pas celles des autres', async () => {
    const fo = await appel('GET', '/formations/mes-formations', null, j.Fanny);
    assert.strictEqual(fo.status, 200);
    assert.deepStrictEqual(fo.body.formations.map((f) => f.id), [ids.f]);
    assert.strictEqual(fo.body.formations[0].participants.length, 2);
    const co = await appel('GET', '/formations/mes-formations', null, j.Cora);
    assert.strictEqual(co.body.formations.length, 1);
    assert.strictEqual(co.body.formations[0].participants, undefined); // pas la liste des collègues
    assert.strictEqual(co.body.formations[0].historique, undefined);
});

test('droits : un collaborateur ne crée ni ne liste les formations, un brouillon reste invisible', async () => {
    assert.strictEqual((await appel('POST', '/formations', { titre: 'X' }, j.Cora)).status, 403);
    assert.strictEqual((await appel('GET', '/formations', null, j.Cora)).status, 403);
    const b = await appel('POST', '/formations', { titre: 'Brouillon secret', participantIds: [ids.Cora] }, j.ada);
    assert.strictEqual((await appel('GET', `/formations/${b.body.formation.id}`, null, j.Cora)).status, 404);
    assert.strictEqual((await appel('GET', '/formations', null)).status, 401);
});

test('démarrage, clôture ; seul un brouillon se supprime', async () => {
    assert.strictEqual((await appel('POST', `/formations/${ids.f}/transition`, { action: 'demarrer' }, j.ada)).status, 200);
    assert.strictEqual((await appel('POST', `/formations/${ids.f}/transition`, { action: 'cloturer' }, j.ada)).status, 200);
    assert.strictEqual((await appel('DELETE', `/formations/${ids.f}`, null, j.ada)).status, 409);
    const liste = await appel('GET', '/formations?statut=terminee', null, j.ada);
    assert.strictEqual(liste.body.total, 1);
    assert.ok(liste.body.compteurs.brouillon >= 1);
});

test("journal d'audit : les actions sur les formations sont tracées", async () => {
    const r = await appel('GET', '/admin/audit', null, j.ada);
    const actions = (r.body.entrees || r.body.logs || r.body.audit || []).map((e) => e.action);
    for (const a of ['formation.creation', 'formation.soumettre', 'formation.valider', 'formation.cloturer']) {
        assert.ok(actions.includes(a), `${a} absent du journal`);
    }
});
