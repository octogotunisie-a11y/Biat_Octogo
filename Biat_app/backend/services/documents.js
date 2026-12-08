// backend/services/documents.js
// -----------------------------------------------------------------------------
// Stockage centralisé des documents (« Mes documents » des trois espaces).
//
// Données (fichiers JSON, comme le reste de la plateforme) :
//   fichiers             fiche de chaque document (versions, partages, liens)
//   dossiers             dossiers personnels
//   fichiers_historique  qui a ajouté, modifié, partagé, téléchargé quoi et quand
// Contenu : <STORAGE_DIR>/documents/<identifiant aléatoire>, jamais servi en
// statique ; chaque téléchargement passe par un contrôle de droits.
//
// Un document n'est jamais effacé physiquement tant qu'il est référencé
// ailleurs (formation, quiz, activité, Knowledge Bank). La suppression le met
// d'abord à la corbeille ; la purge définitive est réservée à l'administrateur.
// -----------------------------------------------------------------------------
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { collection } = require('../store');
const P = require('./pedagogie');

const STORAGE_DIR = process.env.STORAGE_DIR ? path.resolve(process.env.STORAGE_DIR) : path.join(__dirname, '..', 'storage');
const DOCS_DIR = path.join(STORAGE_DIR, 'documents');
const LEGACY_DIR = path.join(__dirname, '..', 'uploads', 'documents');
fs.mkdirSync(DOCS_DIR, { recursive: true });

const fichiers = () => collection('fichiers');
const dossiers = () => collection('dossiers');
const historique = () => collection('fichiers_historique');
const users = () => collection('users');
const groupes = () => collection('groupes');
const formations = () => collection('formations');

