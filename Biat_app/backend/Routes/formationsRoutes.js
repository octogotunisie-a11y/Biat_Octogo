// backend/Routes/formationsRoutes.js
// -----------------------------------------------------------------------------
// Formations : catalogue, cycle de vie avec validation, sessions, affectation
// des formateurs et des collaborateurs. Monté sur /api/formations derrière
// `authenticate` ; les droits par rôle sont contrôlés ici route par route.
//
//   Admin          : tout (création, modification, transitions, suppression d'un brouillon)
//   Formateur      : ses formations publiées, en cours ou terminées ; le catalogue
//   Collaborateur  : ses formations publiées, en cours ou terminées ; le catalogue
// -----------------------------------------------------------------------------
const express = require('express');
const { collection } = require('../store');
const { requireRole } = require('../middleware/auth');
const { journaliser } = require('../security/audit');
const F = require('../services/formations');

const router = express.Router();
const formations = () => collection('formations');
const admin = requireRole('admin');
const estAdmin = (req) => req.user.role === 'admin';

const nomActeur = (req) => F.nomCompte(req.compte || req.user);
const vide = (v) => v === undefined || v === null || v === '' || (Array.isArray(v) && !v.length);
const egal = (a, b) => (vide(a) && vide(b)) || JSON.stringify(a) === JSON.stringify(b);

// ── Espaces formateur et collaborateur ───────────────────────────────────────
router.get('/mes-formations', requireRole('formateur', 'collaborateur'), (req, res) => {
    const champ = req.user.role === 'formateur' ? 'formateurIds' : 'participantIds';
    const liste = formations().all()
        .filter((f) => F.STATUTS_VISIBLES.includes(f.statut) && (f[champ] || []).includes(req.user.id))
        .map((f) => F.presenter(f, req.user.role))
        .sort((a, b) => ((a.sessions[0] || {}).date || '').localeCompare((b.sessions[0] || {}).date || ''));
    res.json({ success: true, formations: liste, total: liste.length });
});

router.get('/catalogue', requireRole('formateur', 'collaborateur', 'admin'), (req, res) => {
    const q = String(req.query.q || '').trim().toLowerCase();
    const liste = formations().all()
        .filter((f) => f.statut === 'publiee')
        .filter((f) => !q || [f.titre, f.domaine, f.description].join(' ').toLowerCase().includes(q))
        .map((f) => F.presenter(f, 'collaborateur'));
    res.json({ success: true, formations: liste, total: liste.length });
});

// ── Administration ───────────────────────────────────────────────────────────
// Listes pour les sélecteurs du formulaire (comptes actifs uniquement).
router.get('/options', admin, (req, res) => {
    const users = collection('users').all().filter((u) => (u.status || 'actif') === 'actif');
    const carte = (u) => ({ id: u.id, nom: F.nomCompte(u), email: u.email, departement: (u.profil || {}).departement || '', specialite: (u.profil || {}).specialite || '' });
    res.json({
        success: true,
        formateurs: users.filter((u) => u.role === 'formateur').map(carte),
        collaborateurs: users.filter((u) => u.role === 'collaborateur').map(carte),
        programmes: collection('programmes').all().map((p) => ({ id: p.id, titre: p.titre || p.nom || p.title || `Programme ${p.id}` })),
        modalites: F.MODALITES,
        statuts: F.STATUTS_FORMATION.map((s) => ({ valeur: s, libelle: F.LIBELLES_STATUT[s] })),
        quatreYeux: F.QUATRE_YEUX(),
    });
});

router.get('/', admin, (req, res) => {
    const q = String(req.query.q || '').trim().toLowerCase();
    const statut = String(req.query.statut || '');
    const toutes = formations().all();
    const compteurs = Object.fromEntries(F.STATUTS_FORMATION.map((s) => [s, toutes.filter((f) => f.statut === s).length]));
    const liste = toutes
        .filter((f) => !statut || f.statut === statut)
        .filter((f) => !q || [f.titre, f.code, f.domaine].join(' ').toLowerCase().includes(q))
        .sort((a, b) => String(b.updatedAt || b.createdAt || '').localeCompare(String(a.updatedAt || a.createdAt || '')))
        .map((f) => F.presenter(f, 'admin'));
    res.json({ success: true, formations: liste, total: liste.length, compteurs });
});

