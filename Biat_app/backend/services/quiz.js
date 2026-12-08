// backend/services/quiz.js
// -----------------------------------------------------------------------------
// Quiz et questionnaires, sans IA.
//
//  - quiz               : le questionnaire (questions, barème, dates, statut).
//  - quiz_affectations  : une affectation par destinataire, créée à l'envoi.
//                         Elle porte les réponses (enregistrées au fil de l'eau),
//                         la correction et le score.
//
// Correction : les questions fermées (choix unique, choix multiples, vrai/faux)
// sont corrigées par simple comparaison avec la bonne réponse saisie par
// l'auteur. Une réponse courte n'est corrigée automatiquement que si l'auteur a
// saisi des réponses acceptées ; sinon elle attend une correction manuelle,
// comme toute question ouverte. Rien n'est jamais « deviné ».
// -----------------------------------------------------------------------------
const { collection, nouvelId } = require('../store');
const P = require('./pedagogie');

const quiz = () => collection('quiz');
const affectations = () => collection('quiz_affectations');
const users = () => collection('users');
const groupes = () => collection('groupes');
const formations = () => collection('formations');

const TYPES_QUESTION = {
    choix_unique: 'QCM — choix unique',
    choix_multiple: 'QCM — choix multiples',
    vrai_faux: 'Vrai / Faux',
    reponse_courte: 'Réponse courte',
    ouverte: 'Question ouverte',
};
const STATUTS_QUIZ = { brouillon: 'Brouillon', publie: 'Publié', ferme: 'Fermé', archive: 'Archivé' };
const STATUTS_AFFECTATION = {
    non_commence: 'Non commencé', en_cours: 'En cours', soumis: 'Soumis',
    corrige: 'Corrigé', publie: 'Publié', expire: 'Expiré',
};
const MODES_ENVOI = ['utilisateurs', 'groupe', 'formation', 'tous'];
const MARGE_CHRONO_MS = 60 * 1000; // tolérance réseau après la fin du chronomètre

const texte = (v, max = 2000) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const ids = (v) => [...new Set((Array.isArray(v) ? v : [v]).map(Number).filter((x) => Number.isFinite(x) && x > 0))];
const arrondi = (x, d = 2) => (x === null || x === undefined || !Number.isFinite(x) ? null : Math.round(x * 10 ** d) / 10 ** d);
const maintenant = () => new Date().toISOString();
const dateValide = (v) => (v && !Number.isNaN(new Date(v).getTime()) ? new Date(v).toISOString() : null);
const normaliser = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
const actif = (u) => (u.status || 'actif') === 'actif';
const nomCompte = (u) => (u ? `${u.prenom || ''} ${u.nom || ''}`.trim() || u.email : 'Compte supprimé');

// ── Questions ────────────────────────────────────────────────────────────────
function nettoyerQuestion(q, i) {
    const type = TYPES_QUESTION[q.type] ? q.type : 'choix_unique';
    const points = Number(q.points);
    const base = {
        id: texte(q.id != null ? String(q.id) : '', 40) || `q${nouvelId()}`,
        type,
        enonce: texte(q.enonce, 2000),
        aide: texte(q.aide, 1000),
        points: Number.isFinite(points) && points >= 0 && points <= 1000 ? points : 1,
        ordre: i,
    };
    if (type === 'choix_unique' || type === 'choix_multiple') {
        const options = (Array.isArray(q.options) ? q.options : []).slice(0, 12).map((o) => ({
            id: texte(o && o.id != null ? String(o.id) : '', 40) || `o${nouvelId()}`,
            texte: texte(o && o.texte, 500),
            correcte: !!(o && o.correcte),
        })).filter((o) => o.texte);
        return { ...base, options };
    }
    if (type === 'vrai_faux') return { ...base, bonneReponse: q.bonneReponse === true || q.bonneReponse === 'vrai' ? true : q.bonneReponse === false || q.bonneReponse === 'faux' ? false : null };
    if (type === 'reponse_courte') {
        const acc = (Array.isArray(q.reponsesAcceptees) ? q.reponsesAcceptees : String(q.reponsesAcceptees || '').split('\n'))
            .map((x) => texte(String(x), 200)).filter(Boolean).slice(0, 20);
        return { ...base, reponsesAcceptees: acc };
    }
    return base; // ouverte
}

