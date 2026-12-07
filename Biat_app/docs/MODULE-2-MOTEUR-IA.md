# Module 2 — Moteur IA central et Paramètres IA

## Principe

Toutes les fonctionnalités IA passent par un seul moteur, `backend/ai/service.js` :

```js
const ia = require('../ai/service');
const r = await ia.executer({
  tache: 'programme',            // fonctionnalité (voir ai/taches.js)
  system: '…',                   // consignes
  messages: [{ role: 'user', content: '…' }],
  user: req.user,                // pour les quotas et le suivi
});
// r.texte, r.modele, r.fournisseur, r.usage { tokensEntree, tokensSortie, coutEstime }, r.secours
```

Le moteur :
- choisit le modèle configuré pour la fonctionnalité, sinon le modèle par défaut ;
- bascule sur le modèle de secours si le principal est indisponible (panne, délai, limite de débit, refus du modèle) ;
- applique les quotas avant tout appel et enregistre la consommation (sans le contenu des échanges) ;
- **ne simule jamais de réponse** : sans fournisseur configuré ou joignable, il renvoie une erreur explicite (`IA_NON_CONFIGUREE`, `CLE_INVALIDE`, `QUOTA_ATTEINT`…).

`ia.embeddings({ textes })` sert la recherche sémantique (module 4) avec le modèle d'embeddings configuré.

## Fournisseurs pris en charge

| Type | Adaptateur | Remarques |
| --- | --- | --- |
| OpenAI | `ai/providers/openaiCompatible.js` | texte et embeddings |
| Anthropic (Claude) | `ai/providers/anthropic.js` (SDK officiel `@anthropic-ai/sdk`) | texte ; pas d'embeddings |
| Google Gemini | `ai/providers/gemini.js` | texte et embeddings |
| Mistral AI | `ai/providers/openaiCompatible.js` | texte et embeddings |
| Compatible OpenAI | `ai/providers/openaiCompatible.js` | LiteLLM, Ollama, vLLM, passerelle interne… URL de base obligatoire |

**LiteLLM** n'est pas intégré dans le code : c'est un service Python séparé. S'il est retenu par la DSI, il suffit de le déclarer comme fournisseur « Compatible OpenAI » avec son URL (ex. `http://litellm:4000/v1`) ; il gère alors lui-même le routage vers ses modèles.

Ajouter un fournisseur : un fichier dans `ai/providers/` exposant `generer()`, `embeddings()` et `listerModeles()`, puis une ligne dans `ai/providers/index.js`.

## Configuration (Administration › Paramètres IA)

1. **Fournisseurs** : type, nom, URL de base (facultative sauf « Compatible OpenAI »), clé API. Bouton **Tester** : vérifie la clé et l'URL en listant les modèles, sans consommer de tokens.
2. **Modèles** : identifiant exact du modèle (bouton **Lister** pour le choisir dans la liste du fournisseur), usage (texte ou embeddings), tarifs par million de tokens pour l'estimation des coûts. Le premier modèle de texte devient le modèle par défaut.
3. **Fonctionnalités** : modèle principal et modèle de secours pour chaque fonctionnalité (programmes, contenus, analyse documentaire, Knowledge Bank, assistants, évaluations, analyse des résultats, recommandations, embeddings).
4. **Quotas et consommation** : quotas mensuels (requêtes, budget), limite par utilisateur et par jour, seuil d'alerte ; consommation par jour, par fonctionnalité, par modèle ; dernières requêtes.
5. **Essai** : envoie un message réel au modèle choisi pour valider la configuration.

## Sécurité des clés API

- Saisies uniquement par un administrateur, transmises au serveur puis **chiffrées en AES-256-GCM** (`ai/cles.js`) dans `backend/data/ai_providers.json`.
- Jamais renvoyées au navigateur : l'interface n'affiche que les 4 derniers caractères.
- Jamais écrites dans les journaux : ni le journal d'audit ni la consommation ne contiennent de clé ni de contenu.
- **Limite** : la clé maître `AI_KEYS_MASTER_KEY` reste une variable d'environnement. En production, la DSI peut la fournir par son coffre-fort de secrets. Si elle change, les clés enregistrées deviennent illisibles et doivent être ressaisies.
- Le SDK Anthropic reçoit la clé et l'URL explicitement : aucune variable `ANTHROPIC_*` présente sur le serveur n'est utilisée.

## Installation

```bash
cd Biat_app/backend
npm install                       # ajoute @anthropic-ai/sdk
# Dans backend/.env :
#   AI_KEYS_MASTER_KEY=<64 caractères hexadécimaux>
#   node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
npm run dev
npm test                          # 20 tests (comptes + moteur IA)
```

Puis : Administration › Paramètres IA › Fournisseurs › Ajouter.

## Données (`backend/data/`)

| Fichier | Contenu |
| --- | --- |
| `ai_providers.json` | fournisseurs, clé chiffrée, statut du dernier test |
| `ai_models.json` | modèles, usage, tarifs |
| `ai_settings.json` | modèle par défaut, modèle par fonctionnalité, quotas, devise |
| `ai_usage.json` | une ligne par requête : date, fonctionnalité, modèle, utilisateur, tokens, coût estimé, durée, succès ou code d'erreur (50 000 lignes max.) |
| `ai_alerts.json` | alertes de dépassement de seuil |

## API (administrateur)

| Méthode | Route | Rôle |
| --- | --- | --- |
| GET | `/api/admin/ai/etat` | état complet de la page |
| POST / PUT / DELETE | `/api/admin/ai/providers[/:id]` | fournisseurs |
| POST | `/api/admin/ai/providers/:id/test` | test de connexion + modèles disponibles |
| POST / PUT / DELETE | `/api/admin/ai/models[/:id]` | modèles |
| PUT | `/api/admin/ai/settings` | modèle par défaut, routes, quotas |
| GET | `/api/admin/ai/usage?depuis=&jusqua=` | consommation |
| PUT | `/api/admin/ai/alerts/:id/read` | alerte lue |
| POST | `/api/admin/ai/essai` | message d'essai |

## Limites

- Le coût est une **estimation** : tokens renvoyés par le fournisseur × tarifs saisis par l'administrateur.
- Pas encore de diffusion progressive (streaming) des réponses : elle sera ajoutée avec les assistants (modules 6 et 7).
- Les anciens générateurs à base de règles (`Routes/moteurIA.js`, `programmeEngine.js`, assistant du site vitrine) restent en place ; les modules 5 à 8 les remplaceront par des appels au moteur central.
- Aucun fournisseur n'est autorisé par défaut : le choix du fournisseur et des flux de données relève de la DSI.
