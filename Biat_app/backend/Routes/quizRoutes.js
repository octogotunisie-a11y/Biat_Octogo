// backend/Routes/quizRoutes.js
// -----------------------------------------------------------------------------
// Quiz et questionnaires. Monté sur /api/quiz derrière `authenticate`.
//
//   Admin          : tous les quiz ; envoi à n'importe quel collaborateur actif
//   Formateur      : ses quiz et ceux de ses formations ; envoi limité à ses
//                    participants (formations animées, groupes suivis)
//   Collaborateur  : ses affectations uniquement (/mes-quiz) ; il ne voit son
//                    score qu'une fois le résultat publié
//
// L'envoi n'est JAMAIS fait à tout le monde par défaut : la cible est choisie
// (collaborateurs, groupe, formation) et « tous » exige une confirmation.
// Un e-mail n'est annoncé comme envoyé que si le serveur SMTP l'a accepté.
// -----------------------------------------------------------------------------
const express = require('express');
const PDFDocument = require('pdfkit');
const { requireRole } = require('../middleware/auth');
const { journaliser } = require('../security/audit');
const Q = require('../services/quiz');
const N = require('../services/notifications');
const { classeur } = require('../services/exportTableur');
const mailer = require('../services/mailer');
const { collection } = require('../store');

const router = express.Router();
const equipe = requireRole('admin', 'formateur');
const collaborateur = requireRole('collaborateur');
const refus = (res, code, message, extra = {}) => res.status(code).json({ success: false, message, ...extra });
const formations = () => collection('formations');
const users = () => collection('users');

const dateFr = (d) => (d ? new Date(d).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short', timeZone: 'Africa/Tunis' }) : '—');
const nomFichier = (s) => String(s || 'quiz').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-zA-Z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60) || 'quiz';

function quizGerable(req, res, next) {
    const qz = Q.quiz().findById(req.params.id);
    if (!qz || qz.statut === 'supprime') return refus(res, 404, 'Quiz introuvable');
    if (!Q.peutGerer(qz, req.user)) return refus(res, 403, 'Ce quiz ne fait pas partie de votre périmètre.');
    req.quiz = qz;
    next();
}

function controlerFormation(req, formationId) {
    if (!formationId) return req.user.role === 'formateur' ? 'Un formateur doit rattacher le quiz à l\'une de ses formations.' : null;
    const f = formations().findById(formationId);
    if (!f) return 'Formation introuvable.';
    if (req.user.role === 'formateur' && !Q.perimetre(req.user).formations.some((x) => Number(x.id) === Number(f.id))) return 'Vous n\'animez pas cette formation.';
    return null;
}

// ═════════════════════════════ Collaborateur ═════════════════════════════════
function maAffectation(req, res, next) {
    const a = Q.affectations().findById(req.params.aid);
    if (!a || Number(a.utilisateurId) !== Number(req.user.id)) return refus(res, 404, 'Quiz introuvable');
    const qz = Q.quiz().findById(a.quizId);
    if (!qz || qz.statut === 'supprime') return refus(res, 404, 'Quiz introuvable');
    req.affectation = Q.appliquerChrono(a, qz);
    req.quiz = qz;
    next();
}

router.get('/mes-quiz', collaborateur, (req, res) => {
    const liste = Q.affectations().find((a) => Number(a.utilisateurId) === Number(req.user.id))
        .map((a) => { const qz = Q.quiz().findById(a.quizId); return qz && qz.statut !== 'supprime' ? Q.vueParticipant(Q.appliquerChrono(a, qz), qz) : null; })
        .filter(Boolean)
        .map(({ questions, reponses, ...reste }) => reste)
        .sort((a, b) => new Date(b.assigneLe) - new Date(a.assigneLe));
    res.json({ success: true, quiz: liste, statuts: Q.STATUTS_AFFECTATION });
});

router.get('/mes-quiz/:aid', collaborateur, maAffectation, (req, res) => {
    res.json({ success: true, quiz: Q.vueParticipant(req.affectation, req.quiz) });
});

