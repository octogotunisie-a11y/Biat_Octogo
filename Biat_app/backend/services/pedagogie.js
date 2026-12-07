// backend/services/pedagogie.js
// -----------------------------------------------------------------------------
// Suivi pédagogique, sans IA : référentiel de compétences, présences,
// évaluations (dont QCM corrigés automatiquement par simple comparaison),
// résultats, observations, groupes, attestations et indicateurs.
//
// Tous les indicateurs sont CALCULÉS à partir des données saisies. Aucune
// valeur n'est inventée : un indicateur sans donnée vaut null et l'interface
// affiche « — ».
//
// Compétences avant / après : niveau (1 à 4) saisi lors d'une évaluation de
// moment « avant » (positionnement) puis « après » (évaluation finale). La
// progression d'une compétence est la différence entre les deux.
// -----------------------------------------------------------------------------
const { collection } = require('../store');
const F = require('./formations');

const competences = () => collection('competences');
const presences = () => collection('presences');
const evaluations = () => collection('evaluations');
const resultats = () => collection('resultats');
const observations = () => collection('observations');
const groupes = () => collection('groupes');
const formations = () => collection('formations');
const users = () => collection('users');

const STATUTS_PRESENCE = { present: 'Présent', retard: 'En retard', absent: 'Absent', excuse: 'Absence excusée' };
const COMPTE_PRESENT = ['present', 'retard'];
const TYPES_EVALUATION = {
    positionnement: { libelle: 'Positionnement', moment: 'avant' },
    qcm: { libelle: 'QCM', moment: 'pendant' },
    exercice: { libelle: 'Exercice / mise en situation', moment: 'pendant' },
    evaluation_finale: { libelle: 'Évaluation finale', moment: 'apres' },
};
const MOMENTS = { avant: 'Avant la formation', pendant: 'Pendant la formation', apres: 'Après la formation' };
const NIVEAUX = { 1: 'Notions', 2: 'Application guidée', 3: 'Autonome', 4: 'Expert' };
const STATUTS_EVALUATION = { brouillon: 'Brouillon', ouverte: 'Ouverte', fermee: 'Fermée' };

const SEUIL_ATTESTATION = () => {
    const n = Number(process.env.SEUIL_PRESENCE_ATTESTATION);
    return Number.isFinite(n) && n > 0 && n <= 100 ? n : 80;
};

const aujourdhui = () => new Date().toISOString().slice(0, 10);
const texte = (v, max = 2000) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const arrondi = (x, d = 1) => (x === null || x === undefined || !Number.isFinite(x) ? null : Math.round(x * 10 ** d) / 10 ** d);
const moyenne = (l) => (l.length ? l.reduce((a, b) => a + b, 0) / l.length : null);
const ids = (v) => [...new Set((Array.isArray(v) ? v : []).map(Number).filter(Number.isFinite))];
const nomCompte = (u) => (u ? F.nomCompte(u) : 'Compte supprimé');

// ── Droits ───────────────────────────────────────────────────────────────────
const visible = (f) => F.STATUTS_VISIBLES.includes(f.statut);
const estFormateurDe = (f, user) => (f.formateurIds || []).map(Number).includes(Number(user.id));
const estParticipantDe = (f, user) => (f.participantIds || []).map(Number).includes(Number(user.id));
// Admin : toutes les formations. Formateur : les siennes, une fois publiées.
const peutPiloter = (f, user) => user.role === 'admin' || (user.role === 'formateur' && visible(f) && estFormateurDe(f, user));

function formationsDe(user) {
    const toutes = formations().all();
    if (user.role === 'admin') return toutes;
    if (user.role === 'formateur') return toutes.filter((f) => visible(f) && estFormateurDe(f, user));
    if (user.role === 'collaborateur') return toutes.filter((f) => visible(f) && estParticipantDe(f, user));
    return [];
}

// ── Présences ────────────────────────────────────────────────────────────────
// Taux = présents (ou en retard) / présences saisies. null si rien n'est saisi.
function tauxPresence(liste) {
    const saisies = liste.length;
    const presents = liste.filter((p) => COMPTE_PRESENT.includes(p.statut)).length;
    return { presents, saisies, taux: saisies ? arrondi((presents / saisies) * 100) : null };
}
const presencesDe = ({ formationIds = null, participantId = null } = {}) => presences().find((p) =>
    (!formationIds || formationIds.includes(Number(p.formationId))) && (participantId === null || Number(p.participantId) === Number(participantId)));

// Sessions passées sans présence saisie pour au moins un participant.
function sessionsASaisir(f) {
    const jour = aujourdhui();
    const liste = presences().find((p) => Number(p.formationId) === Number(f.id));
    const participants = ids(f.participantIds);
    if (!participants.length) return [];
    return (f.sessions || []).filter((s) => s.date && s.date <= jour)
        .filter((s) => participants.some((pid) => !liste.some((p) => String(p.sessionId) === String(s.id) && Number(p.participantId) === pid)));
}

