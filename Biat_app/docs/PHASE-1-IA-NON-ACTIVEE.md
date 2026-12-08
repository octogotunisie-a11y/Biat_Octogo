# Phase 1 — IA non activée (OCTOGO AI ENGINE)

Décision de la direction de projet (7 décembre 2026) : **aucun modèle d'IA n'est intégré en phase 1**.
Pas d'abonnement, pas de clé API, pas d'appel à OpenAI, Gemini, Claude ou autre, pas de dépendance à un service IA externe.
Le moteur développé aux modules 2, 4 et 5 est conservé mais **coupé par défaut**.

## L'interrupteur `IA_ACTIVEE`

| Valeur | Effet |
|---|---|
| absente ou `false` (défaut) | Tout appel au moteur (`executer`, `embeddings`, `testerFournisseur`) lève `IA_NON_ACTIVEE` (HTTP 503) avant toute connexion réseau. Paramètres IA en lecture seule : création de fournisseur, saisie de clé, modèles, réglages, test et essai refusés côté serveur. Chaque écran IA affiche « IA non activée — intégration prévue ». |
| `true` (phase 2, après accord DSI) | Comportement des modules 2, 4 et 5 : fournisseurs et clés chiffrées, affectation d'un modèle par fonctionnalité, quotas. |

Le blocage est côté **serveur** (`backend/ai/service.js`, `Routes/adminIARoutes.js`) : masquer un bouton ne suffit pas.

## Les six modules

`GET /api/ai/etat` (tout utilisateur connecté) renvoie l'état calculé de chaque module (`backend/ai/modules.js`) :
`non_activee`, `a_configurer` ou `operationnel`.

| Module | Écrans | Disponible sans IA dès la phase 1 |
|---|---|---|
| AI Generation | Admin › OCTOGO AI › Génération programmes / supports | Saisie et validation manuelles des programmes et formations |
| AI Knowledge | Admin › OCTOGO AI › AI Knowledge Bank ; question à l'assistant dans la Knowledge Bank | Dépôt, validation, versions, droits, recherche par mots-clés |
| AI Evaluation | Admin › OCTOGO AI › AI Évaluation | Évaluations, résultats et compétences saisis |
| AI Analytics | Admin › OCTOGO AI › AI Analyse & Reporting | Indicateurs calculés sur les données réelles |
| AI Assistant | Formateur et Collaborateur › Assistant IA | Recherche dans les documents autorisés |
| AI Learning | Collaborateur › Apprentissage personnalisé | Parcours issu des formations affectées |

Aucun écran ne produit de réponse, de génération ou d'analyse simulée. Les champs de saisie sont visibles (pour valider l'ergonomie) mais désactivés.

## Génération IA (module 5, préparé)

Routes `/api/generation-ia` (admin) : demandes de programme ou de support à partir de la Knowledge Bank et de fichiers, versions IA et corrections humaines, circuit soumettre / valider / rejeter (quatre yeux si `VALIDATION_QUATRE_YEUX=true`), création d'un programme validé, export Markdown. En phase 1, la création et la régénération renvoient `IA_NON_ACTIVEE` ; la consultation reste possible.

L'ancien écran « Génération (modèles) » (`/api/generation`) assemble des programmes à partir de thèmes codés en dur : ce n'est **pas** de l'IA et il n'est plus présenté comme tel.

## Tests

- `tests/ia-desactivee.test.js` : six modules annoncés non activés, aucune clé enregistrable, essai refusé, question KB refusée mais recherche par mots-clés disponible, aucune génération créée.
- Les tests des modules 2, 4 et 5 forcent `IA_ACTIVEE=true` et utilisent un faux fournisseur local (aucun appel externe).

## Activation en phase 2 (checklist DSI)

1. Choix du fournisseur et du mode d'hébergement validés par la DSI (données BIAT : où transitent-elles ?).
2. `AI_KEYS_MASTER_KEY` générée et stockée dans le coffre de la DSI.
3. `IA_ACTIVEE=true`, redémarrage, puis Paramètres IA : fournisseur, modèles, affectation par fonctionnalité, quotas.
4. Recette sur données fictives avant toute donnée réelle.