function controlerOuverture(a, qz) {
    if (qz.statut !== 'publie') return 'Ce quiz n\'est plus ouvert aux réponses.';
    if (qz.dateOuverture && Date.now() < new Date(qz.dateOuverture).getTime()) return `Ce quiz ouvre le ${dateFr(qz.dateOuverture)}.`;
    if (Q.statutEffectif(a, qz) === 'expire') return 'La date limite de ce quiz est dépassée.';
    return null;
}

router.post('/mes-quiz/:aid/commencer', collaborateur, maAffectation, (req, res) => {
    const a = req.affectation; const qz = req.quiz;
    if (a.statut !== 'non_commence') return res.json({ success: true, quiz: Q.vueParticipant(a, qz) });
    const err = controlerOuverture(a, qz);
    if (err) return refus(res, 409, err);
    const maj = Q.affectations().update(a.id, { statut: 'en_cours', commenceLe: Q.maintenant() });
    journaliser(req, 'quiz.commence', { cible: { type: 'quiz', id: qz.id }, details: { module: 'quiz', affectationId: a.id } });
    res.json({ success: true, quiz: Q.vueParticipant(maj, qz) });
});

// Enregistrement au fil de l'eau : les réponses sont écrites sur le serveur
// (et non dans le navigateur), elles survivent à l'actualisation et à la déconnexion.
router.put('/mes-quiz/:aid/reponses', collaborateur, maAffectation, (req, res) => {
    const a = req.affectation; const qz = req.quiz;
    if (a.statut !== 'en_cours') return refus(res, 409, a.statut === 'non_commence' ? 'Commencez le quiz avant de répondre.' : 'Ce quiz a déjà été soumis.', { quiz: Q.vueParticipant(a, qz) });
    const err = controlerOuverture(a, qz);
    if (err) return refus(res, 409, err);
    const reponses = { ...(a.reponses || {}), ...Q.nettoyerReponses(qz, req.body && req.body.reponses) };
    const maj = Q.affectations().update(a.id, { reponses, derniereSauvegarde: Q.maintenant() });
    res.json({ success: true, derniereSauvegarde: maj.derniereSauvegarde });
});

router.post('/mes-quiz/:aid/soumettre', collaborateur, maAffectation, (req, res) => {
    let a = req.affectation; const qz = req.quiz;
    if (a.statut !== 'en_cours') return refus(res, 409, a.statut === 'non_commence' ? 'Commencez le quiz avant de le soumettre.' : 'Ce quiz a déjà été soumis.', { quiz: Q.vueParticipant(a, qz) });
    if (qz.statut !== 'publie' || Q.statutEffectif(a, qz) === 'expire') return refus(res, 409, 'Ce quiz n\'accepte plus de réponses.');
    const fin = Q.finChrono(a, qz);
    if (fin && Date.now() > new Date(fin).getTime() + Q.MARGE_CHRONO_MS) return refus(res, 409, 'Le temps imparti est écoulé.');
    if (req.body && req.body.reponses) a = Q.affectations().update(a.id, { reponses: { ...(a.reponses || {}), ...Q.nettoyerReponses(qz, req.body.reponses) } });
    const maj = Q.soumettre(a, qz);
    const u = users().findById(req.user.id);
    if (qz.auteurId && Number(qz.auteurId) !== Number(req.user.id)) {
        const auteur = users().findById(qz.auteurId);
        const lien = auteur && auteur.role === 'formateur' ? `/formateur/resultats?quiz=${qz.id}` : `/admin/quiz-resultats?quiz=${qz.id}`;
        N.notifierUtilisateur(qz.auteurId, 'Réponse reçue', `${Q.nomCompte(u)} a répondu au quiz « ${qz.titre} ».`, { type: 'quiz', lien });
    }
    journaliser(req, 'quiz.soumission', { cible: { type: 'quiz', id: qz.id }, details: { module: 'quiz', affectationId: a.id, correctionManuelle: maj.statut === 'soumis' } });
    res.json({ success: true, quiz: Q.vueParticipant(maj, qz), message: 'Vos réponses ont été envoyées.' });
});