// Problèmes qui empêchent la publication (le brouillon, lui, peut être incomplet).
function manquesPourPublication(qz) {
    const m = [];
    if (!qz.titre) m.push('Le titre est obligatoire.');
    if (!qz.questions.length) m.push('Ajoutez au moins une question.');
    qz.questions.forEach((q, i) => {
        const n = `Question ${i + 1}`;
        if (!q.enonce) m.push(`${n} : l'énoncé est vide.`);
        if (q.type === 'choix_unique' || q.type === 'choix_multiple') {
            if (q.options.length < 2) m.push(`${n} : au moins deux choix sont nécessaires.`);
            const bonnes = q.options.filter((o) => o.correcte).length;
            if (q.type === 'choix_unique' && bonnes !== 1) m.push(`${n} : indiquez exactement une bonne réponse.`);
            if (q.type === 'choix_multiple' && bonnes < 1) m.push(`${n} : indiquez au moins une bonne réponse.`);
        }
        if (q.type === 'vrai_faux' && q.bonneReponse === null) m.push(`${n} : indiquez si la bonne réponse est Vrai ou Faux.`);
    });
    if (qz.dateOuverture && qz.dateLimite && qz.dateLimite <= qz.dateOuverture) m.push('La date limite doit suivre la date d\'ouverture.');
    return m;
}

function nettoyerQuiz(b, existant = {}) {
    const q = { ...existant };
    if (b.titre !== undefined) q.titre = texte(b.titre, 200);
    if (b.description !== undefined) q.description = texte(b.description, 4000);
    if (b.objectif !== undefined) q.objectif = texte(b.objectif, 2000);
    if (b.formationId !== undefined) q.formationId = ids(b.formationId)[0] || null;
    if (b.dureeMinutes !== undefined) {
        const d = Number(b.dureeMinutes);
        q.dureeMinutes = Number.isFinite(d) && d > 0 && d <= 600 ? Math.round(d) : null;
    }
    if (b.dateOuverture !== undefined) q.dateOuverture = dateValide(b.dateOuverture);
    if (b.dateLimite !== undefined) q.dateLimite = dateValide(b.dateLimite);
    if (b.melangerQuestions !== undefined) q.melangerQuestions = !!b.melangerQuestions;
    if (b.afficherCorrection !== undefined) q.afficherCorrection = b.afficherCorrection !== false;
    if (b.documentIds !== undefined) q.documentIds = [...new Set((Array.isArray(b.documentIds) ? b.documentIds : []).map((x) => texte(String(x), 60)).filter(Boolean))].slice(0, 50);
    if (b.questions !== undefined) q.questions = (Array.isArray(b.questions) ? b.questions : []).slice(0, 200).map(nettoyerQuestion);
    q.titre = q.titre || '';
    q.questions = q.questions || [];
    q.documentIds = q.documentIds || [];
    if (q.afficherCorrection === undefined) q.afficherCorrection = true;
    return q;
}

const pointsMax = (qz) => arrondi(qz.questions.reduce((s, q) => s + (q.points || 0), 0));

// ── Droits ───────────────────────────────────────────────────────────────────
// Formations, groupes et collaborateurs qu'un utilisateur peut viser.
function perimetre(user) {
    const fs = P.formationsDe(user);
    const fIds = fs.map((f) => Number(f.id));
    let gs = groupes().all();
    if (user.role === 'formateur') {
        gs = gs.filter((g) => Number(g.formateurId) === Number(user.id) || (g.formationId && fIds.includes(Number(g.formationId))));
    } else if (user.role !== 'admin') gs = [];
    const collabs = users().all().filter((u) => u.role === 'collaborateur' && actif(u));
    let autorises = collabs;
    if (user.role === 'formateur') {
        const permis = new Set();
        fs.forEach((f) => (f.participantIds || []).forEach((id) => permis.add(Number(id))));
        gs.forEach((g) => (g.collaborateurIds || []).forEach((id) => permis.add(Number(id))));
        autorises = collabs.filter((u) => permis.has(Number(u.id)));
    } else if (user.role !== 'admin') autorises = [];
    return { formations: fs, groupes: gs, collaborateurs: autorises };
}

// Admin : tout. Formateur : ses quiz, et ceux des formations qu'il anime.
function peutGerer(qz, user) {
    if (!qz) return false;
    if (user.role === 'admin') return true;
    if (user.role !== 'formateur') return false;
    if (Number(qz.auteurId) === Number(user.id)) return true;
    if (!qz.formationId) return false;
    const f = formations().findById(qz.formationId);
    return !!f && P.peutPiloter(f, user);
}

