# Accès, routes et tableaux de bord (phase 1)

Ce document décrit la connexion, l'inscription, la validation des comptes par
l'administrateur, les routes des trois espaces et leurs appels au backend.

## 1. Parcours d'accès

| Étape | Qui | Ce qui se passe |
|---|---|---|
| Inscription `/signup` | Public | Nom, prénom, e-mail professionnel, téléphone (facultatif), mot de passe, confirmation, type (Collaborateur ou Formateur). Le compte est créé au statut `en_attente`, sans jeton. Le rôle demandé est stocké (`roleDemande`). |
| Notification | Serveur | Les administrateurs reçoivent « Nouvelle demande d'accès » (lien vers `/admin/demandes`). |
| Décision | Administrateur | `/admin/demandes` : Consulter, Approuver (rôle attribué : collaborateur ou formateur, jamais administrateur), Refuser (motif facultatif), Désactiver. Chaque action est journalisée et notifiée à la personne. |
| Connexion `/login` | Tous | Le serveur vérifie l'e-mail, le mot de passe et le statut, puis renvoie le rôle. Le frontend redirige vers `/<rôle>/dashboard`. |

Messages de connexion (code renvoyé par `POST /api/auth/login`) :

| Code | HTTP | Titre affiché |
|---|---|---|
| `COMPTE_INEXISTANT` | 401 | Compte inexistant |
| `IDENTIFIANTS_INCORRECTS` | 401 | Identifiants incorrects |
| `COMPTE_EN_ATTENTE` | 403 | Compte en attente d'approbation |
| `COMPTE_REFUSE` | 403 | Demande non approuvée |
| `COMPTE_SUSPENDU` / `COMPTE_ARCHIVE` | 403 | Compte désactivé |
| `TROP_DE_TENTATIVES` | 429 | Trop de tentatives (5 échecs en 15 minutes) |
| `CHAMPS_MANQUANTS` | 400 | Champs obligatoires |
| (réseau) | — | Serveur injoignable |
| (5xx) | — | Erreur serveur |

Note de sécurité : distinguer « compte inexistant » et « mot de passe incorrect »
permet de savoir si une adresse est inscrite. C'est une demande explicite de la
direction de projet ; la limitation à 5 tentatives par 15 minutes réduit le risque.
La DSI peut demander un message unique ; il suffit alors de fusionner les deux cas
dans `Routes/comptesRoutes.js`.

`AUTO_ACTIVER_COLLABORATEURS` vaut désormais `false` par défaut : toute inscription
attend l'approbation d'un administrateur.

## 2. Routes du frontend

Gardes (dans `App.jsx`) : `RoleGuard` (connexion obligatoire, compte actif, rôle
autorisé, sinon page « Accès refusé »), `PublicRoute` (un utilisateur connecté qui
ouvre `/login` ou `/signup` est renvoyé vers son tableau de bord), page 404 dans
chaque espace et sur le site public. La session est restaurée à l'actualisation
(`AuthContext`, validation par `GET /api/users/me`).

### Public
`/login`, `/signup`, `/forgot-password`, `/reinitialiser-mot-de-passe`.
Anciennes adresses redirigées : `/register` → `/signup`, `/mot-de-passe-oublie` → `/forgot-password`.

### Collaborateur
| Route | Page | Appels backend |
|---|---|---|
| `/collaborateur/dashboard` | Tableau de bord | `GET /api/pedagogie/tableau-de-bord`, `/api/notifications`, `/api/pedagogie/mes-evaluations`, `/api/kb/documents`, `/api/formations/mes-formations` |
| `/collaborateur/formations` | Mes formations (dates, formateurs, activités) | `GET /api/formations/mes-formations`, `/api/pedagogie/mes-activites` |
| `/collaborateur/parcours` | Mon parcours | `GET /api/pedagogie/tableau-de-bord` |
| `/collaborateur/competences` | Mes compétences (acquises / à développer) | `GET /api/pedagogie/tableau-de-bord` |
| `/collaborateur/evaluations` | Mes évaluations | `GET /api/pedagogie/mes-evaluations`, `POST /api/pedagogie/evaluations/:id/reponses` |
| `/collaborateur/attestations` | Mes attestations | `GET /api/pedagogie/mes-attestations`, `/attestations/:id.pdf` |
| `/collaborateur/bibliotheque` | Bibliothèque pédagogique | `GET /api/kb/documents`, `/api/kb/recherche`, `/api/kb/documents/:id/fichier` |
| `/collaborateur/assistant`, `/parcours-ia` | Assistant IA (interface, IA non activée) | `GET /api/ai/etat` |
| `/collaborateur/profil` | Mon profil | `GET/PUT /api/users/me` |