// ═════════════════════════════ Équipe (admin, formateur) ═════════════════════
router.get('/meta', equipe, (req, res) => {
    const per = Q.perimetre(req.user);
    res.json({
        success: true, types: Q.TYPES_QUESTION, statuts: Q.STATUTS_QUIZ, statutsAffectation: Q.STATUTS_AFFECTATION,
        formations: per.formations.map((f) => ({ id: f.id, titre: f.titre, statut: f.statut })),
        groupes: per.groupes.map((g) => ({ id: g.id, nom: g.nom, formationId: g.formationId || null, membres: (g.collaborateurIds || []).length })),
        societes: [...new Set(per.collaborateurs.map((u) => (u.profil || {}).societe || (u.profil || {}).departement).filter(Boolean))].sort(),
        collaborateurs: per.collaborateurs.length,
        smtp: mailer.smtpConfigure(),
    });
});

router.get('/destinataires', equipe, (req, res) => {
    const liste = Q.rechercherDestinataires(req.user, {
        q: String(req.query.q || ''), groupeId: req.query.groupeId || null, formationId: req.query.formationId || null, societe: String(req.query.societe || ''),
    });
    res.json({ success: true, destinataires: liste, total: liste.length });
});

router.get('/', equipe, (req, res) => {
    const terme = String(req.query.q || '').toLowerCase();
    const liste = Q.quizVisibles(req.user)
        .filter((q) => !req.query.statut || q.statut === req.query.statut)
        .filter((q) => !req.query.formationId || Number(q.formationId) === Number(req.query.formationId))
        .filter((q) => !terme || `${q.titre} ${q.description || ''}`.toLowerCase().includes(terme))
        .map((q) => Q.presenterQuiz(q))
        .sort((a, b) => new Date(b.modifieLe || b.creeLe) - new Date(a.modifieLe || a.creeLe));
    res.json({ success: true, quiz: liste });
});

router.post('/', equipe, (req, res) => {
    const qz = Q.nettoyerQuiz(req.body || {});
    if (!qz.titre) return refus(res, 400, 'Le titre est obligatoire.');
    const err = controlerFormation(req, qz.formationId);
    if (err) return refus(res, req.user.role === 'formateur' && qz.formationId ? 403 : 400, err);
    const cree = Q.quiz().insert({ ...qz, statut: 'brouillon', auteurId: req.user.id, envois: [] });
    journaliser(req, 'quiz.creation', { cible: { type: 'quiz', id: cree.id }, details: { module: 'quiz', titre: cree.titre, questions: cree.questions.length } });
    res.status(201).json({ success: true, quiz: Q.presenterQuiz(cree, { detail: true }) });
});

router.get('/:id', equipe, quizGerable, (req, res) => res.json({ success: true, quiz: Q.presenterQuiz(req.quiz, { detail: true }) }));

router.put('/:id', equipe, quizGerable, (req, res) => {
    const b = req.body || {};
    const dejaEnvoye = Q.affectations().find((a) => String(a.quizId) === String(req.quiz.id)).length > 0;
    // Une fois le quiz envoyé, les questions sont figées : les réponses et
    // corrections déjà enregistrées doivent rester cohérentes.
    if (dejaEnvoye && b.questions !== undefined) return refus(res, 409, 'Ce quiz a déjà été envoyé : ses questions ne peuvent plus être modifiées. Dupliquez-le pour en créer une nouvelle version.');
    const qz = Q.nettoyerQuiz(b, req.quiz);
    if (!qz.titre) return refus(res, 400, 'Le titre est obligatoire.');
    if (b.formationId !== undefined) {
        const err = controlerFormation(req, qz.formationId);
        if (err) return refus(res, 403, err);
    }
    if (qz.statut === 'publie') {
        const manques = Q.manquesPourPublication(qz);
        if (manques.length) return refus(res, 400, manques[0], { manques });
    }
    const { id, auteurId, statut, envois, createdAt, ...modifs } = qz;
    const maj = Q.quiz().update(req.quiz.id, modifs);
    journaliser(req, 'quiz.modification', { cible: { type: 'quiz', id: maj.id }, details: { module: 'quiz' } });
    res.json({ success: true, quiz: Q.presenterQuiz(maj, { detail: true }) });
});

