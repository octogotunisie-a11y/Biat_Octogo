// Tests d'intégration : suivi pédagogique et tableaux de bord (sans IA).
// Compétences, groupes, présences, évaluations et QCM, résultats, observations,
// compétences avant/après, attestations, rapports et droits par rôle.
// Données fictives dans un dossier temporaire.
const { test, before, after } = require('node:test');
const assert = require('node:assert');
const { spawn, execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const PORT = 5207;
const BASE = `http://127.0.0.1:${PORT}/api`;
const DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'octogo-pedago-'));
const ENV = { ...process.env, PORT: String(PORT), DATA_DIR, JWT_SECRET: 'secret-de-test-uniquement', NODE_ENV: 'test' };
delete ENV.IA_ACTIVEE;
delete ENV.VALIDATION_QUATRE_YEUX;
let serveur;
const j = {}; const ids = {};
const jour = (decalage) => { const d = new Date(); d.setDate(d.getDate() + decalage); return d.toISOString().slice(0, 10); };

const appel = async (methode, chemin, corps, jeton) => {
    const r = await fetch(BASE + chemin, {
        method: methode,
        headers: { 'Content-Type': 'application/json', ...(jeton ? { Authorization: `Bearer ${jeton}` } : {}) },
        body: corps ? JSON.stringify(corps) : undefined,
    });
    const type = r.headers.get('content-type') || '';
    return { status: r.status, type, body: type.includes('json') ? await r.json() : Buffer.from(await r.arrayBuffer()) };
};
const connexion = async (email, password) => (await appel('POST', '/auth/login', { email, password })).body.token;

before(async () => {
    // Un groupe au format historique, pour la migration 003.
    fs.writeFileSync(path.join(DATA_DIR, 'groupes.json'), JSON.stringify([{ id: 77, nom: 'Ancien groupe', description: '', formationId: null, participantsIds: [3, 4] }]));
    execFileSync(process.execPath, [path.join(__dirname, '..', 'scripts', 'create-admin.js')], {
        env: { ...ENV, ADMIN_PRENOM: 'Ada', ADMIN_NOM: 'Admin', ADMIN_EMAIL: 'ada@test.local', ADMIN_PASSWORD: 'AdminTest123' }, stdio: 'pipe',
    });
    serveur = spawn(process.execPath, [path.join(__dirname, '..', 'server.js')], { env: ENV, stdio: 'pipe' });
    for (let i = 0; i < 50; i++) {
        try { await fetch(`${BASE}/test`); break; } catch { await new Promise((r) => setTimeout(r, 100)); }
    }
    j.ada = await connexion('ada@test.local', 'AdminTest123');
    for (const [role, prenom] of [['formateur', 'Fanny'], ['formateur', 'Hugo'], ['collaborateur', 'Cora'], ['collaborateur', 'Carl'], ['collaborateur', 'Lina']]) {
        const r = await appel('POST', '/admin/users', { role, prenom, nom: 'Test', email: `${prenom.toLowerCase()}@test.local`, password: 'MotDePasse123', departement: 'Agences', fonction: 'Conseiller', specialite: 'Conformité', domainesExpertise: ['KYC'] }, j.ada);
        assert.strictEqual(r.status, 201, JSON.stringify(r.body));
        ids[prenom] = r.body.user.id;
        j[prenom] = await connexion(`${prenom.toLowerCase()}@test.local`, 'MotDePasse123');
    }
    // Formation publiée puis démarrée : deux sessions passées, une à venir.
    const f = await appel('POST', '/formations', {
        titre: 'Conformité KYC', description: 'Connaissance client.', objectifs: ['Appliquer la procédure KYC'], domaine: 'Conformité',
        modalite: 'presentiel', dureeHeures: 10, capacite: 10, formateurIds: [ids.Fanny], participantIds: [ids.Cora, ids.Carl],
        sessions: [
            { date: jour(-7), heureDebut: '09:00', heureFin: '12:00', lieu: 'Siège' },
            { date: jour(-6), heureDebut: '09:00', heureFin: '12:00', lieu: 'Siège' },
            { date: jour(5), heureDebut: '09:00', heureFin: '12:00', lieu: 'Siège' },
        ],
    }, j.ada);
    assert.strictEqual(f.status, 201, JSON.stringify(f.body));
    ids.f = f.body.formation.id;
    ids.sessions = f.body.formation.sessions.map((s) => s.id);
    for (const action of ['soumettre', 'valider', 'demarrer']) {
        const t = await appel('POST', `/formations/${ids.f}/transition`, { action }, j.ada);
        assert.strictEqual(t.status, 200, JSON.stringify(t.body));
    }
});