function quizVisibles(user) {
    return quiz().all().filter((q) => q.statut !== 'supprime' && peutGerer(q, user));
}

// ── Destinataires ────────────────────────────────────────────────────────────
function presenterDestinataire(u, gs, fs) {
    const p = u.profil || {};
    return {
        id: u.id, prenom: u.prenom || '', nom: u.nom || '', email: u.email,
        societe: p.societe || '', departement: p.departement || '', fonction: p.fonction || '',
        groupes: gs.filter((g) => (g.collaborateurIds || []).map(Number).includes(Number(u.id))).map((g) => ({ id: g.id, nom: g.nom })),
        formations: fs.filter((f) => (f.participantIds || []).map(Number).includes(Number(u.id))).map((f) => ({ id: f.id, titre: f.titre })),
    };
}

function rechercherDestinataires(user, { q = '', groupeId = null, formationId = null, societe = '' } = {}) {
    const per = perimetre(user);
    const terme = normaliser(q);
    const soc = normaliser(societe);
    return per.collaborateurs
        .map((u) => presenterDestinataire(u, per.groupes, per.formations))
        .filter((d) => !terme || normaliser(`${d.prenom} ${d.nom} ${d.email} ${d.societe} ${d.departement} ${d.groupes.map((g) => g.nom).join(' ')} ${d.formations.map((f) => f.titre).join(' ')}`).includes(terme))
        .filter((d) => !groupeId || d.groupes.some((g) => Number(g.id) === Number(groupeId)))
        .filter((d) => !formationId || d.formations.some((f) => Number(f.id) === Number(formationId)))
        .filter((d) => !soc || normaliser(`${d.societe} ${d.departement}`).includes(soc))
        .sort((a, b) => `${a.nom} ${a.prenom}`.localeCompare(`${b.nom} ${b.prenom}`, 'fr'));
}

// Résout la cible d'un envoi en liste de collaborateurs, dans le périmètre de
// l'expéditeur. Renvoie { erreur } si la cible est vide ou hors périmètre.
function resoudreCible(user, b) {
    const mode = MODES_ENVOI.includes(b.mode) ? b.mode : null;
    if (!mode) return { erreur: 'Choisissez les destinataires : collaborateurs, groupe, formation ou tous.' };
    const per = perimetre(user);
    const permis = new Map(per.collaborateurs.map((u) => [Number(u.id), u]));
    let choisis = [];
    let libelle = '';
    if (mode === 'utilisateurs') {
        const demandes = ids(b.utilisateurIds);
        if (!demandes.length) return { erreur: 'Sélectionnez au moins un collaborateur.' };
        const hors = demandes.filter((id) => !permis.has(id));
        if (hors.length) return { erreur: 'Un ou plusieurs destinataires sont hors de votre périmètre ou inactifs.', statut: 403 };
        choisis = demandes;
        libelle = `${demandes.length} collaborateur(s) sélectionné(s)`;
    } else if (mode === 'groupe') {
        const gIds = ids(b.groupeIds);
        const gs = per.groupes.filter((g) => gIds.includes(Number(g.id)));
        if (!gIds.length || gs.length !== gIds.length) return { erreur: 'Groupe introuvable ou hors de votre périmètre.', statut: gIds.length ? 403 : 400 };
        choisis = gs.flatMap((g) => (g.collaborateurIds || []).map(Number)).filter((id) => permis.has(id));
        libelle = `Groupe(s) : ${gs.map((g) => g.nom).join(', ')}`;
    } else if (mode === 'formation') {
        const fIds = ids(b.formationIds);
        const fs = per.formations.filter((f) => fIds.includes(Number(f.id)));
        if (!fIds.length || fs.length !== fIds.length) return { erreur: 'Formation introuvable ou hors de votre périmètre.', statut: fIds.length ? 403 : 400 };
        choisis = fs.flatMap((f) => (f.participantIds || []).map(Number)).filter((id) => permis.has(id));
        libelle = `Formation(s) : ${fs.map((f) => f.titre).join(', ')}`;
    } else {
        // « Tous » : seulement sur choix explicite et confirmé, jamais par défaut.
        if (b.confirmerTous !== true) return { erreur: 'L\'envoi à tous les collaborateurs autorisés doit être confirmé explicitement.' };
        choisis = [...permis.keys()];
        libelle = user.role === 'admin' ? 'Tous les collaborateurs actifs' : 'Tous mes participants';
    }
    const uniques = [...new Set(choisis)];
    if (!uniques.length) return { erreur: 'Aucun collaborateur actif dans cette sélection.' };
    const destinataires = uniques.map((id) => presenterDestinataire(permis.get(id), per.groupes, per.formations));
    return { mode, libelle, destinataires };
}

