// backend/Routes/pedagogieRoutes.js
// -----------------------------------------------------------------------------
// Suivi pédagogique et tableaux de bord (sans IA). Monté sur /api/pedagogie
// derrière `authenticate` ; les droits sont contrôlés route par route :
//
//   Admin          : tout, sur toutes les formations ; référentiel de compétences ; rapports
//   Formateur      : suivi de SES formations publiées (présences, évaluations,
//                    résultats, observations), lecture de ses groupes
//   Collaborateur  : ses propres données (parcours, résultats, observations
//                    partagées, QCM ouverts, attestations)
// -----------------------------------------------------------------------------
const express = require('express');
const PDFDocument = require('pdfkit');
const { requireRole } = require('../middleware/auth');
const { journaliser } = require('../security/audit');
const F = require('../services/formations');
const P = require('../services/pedagogie');

const router = express.Router();
const admin = requireRole('admin');
const equipe = requireRole('admin', 'formateur');
const refus = (res, code, message) => res.status(code).json({ success: false, message });

// Charge la formation et vérifie que l'utilisateur peut la piloter.
function formationPilotable(req, res, next) {
    const f = P.formations().findById(req.params.id);
    if (!f) return refus(res, 404, 'Formation introuvable');
    if (!P.peutPiloter(f, req.user)) return refus(res, 403, 'Vous n\'intervenez pas sur cette formation.');
    req.formation = f;
    next();
}
function evaluationPilotable(req, res, next) {
    const e = P.evaluations().findById(req.params.evaluationId);
    if (!e) return refus(res, 404, 'Évaluation introuvable');
    const f = P.formations().findById(e.formationId);
    if (!f || !P.peutPiloter(f, req.user)) return refus(res, 403, 'Vous n\'intervenez pas sur cette formation.');
    req.evaluation = e; req.formation = f;
    next();
}

const carteCompte = (u) => ({ id: u.id, nom: P.nomCompte(u), email: u.email, departement: (u.profil || {}).departement || '', fonction: (u.profil || {}).fonction || '' });

// ── Référentiels ─────────────────────────────────────────────────────────────
router.get('/referentiels', (req, res) => {
    res.json({
        success: true,
        statutsPresence: P.STATUTS_PRESENCE,
        typesEvaluation: P.TYPES_EVALUATION,
        moments: P.MOMENTS,
        niveaux: P.NIVEAUX,
        statutsEvaluation: P.STATUTS_EVALUATION,
        seuilAttestation: P.SEUIL_ATTESTATION(),
        competences: P.competences().all().sort((a, b) => a.nom.localeCompare(b.nom)),
    });
});

function validerCompetence(b) {
    const c = { nom: P.texte(b.nom, 150), code: P.texte(b.code, 30), domaine: P.texte(b.domaine, 100), description: P.texte(b.description, 1000) };
    if (!c.nom) return { erreur: 'Le nom de la compétence est obligatoire.' };
    return { c };
}
router.post('/competences', admin, (req, res) => {
    const { c, erreur } = validerCompetence(req.body || {});
    if (erreur) return refus(res, 400, erreur);
    if (P.competences().findOne((x) => x.nom.toLowerCase() === c.nom.toLowerCase())) return refus(res, 409, 'Cette compétence existe déjà.');
    const n = P.competences().insert(c);
    journaliser(req, 'competence.creation', { cible: { type: 'competence', id: n.id }, details: { nom: n.nom } });
    res.status(201).json({ success: true, competence: n });
});
router.put('/competences/:cid', admin, (req, res) => {
    if (!P.competences().findById(req.params.cid)) return refus(res, 404, 'Compétence introuvable');
    const { c, erreur } = validerCompetence(req.body || {});
    if (erreur) return refus(res, 400, erreur);
    const n = P.competences().update(req.params.cid, c);
    journaliser(req, 'competence.modification', { cible: { type: 'competence', id: n.id } });
    res.json({ success: true, competence: n });
});
router.delete('/competences/:cid', admin, (req, res) => {
    const id = Number(req.params.cid);
    const utilisee = P.evaluations().findOne((e) => (e.competenceIds || []).includes(id))
        || P.formations().findOne((f) => (f.competenceIds || []).includes(id));
    if (utilisee) return refus(res, 409, 'Compétence utilisée par une formation ou une évaluation : elle ne peut pas être supprimée.');
    if (!P.competences().remove(id)) return refus(res, 404, 'Compétence introuvable');
    journaliser(req, 'competence.suppression', { cible: { type: 'competence', id } });
    res.json({ success: true });
});

// Compétences visées par une formation (admin).
router.put('/formations/:id/competences', admin, formationPilotable, (req, res) => {
    const connues = new Set(P.competences().all().map((c) => Number(c.id)));
    const liste = P.ids((req.body || {}).competenceIds).filter((x) => connues.has(x));
    const f = P.formations().update(req.formation.id, { competenceIds: liste });
    journaliser(req, 'formation.competences', { cible: { type: 'formation', id: f.id }, details: { competences: liste.length } });
    res.json({ success: true, competenceIds: f.competenceIds });
});

// ── Vue de suivi d'une formation (admin, formateur de la formation) ──────────
router.get('/formations', equipe, (req, res) => {
    const liste = P.formationsDe(req.user).filter((f) => req.user.role !== 'admin' || P.visible(f)).map((f) => ({
        id: f.id, titre: f.titre, statut: f.statut, domaine: f.domaine || '',
        participants: (f.participantIds || []).length,
        sessions: (f.sessions || []).length,
        prochaineSession: (f.sessions || []).find((s) => s.date >= P.aujourdhui()) || null,
        aSaisir: P.sessionsASaisir(f).length,
    }));
    res.json({ success: true, formations: liste });
});

