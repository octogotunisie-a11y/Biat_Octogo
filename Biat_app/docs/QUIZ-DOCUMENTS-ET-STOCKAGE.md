# Quiz et questionnaires, documents centralisés, Knowledge Bank à trois niveaux

Ce document décrit les modules ajoutés par la branche `phase2/quiz-documents`.
Aucune IA n'est utilisée : les corrections automatiques sont de simples
comparaisons avec la bonne réponse saisie par l'auteur du quiz.

## 1. Quiz et questionnaires

### Écrans

| Espace | Menu | Route | Rôle de l'écran |
|---|---|---|---|
| Administrateur | Gestion des Quiz | `/admin/quiz` | Créer, modifier, prévisualiser, dupliquer, envoyer, fermer, archiver |
| Administrateur | Réponses et résultats | `/admin/quiz-resultats?quiz=<id>` | Indicateurs, répartition, réponses par question, non-répondants, correction, publication, exports |
| Formateur | Quiz et questionnaires | `/formateur/quiz` | Idem, limité à ses formations et à ses participants |
| Formateur | Résultats des participants | `/formateur/resultats?quiz=<id>` | Idem, limité à ses participants |
| Collaborateur | Mes Quiz | `/collaborateur/quiz` (`?id=<affectation>`) | Quiz reçus, passage, résultat publié |

### Contenu d'un quiz

- Titre, description, formation (obligatoire pour un formateur), objectif.
- Questions : QCM choix unique, QCM choix multiples, Vrai / Faux, réponse courte, question ouverte. Points par question.
- Durée facultative (chronomètre par collaborateur), date d'ouverture, date limite.
- Documents joints, choisis parmi les documents existants (sélecteur commun).
- Brouillon, aperçu, publication par l'envoi.

Une fois envoyé, un quiz garde ses questions (les réponses déjà enregistrées doivent rester cohérentes). Pour changer les questions, on le duplique.

### Envoi ciblé

L'envoi n'est jamais fait à tous par défaut. On choisit :

- un ou plusieurs collaborateurs (recherche par nom, prénom, e-mail ; filtres groupe, formation, société) ;
- un ou plusieurs groupes ;
- une ou plusieurs formations ;
- « tous les collaborateurs autorisés », seulement avec une case de confirmation explicite.

Un récapitulatif (`POST /api/quiz/:id/apercu-envoi`) liste les destinataires avant l'envoi. À l'envoi (`POST /api/quiz/:id/publier`) :

1. la liste des destinataires et la date d'envoi sont enregistrées dans `quiz.envois` ;
2. une affectation individuelle est créée par destinataire (`quiz_affectations`) ; un collaborateur qui l'a déjà reçu n'est pas affecté deux fois ;
3. une notification interne est créée pour chacun ; le quiz apparaît sur son tableau de bord ;
4. un e-mail n'est envoyé que si l'option est cochée **et** que SMTP est configuré. Le compte rendu indique le nombre d'e-mails réellement acceptés par le serveur SMTP. Sans SMTP, le message dit « Aucun e-mail envoyé ».

Un formateur ne peut viser que les participants de ses formations et les membres de ses groupes ; toute autre cible est refusée par le serveur (403).

### Réponses

- Statuts : Non commencé, En cours, Soumis, Corrigé, Publié, Expiré (date limite passée sans soumission).
- Les réponses sont enregistrées sur le serveur 0,8 s après chaque saisie (`PUT /api/quiz/mes-quiz/:id/reponses`). Elles survivent à l'actualisation, à la déconnexion et au redémarrage du serveur.
- Dates enregistrées : envoi, début, dernière sauvegarde, soumission, correction, publication.
- Durée : à la fin du chronomètre, les réponses déjà enregistrées sont soumises automatiquement (par la page, ou par le serveur au prochain accès), pour qu'aucune réponse ne soit perdue.

### Correction et résultats

