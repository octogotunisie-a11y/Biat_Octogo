// backend/services/formations.js
// -----------------------------------------------------------------------------
// Règles métier des formations : cycle de vie, validation, affectations.
//
// Cycle de vie :
//   brouillon ──soumettre──▶ en_validation ──valider──▶ publiee ──demarrer──▶ en_cours ──cloturer──▶ terminee
//        ▲                        │ rejeter (commentaire obligatoire)  │ retirer (commentaire obligatoire)
//        └────────────────────────┴────────────────────────────────────┘
//   annuler (commentaire obligatoire) : possible depuis tout statut sauf terminee.
//
// Le contenu pédagogique n'est modifiable qu'en brouillon. Après publication,
// seules la logistique (sessions, formateurs, participants, capacité) et les
// observations restent modifiables, et chaque changement est journalisé.
// -----------------------------------------------------------------------------
const { collection } = require('../store');

const STATUTS_FORMATION = ['brouillon', 'en_validation', 'publiee', 'en_cours', 'terminee', 'annulee'];

const LIBELLES_STATUT = {
    brouillon: 'Brouillon',
    en_validation: 'En validation',
    publiee: 'Publiée',
    en_cours: 'En cours',
    terminee: 'Terminée',
    annulee: 'Annulée',
};

// action → { depuis: [statuts], vers, commentaireObligatoire }
const TRANSITIONS = {
    soumettre: { depuis: ['brouillon'], vers: 'en_validation' },
    valider: { depuis: ['en_validation'], vers: 'publiee' },
    rejeter: { depuis: ['en_validation'], vers: 'brouillon', commentaireObligatoire: true },
    retirer: { depuis: ['publiee'], vers: 'brouillon', commentaireObligatoire: true },
    demarrer: { depuis: ['publiee'], vers: 'en_cours' },
    cloturer: { depuis: ['en_cours'], vers: 'terminee' },
    annuler: { depuis: ['brouillon', 'en_validation', 'publiee', 'en_cours'], vers: 'annulee', commentaireObligatoire: true },
};

const MODALITES = ['presentiel', 'distanciel', 'hybride'];

const CHAMPS_CONTENU = ['titre', 'code', 'description', 'objectifs', 'publicCible', 'prerequis', 'domaine', 'modalite', 'dureeHeures', 'programmeId'];
const CHAMPS_LOGISTIQUE = ['sessions', 'formateurIds', 'participantIds', 'capacite', 'observations'];
// Statuts dans lesquels l'équipe pédagogique et les participants voient la formation.
const STATUTS_VISIBLES = ['publiee', 'en_cours', 'terminee'];

const QUATRE_YEUX = () => String(process.env.VALIDATION_QUATRE_YEUX || 'false').toLowerCase() === 'true';

const texte = (v, max = 5000) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const listeTextes = (v) => (Array.isArray(v) ? v : typeof v === 'string' ? v.split('\n') : [])
    .map((x) => texte(String(x), 500)).filter(Boolean).slice(0, 50);
const listeIds = (v) => [...new Set((Array.isArray(v) ? v : []).map(Number).filter(Number.isFinite))];

const HEURE = /^([01]\d|2[0-3]):[0-5]\d$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;

