// Tests d'intégration : quiz et questionnaires, documents centralisés,
// visibilité de la Knowledge Bank. Données fictives dans des dossiers temporaires.
// Le serveur est redémarré en cours de route pour vérifier la persistance.
const { test, before, after } = require('node:test');
const assert = require('node:assert');
const { spawn, execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const JSZip = require('jszip');
const { pdf, docx } = require('./outils/fichiers');

const PORT = 5211;
const BASE = `http://127.0.0.1:${PORT}/api`;
const DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'octogo-quiz-'));
const STORAGE_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'octogo-quiz-st-'));
const ENV = { ...process.env, PORT: String(PORT), DATA_DIR, STORAGE_DIR, JWT_SECRET: 'secret-de-test-uniquement', NODE_ENV: 'test' };
for (const k of ['IA_ACTIVEE', 'SMTP_HOST', 'SMTP_USER', 'SMTP_PASS', 'VALIDATION_QUATRE_YEUX']) delete ENV[k];
let serveur;
const j = {}; const ids = {};
const jour = (d) => { const x = new Date(); x.setDate(x.getDate() + d); return x.toISOString().slice(0, 10); };

const appel = async (methode, chemin, corps, jeton) => {
    const estForm = corps instanceof FormData;
    const r = await fetch(BASE + chemin, {
        method: methode,
        headers: { ...(estForm || !corps ? {} : { 'Content-Type': 'application/json' }), ...(jeton ? { Authorization: `Bearer ${jeton}` } : {}) },
        body: corps ? (estForm ? corps : JSON.stringify(corps)) : undefined,
    });
    const type = r.headers.get('content-type') || '';
    return { status: r.status, type, headers: r.headers, body: type.includes('json') ? await r.json() : Buffer.from(await r.arrayBuffer()) };
};
const connexion = async (email) => (await appel('POST', '/auth/login', { email, password: email.startsWith('ada') ? 'AdminTest123' : 'MotDePasse123' })).body.token;

async function demarrer() {
    serveur = spawn(process.execPath, [path.join(__dirname, '..', 'server.js')], { env: ENV, stdio: 'pipe' });
    for (let i = 0; i < 80; i++) {
        try { await fetch(`${BASE}/test`); return; } catch { await new Promise((r) => setTimeout(r, 100)); }
    }
}
async function arreter() {
    if (!serveur) return;
    const fin = new Promise((r) => serveur.once('exit', r));
    serveur.kill();
    await fin;
    serveur = null;
}
const formulaire = (fichiers, champs = {}, nomChamp = 'fichiers') => {
    const fd = new FormData();
    for (const [nom, buf] of fichiers) fd.append(nomChamp, new Blob([buf]), nom);
    for (const [k, v] of Object.entries(champs)) fd.append(k, v);
    return fd;
};