- Corrigées automatiquement : choix unique, choix multiples (réponse exacte), vrai / faux, réponse courte **si** l'auteur a saisi des réponses acceptées (comparaison sans majuscules ni accents).
- Corrigées manuellement : questions ouvertes, et réponses courtes sans réponse attendue. Une question ouverte n'est jamais comptée juste sans note saisie : le score reste vide tant qu'une question attend sa correction.
- Le collaborateur ne voit son score, et la correction détaillée si l'auteur l'a permis, qu'après publication (`POST /api/quiz/:id/publier-resultats`).
- Indicateurs : destinataires, participants, réponses reçues, en attente, expirés, à corriger, taux de participation, score moyen, répartition des scores, réponses par question (choix cochés, réussite), non-répondants, détail par collaborateur.
- Relance des non-répondants par notification (`POST /api/quiz/:id/relancer`).
- Exports : Excel (`/export.xlsx`, 4 feuilles : synthèse, résultats, réponses, par question) et PDF (`/export.pdf`).

### API (montée sur `/api/quiz`, authentification obligatoire)

| Méthode et chemin | Rôles |
|---|---|
| `GET /meta`, `GET /destinataires?q=&groupeId=&formationId=&societe=` | admin, formateur |
| `GET /`, `POST /`, `GET /:id`, `PUT /:id`, `DELETE /:id`, `POST /:id/dupliquer` | admin, formateur (périmètre) |
| `POST /:id/apercu-envoi`, `POST /:id/publier`, `POST /:id/fermer`, `POST /:id/rouvrir`, `POST /:id/relancer` | admin, formateur (périmètre) |
| `GET /:id/resultats`, `GET /:id/affectations/:aid`, `PUT /:id/affectations/:aid/correction`, `POST /:id/publier-resultats` | admin, formateur (périmètre) |
| `GET /:id/export.xlsx`, `GET /:id/export.pdf` | admin, formateur (périmètre) |
| `GET /mes-quiz`, `GET /mes-quiz/:aid`, `POST /mes-quiz/:aid/commencer`, `PUT /mes-quiz/:aid/reponses`, `POST /mes-quiz/:aid/soumettre` | collaborateur (ses affectations) |

Supprimer un quiz déjà envoyé l'archive : ses réponses sont conservées.

## 2. Documents centralisés (« Mes documents »)

### Écrans

`/admin/documents` (Gestion documentaire), `/formateur/documents`, `/collaborateur/documents`. Onglets : Mes documents, Partagés avec moi, Accès global, Corbeille (et « Tous les documents » pour l'administrateur). L'ancienne page reste accessible à `/admin/documents-historique`.

Opérations : import d'un ou plusieurs fichiers (bouton ou glisser-déposer), dossiers, recherche, filtres (type, catégorie), tri (date, nom, taille, type), pagination, aperçu (PDF et images), téléchargement, renommage (l'extension est conservée), classement, description, partage, nouvelle version, historique, corbeille et restauration.

Formats : PDF, DOC, DOCX, XLS, XLSX, PPT, PPTX, PNG, JPG, JPEG. Le contenu est contrôlé (signature binaire), pas seulement l'extension. 25 Mo par fichier (`DOCUMENTS_TAILLE_MAX_MO`), 20 fichiers par envoi.

### Stockage

- Fiches : collection `fichiers` (identifiant, nom, extension, catégorie, description, propriétaire, dossier, partages, liens, visibilité globale, versions, dates). Chaque version porte son identifiant de stockage, sa taille, son empreinte SHA-256, sa date et son auteur.
- Contenu : `<STORAGE_DIR>/documents/<identifiant aléatoire>`, jamais servi en statique : chaque téléchargement passe par un contrôle de droits.
- Dossiers : collection `dossiers`. Historique : collection `fichiers_historique` (ajout, modification, renommage, déplacement, partage, téléchargement, nouvelle version, liaison, corbeille, restauration, suppression définitive), avec l'auteur et la date.

### Droits