router.get('/formations/:id', equipe, formationPilotable, (req, res) => {
    const f = req.formation;
    const comptes = Object.fromEntries(P.users().all().map((u) => [String(u.id), u]));
    const participants = P.ids(f.participantIds).map((pid) => ({
        ...(comptes[pid] ? carteCompte(comptes[pid]) : { id: pid, nom: 'Compte supprimé' }),
        synthese: P.syntheseParticipant(f, pid),
    }));
    const evals = P.evaluations().find((e) => Number(e.formationId) === Number(f.id))
        .sort((a, b) => String(a.createdAt).localeCompare(String(b.createdAt)))
        .map((e) => ({ ...P.presenterEvaluation(e, 'admin'), resultats: P.resultats().find((r) => String(r.evaluationId) === String(e.id)) }));
    res.json({
        success: true,
        formation: { ...F.presenter(f, 'admin'), competenceIds: f.competenceIds || [] },
        formateurs: P.ids(f.formateurIds).map((id) => (comptes[id] ? carteCompte(comptes[id]) : { id, nom: 'Compte supprimé' })),
        participants,
        groupes: P.groupes().find((g) => Number(g.formationId) === Number(f.id)),
        presences: P.presences().find((p) => Number(p.formationId) === Number(f.id)),
        sessionsASaisir: P.sessionsASaisir(f).map((s) => s.id),
        evaluations: evals,
        observations: P.observations().find((o) => Number(o.formationId) === Number(f.id)).sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt))),
        competences: P.competencesAvantApres([Number(f.id)]),
        presence: P.tauxPresence(P.presences().find((p) => Number(p.formationId) === Number(f.id))),
    });
});

// ── Présences ────────────────────────────────────────────────────────────────
router.put('/formations/:id/sessions/:sessionId/presences', equipe, formationPilotable, (req, res) => {
    const f = req.formation;
    if (!['publiee', 'en_cours', 'terminee'].includes(f.statut)) return refus(res, 409, 'Les présences se saisissent sur une formation publiée, en cours ou terminée.');
    const session = (f.sessions || []).find((s) => String(s.id) === String(req.params.sessionId));
    if (!session) return refus(res, 404, 'Session introuvable');
    if (session.date > P.aujourdhui()) return refus(res, 409, 'Les présences d\'une session future ne peuvent pas être saisies.');
    const inscrits = new Set(P.ids(f.participantIds));
    const lignes = Array.isArray((req.body || {}).presences) ? req.body.presences : [];
    const erreurs = [];
    const propres = lignes.map((l) => ({ participantId: Number(l.participantId), statut: String(l.statut || ''), commentaire: P.texte(l.commentaire, 300) }))
        .filter((l) => {
            if (!inscrits.has(l.participantId)) { erreurs.push(`Participant ${l.participantId} non inscrit`); return false; }
            if (!P.STATUTS_PRESENCE[l.statut]) { erreurs.push(`Statut invalide pour le participant ${l.participantId}`); return false; }
            return true;
        });
    if (erreurs.length) return refus(res, 400, erreurs.join(' · '));
    const col = P.presences();
    const existantes = col.find((p) => Number(p.formationId) === Number(f.id) && String(p.sessionId) === String(session.id));
    for (const l of propres) {
        const ex = existantes.find((p) => Number(p.participantId) === l.participantId);
        const champs = { statut: l.statut, commentaire: l.commentaire, saisiPar: req.user.id };
        if (ex) col.update(ex.id, champs);
        else col.insert({ formationId: Number(f.id), sessionId: session.id, sessionDate: session.date, participantId: l.participantId, ...champs });
    }
    journaliser(req, 'presences.saisie', { cible: { type: 'formation', id: f.id }, details: { session: session.date, lignes: propres.length } });
    res.json({ success: true, presences: col.find((p) => Number(p.formationId) === Number(f.id) && String(p.sessionId) === String(session.id)) });
});

// ── Évaluations ──────────────────────────────────────────────────────────────
function validerEvaluation(b, f) {
    const erreurs = [];
    const type = String(b.type || '');
    if (!P.TYPES_EVALUATION[type]) erreurs.push('Type d\'évaluation invalide');
    const e = {
        titre: P.texte(b.titre, 200),
        type,
        moment: P.MOMENTS[b.moment] ? b.moment : (P.TYPES_EVALUATION[type] || {}).moment || 'pendant',
        consignes: P.texte(b.consignes, 3000),
        noteMax: Number(b.noteMax) > 0 && Number(b.noteMax) <= 1000 ? Number(b.noteMax) : 20,
        competenceIds: P.ids(b.competenceIds).filter((id) => P.competences().findById(id)),
        questions: type === 'qcm' ? P.normaliserQuestions(b.questions, erreurs) : [],
    };
    if (!e.titre) erreurs.push('Le titre est obligatoire');
    if (type === 'qcm' && !e.questions.length) erreurs.push('Un QCM doit contenir au moins une question');
    if (['avant', 'apres'].includes(e.moment) && !e.competenceIds.length && (f.competenceIds || []).length) e.competenceIds = [...f.competenceIds];
    return { e, erreurs };
}

router.post('/formations/:id/evaluations', equipe, formationPilotable, (req, res) => {
    const { e, erreurs } = validerEvaluation(req.body || {}, req.formation);
    if (erreurs.length) return refus(res, 400, erreurs.join(' · '));
    const n = P.evaluations().insert({ ...e, formationId: Number(req.formation.id), statut: 'brouillon', creePar: req.user.id });
    journaliser(req, 'evaluation.creation', { cible: { type: 'evaluation', id: n.id }, details: { formation: req.formation.id, type: n.type } });
    res.status(201).json({ success: true, evaluation: P.presenterEvaluation(n, 'admin') });
});

router.put('/evaluations/:evaluationId', equipe, evaluationPilotable, (req, res) => {
    const ev = req.evaluation;
    const aDesResultats = P.resultats().findOne((r) => String(r.evaluationId) === String(ev.id));
    const { e, erreurs } = validerEvaluation({ ...ev, ...(req.body || {}) }, req.formation);
    if (erreurs.length) return refus(res, 400, erreurs.join(' · '));
    if (aDesResultats && (e.type !== ev.type || e.noteMax !== ev.noteMax || JSON.stringify(e.questions) !== JSON.stringify(ev.questions || []))) {
        return refus(res, 409, 'Des résultats existent : le type, le barème et les questions ne peuvent plus changer.');
    }
    const n = P.evaluations().update(ev.id, e);
    journaliser(req, 'evaluation.modification', { cible: { type: 'evaluation', id: n.id } });
    res.json({ success: true, evaluation: P.presenterEvaluation(n, 'admin') });
});

