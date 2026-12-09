// backend/ai/modules.js — OCTOGO AI ENGINE : les six modules de la plateforme.
// Chaque module regroupe des fonctionnalités (tâches) du moteur central
// (ai/service.js). L'état d'un module est calculé, jamais déclaré :
//   - « non_activee » : l'interrupteur IA_ACTIVEE est coupé (phase 1) ;
//   - « a_configurer » : IA activée mais aucun modèle affecté à ses tâches ;
//   - « operationnel » : au moins une de ses tâches a un modèle.
// Ce qui fonctionne sans IA (recherche par mots-clés, saisie manuelle des
// évaluations, statistiques calculées…) est listé dans « sansIA ».
const ai = require('./service');

const MODULES = [
    {
        code: 'generation', nom: 'AI Generation', libelle: 'Programmes et supports pédagogiques',
        taches: ['programme', 'contenu'],
        sansIA: 'Saisie et validation manuelles des programmes et des formations.',
    },
    {
        code: 'knowledge', nom: 'AI Knowledge', libelle: 'Analyse et capitalisation des connaissances',
        taches: ['knowledge_bank', 'analyse_document', 'embeddings'],
        sansIA: 'Knowledge Bank : dépôt, validation, versions, droits et recherche par mots-clés.',
    },
    {
        code: 'evaluation', nom: 'AI Evaluation', libelle: 'Tests et compétences',
        taches: ['evaluation', 'analyse_resultats'],
        sansIA: 'Évaluations et QCM créés par les formateurs, résultats et compétences saisis.',
    },
    {
        code: 'analytics', nom: 'AI Analytics', libelle: 'Analyse et reporting',
        taches: ['analyse_resultats', 'analyse_besoins', 'assistant_admin'],
        sansIA: 'Tableaux de bord et indicateurs calculés sur les données réelles.',
    },
    {
        code: 'assistant', nom: 'AI Assistant', libelle: 'Questions et explications',
        taches: ['assistant_collaborateur', 'assistant_formateur'],
        sansIA: 'Recherche dans les documents autorisés de la Knowledge Bank.',
    },
    {
        code: 'learning', nom: 'AI Learning', libelle: 'Parcours personnalisés',
        taches: ['recommandation'],
        sansIA: 'Parcours construits à partir des formations affectées.',
    },
];

function etatModules() {
    const active = ai.iaActivee();
    return MODULES.map((m) => {
        const pret = active && m.taches.some((t) => ai.estConfiguree(t));
        return { ...m, etat: !active ? 'non_activee' : pret ? 'operationnel' : 'a_configurer' };
    });
}

module.exports = { MODULES, etatModules };