- Lecture : le propriétaire, l'administrateur, les personnes visées par un partage (utilisateur, rôle entier — administrateur seulement —, formation, groupe), tout le monde pour un document en accès global **validé par l'administrateur**, et les membres d'une formation, d'un groupe ou les destinataires d'un quiz auxquels le document est joint.
- Modification, partage, suppression : le propriétaire ou l'administrateur.
- Un formateur partage seulement avec ses formations, ses groupes et ses participants. Un collaborateur peut proposer un document en accès global ; l'administrateur valide.

### Réutilisation sans copie

Un document peut être joint à une formation ou à un groupe (fiche du document, « Joindre à »), à un quiz (éditeur du quiz), ou repris dans la Knowledge Bank (« réutiliser un document de Mes documents »). Les membres concernés sont notifiés (« Nouveau document »). Les supports joints à une formation apparaissent dans « Mes formations » du collaborateur.

### Suppression

1. « Supprimer » met le document à la corbeille, d'où il peut être restauré.
2. Elle est refusée tant que le document est utilisé ailleurs (formation, groupe, quiz, activité, Knowledge Bank) : le message liste ces usages.
3. La suppression définitive (efface les fichiers de toutes les versions) est réservée à l'administrateur, pour un document à la corbeille et non référencé.

### Ancien module `/api/documents`

Il reste en place. La migration 004 reprend ses fiches dans `fichiers` **par référence** (`legacy:<nom du fichier>` dans `uploads/documents`) : aucun fichier n'est déplacé, copié ni supprimé, et une purge ne touche jamais ces fichiers.

## 3. Knowledge Bank à trois niveaux

| Visibilité | Qui lit | Validation |
|---|---|---|
| Personnel | l'auteur (et l'administrateur) | aucune |
| Partagé | participants et formateurs des formations, membres et référent des groupes choisis | aucune |
| Global | rôles autorisés (collaborateurs, formateurs) | administrateur (un dépôt d'administrateur est publié directement) |

Les documents antérieurs, sans visibilité, sont traités comme « global ». Filtres disponibles : visibilité, catégorie, domaine, formation, auteur, format, texte. Un document de « Mes documents » peut être repris sans nouveau téléversement (`POST /api/kb/documents/depuis-fichier`) ; il devient alors non supprimable tant que la fiche Knowledge Bank existe.

## 4. Tableaux de bord, notifications, journal

- Administrateur : groupes, quiz, réponses reçues, documents ; bloc « Quiz envoyés » ; « À traiter » inclut les copies à corriger et les documents proposés en accès global.
- Formateur : quiz envoyés, réponses reçues, copies à corriger, calendrier mensuel des sessions, documents récents.
- Collaborateur : quiz à compléter, derniers résultats, documents récents.
- Budget et ROI : par formation, nombre de quiz, réponses, participation et score moyen (aucun chiffre inventé : « — » sans donnée).
- Notifications (chacune liée à son destinataire) : nouveau quiz, quiz à compléter (relance), réponse reçue, résultat publié, nouveau document, affectation à un groupe, en plus des notifications existantes (inscription, approbation, formation).
- Journal d'activité : utilisateur, action, module, date, résultat (succès / échec), filtres par module et résultat, pagination.

## 5. Données et sauvegarde

Les nouvelles collections (`quiz`, `quiz_affectations`, `fichiers`, `fichiers_historique`, `dossiers`) sont des fichiers JSON de `DATA_DIR`, ignorés par Git. En production, `DATA_DIR` et `STORAGE_DIR` doivent être sur un disque persistant (Render : « Disks »), sinon quiz, réponses et documents sont perdus à chaque redéploiement.

## 6. Tests

- Serveur : `cd backend && npm test` (89 tests, dont `tests/quiz-documents.test.js` : 19 tests avec redémarrage du serveur en cours de route).
- Navigateur (Playwright, hors dépôt) : 31 vérifications sur le parcours quiz et documents (création, envoi à une personne puis à un groupe, réponses retrouvées après actualisation, reconnexion et redémarrage du serveur, correction, publication, exports, import multiple, partage via formation, supports côté collaborateur), plus la non-régression des menus et des accès.