after(() => { serveur && serveur.kill(); fs.rmSync(DATA_DIR, { recursive: true, force: true }); });

test('migration 003 : groupe historique conservé et complété', async () => {
    const r = await appel('GET', '/groupes', null, j.ada);
    const g = r.body.groupes.find((x) => x.id === 77);
    assert.deepStrictEqual(g.participantsIds, [3, 4]);
    assert.deepStrictEqual(g.collaborateurIds, []);
});

test('référentiel de compétences : admin seulement, doublon refusé', async () => {
    assert.strictEqual((await appel('POST', '/pedagogie/competences', { nom: 'X' }, j.Fanny)).status, 403);
    for (const nom of ['Vigilance KYC', 'Détection des opérations suspectes']) {
        const r = await appel('POST', '/pedagogie/competences', { nom, domaine: 'Conformité' }, j.ada);
        assert.strictEqual(r.status, 201);
        ids[nom] = r.body.competence.id;
    }
    assert.strictEqual((await appel('POST', '/pedagogie/competences', { nom: 'vigilance kyc' }, j.ada)).status, 409);
    const c = await appel('PUT', `/pedagogie/formations/${ids.f}/competences`, { competenceIds: [ids['Vigilance KYC'], ids['Détection des opérations suspectes'], 999] }, j.ada);
    assert.deepStrictEqual(c.body.competenceIds, [ids['Vigilance KYC'], ids['Détection des opérations suspectes']]);
});

test('groupes : membres inscrits et formateur de la formation uniquement', async () => {
    let r = await appel('POST', '/groupes', { nom: 'Groupe A', formationId: ids.f, collaborateurIds: [ids.Lina] }, j.ada);
    assert.strictEqual(r.status, 400);
    r = await appel('POST', '/groupes', { nom: 'Groupe A', formationId: ids.f, collaborateurIds: [ids.Cora], formateurId: ids.Hugo }, j.ada);
    assert.strictEqual(r.status, 400);
    r = await appel('POST', '/groupes', { nom: 'Groupe A', formationId: ids.f, collaborateurIds: [ids.Cora, ids.Carl], formateurId: ids.Fanny }, j.ada);
    assert.strictEqual(r.status, 201);
    ids.g = r.body.groupe.id;
    assert.strictEqual((await appel('GET', '/groupes', null, j.Fanny)).status, 403);
});

test('droits : un formateur ne pilote que ses formations', async () => {
    assert.strictEqual((await appel('GET', `/pedagogie/formations/${ids.f}`, null, j.Hugo)).status, 403);
    assert.strictEqual((await appel('GET', `/pedagogie/formations/${ids.f}`, null, j.Cora)).status, 403);
    const r = await appel('GET', `/pedagogie/formations/${ids.f}`, null, j.Fanny);
    assert.strictEqual(r.status, 200);
    assert.strictEqual(r.body.participants.length, 2);
    assert.strictEqual(r.body.sessionsASaisir.length, 2);
    assert.strictEqual(r.body.groupes.length, 1);
});

test('présences : saisie par le formateur, session future et non-inscrit refusés', async () => {
    const [s1, s2, s3] = ids.sessions;
    let r = await appel('PUT', `/pedagogie/formations/${ids.f}/sessions/${s3}/presences`, { presences: [{ participantId: ids.Cora, statut: 'present' }] }, j.Fanny);
    assert.strictEqual(r.status, 409);
    r = await appel('PUT', `/pedagogie/formations/${ids.f}/sessions/${s1}/presences`, { presences: [{ participantId: ids.Lina, statut: 'present' }] }, j.Fanny);
    assert.strictEqual(r.status, 400);
    r = await appel('PUT', `/pedagogie/formations/${ids.f}/sessions/${s1}/presences`, { presences: [{ participantId: ids.Cora, statut: 'present' }, { participantId: ids.Carl, statut: 'absent' }] }, j.Fanny);
    assert.strictEqual(r.status, 200);
    // Correction : la saisie remplace la précédente, sans doublon.
    r = await appel('PUT', `/pedagogie/formations/${ids.f}/sessions/${s1}/presences`, { presences: [{ participantId: ids.Carl, statut: 'excuse' }] }, j.Fanny);
    assert.strictEqual(r.body.presences.length, 2);
    await appel('PUT', `/pedagogie/formations/${ids.f}/sessions/${s2}/presences`, { presences: [{ participantId: ids.Cora, statut: 'retard' }, { participantId: ids.Carl, statut: 'present' }] }, j.Fanny);
    const v = await appel('GET', `/pedagogie/formations/${ids.f}`, null, j.Fanny);
    assert.strictEqual(v.body.sessionsASaisir.length, 0);
    assert.strictEqual(v.body.presence.taux, 75); // 3 présents (dont 1 retard) sur 4 saisies
});

