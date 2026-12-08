// backend/scripts/create-admin.js — création sécurisée d'un compte administrateur.
// Usage : npm run create-admin
// Le mot de passe est saisi au clavier (ou lu dans ADMIN_PASSWORD pour un
// déploiement automatisé) ; il n'est jamais affiché ni journalisé en clair.
const readline = require('readline');
const C = require('../services/comptes');
const { journaliser } = require('../security/audit');
const { executerMigrations } = require('../store/migrate');

const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
const question = (q) => new Promise((r) => rl.question(q, r));

function questionMasquee(q) {
    return new Promise((resolve) => {
        const ecrire = rl._writeToOutput;
        rl._writeToOutput = (s) => { if (s.includes(q)) ecrire.call(rl, s); else ecrire.call(rl, '*'); };
        rl.question(q, (rep) => { rl._writeToOutput = ecrire; process.stdout.write('\n'); resolve(rep); });
    });
}

(async () => {
    try {
        executerMigrations();
        const prenom = process.env.ADMIN_PRENOM || await question('Prénom : ');
        const nom = process.env.ADMIN_NOM || await question('Nom : ');
        const email = process.env.ADMIN_EMAIL || await question('E-mail : ');
        const password = process.env.ADMIN_PASSWORD || await questionMasquee('Mot de passe (10 caractères min., majuscule, minuscule, chiffre) : ');
        const b = { prenom, nom, email, password };
        const erreurs = C.validerSaisie('admin', b);
        if (erreurs.length) throw new Error(erreurs.join(' '));
        if (C.emailExiste(C.normaliserEmail(email))) throw new Error('Un compte existe déjà avec cette adresse e-mail.');
        const user = C.creerCompte('admin', b, 'actif');
        journaliser(null, 'compte.admin_initialise', { acteur: { id: null, role: 'script' }, cible: user.id });
        console.log(`✅ Administrateur créé : ${user.email}`);
        process.exitCode = 0;
    } catch (e) {
        console.error(`❌ ${e.message}`);
        process.exitCode = 1;
    } finally {
        rl.close();
    }
})();