router.post('/evaluations/:evaluationId/statut', equipe, evaluationPilotable, (req, res) => {
    const statut = String((req.body || {}).statut || '');
    if (!['ouverte', 'fermee', 'brouillon'].includes(statut)) return refus(res, 400, 'Statut invalide');
    if (statut === 'brouillon' && P.resultats().findOne((r) => String(r.evaluationId) === String(req.evaluation.id))) {
        return refus(res, 409, 'Des résultats existent : l\'évaluation ne peut pas revenir en brouillon.');
    }
    const n = P.evaluations().update(req.evaluation.id, { statut });
    if (statut === 'ouverte' && n.type === 'qcm') {
        F.notifier(P.ids(req.formation.participantIds), 'Évaluation ouverte', `Le QCM « ${n.titre} » (${req.formation.titre}) est ouvert dans votre espace.`);
    }
    journaliser(req, 'evaluation.statut', { cible: { type: 'evaluation', id: n.id }, details: { statut } });
    res.json({ success: true, evaluation: P.presenterEvaluation(n, 'admin') });
});

router.delete('/evaluations/:evaluationId', equipe, evaluationPilotable, (req, res) => {
    if (P.resultats().findOne((r) => String(r.evaluationId) === String(req.evaluation.id))) return refus(res, 409, 'Des résultats existent : l\'évaluation ne peut pas être supprimée.');
    P.evaluations().remove(req.evaluation.id);
    journaliser(req, 'evaluation.suppression', { cible: { type: 'evaluation', id: req.evaluation.id } });
    res.json({ success: true });
});

// Saisie (ou correction) d'un résultat par l'équipe pédagogique.
router.put('/evaluations/:evaluationId/resultats/:participantId', equipe, evaluationPilotable, (req, res) => {
    const ev = req.evaluation; const pid = Number(req.params.participantId);
    if (!P.ids(req.formation.participantIds).includes(pid)) return refus(res, 400, 'Ce collaborateur n\'est pas inscrit à la formation.');
    if (ev.statut === 'brouillon') return refus(res, 409, 'Ouvrez l\'évaluation avant de saisir des résultats.');
    const b = req.body || {};
    const erreurs = [];
    let note = b.note === '' || b.note === null || b.note === undefined ? null : Number(b.note);
    if (note !== null && (!Number.isFinite(note) || note < 0 || note > ev.noteMax)) erreurs.push(`La note doit être comprise entre 0 et ${ev.noteMax}.`);
    const niveaux = {};
    for (const [cid, v] of Object.entries(b.niveaux || {})) {
        if (v === '' || v === null) continue;
        if (!(ev.competenceIds || []).includes(Number(cid))) { erreurs.push('Compétence non évaluée par cette évaluation'); continue; }
        if (!P.NIVEAUX[Number(v)]) { erreurs.push('Niveau de compétence invalide (1 à 4)'); continue; }
        niveaux[Number(cid)] = Number(v);
    }
    if (erreurs.length) return refus(res, 400, [...new Set(erreurs)].join(' · '));
    const col = P.resultats();
    const ex = col.findOne((r) => String(r.evaluationId) === String(ev.id) && Number(r.participantId) === pid);
    const champs = {
        note: ex && ex.origine === 'qcm' && note === null ? ex.note : note,
        noteMax: ev.noteMax,
        niveaux,
        pointsForts: P.texte(b.pointsForts, 1500),
        axesAmelioration: P.texte(b.axesAmelioration, 1500),
        commentaire: P.texte(b.commentaire, 1500),
        saisiPar: req.user.id,
    };
    const r = ex ? col.update(ex.id, champs) : col.insert({ evaluationId: ev.id, formationId: Number(ev.formationId), participantId: pid, origine: 'saisie', ...champs });
    journaliser(req, ex ? 'resultat.modification' : 'resultat.saisie', { cible: { type: 'evaluation', id: ev.id }, details: { participant: pid } });
    res.json({ success: true, resultat: r });
});

// ── Observations ─────────────────────────────────────────────────────────────
router.post('/formations/:id/observations', equipe, formationPilotable, (req, res) => {
    const b = req.body || {};
    const texteObs = P.texte(b.texte, 3000);
    if (!texteObs) return refus(res, 400, 'L\'observation est vide.');
    const pid = b.participantId ? Number(b.participantId) : null;
    if (pid && !P.ids(req.formation.participantIds).includes(pid)) return refus(res, 400, 'Ce collaborateur n\'est pas inscrit à la formation.');
    const o = P.observations().insert({
        formationId: Number(req.formation.id), participantId: pid, sessionId: b.sessionId || null,
        texte: texteObs, partagee: Boolean(pid && b.partagee), auteurId: req.user.id, auteur: P.nomCompte(req.compte || req.user),
    });
    journaliser(req, 'observation.creation', { cible: { type: 'formation', id: req.formation.id }, details: { participant: pid, partagee: o.partagee } });
    res.status(201).json({ success: true, observation: o });
});
router.delete('/observations/:oid', equipe, (req, res) => {
    const o = P.observations().findById(req.params.oid);
    if (!o) return refus(res, 404, 'Observation introuvable');
    if (req.user.role !== 'admin' && Number(o.auteurId) !== Number(req.user.id)) return refus(res, 403, 'Seul l\'auteur peut supprimer son observation.');
    P.observations().remove(o.id);
    journaliser(req, 'observation.suppression', { cible: { type: 'formation', id: o.formationId } });
    res.json({ success: true });
});

// ── Espace collaborateur ─────────────────────────────────────────────────────
const collab = requireRole('collaborateur');

router.get('/mes-evaluations', collab, (req, res) => {
    const fs = P.formationsDe(req.user);
    const parId = Object.fromEntries(fs.map((f) => [String(f.id), f]));
    const evals = P.evaluations().find((e) => parId[String(e.formationId)] && e.statut !== 'brouillon');
    const mesRes = P.resultats().find((r) => Number(r.participantId) === Number(req.user.id));
    const refs = Object.fromEntries(P.competences().all().map((c) => [String(c.id), c.nom]));
    const liste = evals.map((e) => {
        const r = mesRes.find((x) => String(x.evaluationId) === String(e.id)) || null;
        return {
            ...P.presenterEvaluation(e, 'collaborateur'),
            formation: parId[String(e.formationId)].titre,
            aPasser: e.type === 'qcm' && e.statut === 'ouverte' && !r,
            resultat: r && {
                note: r.note, noteMax: r.noteMax, pourcentage: P.pourcentage(r),
                niveaux: Object.entries(r.niveaux || {}).map(([cid, n]) => ({ competence: refs[cid] || 'Compétence', niveau: n, libelle: P.NIVEAUX[n] })),
                pointsForts: r.pointsForts || '', axesAmelioration: r.axesAmelioration || '', commentaire: r.commentaire || '',
                detail: r.detail || null, le: r.updatedAt,
            },
        };
    }).sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)));
    res.json({ success: true, evaluations: liste });
});