function normaliserSessions(sessions, erreurs) {
    if (!Array.isArray(sessions)) return [];
    return sessions.slice(0, 200).map((s, i) => {
        const n = {
            id: Number(s.id) || Date.now() + i,
            date: texte(s.date, 10),
            heureDebut: texte(s.heureDebut, 5),
            heureFin: texte(s.heureFin, 5),
            lieu: texte(s.lieu, 200),
            salle: texte(s.salle, 100),
            lienVisio: texte(s.lienVisio, 500),
            formateurId: s.formateurId ? Number(s.formateurId) : null,
            theme: texte(s.theme, 300),
        };
        if (!DATE.test(n.date)) erreurs.push(`Session ${i + 1} : date invalide`);
        if (!HEURE.test(n.heureDebut) || !HEURE.test(n.heureFin)) erreurs.push(`Session ${i + 1} : horaires invalides (HH:MM)`);
        else if (n.heureFin <= n.heureDebut) erreurs.push(`Session ${i + 1} : l'heure de fin doit suivre l'heure de début`);
        if (n.lienVisio && !/^https:\/\//i.test(n.lienVisio)) erreurs.push(`Session ${i + 1} : le lien de visio doit commencer par https://`);
        return n;
    }).sort((a, b) => (a.date + a.heureDebut).localeCompare(b.date + b.heureDebut));
}

// Vérifie que les ids correspondent à des comptes actifs du bon rôle.
function controlerComptes(ids, role, libelle, erreurs) {
    if (!ids.length) return;
    const users = collection('users').all();
    const inconnus = ids.filter((id) => !users.some((u) => u.id === id && u.role === role && (u.status || 'actif') === 'actif'));
    if (inconnus.length) erreurs.push(`${libelle} introuvable(s) ou inactif(s) : ${inconnus.join(', ')}`);
}

/**
 * Nettoie les champs reçus. `champs` limite ce qui est accepté selon le statut.
 * Renvoie { modifs, erreurs }.
 */
function nettoyer(corps, champs) {
    const erreurs = [];
    const m = {};
    const prend = (k) => champs.includes(k) && corps[k] !== undefined;
    if (prend('titre')) m.titre = texte(corps.titre, 200);
    if (prend('code')) m.code = texte(corps.code, 40);
    if (prend('description')) m.description = texte(corps.description, 5000);
    if (prend('objectifs')) m.objectifs = listeTextes(corps.objectifs);
    if (prend('publicCible')) m.publicCible = texte(corps.publicCible, 500);
    if (prend('prerequis')) m.prerequis = texte(corps.prerequis, 1000);
    if (prend('domaine')) m.domaine = texte(corps.domaine, 100);
    if (prend('modalite')) {
        m.modalite = texte(corps.modalite, 20);
        if (!MODALITES.includes(m.modalite)) erreurs.push('Modalité invalide');
    }
    if (prend('dureeHeures')) {
        m.dureeHeures = corps.dureeHeures === '' || corps.dureeHeures === null ? null : Number(corps.dureeHeures);
        if (m.dureeHeures !== null && !(m.dureeHeures > 0 && m.dureeHeures <= 1000)) erreurs.push('Durée invalide');
    }
    if (prend('programmeId')) m.programmeId = corps.programmeId ? Number(corps.programmeId) : null;
    if (prend('capacite')) {
        m.capacite = corps.capacite === '' || corps.capacite === null ? null : Number(corps.capacite);
        if (m.capacite !== null && !(Number.isInteger(m.capacite) && m.capacite > 0 && m.capacite <= 10000)) erreurs.push('Capacité invalide');
    }
    if (prend('observations')) m.observations = texte(corps.observations, 2000);
    if (prend('sessions')) m.sessions = normaliserSessions(corps.sessions, erreurs);
    if (prend('formateurIds')) {
        m.formateurIds = listeIds(corps.formateurIds);
        controlerComptes(m.formateurIds, 'formateur', 'Formateur', erreurs);
    }
    if (prend('participantIds')) {
        m.participantIds = listeIds(corps.participantIds);
        controlerComptes(m.participantIds, 'collaborateur', 'Collaborateur', erreurs);
    }
    if (m.titre !== undefined && !m.titre) erreurs.push('Le titre est obligatoire');
    return { modifs: m, erreurs };
}

// Contrôles de cohérence sur la formation complète (après fusion des modifs).
function controlerCoherence(f) {
    const erreurs = [];
    if (f.capacite && (f.participantIds || []).length > f.capacite) {
        erreurs.push(`Capacité dépassée : ${f.participantIds.length} participants pour ${f.capacite} places`);
    }
    for (const s of f.sessions || []) {
        if (s.formateurId && !(f.formateurIds || []).includes(s.formateurId)) {
            erreurs.push(`Session du ${s.date} : le formateur doit d'abord être affecté à la formation`);
        }
    }
    return erreurs;
}

// Conditions pour soumettre ou valider : la fiche doit être complète.
function manquesPourPublication(f) {
    const manques = [];
    if (!f.titre) manques.push('titre');
    if (!f.description) manques.push('description');
    if (!(f.objectifs || []).length) manques.push('au moins un objectif');
    if (!f.modalite) manques.push('modalité');
    if (!(f.sessions || []).length) manques.push('au moins une session');
    if (!(f.formateurIds || []).length) manques.push('au moins un formateur');
    return manques;
}

const minutes = (h) => Number(h.slice(0, 2)) * 60 + Number(h.slice(3, 5));

/**
 * Conflits d'agenda : un formateur ou un participant déjà pris sur une session
 * qui chevauche, dans une autre formation non annulée. Informatif, non bloquant.
 */
function conflits(f) {
    const autres = collection('formations').all()
        .filter((x) => x.id !== f.id && !['annulee', 'terminee'].includes(x.statut));
    const res = [];
    for (const s of f.sessions || []) {
        if (!s.date || !HEURE.test(s.heureDebut || '') || !HEURE.test(s.heureFin || '')) continue;
        for (const o of autres) {
            for (const so of o.sessions || []) {
                if (so.date !== s.date || !HEURE.test(so.heureDebut || '') || !HEURE.test(so.heureFin || '')) continue;
                const chevauche = minutes(s.heureDebut) < minutes(so.heureFin) && minutes(so.heureDebut) < minutes(s.heureFin);
                if (!chevauche) continue;
                const formateurs = (f.formateurIds || []).filter((id) => (o.formateurIds || []).includes(id));
                const participants = (f.participantIds || []).filter((id) => (o.participantIds || []).includes(id));
                if (formateurs.length || participants.length) {
                    res.push({ date: s.date, heureDebut: s.heureDebut, heureFin: s.heureFin, formation: o.titre, formationId: o.id, formateurIds: formateurs, participantIds: participants });
                }
            }
        }
    }
    return res;
}

const nomCompte = (u) => (u ? `${u.prenom || ''} ${u.nom || ''}`.trim() || u.name || u.email : 'Compte supprimé');

// Vue d'une formation selon le rôle de celui qui la lit.
function presenter(f, role) {
    const users = collection('users').all();
    const parId = (id) => users.find((u) => u.id === id);
    const formateurs = (f.formateurIds || []).map((id) => {
        const u = parId(id);
        return { id, nom: nomCompte(u), email: u ? u.email : '', specialite: u && u.profil ? u.profil.specialite || '' : '' };
    });
    const base = {
        id: f.id, titre: f.titre, code: f.code, description: f.description, objectifs: f.objectifs || [],
        publicCible: f.publicCible, prerequis: f.prerequis, domaine: f.domaine, modalite: f.modalite,
        dureeHeures: f.dureeHeures, statut: f.statut, sessions: f.sessions || [], formateurs,
        capacite: f.capacite, nbParticipants: (f.participantIds || []).length,
    };
    if (role === 'collaborateur') return base;
    const participants = (f.participantIds || []).map((id) => {
        const u = parId(id);
        return { id, nom: nomCompte(u), email: u ? u.email : '', departement: u && u.profil ? u.profil.departement || '' : '' };
    });
    if (role === 'formateur') return { ...base, participants, observations: f.observations };
    return {
        ...f, ...base, participants, formateurIds: f.formateurIds || [], participantIds: f.participantIds || [],
        historique: f.historique || [], libelleStatut: LIBELLES_STATUT[f.statut] || f.statut,
    };
}

// Notification interne adressée à un compte (collection historique notifications).
function notifier(userIds, titre, message) {
    const notifs = collection('notifications');
    for (const id of new Set(userIds)) {
        notifs.insert({ titre, message, type: 'formation', targetRole: null, targetUserId: id, userId: id, createdBy: 'Octogo', read: false, createdAt: new Date().toISOString() });
    }
}

module.exports = {
    STATUTS_FORMATION, LIBELLES_STATUT, TRANSITIONS, MODALITES, CHAMPS_CONTENU, CHAMPS_LOGISTIQUE, STATUTS_VISIBLES,
    QUATRE_YEUX, nettoyer, controlerCoherence, manquesPourPublication, conflits, presenter, notifier, nomCompte,
};