before(async () => {
    execFileSync(process.execPath, [path.join(__dirname, '..', 'scripts', 'create-admin.js')], {
        env: { ...ENV, ADMIN_PRENOM: 'Ada', ADMIN_NOM: 'Admin', ADMIN_EMAIL: 'ada@test.local', ADMIN_PASSWORD: 'AdminTest123' }, stdio: 'pipe',
    });
    await demarrer();
    j.ada = await connexion('ada@test.local');
    for (const [role, prenom, societe] of [['formateur', 'Fanny'], ['formateur', 'Hugo'], ['collaborateur', 'Cora', 'Agence Lac'], ['collaborateur', 'Carl', 'Agence Lac'], ['collaborateur', 'Lina', 'Siège'], ['collaborateur', 'Omar', 'Siège']]) {
        const r = await appel('POST', '/admin/users', { role, prenom, nom: 'Test', email: `${prenom.toLowerCase()}@test.local`, password: 'MotDePasse123', departement: 'Agences', societe, fonction: 'Conseiller', specialite: 'Conformité', domainesExpertise: ['KYC'] }, j.ada);
        assert.strictEqual(r.status, 201, JSON.stringify(r.body));
        ids[prenom] = r.body.user.id;
        j[prenom] = await connexion(`${prenom.toLowerCase()}@test.local`);
    }
    const f = await appel('POST', '/formations', {
        titre: 'Conformité KYC', description: 'Connaissance client.', objectifs: ['Appliquer la procédure KYC'], domaine: 'Conformité',
        modalite: 'presentiel', dureeHeures: 10, capacite: 10, formateurIds: [ids.Fanny], participantIds: [ids.Cora, ids.Carl, ids.Lina],
        sessions: [{ date: jour(3), heureDebut: '09:00', heureFin: '12:00', lieu: 'Siège' }],
    }, j.ada);
    assert.strictEqual(f.status, 201, JSON.stringify(f.body));
    ids.f = f.body.formation.id;
    for (const action of ['soumettre', 'valider']) assert.strictEqual((await appel('POST', `/formations/${ids.f}/transition`, { action }, j.ada)).status, 200);
    const g = await appel('POST', '/groupes', { nom: 'KYC matin', formationId: ids.f, collaborateurIds: [ids.Cora, ids.Carl], formateurId: ids.Fanny }, j.ada);
    assert.strictEqual(g.status, 201, JSON.stringify(g.body));
    ids.g = g.body.groupe.id;
});

after(async () => {
    await arreter();
    fs.rmSync(DATA_DIR, { recursive: true, force: true });
    fs.rmSync(STORAGE_DIR, { recursive: true, force: true });
});

const QUESTIONS = [
    { type: 'choix_unique', enonce: 'Pièce obligatoire pour ouvrir un compte ?', points: 2, options: [{ id: 'a', texte: 'Pièce d\'identité', correcte: true }, { id: 'b', texte: 'Facture de téléphone' }] },
    { type: 'choix_multiple', enonce: 'Signaux d\'alerte ?', points: 2, options: [{ id: 'a', texte: 'Dépôts fractionnés', correcte: true }, { id: 'b', texte: 'Client régulier' }, { id: 'c', texte: 'Pays à risque', correcte: true }] },
    { type: 'vrai_faux', enonce: 'Le KYC se fait une seule fois.', points: 1, bonneReponse: false },
    { type: 'reponse_courte', enonce: 'Sigle de la cellule de renseignement financier ?', points: 1, reponsesAcceptees: ['CTAF'] },
    { type: 'ouverte', enonce: 'Décrivez la conduite à tenir face à une opération suspecte.', points: 4 },
];

test('groupe : les membres ajoutés sont notifiés', async () => {
    const n = await appel('GET', '/notifications', null, j.Cora);
    assert.ok(n.body.notifications.some((x) => x.titre === 'Affectation à un groupe'));
});

test('quiz : création, questions, contrôles avant publication', async () => {
    assert.strictEqual((await appel('POST', '/quiz', { titre: 'X' }, j.Cora)).status, 403);
    assert.strictEqual((await appel('POST', '/quiz', { titre: 'X' }, j.Fanny)).status, 400, 'un formateur rattache le quiz à sa formation');
    let r = await appel('POST', '/quiz', { titre: 'Quiz KYC', description: 'Vérification des acquis', objectif: 'Contrôler la procédure', formationId: ids.f }, j.ada);
    assert.strictEqual(r.status, 201);
    ids.q = r.body.quiz.id;
    assert.strictEqual(r.body.quiz.statut, 'brouillon');
    assert.ok(r.body.quiz.manques.length > 0);
    // Publication refusée tant que le quiz est vide.
    r = await appel('POST', `/quiz/${ids.q}/publier`, { mode: 'utilisateurs', utilisateurIds: [ids.Cora] }, j.ada);
    assert.strictEqual(r.status, 400);
    r = await appel('PUT', `/quiz/${ids.q}`, { questions: [{ type: 'choix_unique', enonce: 'Q', options: [{ texte: 'a' }, { texte: 'b' }] }] }, j.ada);
    assert.ok(r.body.quiz.manques.some((m) => m.includes('bonne réponse')));
    r = await appel('PUT', `/quiz/${ids.q}`, { questions: QUESTIONS, dureeMinutes: 30, dateLimite: new Date(Date.now() + 7 * 86400000).toISOString() }, j.ada);
    assert.strictEqual(r.status, 200);
    assert.deepStrictEqual(r.body.quiz.manques, []);
    assert.strictEqual(r.body.quiz.pointsMax, 10);
    ids.questions = r.body.quiz.questions.map((q) => q.id);
});