test('évaluations : positionnement et finale (compétences avant/après)', async () => {
    const pos = await appel('POST', `/pedagogie/formations/${ids.f}/evaluations`, { titre: 'Positionnement', type: 'positionnement' }, j.Fanny);
    assert.strictEqual(pos.status, 201);
    assert.strictEqual(pos.body.evaluation.moment, 'avant');
    assert.strictEqual(pos.body.evaluation.competenceIds.length, 2); // reprises de la formation
    ids.pos = pos.body.evaluation.id;
    // Pas de résultat sur un brouillon.
    assert.strictEqual((await appel('PUT', `/pedagogie/evaluations/${ids.pos}/resultats/${ids.Cora}`, { note: 10 }, j.Fanny)).status, 409);
    await appel('POST', `/pedagogie/evaluations/${ids.pos}/statut`, { statut: 'ouverte' }, j.Fanny);
    const k = ids['Vigilance KYC']; const d = ids['Détection des opérations suspectes'];
    let r = await appel('PUT', `/pedagogie/evaluations/${ids.pos}/resultats/${ids.Cora}`, { note: 25 }, j.Fanny);
    assert.strictEqual(r.status, 400); // note > barème
    r = await appel('PUT', `/pedagogie/evaluations/${ids.pos}/resultats/${ids.Cora}`, { note: 8, niveaux: { [k]: 1, [d]: 2 } }, j.Fanny);
    assert.strictEqual(r.status, 200);
    await appel('PUT', `/pedagogie/evaluations/${ids.pos}/resultats/${ids.Carl}`, { note: 10, niveaux: { [k]: 2, [d]: 2 } }, j.Fanny);

    const fin = await appel('POST', `/pedagogie/formations/${ids.f}/evaluations`, { titre: 'Évaluation finale', type: 'evaluation_finale' }, j.Fanny);
    ids.fin = fin.body.evaluation.id;
    await appel('POST', `/pedagogie/evaluations/${ids.fin}/statut`, { statut: 'ouverte' }, j.Fanny);
    await appel('PUT', `/pedagogie/evaluations/${ids.fin}/resultats/${ids.Cora}`, { note: 16, niveaux: { [k]: 3, [d]: 3 }, pointsForts: 'Rigueur', axesAmelioration: 'Rapidité' }, j.Fanny);
    await appel('PUT', `/pedagogie/evaluations/${ids.fin}/resultats/${ids.Carl}`, { note: 12, niveaux: { [k]: 3, [d]: 2 } }, j.Fanny);

    const v = await appel('GET', `/pedagogie/formations/${ids.f}`, null, j.ada);
    const kyc = v.body.competences.find((c) => c.competenceId === k);
    assert.strictEqual(kyc.avant, 1.5);
    assert.strictEqual(kyc.apres, 3);
    assert.strictEqual(kyc.progression, 1.5);
    // Une évaluation avec résultats ne se supprime pas et ne revient pas en brouillon.
    assert.strictEqual((await appel('DELETE', `/pedagogie/evaluations/${ids.fin}`, null, j.Fanny)).status, 409);
    assert.strictEqual((await appel('POST', `/pedagogie/evaluations/${ids.fin}/statut`, { statut: 'brouillon' }, j.Fanny)).status, 409);
});