router.post('/:id/dupliquer', equipe, quizGerable, (req, res) => {
    const { id, createdAt, updatedAt, envois, publieLe, statut, auteurId, ...reste } = req.quiz;
    if (req.user.role === 'formateur' && controlerFormation(req, reste.formationId)) reste.formationId = null;
    if (req.user.role === 'formateur' && !reste.formationId) return refus(res, 403, 'Vous ne pouvez dupliquer ce quiz que dans l\'une de vos formations.');
    const copie = Q.quiz().insert({ ...reste, titre: `${req.quiz.titre} (copie)`.slice(0, 200), statut: 'brouillon', auteurId: req.user.id, envois: [], questions: Q.nettoyerQuiz({ questions: req.quiz.questions }).questions });
    journaliser(req, 'quiz.duplication', { cible: { type: 'quiz', id: copie.id }, details: { module: 'quiz', origine: req.quiz.id } });
    res.status(201).json({ success: true, quiz: Q.presenterQuiz(copie, { detail: true }) });
});

// Suppression : définitive pour un brouillon jamais envoyé ; sinon archivage,
// pour ne perdre aucune réponse.
router.delete('/:id', equipe, quizGerable, (req, res) => {
    const envoye = Q.affectations().find((a) => String(a.quizId) === String(req.quiz.id)).length > 0;
    if (envoye) {
        Q.quiz().update(req.quiz.id, { statut: 'archive', archiveLe: Q.maintenant() });
        journaliser(req, 'quiz.archivage', { cible: { type: 'quiz', id: req.quiz.id }, details: { module: 'quiz' } });
        return res.json({ success: true, archive: true, message: 'Ce quiz a des destinataires : il est archivé, ses réponses sont conservées.' });
    }
    Q.quiz().remove(req.quiz.id);
    journaliser(req, 'quiz.suppression', { cible: { type: 'quiz', id: req.quiz.id }, details: { module: 'quiz', titre: req.quiz.titre } });
    res.json({ success: true, archive: false });
});

// Récapitulatif avant envoi : qui recevra le quiz, qui l'a déjà reçu.
function recapitulatif(req) {
    const cible = Q.resoudreCible(req.user, req.body || {});
    if (cible.erreur) return cible;
    const deja = new Set(Q.affectations().find((a) => String(a.quizId) === String(req.quiz.id)).map((a) => Number(a.utilisateurId)));
    return { ...cible, nouveaux: cible.destinataires.filter((d) => !deja.has(Number(d.id))), dejaDestinataires: cible.destinataires.filter((d) => deja.has(Number(d.id))) };
}

router.post('/:id/apercu-envoi', equipe, quizGerable, (req, res) => {
    const r = recapitulatif(req);
    if (r.erreur) return refus(res, r.statut || 400, r.erreur);
    res.json({ success: true, recapitulatif: { libelle: r.libelle, mode: r.mode, destinataires: r.destinataires, nouveaux: r.nouveaux, dejaDestinataires: r.dejaDestinataires }, manques: Q.manquesPourPublication(req.quiz), smtp: mailer.smtpConfigure() });
});