test('quiz : destinataires recherchés et filtrés dans le périmètre', async () => {
    let r = await appel('GET', '/quiz/destinataires?q=lina', null, j.ada);
    assert.deepStrictEqual(r.body.destinataires.map((d) => d.id), [ids.Lina]);
    r = await appel('GET', `/quiz/destinataires?groupeId=${ids.g}`, null, j.ada);
    assert.deepStrictEqual(r.body.destinataires.map((d) => d.id).sort(), [ids.Cora, ids.Carl].sort());
    r = await appel('GET', '/quiz/destinataires?societe=siege', null, j.ada);
    assert.deepStrictEqual(r.body.destinataires.map((d) => d.id).sort(), [ids.Lina, ids.Omar].sort());
    // Le formateur ne voit que ses participants (pas Omar).
    r = await appel('GET', '/quiz/destinataires', null, j.Fanny);
    assert.deepStrictEqual(r.body.destinataires.map((d) => d.id).sort(), [ids.Cora, ids.Carl, ids.Lina].sort());
    assert.strictEqual((await appel('GET', '/quiz/destinataires', null, j.Cora)).status, 403);
});

test('quiz : jamais à tous sans confirmation ; récapitulatif avant envoi', async () => {
    let r = await appel('POST', `/quiz/${ids.q}/publier`, { mode: 'tous' }, j.ada);
    assert.strictEqual(r.status, 400);
    r = await appel('POST', `/quiz/${ids.q}/publier`, {}, j.ada);
    assert.strictEqual(r.status, 400);
    r = await appel('POST', `/quiz/${ids.q}/apercu-envoi`, { mode: 'groupe', groupeIds: [ids.g] }, j.ada);
    assert.strictEqual(r.status, 200);
    assert.strictEqual(r.body.recapitulatif.nouveaux.length, 2);
    assert.strictEqual((await appel('GET', '/quiz/mes-quiz', null, j.Cora)).body.quiz.length, 0, 'un aperçu n\'envoie rien');
});

test('quiz : envoi à un collaborateur, puis à un groupe ; e-mail jamais annoncé sans SMTP', async () => {
    let r = await appel('POST', `/quiz/${ids.q}/publier`, { mode: 'utilisateurs', utilisateurIds: [ids.Lina], envoyerEmail: true }, j.ada);
    assert.strictEqual(r.status, 200, JSON.stringify(r.body));
    assert.strictEqual(r.body.envoi.nombre, 1);
    assert.strictEqual(r.body.envoi.emails.envoyes, 0);
    assert.strictEqual(r.body.envoi.emails.smtpConfigure, false);
    assert.match(r.body.message, /Aucun e-mail envoyé/);
    r = await appel('POST', `/quiz/${ids.q}/publier`, { mode: 'groupe', groupeIds: [ids.g] }, j.ada);
    assert.strictEqual(r.body.envoi.nombre, 2);
    // Renvoi au même groupe : aucun doublon.
    assert.strictEqual((await appel('POST', `/quiz/${ids.q}/publier`, { mode: 'groupe', groupeIds: [ids.g] }, j.ada)).status, 409);
    assert.strictEqual((await appel('GET', '/quiz/mes-quiz', null, j.Omar)).body.quiz.length, 0, 'non destinataire');
    const n = await appel('GET', '/notifications', null, j.Cora);
    assert.ok(n.body.notifications.some((x) => x.titre === 'Nouveau quiz à compléter'));
    // Questions figées après envoi.
    assert.strictEqual((await appel('PUT', `/quiz/${ids.q}`, { questions: QUESTIONS.slice(0, 1) }, j.ada)).status, 409);
});