// Formats acceptés, avec la signature binaire attendue (contrôle du contenu,
// pas seulement de l'extension).
const FORMATS = {
    pdf: { mime: 'application/pdf', libelle: 'PDF', signature: [Buffer.from('%PDF')], apercu: true },
    doc: { mime: 'application/msword', libelle: 'Word', signature: [Buffer.from([0xd0, 0xcf, 0x11, 0xe0])] },
    docx: { mime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', libelle: 'Word', signature: [Buffer.from('PK')] },
    xls: { mime: 'application/vnd.ms-excel', libelle: 'Excel', signature: [Buffer.from([0xd0, 0xcf, 0x11, 0xe0])] },
    xlsx: { mime: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', libelle: 'Excel', signature: [Buffer.from('PK')] },
    ppt: { mime: 'application/vnd.ms-powerpoint', libelle: 'PowerPoint', signature: [Buffer.from([0xd0, 0xcf, 0x11, 0xe0])] },
    pptx: { mime: 'application/vnd.openxmlformats-officedocument.presentationml.presentation', libelle: 'PowerPoint', signature: [Buffer.from('PK')] },
    png: { mime: 'image/png', libelle: 'Image', signature: [Buffer.from([0x89, 0x50, 0x4e, 0x47])], apercu: true },
    jpg: { mime: 'image/jpeg', libelle: 'Image', signature: [Buffer.from([0xff, 0xd8, 0xff])], apercu: true },
    jpeg: { mime: 'image/jpeg', libelle: 'Image', signature: [Buffer.from([0xff, 0xd8, 0xff])], apercu: true },
};
const CATEGORIES = ['Support de formation', 'Programme', 'Exercice', 'Évaluation', 'Procédure', 'Réglementation', 'Modèle', 'Administratif', 'Autre'];
const MODULES_LIEN = ['formation', 'quiz', 'activite', 'kb', 'groupe'];
const TYPES_PARTAGE = ['utilisateur', 'role', 'formation', 'groupe'];
const ACTIONS = {
    ajout: 'Ajout', modification: 'Modification', renommage: 'Renommage', deplacement: 'Déplacement', partage: 'Partage',
    telechargement: 'Téléchargement', nouvelle_version: 'Nouvelle version', corbeille: 'Mise à la corbeille',
    restauration: 'Restauration', liaison: 'Liaison', deliaison: 'Retrait d\'un lien', global: 'Visibilité globale', purge: 'Suppression définitive',
};

const texte = (v, max = 200) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const nomCompte = (u) => (u ? `${u.prenom || ''} ${u.nom || ''}`.trim() || u.email : 'Compte supprimé');
const memeId = (a, b) => String(a) === String(b);
const nomPropre = (n) => path.basename(String(n || '')).replace(/[\u0000-\u001f<>:"/\\|?*]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 180);

function extensionDe(nom) { return (path.extname(String(nom || '')).slice(1) || '').toLowerCase(); }

function controlerContenu(buffer, ext) {
    const f = FORMATS[ext];
    if (!f) return `Format non accepté. Formats autorisés : ${Object.keys(FORMATS).map((x) => x.toUpperCase()).join(', ')}.`;
    if (!buffer || !buffer.length) return 'Le fichier est vide.';
    if (!f.signature.some((s) => buffer.subarray(0, s.length).equals(s))) return `Le contenu du fichier ne correspond pas à un fichier ${ext.toUpperCase()}.`;
    return null;
}

function enregistrerContenu(buffer) {
    const stockageId = crypto.randomUUID();
    fs.writeFileSync(path.join(DOCS_DIR, stockageId), buffer, { mode: 0o600 });
    return stockageId;
}

// Chemin du contenu d'une version (les anciens dépôts restent à leur place).
function cheminContenu(version) {
    if (!version) return null;
    if (String(version.stockageId).startsWith('legacy:')) return path.join(LEGACY_DIR, path.basename(version.stockageId.slice(7)));
    return path.join(DOCS_DIR, path.basename(String(version.stockageId)));
}

const versionCourante = (f) => (f.versions || []).find((v) => v.numero === f.versionCourante) || (f.versions || [])[(f.versions || []).length - 1] || null;

// ── Appartenances ────────────────────────────────────────────────────────────
function contexte(user) {
    const fs_ = formations().all();
    const mesFormations = new Set(fs_.filter((f) => (f.participantIds || []).map(Number).includes(Number(user.id))
        || (f.formateurIds || []).map(Number).includes(Number(user.id))).map((f) => String(f.id)));
    const mesGroupes = new Set(groupes().all().filter((g) => (g.collaborateurIds || []).map(Number).includes(Number(user.id))
        || Number(g.formateurId) === Number(user.id)
        || (g.formationId && mesFormations.has(String(g.formationId)) && user.role === 'formateur')).map((g) => String(g.id)));
    const mesQuiz = new Set(collection('quiz_affectations').find((a) => memeId(a.utilisateurId, user.id)).map((a) => String(a.quizId)));
    return { mesFormations, mesGroupes, mesQuiz };
}

// Lecture : propriétaire, admin, partage explicite, document global approuvé,
// ou support d'une formation / d'un quiz auquel l'utilisateur a accès.
function peutLire(f, user, ctx = null) {
    if (!f) return false;
    if (user.role === 'admin' || memeId(f.proprietaireId, user.id)) return true;
    if (f.statut !== 'actif') return false;
    if (f.global === 'approuve') return true;
    const c = ctx || contexte(user);
    for (const p of f.partages || []) {
        if (p.type === 'utilisateur' && memeId(p.id, user.id)) return true;
        if (p.type === 'role' && p.id === user.role) return true;
        if (p.type === 'formation' && c.mesFormations.has(String(p.id))) return true;
        if (p.type === 'groupe' && c.mesGroupes.has(String(p.id))) return true;
    }
    for (const l of f.liens || []) {
        if (l.module === 'formation' && c.mesFormations.has(String(l.id))) return true;
        if (l.module === 'groupe' && c.mesGroupes.has(String(l.id))) return true;
        if (l.module === 'quiz' && c.mesQuiz.has(String(l.id))) return true;
    }
    const quizLies = collection('quiz').find((q) => (q.documentIds || []).map(String).includes(String(f.id)) || (f.liens || []).some((l) => l.module === 'quiz' && memeId(l.id, q.id)));
    if (quizLies.some((q) => c.mesQuiz.has(String(q.id)))) return true;
    // Le formateur qui gère un quiz lit les documents qui y sont joints.
    if (user.role === 'formateur' && quizLies.some((q) => require('./quiz').peutGerer(q, user))) return true;
    return false;
}
const peutModifier = (f, user) => !!f && (user.role === 'admin' || memeId(f.proprietaireId, user.id));

// Références qui empêchent la suppression physique.
function references(f) {
    const refs = [];
    for (const l of f.liens || []) refs.push({ module: l.module, id: l.id, libelle: libelleLien(l) });
    for (const q of collection('quiz').find((x) => x.statut !== 'supprime' && (x.documentIds || []).map(String).includes(String(f.id)))) {
        if (!refs.some((r) => r.module === 'quiz' && memeId(r.id, q.id))) refs.push({ module: 'quiz', id: q.id, libelle: `Quiz « ${q.titre} »` });
    }
    for (const a of collection('activites').find((x) => (x.documentIds || []).map(String).includes(String(f.id)))) {
        if (!refs.some((r) => r.module === 'activite' && memeId(r.id, a.id))) refs.push({ module: 'activite', id: a.id, libelle: `Activité « ${a.titre} »` });
    }
    for (const k of collection('kb_documents').find((x) => x.source && memeId(x.source.fichierId, f.id) && x.statut !== 'rejete')) {
        if (!refs.some((r) => r.module === 'kb' && memeId(r.id, k.id))) refs.push({ module: 'kb', id: k.id, libelle: `Knowledge Bank « ${k.titre} »` });
    }
    return refs;
}

function libelleLien(l) {
    if (l.module === 'formation') { const f = formations().findById(l.id); return f ? `Formation « ${f.titre} »` : 'Formation supprimée'; }
    if (l.module === 'groupe') { const g = groupes().findById(l.id); return g ? `Groupe « ${g.nom} »` : 'Groupe supprimé'; }
    if (l.module === 'quiz') { const q = collection('quiz').findById(l.id); return q ? `Quiz « ${q.titre} »` : 'Quiz supprimé'; }
    if (l.module === 'activite') { const a = collection('activites').findById(l.id); return a ? `Activité « ${a.titre} »` : 'Activité supprimée'; }
    if (l.module === 'kb') { const k = collection('kb_documents').findById(l.id); return k ? `Knowledge Bank « ${k.titre} »` : 'Document KB supprimé'; }
    return l.module;
}

function libellePartage(p) {
    if (p.type === 'utilisateur') return nomCompte(users().findById(p.id));
    if (p.type === 'role') return { collaborateur: 'Tous les collaborateurs', formateur: 'Tous les formateurs', admin: 'Administrateurs' }[p.id] || p.id;
    if (p.type === 'formation') { const f = formations().findById(p.id); return f ? `Formation « ${f.titre} »` : 'Formation supprimée'; }
    if (p.type === 'groupe') { const g = groupes().findById(p.id); return g ? `Groupe « ${g.nom} »` : 'Groupe supprimé'; }
    return p.type;
}

function tracer(fichierId, action, user, details = {}) {
    historique().insert({ fichierId: String(fichierId), action, parId: user ? user.id : null, par: user ? nomCompte(users().findById(user.id)) : 'Système', date: new Date().toISOString(), details });
}

function presenter(f, user, { detail = false } = {}) {
    const v = versionCourante(f) || {};
    const prop = users().findById(f.proprietaireId);
    const espace = memeId(f.proprietaireId, user.id) ? 'personnel' : 'partage';
    const sortie = {
        id: f.id, nom: f.nom, extension: f.extension, type: (FORMATS[f.extension] || {}).libelle || f.extension.toUpperCase(),
        mime: (FORMATS[f.extension] || {}).mime || 'application/octet-stream', taille: v.taille || 0,
        categorie: f.categorie || 'Autre', description: f.description || '', tags: f.tags || [],
        dossierId: f.dossierId || null, espace, statut: f.statut, global: f.global || 'non',
        proprietaireId: f.proprietaireId, proprietaire: nomCompte(prop),
        versionCourante: f.versionCourante, nbVersions: (f.versions || []).length,
        partages: (f.partages || []).map((p) => ({ ...p, libelle: libellePartage(p) })),
        liens: (f.liens || []).map((l) => ({ ...l, libelle: libelleLien(l) })),
        apercu: !!(FORMATS[f.extension] || {}).apercu,
        creeLe: f.createdAt, modifieLe: f.updatedAt, supprimeLe: f.supprimeLe || null,
        droits: { modifier: peutModifier(f, user), supprimer: peutModifier(f, user) },
    };
    if (detail) {
        sortie.versions = (f.versions || []).map((x) => ({ numero: x.numero, nom: x.nom, taille: x.taille, date: x.date, par: nomCompte(users().findById(x.parId)), courante: x.numero === f.versionCourante }))
            .sort((a, b) => b.numero - a.numero);
        sortie.references = references(f);
        sortie.historique = historique().find((h) => memeId(h.fichierId, f.id))
            .sort((a, b) => String(b.date).localeCompare(String(a.date))).slice(0, 100)
            .map((h) => ({ ...h, libelle: ACTIONS[h.action] || h.action }));
    }
    return sortie;
}

// Partages autorisés pour l'utilisateur (un formateur ne partage qu'avec ses
// formations, ses groupes et ses participants).
function nettoyerPartages(liste, user) {
    const sortie = [];
    const per = user.role === 'admin' ? null : P.formationsDe(user).map((f) => String(f.id));
    const ctx = contexte(user);
    for (const p of Array.isArray(liste) ? liste : []) {
        if (!p || !TYPES_PARTAGE.includes(p.type)) continue;
        if (p.type === 'role') {
            if (!['collaborateur', 'formateur'].includes(p.id)) continue;
            if (user.role !== 'admin') return { erreur: 'Seul un administrateur peut partager avec tout un rôle.' };
        } else if (p.type === 'utilisateur') {
            const u = users().findById(p.id);
            if (!u || (u.status || 'actif') !== 'actif') return { erreur: 'Destinataire du partage introuvable ou inactif.' };
            if (user.role === 'collaborateur' && u.role === 'collaborateur') return { erreur: 'Un collaborateur partage ses documents avec ses formateurs.' };
            if (user.role === 'formateur' && u.role === 'collaborateur') {
                const ok = formations().all().some((f) => per.includes(String(f.id)) && (f.participantIds || []).map(Number).includes(Number(u.id)));
                if (!ok) return { erreur: 'Vous ne pouvez partager qu\'avec vos participants.' };
            }
        } else if (p.type === 'formation') {
            if (!formations().findById(p.id)) return { erreur: 'Formation introuvable.' };
            if (user.role !== 'admin' && !(user.role === 'formateur' && per.includes(String(p.id)))) return { erreur: 'Vous n\'animez pas cette formation.' };
        } else if (p.type === 'groupe') {
            if (!groupes().findById(p.id)) return { erreur: 'Groupe introuvable.' };
            if (user.role !== 'admin' && !(user.role === 'formateur' && ctx.mesGroupes.has(String(p.id)))) return { erreur: 'Vous ne suivez pas ce groupe.' };
        }
        const id = p.type === 'role' ? p.id : Number(p.id);
        if (!sortie.some((x) => x.type === p.type && memeId(x.id, id))) sortie.push({ type: p.type, id });
    }
    return { partages: sortie.slice(0, 100) };
}

// Destinataires concernés par un partage (pour les notifications).
function destinatairesDe(partages) {
    const ids = new Set();
    for (const p of partages) {
        if (p.type === 'utilisateur') ids.add(Number(p.id));
        if (p.type === 'formation') { const f = formations().findById(p.id); (f ? f.participantIds || [] : []).forEach((x) => ids.add(Number(x))); }
        if (p.type === 'groupe') { const g = groupes().findById(p.id); (g ? g.collaborateurIds || [] : []).forEach((x) => ids.add(Number(x))); }
    }
    return [...ids];
}

function lireContenu(f, numero = null) {
    const v = numero ? (f.versions || []).find((x) => Number(x.numero) === Number(numero)) : versionCourante(f);
    const chemin = cheminContenu(v);
    if (!chemin || !fs.existsSync(chemin)) return null;
    return { chemin, version: v, buffer: () => fs.readFileSync(chemin) };
}

function purger(f) {
    for (const v of f.versions || []) {
        if (String(v.stockageId).startsWith('legacy:')) continue; // l'ancien module garde ses fichiers
        try { fs.unlinkSync(cheminContenu(v)); } catch { /* déjà absent */ }
    }
    fichiers().remove(f.id);
}

module.exports = {
    FORMATS, CATEGORIES, MODULES_LIEN, TYPES_PARTAGE, ACTIONS, DOCS_DIR, LEGACY_DIR,
    fichiers, dossiers, historique, texte, nomPropre, extensionDe, controlerContenu, enregistrerContenu,
    cheminContenu, versionCourante, contexte, peutLire, peutModifier, references, tracer, presenter,
    nettoyerPartages, destinatairesDe, lireContenu, purger, nomCompte, memeId, libelleLien,
};
