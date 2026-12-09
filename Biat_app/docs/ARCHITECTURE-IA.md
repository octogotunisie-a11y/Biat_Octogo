# Architecture d'intégration de l'IA — BIAT Formation

Document destiné au développeur chargé de brancher les services d'intelligence
artificielle. État au 9 décembre 2026 : **aucun modèle n'est connecté**
(`IA_ACTIVEE=false`). Aucune réponse, aucun programme et aucun résultat n'est
généré ni simulé. Toute intégration réelle reste soumise à la validation de la DSI
de la BIAT (compte rendu de séance du 25/11/2026 : « aucun déploiement, aucune
donnée réelle et aucune interconnexion avant validation de la DSI »).

## 1. Ce qui existe déjà (ne pas refaire)

| Couche | Fichier | Rôle |
|---|---|---|
| Interrupteur | `backend/config.js` (`IA_ACTIVEE`) | Coupe tout appel. Tant qu'il vaut `false`, `ai/service.js` lève `IA_NON_ACTIVEE` (HTTP 503). |
| Moteur central | `backend/ai/service.js` | **Point d'entrée unique** : `executer({ tache, system, messages, maxTokens, json, user })` et `embeddings({ textes, user })`. Choisit le modèle de la tâche, applique les quotas, journalise la consommation, bascule sur le modèle de secours. |
| Fournisseurs | `backend/ai/providers/` | `anthropic.js`, `openaiCompatible.js` (OpenAI, Azure, Mistral, vLLM, Ollama…), `gemini.js`. Ajouter un fournisseur = un fichier + une ligne dans `index.js`. |
| Tâches | `backend/ai/taches.js` | Liste des fonctionnalités IA ; chacune peut recevoir son modèle dans Paramètres IA. |
| Modules | `backend/ai/modules.js` | Regroupe les tâches en six modules ; l'état affiché (« non activée », « à configurer », « opérationnel ») est calculé. |
| Clés API | `backend/ai/cles.js` | Chiffrement AES-256-GCM des clés (`AI_KEYS_MASTER_KEY`), jamais renvoyées au navigateur. |
| Consommation | `backend/ai/consommation.js` | Jetons, coûts, plafonds et alertes (exigence du compte rendu : « coûts d'IA imprévisibles → mesure, plafonds, alertes »). |
| Administration | `backend/Routes/adminIARoutes.js` → `/api/admin/ai/*` ; écran `frontend/src/pages/admin/AdminParametresIA.jsx` | Fournisseurs, modèles, affectation par tâche, quotas, essai. Lecture seule tant que l'IA est désactivée. |
| État pour tous | `GET /api/ai/etat` ; composant `frontend/src/components/ia/EtatIA.jsx` | Bandeau « IA non activée — intégration prévue » affiché sur chaque écran IA. |

## 2. Tâches IA et points de branchement

| Fonctionnalité demandée | Code de tâche | Backend déjà prêt | Écran frontend | À faire |
|---|---|---|---|---|
| Assistant pédagogique collaborateur | `assistant_collaborateur` | — | `pages/ia/ModulesIA.jsx` → `AssistantIA role="collaborateur"` (`/collaborateur/assistant`) | Créer `POST /api/ia/assistant` (voir §4) ; brancher le formulaire désactivé de l'écran. |
| Assistant pédagogique formateur | `assistant_formateur` | — | `AssistantIA role="formateur"` (`/formateur/assistant`) | Même route, contexte = formations du formateur. |
| Assistant administratif | `assistant_admin` (ajouté) | — | aucun écran | Créer l'écran (`/admin/octogo-ai/assistant`) et la route ; périmètre = données agrégées, jamais de mots de passe ni de journal brut. |
| Génération de programmes | `programme` | `backend/generation/service.js` (appel `ai.executer`), `Routes/generationIARoutes.js` → `/api/generation-ia` (versions, validation, création du programme) | `pages/admin/AdminGenerationIA.jsx` (`/admin/octogo-ai/programmes`) | Rédiger les prompts système, valider le schéma JSON de sortie, tests sur jeux fictifs. Le circuit de validation humaine existe déjà. |
| Génération de supports | `contenu` | idem | `/admin/octogo-ai/supports` | idem. |
| Analyse des documents | `analyse_document` | `backend/kb/extraction.js` (texte PDF, DOCX, TXT) | Knowledge Bank admin | Résumé, mots-clés, compétences visées à la validation d'un document. |
| Knowledge Bank intelligente / recherche assistée | `knowledge_bank`, `embeddings` | `backend/kb/service.js` (appels `ai.embeddings` et `ai.executer`), `kb/recherche.js` (mots-clés), `POST /api/kb/question`, `POST /api/kb/documents/:id/embeddings` | `components/kb/KnowledgeBank.jsx` (mode « Poser une question (IA) », désactivé si IA coupée) | Choisir le modèle d'embeddings, calculer les vecteurs, citer les sources dans chaque réponse. |
| Analyse des résultats des quiz | `analyse_resultats` | Données : `services/quiz.js` (`/api/quiz/:id/resultats`) | `pages/quiz/ResultatsQuiz.jsx`, `/admin/octogo-ai/analyse` | Synthèse par question (taux d'échec, erreurs fréquentes) à partir des agrégats, pas des copies nominatives. |
| Génération d'évaluations | `evaluation` | — | `/admin/octogo-ai/evaluation` ; création de quiz `pages/quiz/GestionQuiz.jsx` | Proposer des questions en **brouillon** ; un formateur ou l'admin valide avant tout envoi. |
| Recommandations pédagogiques | `recommandation` | Données : `/api/pedagogie/mes-evaluations`, compétences | `AssistantApprentissage` (`/collaborateur/parcours-ia`) | Recommandations à partir des écarts de compétences ; toujours validables par le formateur. |
| Analyse des besoins de formation | `analyse_besoins` (ajouté) | Données : référentiel de compétences, résultats, budget (`/api/pedagogie/*`) | `/admin/analytics` | Écran et route à créer ; lecture des huit dimensions du compte rendu (pertinence, cohérence, évaluabilité). |

## 3. Flux de données (cible)

```
Navigateur (écran IA)
  → POST /api/ia/<fonction>        (authenticate + requireRole)
    → contrôle d'accès métier       (mêmes règles que les routes non IA :
                                     formations du formateur, documents visibles…)
    → collecte du contexte autorisé (kb/recherche.js, services/*)
    → ai/service.executer({ tache, system, messages, user })
        → quota / plafond (ai/consommation.js)
        → fournisseur (ai/providers/*)
    → réponse + sources citées + mention « générée par IA, à valider »
    → journaliser(req, 'ia.<fonction>', { tache, sources })   (security/audit.js)
```

Règle à conserver : **l'IA ne voit que ce que l'utilisateur a le droit de voir**.
Le contexte est construit après le contrôle d'accès, avec les mêmes fonctions que les
routes existantes (`services/documents.js` pour la visibilité des fichiers,
`evaluation`/`pedagogie` pour le périmètre formateur).

## 4. API futures à créer

| Méthode et route | Rôles | Entrée | Sortie |
|---|---|---|---|
| `POST /api/ia/assistant` | collaborateur, formateur | `{ question, formationId? }` | `{ reponse, sources:[{documentId, titre, extrait}] }` |
| `POST /api/ia/assistant-admin` | admin | `{ question }` | idem, sources = indicateurs agrégés |
| `POST /api/ia/analyse-quiz/:quizId` | admin, formateur de la formation | — | synthèse par question |
| `POST /api/ia/recommandations` | collaborateur (pour lui-même), formateur | `{ collaborateurId? }` | liste de recommandations à valider |
| `POST /api/ia/besoins` | admin | `{ periode, direction? }` | analyse des besoins |
| `POST /api/ia/questions-quiz` | admin, formateur | `{ formationId, documentIds, nb }` | questions en brouillon (jamais publiées automatiquement) |

Monter ces routes dans `server.js` comme les autres modules (`app.use('/api/ia', authenticate, require('./Routes/iaRoutes'))`)
et renvoyer `503 IA_NON_ACTIVEE` tant que l'interrupteur est coupé (c'est déjà le comportement de `ai/service.js`).

## 5. Sources documentaires

- Knowledge Bank (`/api/kb`) : documents **publiés** uniquement ; visibilité personnel / partagé (formation) / global.
- Documents centralisés (`/api/fichiers`) : uniquement ceux visibles par l'utilisateur (propriétaire, partagés, globaux validés).
- Données pédagogiques : formations, sessions, présences, évaluations, compétences (`/api/pedagogie`).
- Quiz : questions et résultats agrégés (`/api/quiz/:id/resultats`).
- Jamais : mots de passe, jetons, `audit_logs.json`, clés API, données d'un autre établissement (OCTOGO).

## 6. Sécurité et conformité

1. Pas de donnée réelle avant validation de la DSI ; tests uniquement sur données fictives.
2. Choix du fournisseur et de l'hébergement (juridiction, rétention, réutilisation des données soumises) : décision DSI. Le fournisseur `openaiCompatible` permet un modèle hébergé dans le SI de la banque.
3. Clés uniquement côté serveur (déjà le cas), chiffrées par `AI_KEYS_MASTER_KEY`.
4. Injection de consignes : traiter le texte des documents comme des données (délimiteurs, instruction système explicite).
5. Validation humaine obligatoire avant publication de tout contenu généré (déjà en place pour la génération de programmes).
6. Journalisation : chaque appel IA est tracé (tâche, utilisateur, jetons, coût) dans `ai/consommation.js` et `security/audit.js`.
7. Plafonds et alertes configurés avant ouverture (exigence budgétaire du compte rendu).

## 7. Tâches du futur développeur (ordre conseillé)

1. Obtenir de la DSI le choix du fournisseur / modèle et le cadre de données.
2. Renseigner `AI_KEYS_MASTER_KEY`, passer `IA_ACTIVEE=true` **sur un environnement de recette**, déclarer fournisseur et modèles dans Paramètres IA.
3. Knowledge Bank : embeddings + `POST /api/kb/question` avec sources citées (le code d'appel existe).
4. Génération de programmes et supports (code d'appel existant, prompts et schéma de sortie à finaliser).
5. Routes `/api/ia/*` du §4 et branchement des écrans `ModulesIA.jsx`.
6. Analyse des résultats de quiz et recommandations.
7. Assistant administratif et analyse des besoins (écrans à créer).
8. Tests : un test par route IA avec un fournisseur simulé **dans les tests uniquement** (jamais dans l'application).
