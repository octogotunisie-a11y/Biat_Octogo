// backend/Routes/groupesRoutes.js
// -----------------------------------------------------------------------------
// Groupes de formation (admin). Un groupe rattaché à une formation réunit une
// partie de ses collaborateurs inscrits (collaborateurIds) et peut être suivi
// par un des formateurs de la formation (formateurId). Les champs historiques
// (participantsIds : identifiants de l'ancienne liste participants.json) sont
// conservés tels quels. Monté sur /api/groupes derrière authenticate + admin.
// -----------------------------------------------------------------------------
const express = require('express');
const { collection } = require('../store');
const { journaliser } = require('../security/audit');
const N = require('../services/notifications');

const router = express.Router();
const groupes = () => collection('groupes');
const formations = () => collection('formations');
const texte = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const ids = (v) => [...new Set((Array.isArray(v) ? v : []).map(Number).filter(Number.isFinite))];

// Prévient les nouveaux membres (et le nouveau formateur référent) du groupe.
function notifierAffectations(n, avant = { collaborateurIds: [], formateurId: null }, par = null) {
    const anciens = new Set((avant.collaborateurIds || []).map(Number));
    for (const id of (n.collaborateurIds || []).map(Number).filter((x) => !anciens.has(x))) {
        N.notifierUtilisateur(id, 'Affectation à un groupe', `Vous avez été ajouté(e) au groupe « ${n.nom} ».`, { type: 'groupe', lien: '/collaborateur/formations', createdBy: par });
    }
    if (n.formateurId && Number(n.formateurId) !== Number(avant.formateurId)) {
        N.notifierUtilisateur(n.formateurId, 'Groupe à suivre', `Vous êtes le formateur référent du groupe « ${n.nom} ».`, { type: 'groupe', lien: '/formateur/groupes', createdBy: par });
    }
}

// Contrôle et normalise un groupe ; `actuel` sert de base pour une modification.
function valider(b, actuel = {}) {
    const g = { ...actuel };
    if (b.nom !== undefined || !actuel.id) g.nom = texte(b.nom, 150);
    if (!g.nom) return { erreur: 'Le nom du groupe est obligatoire.' };
    if (b.description !== undefined) g.description = texte(b.description, 1000);
    if (b.formationId !== undefined) g.formationId = b.formationId ? Number(b.formationId) : null;
    if (b.collaborateurIds !== undefined) g.collaborateurIds = ids(b.collaborateurIds);
    if (b.formateurId !== undefined) g.formateurId = b.formateurId ? Number(b.formateurId) : null;
    if (b.participantsIds !== undefined) g.participantsIds = ids(b.participantsIds);
    g.collaborateurIds = g.collaborateurIds || [];
    g.description = g.description || '';
    if (g.formationId) {
        const f = formations().findById(g.formationId);
        if (!f) return { erreur: 'Formation introuvable.' };
        const inscrits = ids(f.participantIds);
        if (g.collaborateurIds.some((id) => !inscrits.includes(id))) return { erreur: 'Un membre du groupe n\'est pas inscrit à la formation.' };
        if (g.formateurId && !ids(f.formateurIds).includes(g.formateurId)) return { erreur: 'Le formateur référent doit intervenir sur la formation.' };
    } else if (g.collaborateurIds.length || g.formateurId) {
        return { erreur: 'Rattachez le groupe à une formation avant d\'y ajouter des membres.' };
    }
    return { g };
}

router.get('/', (req, res) => {
    const fs = Object.fromEntries(formations().all().map((f) => [String(f.id), f.titre || f.nom]));
    const list = groupes().all().map((g) => ({ ...g, collaborateurIds: g.collaborateurIds || [], formation: g.formationId ? fs[String(g.formationId)] || null : null }));
    res.json({ success: true, groupes: list, total: list.length });
});

router.post('/', (req, res) => {
    const { g, erreur } = valider(req.body || {});
    if (erreur) return res.status(400).json({ success: false, message: erreur });
    const n = groupes().insert({ participantsIds: [], ...g, createdBy: req.user.id });
    notifierAffectations(n, undefined, req.user.id);
    journaliser(req, 'groupe.creation', { cible: { type: 'groupe', id: n.id }, details: { nom: n.nom, membres: n.collaborateurIds.length } });
    res.status(201).json({ success: true, groupe: n });
});

router.put('/:id', (req, res) => {
    const actuel = groupes().findById(req.params.id);
    if (!actuel) return res.status(404).json({ success: false, message: 'Introuvable' });
    const { g, erreur } = valider(req.body || {}, actuel);
    if (erreur) return res.status(400).json({ success: false, message: erreur });
    const n = groupes().update(actuel.id, g);
    notifierAffectations(n, actuel, req.user.id);
    journaliser(req, 'groupe.modification', { cible: { type: 'groupe', id: n.id }, details: { membres: n.collaborateurIds.length } });
    res.json({ success: true, groupe: n });
});

router.delete('/:id', (req, res) => {
    if (!groupes().remove(req.params.id)) return res.status(404).json({ success: false, message: 'Introuvable' });
    journaliser(req, 'groupe.suppression', { cible: { type: 'groupe', id: Number(req.params.id) } });
    res.json({ success: true });
});

module.exports = router;