test('QCM : bonnes réponses jamais envoyées au collaborateur, correction automatique, une seule tentative', async () => {
    const q = await appel('POST', `/pedagogie/formations/${ids.f}/evaluations`, {
        titre: 'QCM KYC', type: 'qcm', noteMax: 10,
        questions: [
            { enonce: 'Le KYC concerne…', choix: ['Les clients', 'Les fournisseurs'], bonnes: [0] },
            { enonce: 'Pièces acceptées', choix: ['CIN', 'Passeport', 'Carte de fidélité'], bonnes: [0, 1] },
        ],
    }, j.Fanny);
    assert.strictEqual(q.status, 201, JSON.stringify(q.body));
    ids.qcm = q.body.evaluation.id;
    // Brouillon : impossible de répondre.
    assert.strictEqual((await appel('POST', `/pedagogie/evaluations/${ids.qcm}/reponses`, { reponses: [[0], [0, 1]] }, j.Cora)).status, 409);
    await appel('POST', `/pedagogie/evaluations/${ids.qcm}/statut`, { statut: 'ouverte' }, j.Fanny);
    const mes = await appel('GET', '/pedagogie/mes-evaluations', null, j.Cora);
    const e = mes.body.evaluations.find((x) => x.id === ids.qcm);
    assert.ok(e.aPasser);
    assert.ok(e.questions.every((x) => !('bonnes' in x)));
    // Lina n'est pas inscrite.
    assert.strictEqual((await appel('POST', `/pedagogie/evaluations/${ids.qcm}/reponses`, { reponses: [[0], [0, 1]] }, j.Lina)).status, 404);
    const r = await appel('POST', `/pedagogie/evaluations/${ids.qcm}/reponses`, { reponses: [[0], [0]] }, j.Cora);
    assert.strictEqual(r.status, 201);
    assert.deepStrictEqual([r.body.resultat.justes, r.body.resultat.note], [1, 5]);
    assert.strictEqual((await appel('POST', `/pedagogie/evaluations/${ids.qcm}/reponses`, { reponses: [[0], [0, 1]] }, j.Cora)).status, 409);
});

test('observations : partagées visibles par le collaborateur concerné uniquement', async () => {
    await appel('POST', `/pedagogie/formations/${ids.f}/observations`, { participantId: ids.Cora, texte: 'Très bonne participation.', partagee: true }, j.Fanny);
    await appel('POST', `/pedagogie/formations/${ids.f}/observations`, { participantId: ids.Cora, texte: 'Note interne.', partagee: false }, j.Fanny);
    const cora = await appel('GET', '/pedagogie/mes-observations', null, j.Cora);
    assert.deepStrictEqual(cora.body.observations.map((o) => o.texte), ['Très bonne participation.']);
    const carl = await appel('GET', '/pedagogie/mes-observations', null, j.Carl);
    assert.strictEqual(carl.body.observations.length, 0);
});

test('tableaux de bord : chaque rôle voit ses indicateurs calculés', async () => {
    const a = await appel('GET', '/pedagogie/tableau-de-bord', null, j.ada);
    assert.strictEqual(a.body.compteurs.collaborateurs, 3);
    assert.strictEqual(a.body.compteurs.formateurs, 2);
    assert.strictEqual(a.body.compteurs.formationsEnCours, 1);
    assert.strictEqual(a.body.tauxPresence, 75);
    assert.strictEqual(a.body.tauxCouverture, 66.7); // 2 inscrits sur 3
    assert.strictEqual(a.body.progressionMoyenne, 1); // KYC +1,5 ; détection +0,5 ; moyenne +1
    const f = await appel('GET', '/pedagogie/tableau-de-bord', null, j.Fanny);
    assert.strictEqual(f.body.compteurs.formations, 1);
    assert.strictEqual(f.body.compteurs.participants, 2);
    assert.strictEqual(f.body.compteurs.presencesASaisir, 0);
    assert.strictEqual(f.body.prochainesSessions.length, 1);
    const h = await appel('GET', '/pedagogie/tableau-de-bord', null, j.Hugo);
    assert.strictEqual(h.body.compteurs.formations, 0);
    const c = await appel('GET', '/pedagogie/tableau-de-bord', null, j.Cora);
    assert.strictEqual(c.body.compteurs.enCours, 1);
    assert.strictEqual(c.body.parcours[0].progression, 67);
    assert.strictEqual(c.body.tauxPresence, 100);
    const kyc = c.body.competences.find((x) => x.competenceId === ids['Vigilance KYC']);
    assert.deepStrictEqual([kyc.avant, kyc.apres, kyc.progression], [1, 3, 2]);
    const l = await appel('GET', '/pedagogie/tableau-de-bord', null, j.Lina);
    assert.strictEqual(l.body.parcours.length, 0);
});