test('quiz : un formateur n\'envoie qu\'à ses participants', async () => {
    let r = await appel('POST', '/quiz', { titre: 'Quiz Fanny', formationId: ids.f, questions: [QUESTIONS[2]] }, j.Fanny);
    assert.strictEqual(r.status, 201);
    ids.qf = r.body.quiz.id;
    r = await appel('POST', `/quiz/${ids.qf}/publier`, { mode: 'utilisateurs', utilisateurIds: [ids.Omar] }, j.Fanny);
    assert.strictEqual(r.status, 403);
    r = await appel('POST', `/quiz/${ids.qf}/publier`, { mode: 'utilisateurs', utilisateurIds: [ids.Cora, ids.Carl] }, j.Fanny);
    assert.strictEqual(r.status, 200);
    assert.strictEqual((await appel('GET', `/quiz/${ids.qf}`, null, j.Hugo)).status, 403);
    assert.strictEqual((await appel('GET', `/quiz/${ids.q}`, null, j.Hugo)).status, 403);
});

test('collaborateur : commencer, enregistrer, retrouver ses réponses après redémarrage du serveur', async () => {
    let r = await appel('GET', '/quiz/mes-quiz', null, j.Cora);
    const a = r.body.quiz.find((x) => x.quizId === ids.q);
    ids.aCora = a.id;
    assert.strictEqual(a.statut, 'non_commence');
    assert.strictEqual((await appel('PUT', `/quiz/mes-quiz/${a.id}/reponses`, { reponses: {} }, j.Cora)).status, 409);
    r = await appel('POST', `/quiz/mes-quiz/${a.id}/commencer`, null, j.Cora);
    assert.strictEqual(r.body.quiz.statut, 'en_cours');
    assert.ok(r.body.quiz.questions.every((q) => !q.options || q.options.every((o) => o.correcte === undefined)), 'pas de bonne réponse exposée');
    assert.strictEqual(r.body.quiz.questions[2].bonneReponse, undefined);
    const [q1, q2, q3] = ids.questions;
    r = await appel('PUT', `/quiz/mes-quiz/${a.id}/reponses`, { reponses: { [q1]: 'a', [q2]: ['a'], [q3]: false } }, j.Cora);
    assert.strictEqual(r.status, 200);
    // Un autre collaborateur ne voit pas cette affectation.
    assert.strictEqual((await appel('GET', `/quiz/mes-quiz/${a.id}`, null, j.Carl)).status, 404);

    await arreter();
    await demarrer();
    r = await appel('GET', `/quiz/mes-quiz/${a.id}`, null, j.Cora);
    assert.strictEqual(r.status, 200);
    assert.strictEqual(r.body.quiz.statut, 'en_cours');
    assert.deepStrictEqual(r.body.quiz.reponses, { [q1]: 'a', [q2]: ['a'], [q3]: false });
});

