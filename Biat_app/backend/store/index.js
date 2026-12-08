// backend/store/index.js
// -----------------------------------------------------------------------------
// Couche d'accès aux données JSON (choix validé : stockage en fichiers JSON).
// Toute nouvelle fonctionnalité lit et écrit ses données par ce module, jamais
// directement avec fs. Une migration future vers une base de données ne
// touchera que ce fichier.
//
// - Une collection = un fichier backend/data/<nom>.json contenant un tableau.
// - Écriture atomique (fichier .tmp puis renommage) et copie .bak avant écriture.
// - Lecture tolérante : un fichier corrompu est restauré depuis son .bak.
// -----------------------------------------------------------------------------
const fs = require('fs');
const path = require('path');

const DATA_DIR = process.env.DATA_DIR
    ? path.resolve(process.env.DATA_DIR)
    : path.join(__dirname, '..', 'data');

if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });

const fichier = (nom) => {
    if (!/^[a-z0-9_-]+$/i.test(nom)) throw new Error(`Nom de collection invalide : ${nom}`);
    return path.join(DATA_DIR, `${nom}.json`);
};

const lireFichier = (p) => {
    const brut = fs.readFileSync(p, 'utf8');
    return brut && brut.trim() ? JSON.parse(brut) : [];
};

function lire(nom) {
    const p = fichier(nom);
    if (!fs.existsSync(p)) return [];
    try {
        return lireFichier(p);
    } catch (e) {
        console.error(`❌ Collection ${nom} illisible : ${e.message}`);
        const bak = p + '.bak';
        if (fs.existsSync(bak)) {
            const recupere = lireFichier(bak);
            fs.writeFileSync(p, JSON.stringify(recupere, null, 2));
            console.warn(`↩ Collection ${nom} restaurée depuis la sauvegarde (${recupere.length} entrées)`);
            return recupere;
        }
        throw new Error(`Collection ${nom} corrompue et sans sauvegarde`);
    }
}

function ecrire(nom, donnees) {
    const p = fichier(nom);
    const tmp = p + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(donnees, null, 2));
    if (fs.existsSync(p)) {
        try { fs.copyFileSync(p, p + '.bak'); } catch (e) { /* sauvegarde best-effort */ }
    }
    fs.renameSync(tmp, p);
}

let dernierId = 0;
// Identifiant numérique croissant, compatible avec les id existants (Date.now()).
function nouvelId() {
    const t = Date.now();
    dernierId = t > dernierId ? t : dernierId + 1;
    return dernierId;
}

function collection(nom) {
    return {
        nom,
        all: () => lire(nom),
        find: (pred) => lire(nom).filter(pred),
        findOne: (pred) => lire(nom).find(pred) || null,
        findById: (id) => lire(nom).find((x) => String(x.id) === String(id)) || null,
        insert(doc) {
            const liste = lire(nom);
            const maintenant = new Date().toISOString();
            const nouveau = { id: nouvelId(), createdAt: maintenant, updatedAt: maintenant, ...doc };
            liste.push(nouveau);
            ecrire(nom, liste);
            return nouveau;
        },
        update(id, modifs) {
            const liste = lire(nom);
            const i = liste.findIndex((x) => String(x.id) === String(id));
            if (i === -1) return null;
            const champs = typeof modifs === 'function' ? modifs(liste[i]) : modifs;
            liste[i] = { ...liste[i], ...champs, id: liste[i].id, updatedAt: new Date().toISOString() };
            ecrire(nom, liste);
            return liste[i];
        },
        remove(id) {
            const liste = lire(nom);
            const reste = liste.filter((x) => String(x.id) !== String(id));
            if (reste.length === liste.length) return false;
            ecrire(nom, reste);
            return true;
        },
        replaceAll: (liste) => ecrire(nom, liste),
    };
}

// Supprime le fichier d'une collection et sa sauvegarde (collections par document).
function supprimerCollection(nom) {
    const p = fichier(nom);
    for (const f of [p, p + '.bak']) {
        try { fs.unlinkSync(f); } catch (e) { if (e.code !== 'ENOENT') throw e; }
    }
}

module.exports = { collection, supprimerCollection, DATA_DIR, nouvelId };
