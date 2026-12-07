# Module 4 — Knowledge Bank BIAT

Branche : `module-4/knowledge-bank` (empilée sur `module-3/formations`).

## Ce que fait la Knowledge Bank

- **Dépôt de documents** PDF, Word (DOCX), PowerPoint (PPTX), Excel (XLSX), texte (TXT, MD, CSV), 20 Mo maximum par défaut.
  - Le texte est extrait sur le serveur, sans service externe. Les références sont conservées : page d'un PDF, diapositive d'une présentation (notes comprises), feuille d'un classeur.
  - Le contenu du fichier doit correspondre à son extension (signature contrôlée). Un fichier déjà présent est refusé (empreinte SHA-256).
  - Un PDF scanné (image sans texte) est refusé avec une explication : la reconnaissance de caractères n'est pas activée.
- **Validation** :
  - Un dépôt d'administrateur est publié directement.
  - Une contribution de formateur reste en attente jusqu'à la décision d'un administrateur. Un rejet exige un motif. Le formateur est notifié de la décision.
- **Droits d'accès** par document : collaborateurs, formateurs, ou les deux. Les administrateurs voient tout.
  - Un document non autorisé n'apparaît ni dans la liste, ni dans la recherche, ni dans les sources envoyées à l'IA.
  - Il ne se télécharge pas non plus.
- **Versions** : une nouvelle version reprend la fiche de la précédente. À sa publication, la version précédente est archivée et sort des recherches. L'historique des versions reste consultable.
- **Recherche** :
  - Sans modèle d'embeddings, la recherche se fait par mots-clés (BM25, accents et pluriels simples gérés). L'écran l'indique.
  - Avec un modèle d'embeddings configuré dans Paramètres IA › Fonctionnalités, la recherche est **hybride** : 70 % similarité sémantique, 30 % mots-clés.
  - Un passage sans mot commun avec la question n'est retenu que si sa similarité dépasse `KB_SEUIL_SIMILARITE`.
- **Questions à l'assistant** :
  - L'IA répond uniquement à partir des passages autorisés, cite ses sources ([1], [2]…), et l'écran affiche chaque source avec sa page ou sa diapositive.
  - Si aucun passage pertinent n'existe, **le modèle n'est pas appelé** et l'écran le dit.
  - Sans modèle IA configuré, la question est refusée avec un message clair (aucune réponse simulée).
  - Le texte des documents est passé au modèle comme une donnée, avec la consigne de ne suivre aucune instruction qu'il contiendrait.
- **Embeddings** :
  - Ils sont calculés à la publication si un modèle est configuré, par lots de 64.
  - Un administrateur peut les relancer document par document, par exemple après avoir configuré le modèle.
  - L'état est affiché : non calculés, en cours, calculés, erreur.

## Écrans