test('soumission : correction automatique des questions fermées, ouverte en attente', async () => {
    const [, q2, , q4, q5] = ids.questions;
    let r = await appel('POST', `/quiz/mes-quiz/${ids.aCora}/soumettre`, { reponses: { [q2]: ['a', 'c'], [q4]: ' ctaf ', [q5]: 'Je la signale au responsable conformité.' } }, j.Cora);
    assert.strictEqual(r.status, 200, JSON.stringify(r.body));
    assert.strictEqual(r.body.quiz.statut, 'soumis', 'la question ouverte attend une correction manuelle');
    assert.strictEqual(r.body.quiz.resultat, null, 'aucun score visible avant publication');
    assert.strictEqual((await appel('POST', `/quiz/mes-quiz/${ids.aCora}/soumettre`, null, j.Cora)).status, 409);
    const n = await appel('GET', '/notifications', null, j.ada);
    assert.ok(n.body.notifications.some((x) => x.titre === 'Réponse reçue'));

    r = await appel('GET', `/quiz/${ids.q}/resultats`, null, j.ada);
    const st = r.body.resultats;
    assert.strictEqual(st.destinataires, 3);
    assert.strictEqual(st.reponsesRecues, 1);
    assert.strictEqual(st.enAttente, 2);
    assert.strictEqual(st.aCorriger, 1);
    assert.strictEqual(st.tauxParticipation, 33.3);
    assert.strictEqual(st.scoreMoyen, null, 'pas de score tant que la copie n\'est pas corrigée');
    assert.strictEqual(st.nonRepondants.length, 2);
    const parQ = st.parQuestion.find((q) => q.id === ids.questions[0]);
    assert.strictEqual(parQ.options.find((o) => o.id === 'a').choisie, 1);
});

test('correction manuelle, publication du résultat, visibilité pour le collaborateur', async () => {
    const q5 = ids.questions[4];
    let r = await appel('PUT', `/quiz/${ids.q}/affectations/${ids.aCora}/correction`, { corrections: { [q5]: { points: 9 } } }, j.ada);
    assert.strictEqual(r.status, 400, 'note supérieure au barème');
    r = await appel('PUT', `/quiz/${ids.q}/affectations/${ids.aCora}/correction`, { corrections: { [q5]: { points: 3, commentaire: 'Bien, préciser le délai.' } } }, j.ada);
    assert.strictEqual(r.status, 200);
    assert.strictEqual(r.body.affectation.statut, 'corrige');
    assert.strictEqual(r.body.affectation.score, 9);
    assert.strictEqual((await appel('GET', `/quiz/mes-quiz/${ids.aCora}`, null, j.Cora)).body.quiz.resultat, null);
    r = await appel('POST', `/quiz/${ids.q}/publier-resultats`, {}, j.ada);
    assert.strictEqual(r.body.publies, 1);
    r = await appel('GET', `/quiz/mes-quiz/${ids.aCora}`, null, j.Cora);
    assert.strictEqual(r.body.quiz.statut, 'publie');
    assert.strictEqual(r.body.quiz.resultat.score, 9);
    assert.strictEqual(r.body.quiz.resultat.pourcentage, 90);
    const n = await appel('GET', '/notifications', null, j.Cora);
    assert.ok(n.body.notifications.some((x) => x.titre === 'Résultat publié'));
});

test('relance des non-répondants et exports Excel / PDF', async () => {
    let r = await appel('POST', `/quiz/${ids.q}/relancer`, null, j.ada);
    assert.strictEqual(r.body.relances, 2);
    r = await appel('GET', `/quiz/${ids.q}/export.xlsx`, null, j.ada);
    assert.strictEqual(r.status, 200);
    assert.match(r.type, /spreadsheetml/);
    const zip = await JSZip.loadAsync(r.body);
    const feuille = await zip.file('xl/worksheets/sheet2.xml').async('string');
    assert.match(feuille, /cora@test.local/);
    r = await appel('GET', `/quiz/${ids.q}/export.pdf`, null, j.ada);
    assert.strictEqual(r.status, 200);
    assert.strictEqual(r.body.subarray(0, 4).toString(), '%PDF');
    assert.strictEqual((await appel('GET', `/quiz/${ids.q}/export.xlsx`, null, j.Cora)).status, 403);
});

