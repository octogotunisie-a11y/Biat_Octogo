// Migration 002 — formations : cycle de vie et champs structurés.
// Les formations existantes gardent tous leurs champs historiques (nom, formateur,
// participantsIds, dateDebut, lieu…). On ajoute les champs du nouveau modèle :
// - titre (repris de nom), statut normalisé, sessions, formateurIds, participantIds,
//   objectifs, historique.
// - Les anciens statuts sont convertis : planifiee → publiee, "en cours" → en_cours,
//   terminee/cloturee → terminee, annulee → annulee. Un statut inconnu devient brouillon.
// - Si une formation avait une date de début sans session, une session est créée
//   à partir de dateDebut et des horaires « HH:MM-HH:MM » quand ils sont lisibles.
// Les identifiants de l'ancienne liste participants (participants.json) ne sont pas
// des comptes : ils restent dans participantsIds, et participantIds démarre vide.
const { collection } = require('../index');

const CORRESPONDANCE = { planifiee: 'publiee', 'en cours': 'en_cours', en_cours: 'en_cours', terminee: 'terminee', cloturee: 'terminee', annulee: 'annulee' };
const NOUVEAUX = ['brouillon', 'en_validation', 'publiee', 'en_cours', 'terminee', 'annulee'];

module.exports.up = () => {
    const formations = collection('formations');
    let converties = 0;
    const liste = formations.all().map((f) => {
        if (Array.isArray(f.historique) && NOUVEAUX.includes(f.statut)) return f;
        converties++;
        const n = { ...f };
        n.titre = n.titre || n.nom || 'Formation sans titre';
        const ancien = n.statut;
        n.statut = NOUVEAUX.includes(ancien) ? ancien : (CORRESPONDANCE[ancien] || 'brouillon');
        n.objectifs = Array.isArray(n.objectifs) ? n.objectifs : [];
        n.formateurIds = Array.isArray(n.formateurIds) ? n.formateurIds : [];
        n.participantIds = Array.isArray(n.participantIds) ? n.participantIds : [];
        if (!Array.isArray(n.sessions)) n.sessions = [];
        if (!n.sessions.length && /^\d{4}-\d{2}-\d{2}/.test(n.dateDebut || '')) {
            const h = /(\d{1,2})[:h](\d{2})\s*[-àa]+\s*(\d{1,2})[:h](\d{2})/.exec(n.horaires || '');
            const pad = (x) => String(x).padStart(2, '0');
            n.sessions = [{
                id: Number(n.id) + 1,
                date: n.dateDebut.slice(0, 10),
                heureDebut: h ? `${pad(h[1])}:${h[2]}` : '',
                heureFin: h ? `${pad(h[3])}:${h[4]}` : '',
                lieu: n.lieu || '', salle: n.salle || '', lienVisio: '', formateurId: null, theme: '',
            }];
        }
        n.historique = [{ statut: n.statut, action: 'migration', par: null, parNom: 'Migration 002', le: new Date().toISOString(), commentaire: ancien ? `Ancien statut : ${ancien}` : '' }];
        return n;
    });
    formations.replaceAll(liste);
    return { formations: liste.length, converties };
};
