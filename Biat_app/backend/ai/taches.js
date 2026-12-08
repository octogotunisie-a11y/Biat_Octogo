// backend/ai/taches.js — fonctionnalités IA de la plateforme. Chacune peut avoir
// son propre modèle (et un modèle de secours) dans les Paramètres IA ; sinon le
// modèle par défaut est utilisé. Ajouter une fonctionnalité = ajouter une ligne.
const TACHES = [
    { code: 'programme', libelle: 'Génération des programmes', module: 5 },
    { code: 'contenu', libelle: 'Génération des contenus pédagogiques', module: 5 },
    { code: 'analyse_document', libelle: 'Analyse documentaire', module: 4 },
    { code: 'knowledge_bank', libelle: 'Questions à la Knowledge Bank', module: 4 },
    { code: 'assistant_collaborateur', libelle: 'Assistant pédagogique collaborateur', module: 6 },
    { code: 'assistant_formateur', libelle: 'Assistant formateur', module: 7 },
    { code: 'evaluation', libelle: 'Génération des évaluations', module: 8 },
    { code: 'analyse_resultats', libelle: 'Analyse des résultats', module: 8 },
    { code: 'recommandation', libelle: 'Recommandations de parcours', module: 6 },
];

// Les embeddings (recherche sémantique) utilisent un modèle d'un autre type.
const TACHE_EMBEDDINGS = { code: 'embeddings', libelle: 'Recherche sémantique (embeddings)', module: 4 };

const CODES = new Set([...TACHES.map((t) => t.code), TACHE_EMBEDDINGS.code, 'essai']);

module.exports = { TACHES, TACHE_EMBEDDINGS, estTache: (c) => CODES.has(c) };