test('quiz envoyé : suppression = archivage, réponses conservées', async () => {
    const r = await appel('DELETE', `/quiz/${ids.qf}`, null, j.Fanny);
    assert.strictEqual(r.body.archive, true);
    assert.strictEqual((await appel('GET', `/quiz/${ids.qf}/resultats`, null, j.Fanny)).body.resultats.destinataires, 2);
});

// ── Documents ────────────────────────────────────────────────────────────────
test('documents : import multiple, contrôle du contenu, renommage', async () => {
    const fd = formulaire([['support KYC.pdf', await pdf(['Procédure KYC fictive'])], ['notes.docx', await docx(['Notes fictives'])], ['faux.pdf', Buffer.from('pas un pdf')], ['script.exe', Buffer.from('MZ')]], { categorie: 'Support de formation' });
    let r = await appel('POST', '/fichiers', fd, j.Fanny);
    assert.strictEqual(r.status, 201, JSON.stringify(r.body));
    assert.strictEqual(r.body.documents.length, 2);
    assert.strictEqual(r.body.rejets.length, 2);
    ids.doc = r.body.documents.find((d) => d.extension === 'pdf').id;
    ids.docx = r.body.documents.find((d) => d.extension === 'docx').id;
    r = await appel('PATCH', `/fichiers/${ids.doc}`, { nom: 'Support KYC v1', categorie: 'Procédure' }, j.Fanny);
    assert.strictEqual(r.body.document.nom, 'Support KYC v1.pdf', 'l\'extension est conservée');
    r = await appel('GET', '/fichiers?espace=mes&tri=nom&ordre=asc', null, j.Fanny);
    assert.deepStrictEqual(r.body.documents.map((d) => d.nom), ['notes.docx', 'Support KYC v1.pdf']);
    assert.strictEqual((await appel('GET', `/fichiers/${ids.doc}`, null, j.Cora)).status, 404, 'non partagé');
    assert.strictEqual((await appel('PATCH', `/fichiers/${ids.doc}`, { nom: 'x' }, j.ada)).status, 200, 'l\'admin peut tout gérer');
    await appel('PATCH', `/fichiers/${ids.doc}`, { nom: 'Support KYC v1' }, j.Fanny);
});

test('documents : dossiers, téléchargement, aperçu, versions, historique', async () => {
    let r = await appel('POST', '/fichiers/dossiers', { nom: 'KYC' }, j.Fanny);
    assert.strictEqual(r.status, 201);
    r = await appel('PATCH', `/fichiers/${ids.doc}`, { dossierId: r.body.dossier.id }, j.Fanny);
    assert.ok(r.body.document.dossierId);
    r = await appel('GET', `/fichiers/${ids.doc}/telecharger`, null, j.Fanny);
    assert.strictEqual(r.status, 200);
    assert.strictEqual(r.body.subarray(0, 4).toString(), '%PDF');
    assert.match(r.headers.get('content-disposition'), /^attachment/);
    r = await appel('GET', `/fichiers/${ids.doc}/apercu`, null, j.Fanny);
    assert.match(r.headers.get('content-disposition'), /^inline/);
    r = await appel('POST', `/fichiers/${ids.doc}/versions`, formulaire([['v2.pdf', await pdf(['Version 2'])]], {}, 'fichier'), j.Fanny);
    assert.strictEqual(r.status, 201);
    assert.strictEqual(r.body.document.versionCourante, 2);
    r = await appel('GET', `/fichiers/${ids.doc}?`, null, j.Fanny);
    const actions = r.body.document.historique.map((h) => h.action);
    for (const a of ['ajout', 'renommage', 'deplacement', 'telechargement', 'nouvelle_version']) assert.ok(actions.includes(a), a);
    assert.strictEqual(r.body.document.versions.length, 2);
});