// ── Évaluations et résultats ─────────────────────────────────────────────────
// Le collaborateur ne reçoit jamais les bonnes réponses d'un QCM.
function presenterEvaluation(e, role) {
    const base = {
        ...e,
        libelleType: (TYPES_EVALUATION[e.type] || {}).libelle || e.type,
        libelleMoment: MOMENTS[e.moment] || e.moment,
        nbQuestions: (e.questions || []).length,
    };
    if (role === 'collaborateur') base.questions = (e.questions || []).map(({ enonce, choix }) => ({ enonce, choix }));
    return base;
}

function normaliserQuestions(qs, erreurs) {
    if (!Array.isArray(qs)) return [];
    return qs.slice(0, 60).map((q, i) => {
        const choix = (Array.isArray(q.choix) ? q.choix : []).map((c) => texte(String(c), 300)).filter(Boolean).slice(0, 8);
        const bonnes = ids(q.bonnes).filter((n) => n >= 0 && n < choix.length);
        const n = { enonce: texte(q.enonce, 1000), choix, bonnes };
        if (!n.enonce) erreurs.push(`Question ${i + 1} : énoncé manquant`);
        if (choix.length < 2) erreurs.push(`Question ${i + 1} : au moins deux choix`);
        if (!bonnes.length) erreurs.push(`Question ${i + 1} : indiquez la ou les bonnes réponses`);
        return n;
    });
}

// Correction déterministe : une question est juste si l'ensemble des choix
// cochés est exactement l'ensemble des bonnes réponses.
function corrigerQCM(e, reponses) {
    const qs = e.questions || [];
    const detail = qs.map((q, i) => {
        const r = ids((reponses || [])[i]).sort();
        const b = [...q.bonnes].sort();
        return r.length === b.length && r.every((x, j) => x === b[j]);
    });
    const justes = detail.filter(Boolean).length;
    return { justes, total: qs.length, note: qs.length ? arrondi((justes / qs.length) * (e.noteMax || 20), 2) : 0, detail };
}

const pourcentage = (r) => (r && Number.isFinite(r.note) && r.noteMax ? arrondi((r.note / r.noteMax) * 100) : null);

// Niveaux de compétence avant / après pour une formation (et un participant si donné).
// Pour chaque (participant, compétence), on prend le dernier niveau saisi à
// chaque moment ; la progression n'existe que si les deux sont connus.
function competencesAvantApres(formationIds, participantId = null) {
    const evals = evaluations().find((e) => formationIds.includes(Number(e.formationId)) && ['avant', 'apres'].includes(e.moment));
    const momentDe = Object.fromEntries(evals.map((e) => [String(e.id), e.moment]));
    const rs = resultats().find((r) => momentDe[String(r.evaluationId)] && (participantId === null || Number(r.participantId) === Number(participantId)))
        .sort((a, b) => String(a.updatedAt).localeCompare(String(b.updatedAt)));
    const parCle = {};
    for (const r of rs) {
        for (const [cid, niv] of Object.entries(r.niveaux || {})) {
            const k = `${r.participantId}:${cid}`;
            parCle[k] = parCle[k] || { participantId: Number(r.participantId), competenceId: Number(cid) };
            parCle[k][momentDe[String(r.evaluationId)]] = Number(niv);
        }
    }
    const refs = Object.fromEntries(competences().all().map((c) => [String(c.id), c]));
    const parComp = {};
    for (const x of Object.values(parCle)) {
        const c = parComp[x.competenceId] || (parComp[x.competenceId] = { competenceId: x.competenceId, avant: [], apres: [], progressions: [] });
        if (x.avant) c.avant.push(x.avant);
        if (x.apres) c.apres.push(x.apres);
        if (x.avant && x.apres) c.progressions.push(x.apres - x.avant);
    }
    return Object.values(parComp).map((c) => ({
        competenceId: c.competenceId,
        nom: refs[c.competenceId] ? refs[c.competenceId].nom : 'Compétence supprimée',
        domaine: refs[c.competenceId] ? refs[c.competenceId].domaine : '',
        avant: arrondi(moyenne(c.avant)),
        apres: arrondi(moyenne(c.apres)),
        progression: arrondi(moyenne(c.progressions)),
        mesures: c.progressions.length,
    })).sort((a, b) => a.nom.localeCompare(b.nom));
}