// ── Affectations ─────────────────────────────────────────────────────────────
function finChrono(a, qz) {
    if (!qz.dureeMinutes || !a.commenceLe) return null;
    return new Date(new Date(a.commenceLe).getTime() + qz.dureeMinutes * 60000).toISOString();
}

// Statut affiché : « expiré » si la date limite est passée sans soumission.
function statutEffectif(a, qz, now = Date.now()) {
    if (['non_commence', 'en_cours'].includes(a.statut) && qz.dateLimite && now > new Date(qz.dateLimite).getTime()) return 'expire';
    return a.statut;
}

function estObjective(q) {
    return ['choix_unique', 'choix_multiple', 'vrai_faux'].includes(q.type) || (q.type === 'reponse_courte' && (q.reponsesAcceptees || []).length > 0);
}

// Correction automatique d'une question fermée. null : correction manuelle requise.
function corrigerQuestion(q, rep) {
    if (!estObjective(q)) return null;
    let juste = false;
    if (q.type === 'choix_unique') juste = typeof rep === 'string' && q.options.some((o) => o.correcte && o.id === rep);
    else if (q.type === 'choix_multiple') {
        const bonnes = q.options.filter((o) => o.correcte).map((o) => o.id).sort();
        const donnees = [...new Set(Array.isArray(rep) ? rep : [])].sort();
        juste = bonnes.length === donnees.length && bonnes.every((x, i) => x === donnees[i]);
    } else if (q.type === 'vrai_faux') juste = typeof rep === 'boolean' && rep === q.bonneReponse;
    else if (q.type === 'reponse_courte') juste = typeof rep === 'string' && q.reponsesAcceptees.some((x) => normaliser(x) === normaliser(rep));
    return { points: juste ? q.points : 0, juste, auto: true };
}

function nettoyerReponses(qz, brut) {
    const sortie = {};
    const src = brut && typeof brut === 'object' ? brut : {};
    for (const q of qz.questions) {
        if (!(q.id in src)) continue;
        const v = src[q.id];
        if (q.type === 'choix_unique') { if (typeof v === 'string' && q.options.some((o) => o.id === v)) sortie[q.id] = v; }
        else if (q.type === 'choix_multiple') sortie[q.id] = [...new Set((Array.isArray(v) ? v : []).filter((x) => q.options.some((o) => o.id === x)))];
        else if (q.type === 'vrai_faux') { if (typeof v === 'boolean') sortie[q.id] = v; }
        else sortie[q.id] = texte(String(v ?? ''), q.type === 'ouverte' ? 10000 : 500);
    }
    return sortie;
}

// Correction (automatique pour les questions fermées) et score.
function corriger(a, qz) {
    const correction = { ...(a.correction || {}) };
    for (const q of qz.questions) {
        const auto = corrigerQuestion(q, (a.reponses || {})[q.id]);
        if (auto) correction[q.id] = { ...auto, commentaire: (correction[q.id] || {}).commentaire || '' };
    }
    const enAttente = qz.questions.filter((q) => !correction[q.id] || correction[q.id].points === null || correction[q.id].points === undefined).map((q) => q.id);
    const score = enAttente.length ? null : arrondi(qz.questions.reduce((s, q) => s + Number(correction[q.id].points || 0), 0));
    return { correction, enAttente, score, scoreMax: pointsMax(qz) };
}

function soumettre(a, qz, { automatique = false } = {}) {
    const c = corriger(a, qz);
    const patch = {
        statut: c.enAttente.length ? 'soumis' : 'corrige',
        soumisLe: maintenant(), soumisAutomatiquement: automatique,
        correction: c.correction, score: c.score, scoreMax: c.scoreMax,
        corrigeLe: c.enAttente.length ? null : maintenant(),
    };
    return affectations().update(a.id, patch);
}