test('documents : partage avec une formation et lien vers un quiz ; suppression protégée', async () => {
    let r = await appel('PUT', `/fichiers/${ids.doc}/partages`, { partages: [{ type: 'utilisateur', id: ids.Omar }] }, j.Fanny);
    assert.strictEqual(r.status, 400, 'Omar n\'est pas son participant');
    r = await appel('POST', `/fichiers/${ids.doc}/liens`, { module: 'formation', id: ids.f }, j.Fanny);
    assert.strictEqual(r.status, 201);
    assert.strictEqual(r.body.notifies, 3);
    r = await appel('GET', `/fichiers/formation/${ids.f}`, null, j.Cora);
    assert.deepStrictEqual(r.body.documents.map((d) => d.id), [ids.doc]);
    assert.strictEqual((await appel('GET', `/fichiers/${ids.doc}/telecharger`, null, j.Cora)).status, 200);
    assert.strictEqual((await appel('GET', `/fichiers/${ids.doc}/telecharger`, null, j.Omar)).status, 404);
    assert.strictEqual((await appel('PATCH', `/fichiers/${ids.doc}`, { nom: 'x' }, j.Cora)).status, 403);
    // Joint à un quiz : le destinataire du quiz peut le lire.
    r = await appel('PUT', `/quiz/${ids.q}`, { documentIds: [ids.docx] }, j.ada);
    assert.strictEqual(r.status, 200);
    assert.strictEqual((await appel('GET', `/fichiers/${ids.docx}`, null, j.Lina)).status, 200);
    assert.strictEqual((await appel('GET', `/fichiers/${ids.docx}`, null, j.Omar)).status, 404);
    r = await appel('DELETE', `/fichiers/${ids.docx}`, null, j.Fanny);
    assert.strictEqual(r.status, 409);
    assert.ok(r.body.references.some((x) => x.module === 'quiz'));
    r = await appel('DELETE', `/fichiers/${ids.doc}`, null, j.Fanny);
    assert.strictEqual(r.status, 409, 'lié à la formation');
});

test('documents : corbeille, restauration, purge réservée à l\'admin', async () => {
    let r = await appel('POST', '/fichiers', formulaire([['brouillon.png', Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])]]), j.Cora);
    const id = r.body.documents[0].id;
    assert.strictEqual((await appel('DELETE', `/fichiers/${id}`, null, j.Carl)).status, 404);
    r = await appel('DELETE', `/fichiers/${id}`, null, j.Cora);
    assert.strictEqual(r.status, 200);
    assert.strictEqual((await appel('GET', '/fichiers?espace=corbeille', null, j.Cora)).body.documents.length, 1);
    assert.strictEqual((await appel('POST', `/fichiers/${id}/restaurer`, null, j.Cora)).status, 200);
    await appel('DELETE', `/fichiers/${id}`, null, j.Cora);
    assert.strictEqual((await appel('DELETE', `/fichiers/${id}/definitif`, null, j.Cora)).status, 403);
    assert.strictEqual((await appel('DELETE', `/fichiers/${id}/definitif`, null, j.ada)).status, 200);
});

test('documents : visibilité globale validée par l\'admin, persistance après redémarrage', async () => {
    let r = await appel('PUT', `/fichiers/${ids.docx}/partages`, { partages: [], global: true }, j.Fanny);
    assert.strictEqual(r.body.document.global, 'en_attente');
    assert.strictEqual((await appel('GET', `/fichiers/${ids.docx}`, null, j.Omar)).status, 404);
    r = await appel('POST', `/fichiers/${ids.docx}/global/decision`, { approuver: true }, j.ada);
    assert.strictEqual(r.body.document.global, 'approuve');
    await arreter();
    await demarrer();
    assert.strictEqual((await appel('GET', `/fichiers/${ids.docx}`, null, j.Omar)).status, 200);
    r = await appel('GET', `/fichiers/${ids.doc}/telecharger`, null, j.Fanny);
    assert.strictEqual(r.status, 200);
});

