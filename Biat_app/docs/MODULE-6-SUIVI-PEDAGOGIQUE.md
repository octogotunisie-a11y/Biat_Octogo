# Module 6 — Suivi pédagogique et tableaux de bord (sans IA)

Tous les indicateurs sont **calculés** à partir des saisies (présences, résultats, niveaux de compétence). Aucune valeur n'est inventée : un indicateur sans donnée s'affiche « — ».

## Fonctionnalités par rôle

| Rôle | Écrans | Ce qu'il peut faire |
|---|---|---|
| Administrateur | Tableau de bord ; Évaluations & compétences (suivi, référentiel, rapports) ; Groupes | Tout voir ; gérer le référentiel de compétences et les compétences visées par formation ; créer des groupes rattachés à une formation (membres inscrits, formateur référent) ; rapports par formation, groupe et collaborateur ; export CSV ; attestation de n'importe quel participant |
| Formateur | Accueil (tableau de bord) ; Suivi pédagogique | Sur **ses** formations publiées, en cours ou terminées : feuilles de présence, évaluations (positionnement, QCM, exercice, finale), résultats et niveaux de compétence, points forts et axes d'amélioration, observations (internes ou partagées), compétences avant / après, groupes en lecture |
| Collaborateur | Accueil (parcours, progression, compétences) ; Mes évaluations ; Mes attestations ; Bibliothèque | Voir **ses** données : parcours à faire / en cours / terminé, assiduité, résultats, observations partagées ; passer les QCM ouverts (une tentative) ; télécharger ses attestations |

Les droits sont contrôlés par le serveur (`Routes/pedagogieRoutes.js`), pas seulement par l'interface.

## Règles de calcul

- **Taux de participation** : présences « présent » ou « en retard » / présences saisies.
- **Taux de couverture** : collaborateurs actifs inscrits à au moins une formation publiée, en cours ou terminée / collaborateurs actifs.
- **Moyenne** : résultats ramenés en pourcentage du barème.
- **Compétences avant / après** : niveau 1 à 4 (Notions, Application guidée, Autonome, Expert) saisi lors d'une évaluation « avant » (positionnement) puis « après » (évaluation finale). Progression = après − avant, calculée par collaborateur puis moyennée.
- **QCM** : correction automatique par comparaison exacte avec les bonnes réponses saisies par le formateur (aucune IA). Les bonnes réponses ne sont jamais envoyées au collaborateur.
- **Attestation de suivi** (PDF) : formation terminée et assiduité ≥ `SEUIL_PRESENCE_ATTESTATION` (80 % par défaut).

## API (`/api/pedagogie`, authentifiée)

| Méthode et chemin | Rôles |
|---|---|
| `GET /referentiels` | tous |
| `POST/PUT/DELETE /competences[/:id]` ; `PUT /formations/:id/competences` | admin |
| `GET /formations`, `GET /formations/:id` | admin, formateur de la formation |
| `PUT /formations/:id/sessions/:sessionId/presences` | admin, formateur (session passée uniquement) |
| `POST /formations/:id/evaluations` ; `PUT/DELETE /evaluations/:id` ; `POST /evaluations/:id/statut` ; `PUT /evaluations/:id/resultats/:participantId` | admin, formateur |
| `POST /formations/:id/observations` ; `DELETE /observations/:id` | admin, formateur (auteur) |
| `GET /mes-evaluations`, `GET /mes-observations`, `GET /mes-attestations`, `POST /evaluations/:id/reponses` | collaborateur |
| `GET /attestations/:formationId.pdf` | collaborateur (la sienne), admin |
| `GET /tableau-de-bord` | selon le rôle |
| `GET /rapports?dimension=formation\|groupe\|collaborateur`, `GET /rapports/export.csv` | admin |

Chaque écriture est journalisée dans le journal d'audit. L'export CSV neutralise les formules (protection contre l'injection dans Excel).

## Données

Collections JSON : `competences`, `presences`, `evaluations`, `resultats`, `observations` ; `groupes` gagne `collaborateurIds` et `formateurId` (migration `003`, champs historiques conservés). Les collections nominatives sont exclues de Git.

L'ancien tableau de bord (devis du site vitrine, activité) est conservé tel quel sous **Devis & activité du site**. Le module Devis n'a pas de route côté serveur (`/api/devis` répond 404 depuis l'origine) ; il reste hors périmètre de la phase 1.

## Tests

`tests/pedagogie.test.js` (11 tests) : migration, référentiel, groupes, droits, présences, évaluations avant/après, QCM, observations, tableaux de bord des trois rôles, attestations, rapports et export.