// Chronomètre écoulé : les réponses déjà enregistrées sont soumises telles
// quelles, pour qu'aucune réponse ne soit perdue.
function appliquerChrono(a, qz) {
    if (a.statut !== 'en_cours') return a;
    const fin = finChrono(a, qz);
    if (fin && Date.now() > new Date(fin).getTime() + MARGE_CHRONO_MS) return soumettre(a, qz, { automatique: true });
    return a;
}

// Vue du collaborateur : sans les bonnes réponses tant que rien n'est publié.
function questionPourParticipant(q, avecCorrection) {
    const { options, bonneReponse, reponsesAcceptees, ...reste } = q;
    const v = { ...reste };
    if (options) v.options = options.map((o) => (avecCorrection ? o : { id: o.id, texte: o.texte }));
    if (avecCorrection && q.type === 'vrai_faux') v.bonneReponse = bonneReponse;
    if (avecCorrection && q.type === 'reponse_courte') v.reponsesAcceptees = reponsesAcceptees;
    return v;
}

function vueParticipant(a, qz) {
    const statut = statutEffectif(a, qz);
    const publie = a.statut === 'publie';
    const ouvert = !qz.dateOuverture || Date.now() >= new Date(qz.dateOuverture).getTime();
    return {
        id: a.id, quizId: qz.id, statut, libelleStatut: STATUTS_AFFECTATION[statut],
        titre: qz.titre, description: qz.description, objectif: qz.objectif,
        formation: qz.formationId ? (formations().findById(qz.formationId) || {}).titre || null : null,
        dureeMinutes: qz.dureeMinutes || null, dateOuverture: qz.dateOuverture || null, dateLimite: qz.dateLimite || null,
        ouvert, nbQuestions: qz.questions.length, pointsMax: pointsMax(qz),
        assigneLe: a.assigneLe, commenceLe: a.commenceLe || null, soumisLe: a.soumisLe || null,
        finChrono: finChrono(a, qz), derniereSauvegarde: a.derniereSauvegarde || null,
        documentIds: qz.documentIds || [],
        // Questions visibles une fois le quiz commencé (ou après publication du résultat).
        questions: a.statut !== 'non_commence' ? qz.questions.map((q) => questionPourParticipant(q, publie && qz.afficherCorrection)) : [],
        reponses: a.statut !== 'non_commence' ? a.reponses || {} : {},
        resultat: publie ? {
            score: a.score, scoreMax: a.scoreMax, pourcentage: a.scoreMax ? arrondi((a.score / a.scoreMax) * 100, 1) : null,
            publieLe: a.publieLe, correction: qz.afficherCorrection ? a.correction : null,
        } : null,
    };
}

// ── Résultats ────────────────────────────────────────────────────────────────
function affectationsDuQuiz(qz, user) {
    let liste = affectations().find((a) => String(a.quizId) === String(qz.id));
    if (user.role === 'formateur') {
        const permis = new Set(perimetre(user).collaborateurs.map((u) => Number(u.id)));
        liste = liste.filter((a) => permis.has(Number(a.utilisateurId)) || Number(qz.auteurId) === Number(user.id));
    }
    return liste.map((a) => appliquerChrono(a, qz));
}

function ligneResultat(a, qz) {
    const u = users().findById(a.utilisateurId);
    const statut = statutEffectif(a, qz);
    const p = (u && u.profil) || {};
    return {
        affectationId: a.id, utilisateurId: a.utilisateurId, nom: nomCompte(u), email: u ? u.email : '',
        societe: p.societe || p.departement || '', statut, libelleStatut: STATUTS_AFFECTATION[statut],
        assigneLe: a.assigneLe, commenceLe: a.commenceLe || null, soumisLe: a.soumisLe || null,
        score: a.score ?? null, scoreMax: a.scoreMax ?? pointsMax(qz),
        pourcentage: a.score !== null && a.score !== undefined && a.scoreMax ? arrondi((a.score / a.scoreMax) * 100, 1) : null,
        aCorriger: a.statut === 'soumis',
    };
}

const REPONDU = ['soumis', 'corrige', 'publie'];