test('Knowledge Bank : personnel, partagé (formation), global ; réutilisation d\'un document', async () => {
    let r = await appel('POST', '/kb/documents/depuis-fichier', { fichierId: ids.doc, visibilite: 'partage', formationIds: [ids.f], categorie: 'Conformité' }, j.Fanny);
    assert.strictEqual(r.status, 201, JSON.stringify(r.body));
    assert.strictEqual(r.body.document.statut, 'publie', 'partage restreint : pas de validation');
    const kbPartage = r.body.document.id;
    r = await appel('POST', '/kb/documents', formulaire([['perso.pdf', await pdf(['Notes personnelles fictives'])]], { titre: 'Perso', visibilite: 'personnel' }, 'fichier'), j.Fanny);
    assert.strictEqual(r.status, 201, JSON.stringify(r.body));
    const kbPerso = r.body.document.id;
    r = await appel('POST', '/kb/documents', formulaire([['global.pdf', await pdf(['Référentiel fictif'])]], { titre: 'Global', visibilite: 'global' }, 'fichier'), j.Fanny);
    assert.strictEqual(r.body.document.statut, 'en_attente', 'global : validation de l\'admin');
    assert.strictEqual((await appel('GET', `/kb/documents/${kbPartage}`, null, j.Cora)).status, 200);
    assert.strictEqual((await appel('GET', `/kb/documents/${kbPartage}`, null, j.Omar)).status, 404);
    assert.strictEqual((await appel('GET', `/kb/documents/${kbPerso}`, null, j.Cora)).status, 404);
    assert.strictEqual((await appel('GET', `/kb/documents/${kbPerso}`, null, j.Hugo)).status, 404);
    r = await appel('GET', '/kb/documents?visibilite=partage', null, j.Cora);
    assert.deepStrictEqual(r.body.documents.map((d) => d.id), [kbPartage]);
    // Le document source est désormais référencé par la Knowledge Bank.
    r = await appel('GET', `/fichiers/${ids.doc}`, null, j.Fanny);
    assert.ok(r.body.document.references.some((x) => x.module === 'kb'));
});

test('journal : module et résultat renseignés, filtre par module', async () => {
    const r = await appel('GET', '/admin/audit?module=quiz&limit=500', null, j.ada);
    assert.strictEqual(r.status, 200);
    const e = r.body.entrees.find((x) => x.action === 'quiz.envoi' && x.acteurRole === 'admin');
    assert.ok(e);
    assert.strictEqual(e.module, 'quiz');
    assert.strictEqual(e.resultat, 'succes');
    assert.strictEqual(e.acteurNom, 'Ada Admin');
    assert.ok(r.body.entrees.every((x) => x.module === 'quiz'));
    assert.strictEqual((await appel('GET', '/admin/audit', null, j.Fanny)).status, 403);
});

test('tableaux de bord : quiz, réponses, documents et groupes comptés', async () => {
    let r = await appel('GET', '/pedagogie/tableau-de-bord', null, j.ada);
    assert.strictEqual(r.body.compteurs.groupes, 1);
    assert.strictEqual(r.body.compteurs.quiz, 2);
    assert.strictEqual(r.body.compteurs.reponsesQuiz, 1);
    assert.ok(r.body.compteurs.documents >= 2);
    r = await appel('GET', '/pedagogie/tableau-de-bord', null, j.Fanny);
    assert.strictEqual(r.body.quiz.envois, 5, '3 affectations du quiz admin dans son périmètre + 2 du sien');
    assert.ok(Array.isArray(r.body.calendrier));
    r = await appel('GET', '/pedagogie/tableau-de-bord', null, j.Lina);
    assert.strictEqual(r.body.compteurs.quizAFaire, 1);
    assert.ok(r.body.documentsRecents.some((d) => d.id === ids.doc), 'support de sa formation');
    r = await appel('GET', '/pedagogie/budget', null, j.ada);
    const l = r.body.lignes.find((x) => x.formationId === ids.f);
    assert.strictEqual(l.reponsesQuiz, 1);
});