router.post('/:id/publier', equipe, quizGerable, async (req, res) => {
    const qz = req.quiz;
    if (['archive', 'ferme'].includes(qz.statut)) return refus(res, 409, 'Rouvrez ce quiz avant de l\'envoyer.');
    const manques = Q.manquesPourPublication(qz);
    if (manques.length) return refus(res, 400, manques[0], { manques });
    if (qz.dateLimite && Date.now() > new Date(qz.dateLimite).getTime()) return refus(res, 400, 'La date limite est déjà passée.');
    const r = recapitulatif(req);
    if (r.erreur) return refus(res, r.statut || 400, r.erreur);
    if (!r.nouveaux.length) return refus(res, 409, 'Tous ces collaborateurs ont déjà reçu ce quiz.');

    const envoiId = `e${Date.now()}`;
    const envoyeLe = Q.maintenant();
    const creees = r.nouveaux.map((d) => Q.affectations().insert({
        quizId: qz.id, utilisateurId: d.id, envoiId, statut: 'non_commence', assigneLe: envoyeLe,
        reponses: {}, correction: {}, score: null, scoreMax: Q.pointsMax(qz),
    }));
    for (const d of r.nouveaux) {
        N.notifierUtilisateur(d.id, 'Nouveau quiz à compléter', `Le quiz « ${qz.titre} » vous a été envoyé${qz.dateLimite ? ` (à rendre avant le ${dateFr(qz.dateLimite)})` : ''}.`, { type: 'quiz', lien: '/collaborateur/quiz', createdBy: req.user.id });
    }

    // E-mails : uniquement si demandés ET si un serveur SMTP est configuré.
    // Le compte rendu indique ce qui a réellement été accepté par le serveur.
    const emails = { demandes: req.body.envoyerEmail === true, smtpConfigure: mailer.smtpConfigure(), envoyes: 0, echecs: 0 };
    if (emails.demandes && emails.smtpConfigure) {
        const app = process.env.APP_URL || '';
        for (const d of r.nouveaux) {
            try {
                await mailer.envoyer({
                    to: d.email, subject: `Nouveau quiz : ${qz.titre}`,
                    text: `Bonjour ${d.prenom},\n\nLe quiz « ${qz.titre} » vous a été envoyé.${qz.dateLimite ? `\nDate limite : ${dateFr(qz.dateLimite)}.` : ''}\n\nConnectez-vous pour y répondre${app ? ` : ${app}/collaborateur/quiz` : '.'}\n`,
                });
                emails.envoyes += 1;
            } catch (e) { emails.echecs += 1; }
        }
    }

    const envoi = { id: envoiId, date: envoyeLe, parId: req.user.id, par: Q.nomCompte(users().findById(req.user.id)), mode: r.mode, libelle: r.libelle, destinataireIds: r.nouveaux.map((d) => d.id), nombre: r.nouveaux.length, emails };
    const maj = Q.quiz().update(qz.id, { statut: 'publie', publieLe: qz.publieLe || envoyeLe, envois: [...(qz.envois || []), envoi] });
    journaliser(req, 'quiz.envoi', { cible: { type: 'quiz', id: qz.id }, details: { module: 'quiz', mode: r.mode, destinataires: creees.length, emailsEnvoyes: emails.envoyes, emailsEchecs: emails.echecs } });

    let messageEmail = 'Aucun e-mail envoyé (non demandé).';
    if (emails.demandes && !emails.smtpConfigure) messageEmail = 'Aucun e-mail envoyé : le serveur SMTP n\'est pas configuré. Les destinataires sont prévenus par notification dans la plateforme.';
    else if (emails.demandes) messageEmail = `${emails.envoyes} e-mail(s) accepté(s) par le serveur SMTP${emails.echecs ? `, ${emails.echecs} échec(s)` : ''}.`;
    res.json({
        success: true, quiz: Q.presenterQuiz(maj, { detail: true }), envoi,
        message: `Quiz envoyé à ${creees.length} collaborateur(s)${r.dejaDestinataires.length ? ` (${r.dejaDestinataires.length} l'avaient déjà reçu)` : ''}. ${messageEmail}`,
    });
});

router.post('/:id/fermer', equipe, quizGerable, (req, res) => {
    if (req.quiz.statut !== 'publie') return refus(res, 409, 'Seul un quiz publié peut être fermé.');
    const maj = Q.quiz().update(req.quiz.id, { statut: 'ferme', fermeLe: Q.maintenant() });
    journaliser(req, 'quiz.fermeture', { cible: { type: 'quiz', id: maj.id }, details: { module: 'quiz' } });
    res.json({ success: true, quiz: Q.presenterQuiz(maj, { detail: true }) });
});

router.post('/:id/rouvrir', equipe, quizGerable, (req, res) => {
    if (!['ferme', 'archive'].includes(req.quiz.statut)) return refus(res, 409, 'Ce quiz est déjà ouvert.');
    const envoye = Q.affectations().find((a) => String(a.quizId) === String(req.quiz.id)).length > 0;
    const maj = Q.quiz().update(req.quiz.id, { statut: envoye ? 'publie' : 'brouillon' });
    journaliser(req, 'quiz.reouverture', { cible: { type: 'quiz', id: maj.id }, details: { module: 'quiz' } });
    res.json({ success: true, quiz: Q.presenterQuiz(maj, { detail: true }) });
});

// Relance des destinataires qui n'ont pas encore répondu (notification interne).
router.post('/:id/relancer', equipe, quizGerable, (req, res) => {
    if (req.quiz.statut !== 'publie') return refus(res, 409, 'Seul un quiz publié peut faire l\'objet d\'une relance.');
    const cibles = Q.affectationsDuQuiz(req.quiz, req.user).filter((a) => ['non_commence', 'en_cours'].includes(Q.statutEffectif(a, req.quiz)));
    for (const a of cibles) N.notifierUtilisateur(a.utilisateurId, 'Quiz à compléter', `Le quiz « ${req.quiz.titre} » attend toujours vos réponses${req.quiz.dateLimite ? ` (avant le ${dateFr(req.quiz.dateLimite)})` : ''}.`, { type: 'quiz', lien: '/collaborateur/quiz', createdBy: req.user.id });
    journaliser(req, 'quiz.relance', { cible: { type: 'quiz', id: req.quiz.id }, details: { module: 'quiz', destinataires: cibles.length } });
    res.json({ success: true, relances: cibles.length, message: `${cibles.length} collaborateur(s) relancé(s) par notification.` });
});

router.get('/:id/resultats', equipe, quizGerable, (req, res) => {
    const stats = Q.statistiques(req.quiz, Q.affectationsDuQuiz(req.quiz, req.user));
    res.json({ success: true, quiz: Q.presenterQuiz(req.quiz, { detail: true }), resultats: stats });
});

function affectationDuQuiz(req, res, next) {
    const a = Q.affectationsDuQuiz(req.quiz, req.user).find((x) => String(x.id) === String(req.params.aid));
    if (!a) return refus(res, 404, 'Réponse introuvable');
    req.affectation = a;
    next();
}

router.get('/:id/affectations/:aid', equipe, quizGerable, affectationDuQuiz, (req, res) => {
    const a = req.affectation;
    res.json({ success: true, quiz: Q.presenterQuiz(req.quiz, { detail: true }), affectation: { ...Q.ligneResultat(a, req.quiz), reponses: a.reponses || {}, correction: a.correction || {}, soumisAutomatiquement: !!a.soumisAutomatiquement } });
});

// Correction manuelle (questions ouvertes, réponses courtes sans réponse attendue).
// Les points des questions fermées restent ceux de la correction automatique.
router.put('/:id/affectations/:aid/correction', equipe, quizGerable, affectationDuQuiz, (req, res) => {
    const a = req.affectation; const qz = req.quiz;
    if (!Q.REPONDU.includes(a.statut)) return refus(res, 409, 'Ce collaborateur n\'a pas encore soumis ses réponses.');
    const saisies = (req.body && req.body.corrections) || {};
    const correction = { ...(a.correction || {}) };
    for (const q of qz.questions) {
        const s = saisies[q.id];
        if (!s) continue;
        const commentaire = Q.texte(s.commentaire || '', 2000);
        if (Q.estObjective(q)) { correction[q.id] = { ...(correction[q.id] || {}), commentaire }; continue; }
        if (s.points === null || s.points === undefined || s.points === '') { correction[q.id] = { points: null, auto: false, commentaire }; continue; }
        const pts = Number(s.points);
        if (!Number.isFinite(pts) || pts < 0 || pts > q.points) return refus(res, 400, `Question « ${q.enonce.slice(0, 60)} » : la note doit être comprise entre 0 et ${q.points}.`);
        correction[q.id] = { points: pts, auto: false, commentaire, corrigePar: req.user.id, corrigeLe: Q.maintenant() };
    }
    const c = Q.corriger({ ...a, correction }, qz);
    const statut = a.statut === 'publie' ? 'publie' : (c.enAttente.length ? 'soumis' : 'corrige');
    const maj = Q.affectations().update(a.id, { correction: c.correction, score: c.score, scoreMax: c.scoreMax, statut, corrigeLe: c.enAttente.length ? null : Q.maintenant(), corrigePar: req.user.id });
    journaliser(req, 'quiz.correction', { cible: { type: 'quiz', id: qz.id }, details: { module: 'quiz', affectationId: a.id, complete: !c.enAttente.length } });
    res.json({ success: true, affectation: { ...Q.ligneResultat(maj, qz), reponses: maj.reponses, correction: maj.correction }, restantes: c.enAttente.length });
});

// Publication des résultats : seuls les résultats entièrement corrigés.
router.post('/:id/publier-resultats', equipe, quizGerable, (req, res) => {
    const choix = Array.isArray(req.body && req.body.affectationIds) ? req.body.affectationIds.map(String) : null;
    const cibles = Q.affectationsDuQuiz(req.quiz, req.user).filter((a) => a.statut === 'corrige' && (!choix || choix.includes(String(a.id))));
    const maintenant = Q.maintenant();
    for (const a of cibles) {
        Q.affectations().update(a.id, { statut: 'publie', publieLe: maintenant });
        N.notifierUtilisateur(a.utilisateurId, 'Résultat publié', `Votre résultat au quiz « ${req.quiz.titre} » est disponible.`, { type: 'quiz', lien: '/collaborateur/quiz', createdBy: req.user.id });
    }
    const restants = Q.affectationsDuQuiz(req.quiz, req.user).filter((a) => a.statut === 'soumis').length;
    journaliser(req, 'quiz.publication_resultats', { cible: { type: 'quiz', id: req.quiz.id }, details: { module: 'quiz', publies: cibles.length } });
    res.json({ success: true, publies: cibles.length, aCorriger: restants, message: `${cibles.length} résultat(s) publié(s).${restants ? ` ${restants} copie(s) attendent encore une correction.` : ''}` });
});

// ── Exports ──────────────────────────────────────────────────────────────────
const valeurReponse = (q, v) => {
    if (v === undefined || v === null || v === '') return '';
    if (q.type === 'vrai_faux') return v ? 'Vrai' : 'Faux';
    if (q.options) return [].concat(v).map((id) => (q.options.find((o) => o.id === id) || {}).texte || '').join(' ; ');
    return String(v);
};

router.get('/:id/export.xlsx', equipe, quizGerable, async (req, res) => {
    const qz = req.quiz;
    const liste = Q.affectationsDuQuiz(qz, req.user);
    const st = Q.statistiques(qz, liste);
    const synthese = [
        ['Indicateur', 'Valeur'],
        ['Quiz', qz.titre], ['Destinataires', st.destinataires], ['Réponses reçues', st.reponsesRecues], ['En attente', st.enAttente],
        ['Expirés', st.expires], ['À corriger', st.aCorriger], ['Taux de participation (%)', st.tauxParticipation ?? ''], ['Score moyen (%)', st.scoreMoyen ?? ''],
        ['Exporté le', dateFr(new Date())],
    ];
    const resultats = [['Nom', 'E-mail', 'Société / service', 'Statut', 'Envoyé le', 'Commencé le', 'Soumis le', 'Score', 'Sur', 'Pourcentage']]
        .concat(st.lignes.map((l) => [l.nom, l.email, l.societe, l.libelleStatut, dateFr(l.assigneLe), l.commenceLe ? dateFr(l.commenceLe) : '', l.soumisLe ? dateFr(l.soumisLe) : '', l.score ?? '', l.scoreMax ?? '', l.pourcentage ?? '']));
    const detail = [['Nom', 'E-mail'].concat(qz.questions.map((q, i) => `Q${i + 1} — ${q.enonce.slice(0, 80)}`))]
        .concat(liste.filter((a) => Q.REPONDU.includes(a.statut)).map((a) => {
            const l = Q.ligneResultat(a, qz);
            return [l.nom, l.email].concat(qz.questions.map((q) => valeurReponse(q, (a.reponses || {})[q.id])));
        }));
    const questions = [['N°', 'Type', 'Énoncé', 'Points', 'Réponses', 'Corrigées', 'Taux de réussite (%)']]
        .concat(st.parQuestion.map((q) => [q.numero, q.libelleType, q.enonce, q.points, q.reponses, q.corrigees, q.tauxReussite ?? '']));
    const buf = await classeur([{ nom: 'Synthèse', lignes: synthese }, { nom: 'Résultats', lignes: resultats }, { nom: 'Réponses', lignes: detail }, { nom: 'Par question', lignes: questions }]);
    journaliser(req, 'quiz.export', { cible: { type: 'quiz', id: qz.id }, details: { module: 'quiz', format: 'xlsx' } });
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename="resultats-${nomFichier(qz.titre)}.xlsx"`);
    res.send(buf);
});

router.get('/:id/export.pdf', equipe, quizGerable, (req, res) => {
    const qz = req.quiz;
    const st = Q.statistiques(qz, Q.affectationsDuQuiz(qz, req.user));
    journaliser(req, 'quiz.export', { cible: { type: 'quiz', id: qz.id }, details: { module: 'quiz', format: 'pdf' } });
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="resultats-${nomFichier(qz.titre)}.pdf"`);
    const doc = new PDFDocument({ size: 'A4', margin: 40 });
    doc.pipe(res);
    doc.fillColor('#0A1F44').fontSize(18).text(`Résultats — ${qz.titre}`);
    doc.moveDown(0.3).fontSize(9).fillColor('#555').text(`Exporté le ${dateFr(new Date())}${qz.dateLimite ? ` · date limite ${dateFr(qz.dateLimite)}` : ''}`);
    doc.moveDown(0.8).fillColor('#0A1F44').fontSize(12).text('Synthèse');
    doc.fontSize(10).fillColor('#000');
    [['Destinataires', st.destinataires], ['Réponses reçues', st.reponsesRecues], ['En attente', st.enAttente], ['Expirés', st.expires], ['À corriger', st.aCorriger],
        ['Taux de participation', st.tauxParticipation === null ? '—' : `${st.tauxParticipation} %`], ['Score moyen', st.scoreMoyen === null ? '—' : `${st.scoreMoyen} %`]]
        .forEach(([k, v]) => doc.text(`${k} : ${v}`));
    doc.moveDown(0.6).fillColor('#0A1F44').fontSize(12).text('Répartition des scores');
    doc.fontSize(10).fillColor('#000');
    st.repartition.forEach((t) => doc.text(`${t.tranche} : ${t.effectif}`));
    doc.moveDown(0.6).fillColor('#0A1F44').fontSize(12).text('Résultats individuels');
    doc.fontSize(9).fillColor('#000');
    st.lignes.forEach((l) => doc.text(`${l.nom} (${l.email}) — ${l.libelleStatut}${l.pourcentage !== null ? ` — ${l.score}/${l.scoreMax} (${l.pourcentage} %)` : ''}`));
    doc.moveDown(0.6).fillColor('#0A1F44').fontSize(12).text('Par question');
    doc.fontSize(9).fillColor('#000');
    st.parQuestion.forEach((q) => doc.text(`Q${q.numero} (${q.libelleType}, ${q.points} pt) — ${q.enonce} — ${q.reponses} réponse(s)${q.tauxReussite !== null ? `, réussite ${q.tauxReussite} %` : ''}`));
    if (st.nonRepondants.length) {
        doc.moveDown(0.6).fillColor('#0A1F44').fontSize(12).text('Non-répondants');
        doc.fontSize(9).fillColor('#000');
        st.nonRepondants.forEach((l) => doc.text(`${l.nom} (${l.email}) — ${l.libelleStatut}`));
    }
    doc.end();
});

module.exports = router;