// ── Synthèse d'un participant dans une formation ─────────────────────────────
function syntheseParticipant(f, pid) {
    const jour = aujourdhui();
    const sessions = f.sessions || [];
    const passees = sessions.filter((s) => s.date && s.date <= jour).length;
    const presence = tauxPresence(presencesDe({ formationIds: [Number(f.id)], participantId: pid }));
    const evals = evaluations().find((e) => Number(e.formationId) === Number(f.id) && e.statut !== 'brouillon');
    const rs = resultats().find((r) => Number(r.participantId) === Number(pid) && evals.some((e) => String(e.id) === String(r.evaluationId)));
    const notes = rs.map(pourcentage).filter((x) => x !== null);
    return {
        sessionsTotal: sessions.length,
        sessionsPassees: passees,
        progression: sessions.length ? arrondi((passees / sessions.length) * 100, 0) : null,
        presence,
        moyenne: arrondi(moyenne(notes)),
        nbResultats: rs.length,
        attestation: eligibiliteAttestation(f, pid, presence),
    };
}

function eligibiliteAttestation(f, pid, presence = null) {
    const p = presence || tauxPresence(presencesDe({ formationIds: [Number(f.id)], participantId: pid }));
    const seuil = SEUIL_ATTESTATION();
    if (f.statut !== 'terminee') return { eligible: false, raison: 'La formation n\'est pas encore terminée.' };
    if (!p.saisies) return { eligible: false, raison: 'Aucune présence n\'a été saisie.' };
    if (p.taux < seuil) return { eligible: false, raison: `Assiduité de ${p.taux} % (minimum ${seuil} %).` };
    return { eligible: true, taux: p.taux };
}

// ── Indicateurs agrégés (reporting) ──────────────────────────────────────────
// dimension : formation | groupe | collaborateur
function rapport(dimension) {
    const fs = formations().all().filter(visible);
    const parId = Object.fromEntries(fs.map((f) => [String(f.id), f]));
    const evalsPubliees = evaluations().all().filter((e) => e.statut !== 'brouillon' && parId[String(e.formationId)]);
    const evalParId = Object.fromEntries(evalsPubliees.map((e) => [String(e.id), e]));
    const tousResultats = resultats().all().filter((r) => evalParId[String(r.evaluationId)]);
    const toutesPresences = presences().all().filter((p) => parId[String(p.formationId)]);

    const ligne = (cle, libelle, extra, couples) => {
        // couples : liste de [formationId, participantId]
        const k = new Set(couples.map(([f, p]) => `${f}:${p}`));
        const pr = tauxPresence(toutesPresences.filter((p) => k.has(`${p.formationId}:${p.participantId}`)));
        const notes = tousResultats.filter((r) => k.has(`${evalParId[String(r.evaluationId)].formationId}:${r.participantId}`)).map(pourcentage).filter((x) => x !== null);
        const formIds = [...new Set(couples.map(([f]) => Number(f)))];
        const parts = [...new Set(couples.map(([, p]) => Number(p)))];
        const comp = formIds.length ? (parts.length === 1 ? competencesAvantApres(formIds, parts[0]) : competencesAvantApres(formIds)) : [];
        const progs = comp.filter((c) => c.progression !== null).map((c) => c.progression);
        return {
            cle, libelle, ...extra,
            participants: parts.length,
            tauxPresence: pr.taux,
            presencesSaisies: pr.saisies,
            moyenne: arrondi(moyenne(notes)),
            nbResultats: notes.length,
            progressionCompetences: arrondi(moyenne(progs)),
        };
    };

    if (dimension === 'formation') {
        return fs.map((f) => ligne(String(f.id), f.titre, { statut: f.statut, domaine: f.domaine || '' },
            ids(f.participantIds).map((p) => [f.id, p])));
    }
    if (dimension === 'groupe') {
        return groupes().all().filter((g) => g.formationId && parId[String(g.formationId)]).map((g) => ligne(String(g.id), g.nom,
            { formation: parId[String(g.formationId)].titre }, ids(g.collaborateurIds).map((p) => [g.formationId, p])));
    }
    // collaborateur
    const comptes = users().all().filter((u) => u.role === 'collaborateur');
    return comptes.map((u) => {
        const couples = fs.filter((f) => ids(f.participantIds).includes(Number(u.id))).map((f) => [f.id, u.id]);
        return ligne(String(u.id), nomCompte(u), { departement: (u.profil || {}).departement || '', formations: couples.length }, couples);
    }).filter((l) => l.formations > 0);
}

module.exports = {
    competences, presences, evaluations, resultats, observations, groupes, formations, users,
    STATUTS_PRESENCE, COMPTE_PRESENT, TYPES_EVALUATION, MOMENTS, NIVEAUX, STATUTS_EVALUATION, SEUIL_ATTESTATION,
    aujourdhui, texte, arrondi, moyenne, ids, nomCompte,
    visible, estFormateurDe, estParticipantDe, peutPiloter, formationsDe,
    tauxPresence, presencesDe, sessionsASaisir,
    presenterEvaluation, normaliserQuestions, corrigerQCM, pourcentage,
    competencesAvantApres, syntheseParticipant, eligibiliteAttestation, rapport,
};