### Formateur
| Route | Page | Appels backend |
|---|---|---|
| `/formateur/dashboard` | Tableau de bord | `GET /api/pedagogie/tableau-de-bord`, `/api/notifications`, `/api/pedagogie/activites`, `/api/kb/documents` |
| `/formateur/formations` | Mes formations (suivi complet) | `GET /api/pedagogie/formations`, `/api/pedagogie/formations/:id` |
| `/formateur/groupes` | Mes groupes | `GET /api/pedagogie/formations/:id` |
| `/formateur/participants` | Gestion des participants | `GET /api/pedagogie/formations/:id` |
| `/formateur/exercices` | Exercices et activités | `GET /api/pedagogie/activites`, `POST /api/pedagogie/formations/:id/activites`, `PUT/DELETE /api/pedagogie/activites/:id` |
| `/formateur/evaluations` | Évaluations (création, notes, commentaires) | `/api/pedagogie/formations/:id/evaluations`, `/api/pedagogie/evaluations/:id/…` |
| `/formateur/knowledge-bank` | Knowledge Bank / Capitalisation | `/api/kb/…` |
| `/formateur/assistant` | Assistant IA (interface, IA non activée) | `GET /api/ai/etat` |
| `/formateur/profil` | Mon profil | `GET/PUT /api/users/me` |

Ancienne adresse : `/formateur/suivi` → `/formateur/formations`.

### Administrateur
| Route | Page | Appels backend |
|---|---|---|
| `/admin/dashboard` | Tableau de bord | `GET /api/pedagogie/tableau-de-bord` |
| `/admin/comptes` | Gestion des comptes | `/api/admin/users…` |
| `/admin/demandes` | Demandes d'inscription | `GET /api/admin/demandes`, `POST /api/admin/demandes/:id/approuver|refuser` |
| `/admin/collaborateurs`, `/admin/formateurs` | Comptes filtrés par rôle | `GET /api/admin/users?role=…` |
| `/admin/formations` | Gestion des formations | `/api/formations…` |
| `/admin/groupes` | Gestion des groupes | `/api/groupes…` |
| `/admin/knowledge-bank` | Knowledge Bank | `/api/kb…` |
| `/admin/budget-roi` | Budget et ROI | `GET /api/pedagogie/budget`, `PUT /api/pedagogie/formations/:id/budget` |
| `/admin/analytics` | Analytics et Reporting | `/api/pedagogie/rapports…`, `/api/pedagogie/formations…` |
| `/admin/documents` | Gestion documentaire | `/api/documents…` |
| `/admin/notifications` | Notifications | `/api/notifications…` |
| `/admin/activites` | Journal d'activité | `GET /api/admin/audit` |
| `/admin/parametres` | Paramètres et permissions | `GET /api/admin/permissions` |
| `/admin/octogo-ai…` | Génération IA (interfaces, IA non activée) | `/api/ai/etat`, `/api/generation-ia/options` |

Modules existants conservés : participants, programmes, génération (modèles), agenda,
e-mails, devis et activité du site, paramètres IA, profil.
Anciennes adresses : `/admin` → `/admin/dashboard`, `/admin/users` → `/admin/comptes`,
`/admin/activity` → `/admin/activites`, `/admin/settings` → `/admin/parametres`,
`/admin/suivi-pedagogique` et `/admin/rapports` → `/admin/analytics`.

## 3. Points connus

- `GET /api/devis` n'existe dans aucune version du backend : la page « Devis & activité
  du site » affiche l'activité, sans liste de devis (module hors priorité).
- Le ROI financier n'est pas calculé : il faudrait des données de gains que la
  plateforme ne possède pas. Budget, coût réel, coût par participant et indicateurs
  pédagogiques mesurés sont affichés.
- Les permissions sont exposées en lecture seule (matrice appliquée par le serveur) :
  elles ne sont pas modifiables depuis l'interface.

## 4. Déploiement

Frontend (Vercel) : variable `VITE_API_URL=https://biat-octogo.onrender.com/api`,
fichier `frontend/vercel.json` (réécriture SPA, pour que l'actualisation et les liens
directs ne renvoient pas 404). Si le projet Vercel n'a pas `frontend` comme dossier
racine, placer `vercel.json` dans le dossier racine configuré.

Backend (Render) : `JWT_SECRET`, `CORS_ORIGINS=https://biatoctogo.vercel.app`,
`APP_URL=https://biatoctogo.vercel.app`, `AUTO_ACTIVER_COLLABORATEURS=false`,
`IA_ACTIVEE=false`. Créer le premier administrateur avec `node scripts/create-admin.js`.