// Le collaborateur répond à un QCM ouvert (une seule fois). Correction automatique
// par comparaison avec les bonnes réponses saisies par le formateur.
router.post('/evaluations/:evaluationId/reponses', collab, (req, res) => {
    const e = P.evaluations().findById(req.params.evaluationId);
    const f = e && P.formations().findById(e.formationId);
    if (!e || !f || !P.visible(f) || !P.estParticipantDe(f, req.user)) return refus(res, 404, 'Évaluation introuvable');
    if (e.type !== 'qcm' || e.statut !== 'ouverte') return refus(res, 409, 'Ce QCM n\'est pas ouvert.');
    const col = P.resultats();
    if (col.findOne((r) => String(r.evaluationId) === String(e.id) && Number(r.participantId) === Number(req.user.id))) return refus(res, 409, 'Vous avez déjà répondu à ce QCM.');
    const reponses = Array.isArray((req.body || {}).reponses) ? req.body.reponses : [];
    if (reponses.length !== (e.questions || []).length) return refus(res, 400, 'Répondez à toutes les questions.');
    const c = P.corrigerQCM(e, reponses);
    const r = col.insert({
        evaluationId: e.id, formationId: Number(f.id), participantId: Number(req.user.id), origine: 'qcm',
        note: c.note, noteMax: e.noteMax, niveaux: {}, reponses, detail: { justes: c.justes, total: c.total },
        pointsForts: '', axesAmelioration: '', commentaire: '',
    });
    journaliser(req, 'qcm.reponse', { cible: { type: 'evaluation', id: e.id }, details: { justes: c.justes, total: c.total } });
    res.status(201).json({ success: true, resultat: { note: r.note, noteMax: r.noteMax, justes: c.justes, total: c.total } });
});

router.get('/mes-observations', collab, (req, res) => {
    const fs = Object.fromEntries(P.formationsDe(req.user).map((f) => [String(f.id), f.titre]));
    const liste = P.observations().find((o) => o.partagee && Number(o.participantId) === Number(req.user.id) && fs[String(o.formationId)])
        .map((o) => ({ id: o.id, formation: fs[String(o.formationId)], texte: o.texte, auteur: o.auteur, le: o.createdAt }));
    res.json({ success: true, observations: liste });
});

router.get('/mes-attestations', collab, (req, res) => {
    const liste = P.formationsDe(req.user).map((f) => ({ formationId: f.id, titre: f.titre, statut: f.statut, ...P.eligibiliteAttestation(f, req.user.id) }));
    res.json({ success: true, attestations: liste, seuil: P.SEUIL_ATTESTATION() });
});