| Rôle | Écran | Contenu |
|---|---|---|
| Administrateur | Knowledge Bank (menu Ressources) | Documents par statut, dépôt, fiche (aperçu du texte extrait, droits, versions, décision, embeddings), validation des contributions, archivage, suppression d'un document non publié, onglet « Rechercher et interroger » |
| Formateur | Knowledge Bank | Question et recherche, documents disponibles, « Proposer un document », suivi de ses contributions (statut, motif de rejet, retrait d'une contribution en attente) |
| Collaborateur | Knowledge Bank | Question et recherche, documents disponibles, téléchargement |

## Sécurité

- Les fichiers sont stockés hors du dossier public, dans `backend/storage/kb/` (ou `STORAGE_DIR`).
  - Le nom de stockage est aléatoire et le fichier est créé avec le mode 600.
  - Le chemin de stockage n'est jamais renvoyé au navigateur.
  - Le téléchargement passe par une route authentifiée qui vérifie les droits ; le jeton n'est jamais placé dans l'URL.
- **`/uploads` n'est plus servi en statique.** Avant ce module, tout fichier du dossier `uploads` (documents clients, devis) était lisible sans connexion par quiconque connaissait son nom. Les documents de l'ancien module restent téléchargeables par leur route authentifiée `/api/documents/:id/download`.
- Le journal d'audit trace : dépôts, contributions, décisions, versions, archivages, suppressions, téléchargements et questions. Pour les questions, **le texte n'est pas journalisé**, seulement le nombre de sources et le mode de recherche.
- Rappel affiché au dépôt : aucune donnée client ne doit figurer dans la Knowledge Bank, et seuls les documents autorisés à la diffusion interne y ont leur place.
- Dépendances ajoutées :
  - `pdf-parse` (PDF) ;
  - `mammoth` (DOCX) ;
  - `jszip` (PPTX et XLSX lus directement en XML ; la bibliothèque `exceljs` a été écartée à cause de dépendances vulnérables).
- `npm audit fix` a corrigé les vulnérabilités déjà présentes dans la chaîne Express (body-parser, qs, path-to-regexp, proxy-addr). Résultat : `npm audit --omit=dev` signale 0 vulnérabilité.

## API (`/api/kb`, session obligatoire)

| Méthode | Route | Rôles |
|---|---|---|
| GET | `/etat` | tous : recherche sémantique active, assistant disponible, formats, catégories (compteurs pour l'admin) |
| GET | `/documents?statut=&categorie=&q=&mes=1` | tous (filtré selon les droits) |
| GET | `/documents/:id` | selon les droits (versions ; aperçu pour l'admin et l'auteur) |
| GET | `/documents/:id/fichier` | selon les droits |
| GET | `/recherche?q=&categorie=` | tous |
| POST | `/question` `{question}` | tous |
| POST | `/documents` (multipart `fichier`, `titre`, `description`, `categorie`, `tags`, `rolesAutorises`) | admin, formateur |
| POST | `/documents/:id/versions` (multipart) | admin, auteur du document |
| PUT | `/documents/:id` | admin |
| POST | `/documents/:id/decision` `{decision: publier\|rejeter, commentaire}` | admin |
| POST | `/documents/:id/archiver` | admin |
| POST | `/documents/:id/embeddings` | admin |
| DELETE | `/documents/:id` | admin (document non publié) ; auteur (contribution en attente) |

## Données

- `data/kb_documents.json` : fiche de chaque version (titre, catégorie, droits, statut, fichier, dépôt, décision, état des embeddings).
- `data/kb_extraits_<id>.json` : passages d'un document (texte, référence, embedding, modèle).
- `storage/kb/` : fichiers déposés.

Ces fichiers sont exclus du dépôt Git. Aucune migration n'est nécessaire : la Knowledge Bank démarre vide.

## Configuration (`backend/.env`)

```
# STORAGE_DIR=            # défaut : backend/storage
KB_TAILLE_MAX_MO=20
KB_SEUIL_SIMILARITE=0.45  # à ajuster selon le modèle d'embeddings retenu
```

Pour activer la recherche sémantique, dans Paramètres IA :

1. Ajoutez un modèle d'**usage Embeddings** (par exemple `text-embedding-3-small` chez OpenAI, ou un modèle Mistral ou Gemini).
2. Affectez-le à « Recherche sémantique (embeddings) » dans l'onglet Fonctionnalités.
3. Relancez le calcul pour les documents déjà publiés (bouton « Calculer » dans leur fiche).

Anthropic ne propose pas de modèle d'embeddings.

## Tests

- `npm test` : 40 tests, dont 10 nouveaux pour la Knowledge Bank :
  - dépôt et extraction avec pages ;
  - refus d'extension, de signature et de doublon ;
  - mode mots-clés et refus sans IA ;
  - contribution, validation et notification ;
  - document réservé aux formateurs, invisible partout pour un collaborateur ;
  - téléchargement authentifié ;
  - recherche hybride et réponse citée, avec vérification qu'aucun document non autorisé n'est envoyé au modèle ;
  - question hors sujet sans appel au modèle ;
  - versions et archivage ;
  - droits et audit sans contenu.
- Les fichiers de test (PDF, DOCX, PPTX, XLSX) sont générés à la volée avec un contenu fictif.
- Parcours navigateur, 13 contrôles :
  - dépôt d'un PDF par l'administrateur ;
  - contribution DOCX d'une formatrice ;
  - validation avec aperçu du texte ;
  - côté collaboratrice : recherche avec page, mode hybride, réponse citant [1] et téléchargement du fichier d'origine.
- Le fournisseur IA utilisé pour ces essais est un serveur local de test. Aucun appel à un vrai fournisseur et aucune donnée BIAT.

## Limites et suite

- Pas de reconnaissance de caractères (OCR) pour les PDF scannés.
- Le stockage des vecteurs en fichiers JSON convient à quelques milliers de passages. Au-delà, ou pour la production, prévoir une base vectorielle (pgvector par exemple) : seul `kb/service.js` serait à adapter.
- Le calcul des embeddings se fait dans le processus du serveur. Pour de gros volumes, une file de traitement serait préférable.
- Pas d'antivirus sur les fichiers déposés : à brancher sur l'outil de la DSI avant la production.
- L'assistant Collaborateur du module 6 réutilisera `kb/service.repondre` avec ses propres consignes.
