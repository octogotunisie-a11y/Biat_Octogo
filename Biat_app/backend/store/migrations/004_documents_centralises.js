// Migration 004 — documents centralisés.
// Les documents déposés avec l'ancien module (/api/documents, documents.json,
// fichiers dans uploads/documents) sont repris dans la collection « fichiers »
// par simple référence : rien n'est déplacé, copié ni supprimé, et l'ancien
// module continue de fonctionner. Une fiche déjà reprise n'est pas recréée.
const path = require('path');
const { collection } = require('../index');

const EXT = ['pdf', 'doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx', 'png', 'jpg', 'jpeg'];

module.exports.up = () => {
    const anciens = collection('documents').all();
    const fichiers = collection('fichiers');
    const deja = new Set(fichiers.all().filter((f) => f.ancienId).map((f) => String(f.ancienId)));
    let repris = 0;
    for (const d of anciens) {
        if (!d || deja.has(String(d.id)) || !d.fileName) continue;
        const ext = String(path.extname(d.fileName).slice(1) || d.type || '').toLowerCase();
        if (!EXT.includes(ext)) continue; // .txt / .csv : restent dans l'ancien module
        const nom = String(d.nom || d.nomOriginal || d.fileName);
        fichiers.insert({
            ancienId: d.id, nom, extension: ext, categorie: 'Autre', description: '', tags: [],
            proprietaireId: d.userId || null, dossierId: null, statut: 'actif', global: 'non', partages: [], liens: [],
            versionCourante: 1,
            versions: [{ numero: 1, nom, taille: d.taille || 0, stockageId: `legacy:${path.basename(d.fileName)}`, date: d.createdAt || new Date().toISOString(), parId: d.userId || null }],
            createdAt: d.createdAt || new Date().toISOString(),
        });
        repris += 1;
    }
    return { repris };
};