router.get('/:id', (req, res) => {
    const f = formations().findById(req.params.id);
    if (!f) return res.status(404).json({ success: false, message: 'Formation introuvable' });
    if (estAdmin(req)) return res.json({ success: true, formation: F.presenter(f, 'admin'), conflits: F.conflits(f) });
    const role = req.user.role;
    const affecte = role === 'formateur' ? (f.formateurIds || []).includes(req.user.id)
        : role === 'collaborateur' ? (f.participantIds || []).includes(req.user.id) : false;
    const visible = (affecte && F.STATUTS_VISIBLES.includes(f.statut))
        || (['formateur', 'collaborateur'].includes(role) && f.statut === 'publiee');
    if (!visible) return res.status(404).json({ success: false, message: 'Formation introuvable' });
    // Hors affectation, on ne montre que la fiche catalogue (sans liste des participants).
    res.json({ success: true, formation: F.presenter(f, affecte ? role : 'collaborateur') });
});

router.post('/', admin, (req, res) => {
    const corps = { ...req.body };
    if (!corps.titre && corps.nom) corps.titre = corps.nom; // compatibilité ancien formulaire
    const { modifs, erreurs } = F.nettoyer(corps, [...F.CHAMPS_CONTENU, ...F.CHAMPS_LOGISTIQUE]);
    if (!modifs.titre) erreurs.push('Le titre est obligatoire');
    const nouvelle = {
        titre: '', code: '', description: '', objectifs: [], publicCible: '', prerequis: '', domaine: '',
        modalite: 'presentiel', dureeHeures: null, programmeId: null, sessions: [], formateurIds: [],
        participantIds: [], capacite: null, observations: '', ...modifs,
    };
    erreurs.push(...F.controlerCoherence(nouvelle));
    if (erreurs.length) return res.status(400).json({ success: false, message: erreurs[0], erreurs });
    if (!nouvelle.code) nouvelle.code = `F-${new Date().getFullYear()}-${String(Date.now()).slice(-5)}`;
    if (formations().findOne((x) => x.code === nouvelle.code)) return res.status(409).json({ success: false, message: 'Ce code de formation existe déjà' });
    const f = formations().insert({
        ...nouvelle, nom: nouvelle.titre, statut: 'brouillon', createdBy: req.user.id,
        historique: [{ statut: 'brouillon', action: 'creation', par: req.user.id, parNom: nomActeur(req), le: new Date().toISOString(), commentaire: '' }],
    });
    journaliser(req, 'formation.creation', { cible: { type: 'formation', id: f.id }, details: { titre: f.titre } });
    res.status(201).json({ success: true, formation: F.presenter(f, 'admin'), conflits: F.conflits(f) });
});

// Champs modifiables selon le statut.
const champsPour = (statut) => {
    if (statut === 'brouillon') return [...F.CHAMPS_CONTENU, ...F.CHAMPS_LOGISTIQUE];
    if (['publiee', 'en_cours'].includes(statut)) return F.CHAMPS_LOGISTIQUE;
    if (['terminee', 'annulee'].includes(statut)) return ['observations'];
    return []; // en_validation : figée pendant la relecture
};

