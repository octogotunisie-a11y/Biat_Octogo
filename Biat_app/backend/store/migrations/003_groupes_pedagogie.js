// Migration 003 — groupes et suivi pédagogique.
// Les groupes existants gardent tous leurs champs (dont participantsIds, qui
// désigne l'ancienne liste participants.json). On ajoute collaborateurIds
// (comptes collaborateurs membres) et formateurId (référent), vides au départ.
// Les formations reçoivent competenceIds (compétences visées), vide au départ.
const { collection } = require('../index');

module.exports.up = () => {
    const groupes = collection('groupes');
    const g = groupes.all().map((x) => ({
        ...x,
        collaborateurIds: Array.isArray(x.collaborateurIds) ? x.collaborateurIds : [],
        formateurId: x.formateurId || null,
        participantsIds: Array.isArray(x.participantsIds) ? x.participantsIds : [],
    }));
    groupes.replaceAll(g);
    const formations = collection('formations');
    formations.replaceAll(formations.all().map((f) => ({ ...f, competenceIds: Array.isArray(f.competenceIds) ? f.competenceIds : [] })));
    return { groupes: g.length };
};
