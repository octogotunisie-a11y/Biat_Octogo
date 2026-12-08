# Module 3 — Formations : cycle de vie, validation, sessions et affectations

Branche : `module-3/formations` (empilée sur `module-2/moteur-ia`).

## Ce qui change

### Cycle de vie d'une formation

| Statut | Signification | Ce qui est modifiable |
|---|---|---|
| Brouillon | En préparation | Tout |
| En validation | Soumise, en attente de décision | Rien (la fiche est figée) |
| Publiée | Validée, visible par les inscrits et au catalogue | Logistique : sessions, formateurs, participants, capacité, observations |
| En cours | Sessions démarrées | Logistique |
| Terminée | Clôturée | Observations |
| Annulée | Retirée définitivement, avec motif | Observations |

Actions (toutes réservées à l'administrateur, toutes inscrites dans l'historique de la formation et dans le journal d'audit) :

- **Soumettre** (brouillon → en validation) et **Valider** (en validation → publiée) exigent une fiche complète : titre, description, au moins un objectif, modalité, au moins une session et au moins un formateur.
- **Rejeter** (→ brouillon), **Retirer du catalogue** (publiée → brouillon) et **Annuler** exigent un motif.
- **Démarrer** (publiée → en cours) et **Clôturer** (en cours → terminée).
- Seul un brouillon peut être supprimé. Une formation publiée s'annule, elle ne s'efface pas.

**Validation à quatre yeux** : avec `VALIDATION_QUATRE_YEUX=true`, l'administrateur qui a soumis une formation ne peut pas la valider. Désactivée par défaut pour qu'un seul administrateur puisse travailler. À activer en production dès que deux administrateurs existent.

### Sessions et affectations

- Chaque session a une date, des horaires, un lieu, une salle, un lien de visio (https uniquement), un formateur et un thème. Horaires et dates sont contrôlés.
- Les formateurs et les participants sont des **comptes actifs** du bon rôle (Formateur, Collaborateur). La capacité est contrôlée.
- Un formateur affecté à une session doit être affecté à la formation.
- **Conflits d'agenda** : si un formateur ou un participant a déjà une session qui chevauche dans une autre formation, l'écran l'affiche (avertissement, non bloquant).
- **Notifications** : à la publication, les formateurs et participants inscrits sont notifiés ; une personne ajoutée après publication aussi ; une annulation ou un retrait du catalogue est notifié aux inscrits.

### Espaces Collaborateur et Formateur

L'accueil affiche maintenant **Mes formations** (ou **Mes interventions** pour un formateur) : formations publiées, en cours ou terminées auxquelles le compte est affecté, avec la prochaine session, le lieu et le lien de visio. Un collaborateur ne voit ni la liste de ses collègues inscrits ni l'historique interne. Un formateur voit la liste de ses participants. Brouillons et formations en validation restent invisibles.

### Corrections annexes

- Les routes historiques (agenda, documents, groupes, notifications, participants, programmes…) lisent maintenant le dossier de données configuré (`DATA_DIR`) au lieu d'un chemin fixe. Le comportement par défaut est inchangé (`backend/data`).
- Les comptes créés ne reçoivent plus d'avatar hébergé par ui-avatars.com : ce service recevait le nom de chaque collaborateur. L'espace affiche des initiales calculées localement. L'ancien `AdminPanel` utilise encore ce service pour les comptes sans avatar ; il sera traité avec la refonte du tableau de bord administrateur.

## API

Toutes les routes sont sous `/api/formations` et exigent une session valide.

| Méthode | Route | Rôles |
|---|---|---|
| GET | `/mes-formations` | formateur, collaborateur |
| GET | `/catalogue?q=` | formateur, collaborateur, admin |
| GET | `/options` | admin (comptes actifs, programmes, statuts) |
| GET | `/?statut=&q=` | admin (avec compteurs par statut) |
| GET | `/:id` | admin ; formateur ou collaborateur affecté (formation visible) ; catalogue pour une formation publiée |
| POST | `/` | admin (crée un brouillon) |
| PUT | `/:id` | admin (champs autorisés selon le statut) |
| POST | `/:id/transition` `{action, commentaire}` | admin |
| DELETE | `/:id` | admin (brouillon uniquement) |

## Migration des données

`backend/store/migrations/002_formations_cycle_de_vie.js`, exécutée une fois au démarrage :

- ajoute `titre` (repris de `nom`), `objectifs`, `formateurIds`, `participantIds`, `historique` ;
- convertit les anciens statuts : `planifiee` → publiée, `en cours` → en cours, `terminee` / `cloturee` → terminée, `annulee` → annulée, autre → brouillon ;
- crée une session à partir de `dateDebut` et `horaires` (« 09:00-12:30 ») quand une formation n'en avait pas ;
- **ne supprime aucun champ** : `nom`, `formateur` (texte libre), `participantsIds` (ancienne liste participants, qui ne sont pas des comptes), `lieu`, `dateDebut`… restent en place. Les participants historiques sont à réaffecter à des comptes collaborateurs depuis l'écran.

## Configuration

Nouvelle variable dans `backend/.env` (voir `.env.example`) :

```
VALIDATION_QUATRE_YEUX=false
```

## Tests

- `npm test` dans `backend` : 30 tests, dont 10 nouveaux pour les formations (migration, contrôles de saisie, capacité, quatre yeux, verrouillage après publication, notifications, visibilité par rôle, droits, journal d'audit).
- Parcours vérifié dans le navigateur (15 contrôles) : création d'un brouillon, refus d'une soumission incomplète avec explication, ajout d'une session et de l'équipe, soumission, fiche figée, validation, contenu verrouillé, historique, compteurs ; puis vue de la collaboratrice inscrite, d'un collaborateur non inscrit et de la formatrice.

## Limites et suite

- Pas encore de demande d'inscription par le collaborateur depuis le catalogue : l'inscription se fait par l'administrateur. Prévu au module 6 (espace Collaborateur).
- Pas de présence ni d'émargement par session : prévu au module 7 (espace Formateur).
- Le budget par formation arrive au module 9.
- La page « Agenda » historique n'affiche pas encore les sessions de formation.