router.put('/:id', admin, (req, res) => {
    const f = formations().findById(req.params.id);
    if (!f) return res.status(404).json({ success: false, message: 'Formation introuvable' });
    const autorises = champsPour(f.statut);
    const corps = { ...req.body };
    if (corps.titre === undefined && corps.nom !== undefined) corps.titre = corps.nom;
    // Un formulaire complet peut renvoyer des champs verrouillés inchangés : seuls
    // les champs verrouillés réellement modifiés sont refusés.
    const tous = [...F.CHAMPS_CONTENU, ...F.CHAMPS_LOGISTIQUE];
    const { modifs: normalise } = F.nettoyer(corps, tous);
    const refuses = Object.keys(normalise).filter((k) => !autorises.includes(k) && !egal(normalise[k], f[k]));
    if (refuses.length) {
        const raison = f.statut === 'en_validation'
            ? 'La formation est en validation : rejetez-la pour la modifier'
            : `Champs non modifiables au statut « ${F.LIBELLES_STATUT[f.statut]} » : ${refuses.join(', ')}`;
        return res.status(409).json({ success: false, message: raison });
    }
    const { modifs, erreurs } = F.nettoyer(corps, autorises);
    const fusion = { ...f, ...modifs };
    erreurs.push(...F.controlerCoherence(fusion));
    if (erreurs.length) return res.status(400).json({ success: false, message: erreurs[0], erreurs });
    if (modifs.code && formations().findOne((x) => x.code === modifs.code && x.id !== f.id)) {
        return res.status(409).json({ success: false, message: 'Ce code de formation existe déjà' });
    }
    if (modifs.titre) modifs.nom = modifs.titre;
    const maj = formations().update(f.id, modifs);

    // Après publication, prévenir les personnes nouvellement affectées.
    if (F.STATUTS_VISIBLES.includes(f.statut) && f.statut !== 'terminee') {
        const nouveaux = [
            ...(modifs.formateurIds || []).filter((id) => !(f.formateurIds || []).includes(id)),
            ...(modifs.participantIds || []).filter((id) => !(f.participantIds || []).includes(id)),
        ];
        if (nouveaux.length) F.notifier(nouveaux, 'Nouvelle formation', `Vous êtes inscrit(e) à la formation « ${maj.titre} ».`);
    }
    journaliser(req, 'formation.modification', { cible: { type: 'formation', id: f.id }, details: { champs: Object.keys(modifs), statut: f.statut } });
    res.json({ success: true, formation: F.presenter(maj, 'admin'), conflits: F.conflits(maj) });
});

router.post('/:id/transition', admin, (req, res) => {
    const f = formations().findById(req.params.id);
    if (!f) return res.status(404).json({ success: false, message: 'Formation introuvable' });
    const action = String(req.body.action || '');
    const t = F.TRANSITIONS[action];
    if (!t) return res.status(400).json({ success: false, message: 'Action inconnue' });
    if (!t.depuis.includes(f.statut)) {
        return res.status(409).json({ success: false, message: `Action impossible au statut « ${F.LIBELLES_STATUT[f.statut] || f.statut} »` });
    }
    const commentaire = String(req.body.commentaire || '').trim().slice(0, 1000);
    if (t.commentaireObligatoire && !commentaire) return res.status(400).json({ success: false, message: 'Un commentaire est obligatoire pour cette action' });
    if (['soumettre', 'valider'].includes(action)) {
        const manques = F.manquesPourPublication(f);
        if (manques.length) return res.status(400).json({ success: false, message: `Fiche incomplète : ${manques.join(', ')}`, manques });
    }
    if (action === 'valider' && F.QUATRE_YEUX()) {
        const soumission = [...(f.historique || [])].reverse().find((h) => h.action === 'soumettre');
        if (soumission && soumission.par === req.user.id) {
            return res.status(403).json({ success: false, message: 'Validation à quatre yeux : un autre administrateur doit valider cette formation' });
        }
    }
    const entree = { statut: t.vers, action, par: req.user.id, parNom: nomActeur(req), le: new Date().toISOString(), commentaire };
    const maj = formations().update(f.id, (x) => ({ statut: t.vers, historique: [...(x.historique || []), entree] }));

    const concernes = [...(f.formateurIds || []), ...(f.participantIds || [])];
    if (action === 'valider') F.notifier(concernes, 'Nouvelle formation', `La formation « ${f.titre} » est publiée et vous y êtes inscrit(e).`);
    if (action === 'annuler' && F.STATUTS_VISIBLES.includes(f.statut)) F.notifier(concernes, 'Formation annulée', `La formation « ${f.titre} » est annulée. Motif : ${commentaire}`);
    if (action === 'retirer') F.notifier(concernes, 'Formation retirée', `La formation « ${f.titre} » a été retirée du catalogue.`);

    journaliser(req, `formation.${action}`, { cible: { type: 'formation', id: f.id }, details: { de: f.statut, vers: t.vers } });
    res.json({ success: true, formation: F.presenter(maj, 'admin') });
});

router.delete('/:id', admin, (req, res) => {
    const f = formations().findById(req.params.id);
    if (!f) return res.status(404).json({ success: false, message: 'Formation introuvable' });
    if (f.statut !== 'brouillon') {
        return res.status(409).json({ success: false, message: 'Seul un brouillon peut être supprimé ; annulez la formation pour la retirer' });
    }
    formations().remove(f.id);
    journaliser(req, 'formation.suppression', { cible: { type: 'formation', id: f.id }, details: { titre: f.titre } });
    res.json({ success: true });
});

module.exports = router;