function statistiques(qz, liste) {
    const lignes = liste.map((a) => ligneResultat(a, qz));
    const repondu = lignes.filter((l) => REPONDU.includes(l.statut));
    const notes = lignes.filter((l) => l.pourcentage !== null).map((l) => l.pourcentage);
    const tranches = [[0, 25], [25, 50], [50, 75], [75, 101]].map(([a, b]) => ({
        tranche: b > 100 ? `${a} – 100 %` : `${a} – ${b} %`, effectif: notes.filter((n) => n >= a && n < b).length,
    }));
    const parQuestion = qz.questions.map((q, i) => {
        const reps = liste.filter((a) => REPONDU.includes(a.statut));
        const corr = reps.map((a) => (a.correction || {})[q.id]).filter((c) => c && c.points !== null && c.points !== undefined);
        const base = {
            id: q.id, numero: i + 1, type: q.type, libelleType: TYPES_QUESTION[q.type], enonce: q.enonce, points: q.points,
            reponses: reps.filter((a) => (a.reponses || {})[q.id] !== undefined && (a.reponses || {})[q.id] !== '').length,
            corrigees: corr.length,
            tauxReussite: corr.length && q.points ? arrondi((corr.reduce((s, c) => s + Number(c.points), 0) / (corr.length * q.points)) * 100, 1) : null,
        };
        if (q.options) base.options = q.options.map((o) => ({ id: o.id, texte: o.texte, correcte: o.correcte, choisie: reps.filter((a) => [].concat((a.reponses || {})[q.id] ?? []).includes(o.id)).length }));
        if (q.type === 'vrai_faux') base.repartition = { vrai: reps.filter((a) => (a.reponses || {})[q.id] === true).length, faux: reps.filter((a) => (a.reponses || {})[q.id] === false).length };
        return base;
    });
    return {
        destinataires: lignes.length,
        participants: lignes.filter((l) => l.statut !== 'non_commence' && !(l.statut === 'expire' && !l.commenceLe)).length,
        reponsesRecues: repondu.length,
        enAttente: lignes.filter((l) => ['non_commence', 'en_cours'].includes(l.statut)).length,
        expires: lignes.filter((l) => l.statut === 'expire').length,
        aCorriger: lignes.filter((l) => l.aCorriger).length,
        tauxParticipation: lignes.length ? arrondi((repondu.length / lignes.length) * 100, 1) : null,
        scoreMoyen: notes.length ? arrondi(notes.reduce((a, b) => a + b, 0) / notes.length, 1) : null,
        repartition: tranches,
        parQuestion,
        nonRepondants: lignes.filter((l) => !REPONDU.includes(l.statut)),
        lignes,
    };
}

function presenterQuiz(qz, { detail = false } = {}) {
    const liste = affectations().find((a) => String(a.quizId) === String(qz.id));
    const auteur = users().findById(qz.auteurId);
    const f = qz.formationId ? formations().findById(qz.formationId) : null;
    const v = {
        id: qz.id, titre: qz.titre, description: qz.description || '', objectif: qz.objectif || '',
        formationId: qz.formationId || null, formation: f ? f.titre : null,
        statut: qz.statut, libelleStatut: STATUTS_QUIZ[qz.statut] || qz.statut,
        dureeMinutes: qz.dureeMinutes || null, dateOuverture: qz.dateOuverture || null, dateLimite: qz.dateLimite || null,
        nbQuestions: qz.questions.length, pointsMax: pointsMax(qz),
        auteurId: qz.auteurId, auteur: nomCompte(auteur), creeLe: qz.createdAt || qz.creeLe, modifieLe: qz.updatedAt || null,
        publieLe: qz.publieLe || null, envois: qz.envois || [],
        destinataires: liste.length, reponsesRecues: liste.filter((a) => REPONDU.includes(a.statut)).length,
        aCorriger: liste.filter((a) => a.statut === 'soumis').length,
        documentIds: qz.documentIds || [], afficherCorrection: qz.afficherCorrection !== false,
    };
    if (detail) { v.questions = qz.questions; v.manques = manquesPourPublication(qz); }
    return v;
}

module.exports = {
    TYPES_QUESTION, STATUTS_QUIZ, STATUTS_AFFECTATION, MODES_ENVOI, REPONDU,
    quiz, affectations, nettoyerQuiz, manquesPourPublication, pointsMax, perimetre, peutGerer, quizVisibles,
    rechercherDestinataires, resoudreCible, statutEffectif, finChrono, corriger, soumettre, appliquerChrono,
    nettoyerReponses, vueParticipant, affectationsDuQuiz, ligneResultat, statistiques, presenterQuiz, nomCompte,
    texte, ids, arrondi, maintenant, estObjective, MARGE_CHRONO_MS,
};
