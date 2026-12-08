// backend/store/migrate.js — exécute une seule fois chaque script de migration
// des données JSON (backend/store/migrations/NNN_nom.js), dans l'ordre.
// Les migrations complètent les données existantes ; elles ne les suppriment pas.
const fs = require('fs');
const path = require('path');
const { collection } = require('./index');

const DIR = path.join(__dirname, 'migrations');

function executerMigrations() {
    const journal = collection('_migrations');
    const faites = new Set(journal.all().map((m) => m.nom));
    const fichiers = fs.readdirSync(DIR).filter((f) => /^\d{3}_.+\.js$/.test(f)).sort();
    for (const f of fichiers) {
        if (faites.has(f)) continue;
        const migration = require(path.join(DIR, f));
        console.log(`⇢ Migration ${f} …`);
        const resultat = migration.up() || {};
        journal.insert({ nom: f, executeeLe: new Date().toISOString(), resultat });
        console.log(`✅ Migration ${f} appliquée`, resultat);
    }
}

module.exports = { executerMigrations };