test('exercices et activités : brouillon invisible, publiée visible des inscrits seulement', async () => {
    const b = await appel('POST', `/pedagogie/formations/${ids.f}/activites`, { titre: 'Cas KYC', type: 'etude_de_cas', consigne: 'Analysez le dossier.' }, j.Fanny);
    assert.strictEqual(b.status, 201, JSON.stringify(b.body));
    assert.strictEqual(b.body.activite.statut, 'brouillon');
    assert.strictEqual((await appel('POST', `/pedagogie/formations/${ids.f}/activites`, { titre: 'X' }, j.Hugo)).status, 403);
    assert.strictEqual((await appel('POST', `/pedagogie/formations/${ids.f}/activites`, { titre: '' }, j.Fanny)).status, 400);
    assert.strictEqual((await appel('GET', '/pedagogie/mes-activites', null, j.Cora)).body.activites.length, 0);
    const p = await appel('PUT', `/pedagogie/activites/${b.body.activite.id}`, { statut: 'publiee', echeance: jour(3) }, j.Fanny);
    assert.strictEqual(p.status, 200);
    assert.ok(p.body.activite.publieLe);
    const vues = (await appel('GET', '/pedagogie/mes-activites', null, j.Cora)).body.activites;
    assert.strictEqual(vues.length, 1);
    assert.strictEqual(vues[0].formation, 'Conformité KYC');
    assert.strictEqual((await appel('GET', '/pedagogie/mes-activites', null, j.Lina)).body.activites.length, 0);
    assert.strictEqual((await appel('GET', '/pedagogie/activites', null, j.Hugo)).body.activites.length, 0);
    assert.strictEqual((await appel('GET', '/pedagogie/activites', null, j.Fanny)).body.activites.length, 1);
    assert.strictEqual((await appel('DELETE', `/pedagogie/activites/${b.body.activite.id}`, null, j.Hugo)).status, 403);
});

test('budget : saisi par l\'admin, coût par participant calculé, aucun ROI inventé', async () => {
    assert.strictEqual((await appel('PUT', `/pedagogie/formations/${ids.f}/budget`, { budgetPrevu: 5000 }, j.Fanny)).status, 403);
    assert.strictEqual((await appel('PUT', `/pedagogie/formations/${ids.f}/budget`, { budgetPrevu: -1 }, j.ada)).status, 400);
    assert.strictEqual((await appel('PUT', `/pedagogie/formations/${ids.f}/budget`, { budgetPrevu: 5000, coutReel: 4200 }, j.ada)).status, 200);
    const r = await appel('GET', '/pedagogie/budget', null, j.ada);
    const l = r.body.lignes.find((x) => x.formationId === ids.f);
    assert.strictEqual(l.coutParParticipant, 2100);
    assert.strictEqual(l.ecart, -800);
    assert.strictEqual(r.body.roiFinancier.calcule, false);
    assert.strictEqual((await appel('GET', '/pedagogie/budget', null, j.Cora)).status, 403);
});

test('attestation : refusée avant la clôture, délivrée ensuite si assiduité suffisante', async () => {
    let r = await appel('GET', `/pedagogie/attestations/${ids.f}.pdf`, null, j.Cora);
    assert.strictEqual(r.status, 409);
    await appel('POST', `/formations/${ids.f}/transition`, { action: 'cloturer' }, j.ada);
    r = await appel('GET', `/pedagogie/attestations/${ids.f}.pdf`, null, j.Cora);
    assert.strictEqual(r.status, 200);
    assert.strictEqual(r.body.subarray(0, 4).toString(), '%PDF');
    // Carl : 1 présence sur 2 saisies (50 %) < 80 %.
    const carl = await appel('GET', '/pedagogie/mes-attestations', null, j.Carl);
    assert.strictEqual(carl.body.attestations[0].eligible, false);
    assert.strictEqual((await appel('GET', `/pedagogie/attestations/${ids.f}.pdf`, null, j.Carl)).status, 409);
    assert.strictEqual((await appel('GET', `/pedagogie/attestations/${ids.f}.pdf`, null, j.Lina)).status, 404);
});

test('rapports : par formation, groupe et collaborateur ; export CSV admin seulement', async () => {
    const f = await appel('GET', '/pedagogie/rapports?dimension=formation', null, j.ada);
    const l = f.body.lignes.find((x) => x.cle === String(ids.f));
    assert.strictEqual(l.participants, 2);
    assert.strictEqual(l.tauxPresence, 75);
    const g = await appel('GET', '/pedagogie/rapports?dimension=groupe', null, j.ada);
    assert.strictEqual(g.body.lignes[0].libelle, 'Groupe A');
    const c = await appel('GET', '/pedagogie/rapports?dimension=collaborateur', null, j.ada);
    assert.deepStrictEqual(c.body.lignes.map((x) => x.cle).sort(), [String(ids.Cora), String(ids.Carl)].sort());
    const csv = await appel('GET', '/pedagogie/rapports/export.csv?dimension=collaborateur', null, j.ada);
    assert.strictEqual(csv.status, 200);
    assert.match(csv.body.toString(), /Collaborateur;Département/);
    assert.strictEqual((await appel('GET', '/pedagogie/rapports?dimension=formation', null, j.Fanny)).status, 403);
});