// Attestation de suivi (PDF). Collaborateur : la sienne. Admin : ?participantId=.
router.get('/attestations/:id.pdf', requireRole('collaborateur', 'admin'), (req, res) => {
    const f = P.formations().findById(req.params.id);
    const pid = req.user.role === 'admin' ? Number(req.query.participantId) : Number(req.user.id);
    if (!f || !P.ids(f.participantIds).includes(pid)) return refus(res, 404, 'Attestation introuvable');
    const el = P.eligibiliteAttestation(f, pid);
    if (!el.eligible) return refus(res, 409, el.raison);
    const u = P.users().findById(pid);
    const sessions = f.sessions || [];
    journaliser(req, 'attestation.telechargement', { cible: { type: 'formation', id: f.id }, details: { participant: pid } });
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="attestation-${f.id}-${pid}.pdf"`);
    const doc = new PDFDocument({ size: 'A4', layout: 'landscape', margin: 60, info: { Title: `Attestation de suivi — ${f.titre}` } });
    doc.pipe(res);
    doc.rect(30, 30, doc.page.width - 60, doc.page.height - 60).lineWidth(2).stroke('#0A1F44');
    doc.moveDown(1.5).fillColor('#E85D25').fontSize(12).text('BIAT SKILLS ACADEMY', { align: 'center', characterSpacing: 2 });
    doc.moveDown(0.8).fillColor('#0A1F44').fontSize(30).text('Attestation de suivi de formation', { align: 'center' });
    doc.moveDown(1.2).fillColor('#2A3441').fontSize(14).text('Nous attestons que', { align: 'center' });
    doc.moveDown(0.4).fillColor('#0A1F44').fontSize(22).text(P.nomCompte(u), { align: 'center' });
    doc.moveDown(0.4).fillColor('#2A3441').fontSize(14).text('a suivi la formation', { align: 'center' });
    doc.moveDown(0.4).fillColor('#0A1F44').fontSize(18).text(f.titre, { align: 'center' });
    const periode = sessions.length ? `du ${sessions[0].date} au ${sessions[sessions.length - 1].date}` : '';
    doc.moveDown(0.8).fillColor('#5A6779').fontSize(12)
        .text([periode, f.dureeHeures ? `${f.dureeHeures} heures` : '', `assiduité ${el.taux} %`].filter(Boolean).join(' · '), { align: 'center' });
    doc.moveDown(2).fontSize(10).text(`Délivrée le ${new Date().toLocaleDateString('fr-FR')} · Référence ${f.id}-${pid}`, { align: 'center' });
    doc.end();
});

// ── Tableaux de bord ─────────────────────────────────────────────────────────
function moisCle(d) { return d.slice(0, 7); }

// Dernières actions du journal d'audit (lecture seule, sans détails techniques).
const LIBELLES_ACTION = {
    'compte.inscription': 'Demande d\'accès', 'compte.demande_approuvee': 'Demande approuvée', 'compte.demande_refusee': 'Demande refusée',
    'compte.statut_modifie': 'Statut de compte modifié', 'compte.creation': 'Compte créé', 'compte.modification': 'Compte modifié',
    'connexion.succes': 'Connexion', 'connexion.echec': 'Échec de connexion', 'deconnexion': 'Déconnexion',
};
function dernieresActivites(comptes) {
    const noms = Object.fromEntries(comptes.map((u) => [String(u.id), P.nomCompte(u)]));
    return require('../security/audit').audit.all().slice(-8).reverse().map((a) => ({
        id: a.id, date: a.date || a.createdAt, action: a.action, libelle: LIBELLES_ACTION[a.action] || a.action,
        acteur: noms[String(a.acteurId)] || null, cible: noms[String(a.cible)] || null,
    }));
}

// ── Quiz et documents dans les tableaux de bord ─────────────────────────────
// Chiffres calculés sur les affectations réelles ; null quand rien n'existe.
function syntheseQuiz(quizListe, user = null) {
    const Q = require('../services/quiz');
    const ids = new Set(quizListe.map((q) => String(q.id)));
    const parQuiz = Object.fromEntries(quizListe.map((q) => [String(q.id), q]));
    let affs = Q.affectations().find((a) => ids.has(String(a.quizId)));
    if (user && user.role === 'formateur') affs = quizListe.flatMap((q) => Q.affectationsDuQuiz(q, user));
    const repondu = affs.filter((a) => Q.REPONDU.includes(a.statut));
    const notes = affs.filter((a) => a.score !== null && a.score !== undefined && a.scoreMax).map((a) => (a.score / a.scoreMax) * 100);
    return {
        quiz: quizListe.length,
        quizPublies: quizListe.filter((q) => q.statut === 'publie').length,
        envois: affs.length,
        reponsesRecues: repondu.length,
        enAttente: affs.filter((a) => ['non_commence', 'en_cours'].includes(Q.statutEffectif(a, parQuiz[String(a.quizId)]))).length,
        aCorriger: affs.filter((a) => a.statut === 'soumis').length,
        tauxParticipation: affs.length ? P.arrondi((repondu.length / affs.length) * 100) : null,
        scoreMoyen: notes.length ? P.arrondi(P.moyenne(notes)) : null,
        recents: quizListe.filter((q) => q.statut !== 'brouillon').sort((a, b) => String(b.publieLe || b.updatedAt).localeCompare(String(a.publieLe || a.updatedAt))).slice(0, 5)
            .map((q) => { const v = Q.presenterQuiz(q); return { id: v.id, titre: v.titre, statut: v.statut, libelleStatut: v.libelleStatut, destinataires: v.destinataires, reponsesRecues: v.reponsesRecues, aCorriger: v.aCorriger, dateLimite: v.dateLimite }; }),
    };
}

function quizCollaborateur(user) {
    const Q = require('../services/quiz');
    const vues = Q.affectations().find((a) => Number(a.utilisateurId) === Number(user.id))
        .map((a) => { const qz = Q.quiz().findById(a.quizId); return qz && qz.statut !== 'supprime' ? Q.vueParticipant(Q.appliquerChrono(a, qz), qz) : null; })
        .filter(Boolean)
        .map(({ questions, reponses, ...v }) => v);
    return {
        aFaire: vues.filter((v) => ['non_commence', 'en_cours'].includes(v.statut))
            .sort((a, b) => String(a.dateLimite || '9999').localeCompare(String(b.dateLimite || '9999'))),
        derniersResultats: vues.filter((v) => v.statut === 'publie').sort((a, b) => String(b.resultat.publieLe).localeCompare(String(a.resultat.publieLe))).slice(0, 5),
        enCorrection: vues.filter((v) => ['soumis', 'corrige'].includes(v.statut)).length,
    };
}

function documentsRecents(user, n = 5) {
    const D = require('../services/documents');
    const ctx = D.contexte(user);
    return D.fichiers().all().filter((f) => f.statut === 'actif' && D.peutLire(f, user, ctx))
        .sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt))).slice(0, n)
        .map((f) => { const v = D.presenter(f, user); return { id: v.id, nom: v.nom, type: v.type, extension: v.extension, taille: v.taille, modifieLe: v.modifieLe, proprietaire: v.proprietaire, espace: v.espace }; });
}

function tableauAdmin() {
    const comptes = P.users().all();
    const actifs = comptes.filter((u) => (u.status || 'actif') === 'actif');
    const fs = P.formations().all();
    const vis = fs.filter(P.visible);
    const jour = P.aujourdhui();
    const statuts = Object.fromEntries(F.STATUTS_FORMATION.map((s) => [s, fs.filter((f) => f.statut === s).length]));
    const collabs = actifs.filter((u) => u.role === 'collaborateur');
    const inscrits = new Set(vis.flatMap((f) => P.ids(f.participantIds)));
    const formes = new Set(fs.filter((f) => f.statut === 'terminee').flatMap((f) => P.ids(f.participantIds)));
    const presence = P.tauxPresence(P.presences().all().filter((p) => vis.some((f) => Number(f.id) === Number(p.formationId))));
    const comp = P.competencesAvantApres(vis.map((f) => Number(f.id)));
    const progs = comp.filter((c) => c.progression !== null);

    // Sessions par mois : 6 mois passés et 5 à venir.
    const mois = [];
    const d0 = new Date(); d0.setDate(1);
    for (let i = -6; i <= 5; i++) { const d = new Date(d0); d.setMonth(d0.getMonth() + i); mois.push(d.toISOString().slice(0, 7)); }
    const sessionsParMois = mois.map((m) => ({ mois: m, sessions: vis.flatMap((f) => f.sessions || []).filter((s) => s.date && moisCle(s.date) === m).length }));
    const parDomaine = {};
    for (const f of vis) { const k = f.domaine || 'Non renseigné'; parDomaine[k] = (parDomaine[k] || 0) + 1; }
    const prochaines = vis.flatMap((f) => (f.sessions || []).filter((s) => s.date >= jour).map((s) => ({ ...s, formationId: f.id, formation: f.titre })))
        .sort((a, b) => (a.date + a.heureDebut).localeCompare(b.date + b.heureDebut)).slice(0, 6);
    const kb = require('../store').collection('kb_documents').all();
    const quizTous = require('../services/quiz').quiz().all().filter((q) => q.statut !== 'supprime');
    const quiz = syntheseQuiz(quizTous);
    const docs = require('../services/documents').fichiers().all().filter((f) => f.statut === 'actif');
    return {
        quiz,
        documents: { total: docs.length, globalEnAttente: docs.filter((f) => f.global === 'en_attente').length },
        compteurs: {
            groupes: P.groupes().all().length,
            quiz: quiz.quiz,
            reponsesQuiz: quiz.reponsesRecues,
            documents: docs.length,
            collaborateurs: collabs.length,
            formateurs: actifs.filter((u) => u.role === 'formateur').length,
            formations: fs.length,
            formationsEnCours: statuts.en_cours,
            formationsTerminees: statuts.terminee,
            formationsAVenir: statuts.publiee,
            sessionsAVenir: vis.flatMap((f) => f.sessions || []).filter((s) => s.date >= jour).length,
            collaborateursInscrits: inscrits.size,
            collaborateursFormes: formes.size,
            evaluations: P.evaluations().all().filter((e) => e.statut !== 'brouillon').length,
            resultats: P.resultats().all().length,
            competences: P.competences().all().length,
        },
        tauxCouverture: collabs.length ? P.arrondi((collabs.filter((u) => inscrits.has(Number(u.id))).length / collabs.length) * 100) : null,
        tauxPresence: presence.taux,
        presencesSaisies: presence.saisies,
        progressionMoyenne: P.arrondi(P.moyenne(progs.map((c) => c.progression))),
        competences: comp,
        statuts,
        sessionsParMois,
        parDomaine: Object.entries(parDomaine).map(([domaine, formations]) => ({ domaine, formations })),
        parFormation: P.rapport('formation'),
        prochainesSessions: prochaines,
        comptes: {
            total: comptes.length,
            actifs: actifs.length,
            enAttente: comptes.filter((u) => u.status === 'en_attente').length,
            desactives: comptes.filter((u) => u.status === 'suspendu').length,
            refuses: comptes.filter((u) => u.status === 'refuse').length,
        },
        participantsInscrits: inscrits.size,
        dernieresActivites: dernieresActivites(comptes),
        aTraiter: {
            formationsEnValidation: statuts.en_validation,
            comptesEnAttente: comptes.filter((u) => u.status === 'en_attente').length,
            documentsKBEnAttente: kb.filter((d) => d.statut === 'en_attente').length,
            presencesASaisir: vis.reduce((n, f) => n + P.sessionsASaisir(f).length, 0),
            copiesACorriger: quiz.aCorriger,
            documentsGlobalEnAttente: docs.filter((f) => f.global === 'en_attente').length,
        },
    };
}

function tableauFormateur(user) {
    const fs = P.formationsDe(user);
    const jour = P.aujourdhui();
    const fIds = fs.map((f) => Number(f.id));
    const participants = new Set(fs.flatMap((f) => P.ids(f.participantIds)));
    const evals = P.evaluations().find((e) => fIds.includes(Number(e.formationId)));
    const res = P.resultats().find((r) => evals.some((e) => String(e.id) === String(r.evaluationId)));
    const aCorriger = evals.filter((e) => e.statut !== 'brouillon' && e.type !== 'qcm').reduce((n, e) => {
        const f = fs.find((x) => Number(x.id) === Number(e.formationId));
        return n + P.ids(f.participantIds).filter((pid) => !res.some((r) => String(r.evaluationId) === String(e.id) && Number(r.participantId) === pid)).length;
    }, 0);
    const prochaines = fs.flatMap((f) => (f.sessions || []).filter((s) => s.date >= jour).map((s) => ({ ...s, formationId: f.id, formation: f.titre })))
        .sort((a, b) => (a.date + a.heureDebut).localeCompare(b.date + b.heureDebut)).slice(0, 8);
    const quiz = syntheseQuiz(require('../services/quiz').quizVisibles(user), user);
    return {
        quiz,
        documentsRecents: documentsRecents(user),
        calendrier: fs.flatMap((f) => (f.sessions || []).map((s) => ({ date: s.date, heureDebut: s.heureDebut, heureFin: s.heureFin, lieu: s.lieu || '', formationId: f.id, formation: f.titre }))),
        compteurs: {
            quizEnvoyes: quiz.quizPublies,
            reponsesQuiz: quiz.reponsesRecues,
            copiesACorriger: quiz.aCorriger,
            formations: fs.length,
            formationsEnCours: fs.filter((f) => f.statut === 'en_cours').length,
            participants: participants.size,
            groupes: P.groupes().find((g) => fIds.includes(Number(g.formationId))).length,
            sessionsAVenir: fs.flatMap((f) => f.sessions || []).filter((s) => s.date >= jour).length,
            evaluationsOuvertes: evals.filter((e) => e.statut === 'ouverte').length,
            resultatsASaisir: aCorriger,
            presencesASaisir: fs.reduce((n, f) => n + P.sessionsASaisir(f).length, 0),
        },
        tauxPresence: P.tauxPresence(P.presencesDe({ formationIds: fIds })).taux,
        moyenne: P.arrondi(P.moyenne(res.map(P.pourcentage).filter((x) => x !== null))),
        competences: fIds.length ? P.competencesAvantApres(fIds) : [],
        prochainesSessions: prochaines,
        formations: P.rapport('formation').filter((l) => fIds.includes(Number(l.cle))),
    };
}

function tableauCollaborateur(user) {
    const fs = P.formationsDe(user);
    const fIds = fs.map((f) => Number(f.id));
    const jour = P.aujourdhui();
    const parcours = fs.map((f) => ({
        id: f.id, titre: f.titre, statut: f.statut, domaine: f.domaine || '', modalite: f.modalite || '',
        prochaineSession: (f.sessions || []).find((s) => s.date >= jour) || null,
        ...P.syntheseParticipant(f, user.id),
    }));
    const evals = P.evaluations().find((e) => fIds.includes(Number(e.formationId)) && e.statut !== 'brouillon');
    const mesRes = P.resultats().find((r) => Number(r.participantId) === Number(user.id) && evals.some((e) => String(e.id) === String(r.evaluationId)));
    const quiz = quizCollaborateur(user);
    return {
        quiz,
        documentsRecents: documentsRecents(user),
        compteurs: {
            quizAFaire: quiz.aFaire.length,
            aVenir: parcours.filter((p) => p.statut === 'publiee').length,
            enCours: parcours.filter((p) => p.statut === 'en_cours').length,
            terminees: parcours.filter((p) => p.statut === 'terminee').length,
            qcmAPasser: evals.filter((e) => e.type === 'qcm' && e.statut === 'ouverte' && !mesRes.some((r) => String(r.evaluationId) === String(e.id))).length,
            attestations: parcours.filter((p) => p.attestation.eligible).length,
        },
        tauxPresence: P.tauxPresence(P.presencesDe({ formationIds: fIds, participantId: user.id })).taux,
        moyenne: P.arrondi(P.moyenne(mesRes.map(P.pourcentage).filter((x) => x !== null))),
        parcours,
        competences: fIds.length ? P.competencesAvantApres(fIds, user.id) : [],
        prochainesSessions: fs.flatMap((f) => (f.sessions || []).filter((s) => s.date >= jour).map((s) => ({ ...s, formationId: f.id, formation: f.titre })))
            .sort((a, b) => (a.date + a.heureDebut).localeCompare(b.date + b.heureDebut)).slice(0, 5),
    };
}

// ── Exercices et activités ──────────────────────────────────────────────────
// Créés par le formateur (ou l'admin) sur une formation qu'il pilote, en
// brouillon ou publiés. Seules les activités publiées sont visibles des
// collaborateurs inscrits à la formation.
const activites = () => require('../store').collection('activites');
const TYPES_ACTIVITE = { exercice: 'Exercice', etude_de_cas: 'Étude de cas', mise_en_situation: 'Mise en situation', lecture: 'Lecture', atelier: 'Atelier', autre: 'Autre' };

function lireActivite(b, erreurs) {
    const titre = P.texte(b.titre, 200);
    if (!titre) erreurs.push('Le titre est obligatoire.');
    const type = TYPES_ACTIVITE[b.type] ? b.type : 'exercice';
    const statut = b.statut === 'publiee' ? 'publiee' : 'brouillon';
    const echeance = b.echeance && /^\d{4}-\d{2}-\d{2}$/.test(b.echeance) ? b.echeance : null;
    const dureeMinutes = b.dureeMinutes === '' || b.dureeMinutes == null ? null : Number(b.dureeMinutes);
    if (dureeMinutes !== null && (!Number.isFinite(dureeMinutes) || dureeMinutes < 0 || dureeMinutes > 10000)) erreurs.push('Durée invalide.');
    return { titre, type, statut, echeance, dureeMinutes, consigne: P.texte(b.consigne, 10000), sessionId: b.sessionId || null };
}
const presenterActivite = (a, formations) => ({ ...a, typeLibelle: TYPES_ACTIVITE[a.type] || a.type, formation: (formations[String(a.formationId)] || {}).titre || 'Formation supprimée' });

router.get('/activites', equipe, (req, res) => {
    const fs = P.formationsDe(req.user);
    const parId = Object.fromEntries(fs.map((f) => [String(f.id), f]));
    const liste = activites().find((a) => parId[String(a.formationId)])
        .sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)))
        .map((a) => presenterActivite(a, parId));
    res.json({ success: true, activites: liste, types: TYPES_ACTIVITE, formations: fs.filter(P.visible).map((f) => ({ id: f.id, titre: f.titre })) });
});

router.post('/formations/:id/activites', equipe, formationPilotable, (req, res) => {
    const erreurs = [];
    const d = lireActivite(req.body || {}, erreurs);
    if (erreurs.length) return refus(res, 400, erreurs[0]);
    const a = activites().insert({ ...d, formationId: Number(req.formation.id), auteurId: req.user.id, publieLe: d.statut === 'publiee' ? new Date().toISOString() : null });
    journaliser(req, 'activite.creation', { cible: a.id, details: { formationId: a.formationId, statut: a.statut } });
    res.status(201).json({ success: true, activite: presenterActivite(a, { [String(req.formation.id)]: req.formation }) });
});

function activitePilotable(req, res, next) {
    const a = activites().findById(req.params.aid);
    if (!a) return refus(res, 404, 'Activité introuvable');
    const f = P.formations().findById(a.formationId);
    if (!f || !P.peutPiloter(f, req.user)) return refus(res, 403, 'Vous n\'intervenez pas sur cette formation.');
    req.activite = a; req.formation = f;
    next();
}

router.put('/activites/:aid', equipe, activitePilotable, (req, res) => {
    const erreurs = [];
    const d = lireActivite({ ...req.activite, ...(req.body || {}) }, erreurs);
    if (erreurs.length) return refus(res, 400, erreurs[0]);
    let formationId = req.activite.formationId;
    if (req.body && req.body.formationId && Number(req.body.formationId) !== Number(formationId)) {
        const f2 = P.formations().findById(req.body.formationId);
        if (!f2 || !P.peutPiloter(f2, req.user)) return refus(res, 403, 'Vous n\'intervenez pas sur la formation choisie.');
        formationId = Number(f2.id);
    }
    const publieLe = d.statut === 'publiee' ? (req.activite.publieLe || new Date().toISOString()) : null;
    const a = activites().update(req.activite.id, { ...d, formationId, publieLe });
    journaliser(req, 'activite.modification', { cible: a.id, details: { statut: a.statut } });
    const f = P.formations().findById(formationId);
    res.json({ success: true, activite: presenterActivite(a, { [String(formationId)]: f }) });
});

router.delete('/activites/:aid', equipe, activitePilotable, (req, res) => {
    activites().remove(req.activite.id);
    journaliser(req, 'activite.suppression', { cible: req.activite.id });
    res.json({ success: true });
});

router.get('/mes-activites', collab, (req, res) => {
    const parId = Object.fromEntries(P.formationsDe(req.user).map((f) => [String(f.id), f]));
    const liste = activites().find((a) => parId[String(a.formationId)] && a.statut === 'publiee')
        .sort((a, b) => String(a.echeance || '9999').localeCompare(String(b.echeance || '9999')))
        .map((a) => presenterActivite(a, parId));
    res.json({ success: true, activites: liste });
});

// ── Budget et indicateurs d'efficacité (administrateur) ─────────────────────
// Budget prévu et coût réel saisis par l'administrateur. Aucun ROI financier
// n'est calculé : il faudrait des données de gains (productivité, conformité,
// chiffre d'affaires) que la plateforme ne possède pas. On présente les coûts
// et les indicateurs pédagogiques mesurés, rien d'estimé.
const budgets = () => require('../store').collection('budgets');
const montant = (v) => (v === '' || v === null || v === undefined ? null : Number(v));

router.get('/budget', admin, (req, res) => {
    const Q = require('../services/quiz');
    const quizTous = Q.quiz().all().filter((q) => q.statut !== 'supprime');
    const parFormation = Object.fromEntries(budgets().all().map((b) => [String(b.formationId), b]));
    const lignes = P.formations().all().filter((f) => f.statut !== 'annulee' || parFormation[String(f.id)]).map((f) => {
        const b = parFormation[String(f.id)] || {};
        const participants = (f.participantIds || []).length;
        const presence = P.tauxPresence(P.presences().find((p) => Number(p.formationId) === Number(f.id)));
        const comp = P.competencesAvantApres([Number(f.id)]).filter((c) => c.progression !== null);
        const attestations = P.ids(f.participantIds).filter((pid) => (P.eligibiliteAttestation(f, pid) || {}).eligible).length;
        const cout = Number.isFinite(b.coutReel) ? b.coutReel : null;
        const sq = syntheseQuiz(quizTous.filter((q) => Number(q.formationId) === Number(f.id)));
        return {
            quiz: sq.quiz, reponsesQuiz: sq.reponsesRecues, participationQuiz: sq.tauxParticipation, scoreMoyenQuiz: sq.scoreMoyen,
            formationId: f.id, titre: f.titre, statut: f.statut, domaine: f.domaine || '',
            budgetPrevu: Number.isFinite(b.budgetPrevu) ? b.budgetPrevu : null, coutReel: cout,
            ecart: Number.isFinite(b.budgetPrevu) && cout !== null ? P.arrondi(cout - b.budgetPrevu, 2) : null,
            participants,
            coutParParticipant: cout !== null && participants ? P.arrondi(cout / participants, 2) : null,
            tauxPresence: presence.saisies ? presence.taux : null, progressionCompetences: comp.length ? P.arrondi(P.moyenne(comp.map((c) => c.progression)), 2) : null,
            attestations, commentaire: b.commentaire || '', majLe: b.updatedAt || null,
        };
    });
    const somme = (k) => lignes.reduce((t, l) => t + (Number.isFinite(l[k]) ? l[k] : 0), 0);
    res.json({
        success: true, lignes, devise: process.env.DEVISE || 'TND',
        totaux: { budgetPrevu: P.arrondi(somme('budgetPrevu'), 2), coutReel: P.arrondi(somme('coutReel'), 2), renseignees: lignes.filter((l) => l.budgetPrevu !== null || l.coutReel !== null).length, formations: lignes.length },
        roiFinancier: { calcule: false, raison: 'Le ROI financier demande des données de gains (productivité, conformité, revenus) qui ne sont pas encore disponibles dans la plateforme.' },
    });
});

router.put('/formations/:id/budget', admin, formationPilotable, (req, res) => {
    const b = req.body || {};
    const budgetPrevu = montant(b.budgetPrevu); const coutReel = montant(b.coutReel);
    for (const [nom, v] of [['Budget prévu', budgetPrevu], ['Coût réel', coutReel]]) {
        if (v !== null && (!Number.isFinite(v) || v < 0 || v > 1e9)) return refus(res, 400, `${nom} invalide.`);
    }
    const existant = budgets().findOne((x) => Number(x.formationId) === Number(req.formation.id));
    const donnees = { formationId: Number(req.formation.id), budgetPrevu, coutReel, commentaire: P.texte(b.commentaire, 1000) };
    const r = existant ? budgets().update(existant.id, donnees) : budgets().insert(donnees);
    journaliser(req, 'budget.modification', { cible: req.formation.id, details: { budgetPrevu, coutReel } });
    res.json({ success: true, budget: r });
});

router.get('/tableau-de-bord', (req, res) => {
    const r = req.user.role;
    if (r === 'admin') return res.json({ success: true, role: r, ...tableauAdmin() });
    if (r === 'formateur') return res.json({ success: true, role: r, ...tableauFormateur(req.user) });
    if (r === 'collaborateur') return res.json({ success: true, role: r, ...tableauCollaborateur(req.user) });
    return refus(res, 403, 'Accès non autorisé');
});

// ── Rapports (admin) ─────────────────────────────────────────────────────────
const DIMENSIONS = ['formation', 'groupe', 'collaborateur'];
router.get('/rapports', admin, (req, res) => {
    const dimension = DIMENSIONS.includes(req.query.dimension) ? req.query.dimension : 'formation';
    res.json({ success: true, dimension, lignes: P.rapport(dimension) });
});

const csv = (v) => {
    if (v === null || v === undefined) return '';
    let s = String(v);
    if (/^[=+\-@]/.test(s)) s = `'${s}`; // évite l'injection de formules dans Excel
    return /[";\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
router.get('/rapports/export.csv', admin, (req, res) => {
    const dimension = DIMENSIONS.includes(req.query.dimension) ? req.query.dimension : 'formation';
    const lignes = P.rapport(dimension);
    const cols = [['libelle', dimension === 'collaborateur' ? 'Collaborateur' : dimension === 'groupe' ? 'Groupe' : 'Formation'],
        ...(dimension === 'groupe' ? [['formation', 'Formation']] : []),
        ...(dimension === 'collaborateur' ? [['departement', 'Département'], ['formations', 'Formations']] : []),
        ...(dimension === 'formation' ? [['statut', 'Statut'], ['domaine', 'Domaine']] : []),
        ['participants', 'Participants'], ['tauxPresence', 'Taux de présence (%)'], ['presencesSaisies', 'Présences saisies'],
        ['moyenne', 'Moyenne des résultats (%)'], ['nbResultats', 'Résultats'], ['progressionCompetences', 'Progression moyenne des compétences (niveaux)']];
    const corps = [cols.map((c) => c[1]).join(';'), ...lignes.map((l) => cols.map(([k]) => csv(l[k])).join(';'))].join('\r\n');
    journaliser(req, 'rapport.export', { details: { dimension, lignes: lignes.length } });
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="rapport-${dimension}-${P.aujourdhui()}.csv"`);
    res.send('﻿' + corps);
});

module.exports = router;
