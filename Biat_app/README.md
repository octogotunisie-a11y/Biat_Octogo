# BIAT Formation — application web (React/Vite + Express)

Plateforme de formation de la BIAT Skills Academy, conçue par OCTOGO Formation & Conseil.
Trois espaces : **Administrateur**, **Collaborateur**, **Formateur**. Le site public
(accueil, services, contact, inscription) sert de porte d'entrée.

> Phase actuelle : **IA non activée** (`IA_ACTIVEE=false`). Les écrans IA sont prêts mais
> n'appellent aucun modèle. Voir `docs/ARCHITECTURE-IA.md` pour l'intégration future.

## Structure

```
Biat_app/
├── backend/            API Express (Node 18+), données en fichiers JSON
│   ├── server.js       point d'entrée, montage des routes
│   ├── Routes/         une route par module (comptes, formations, quiz, fichiers, kb…)
│   ├── services/       logique métier (comptes, quiz, documents, notifications…)
│   ├── middleware/     auth.js : authenticate + requireRole (contrôle côté serveur)
│   ├── security/       mots de passe, rôles, journal d'audit
│   ├── store/          accès aux fichiers JSON + migrations (store/migrations/NNN_*.js)
│   ├── ai/             moteur IA central (désactivé) : fournisseurs, tâches, quotas
│   ├── kb/             Knowledge Bank : extraction, recherche par mots-clés
│   ├── data/           données JSON (DATA_DIR) — NE PAS versionner de vraies données
│   └── tests/          tests d'intégration (node --test)
├── frontend/           React 19 + Vite 7 + Tailwind 4
│   ├── public/         fichiers servis tels quels (biat.png : logo et favicon)
│   └── src/
│       ├── App.jsx     routes et gardes (RoleGuard, PublicRoute), pages chargées à la demande
│       ├── config/     api.js (VITE_API_URL), roles.js, theme.js
│       ├── layouts/    AdminLayout (admin), EspaceLayout (collaborateur, formateur)
│       ├── components/ sidebar admin, kit UI, documents, Knowledge Bank, pédagogie, IA
│       └── pages/      admin/, espace/, quiz/, documents/, ia/ + pages publiques
└── docs/               documentation fonctionnelle et technique
```

## Prérequis

- Node.js 18 ou plus récent (20 LTS conseillé) : `node -v`
- npm (fourni avec Node.js)

## Installation et lancement sous Windows (invite de commandes CMD)

Ouvrir **deux** fenêtres CMD. Remplacer `C:\chemin\vers` par le dossier où le dépôt est cloné.

### 1. Backend (fenêtre 1)

```bat
cd C:\chemin\vers\Biat_Octogo\Biat_app\backend
npm install
copy .env.example .env
notepad .env
```

Dans `.env`, renseigner au minimum `JWT_SECRET` (générer une valeur avec la commande
ci-dessous, puis la coller) ; laisser `IA_ACTIVEE=false`.

```bat
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

Créer le premier administrateur (le mot de passe est demandé au clavier, jamais affiché) :

```bat
npm run create-admin
```

Démarrer l'API (http://localhost:5000) :

```bat
npm run dev
```

Vérification : ouvrir http://localhost:5000/api/test dans le navigateur (« Backend OK »).

### 2. Frontend (fenêtre 2)

```bat
cd C:\chemin\vers\Biat_Octogo\Biat_app\frontend
npm install
npm run dev
```

Ouvrir http://localhost:5173. En local, laisser `VITE_API_URL` vide : Vite relaie `/api`
vers `http://127.0.0.1:5000` (voir `vite.config.js`).

### 3. Tests et build

```bat
cd C:\chemin\vers\Biat_Octogo\Biat_app\backend
npm test

cd C:\chemin\vers\Biat_Octogo\Biat_app\frontend
npm run build
```

`npm test` lance les tests d'intégration du backend : chaque test démarre son propre
serveur sur un dossier de données temporaire (aucune donnée réelle n'est touchée).

## Variables d'environnement

- `backend/.env.example` : toutes les variables du backend, commentées, sans secret.
- `frontend/.env.example` : `VITE_API_URL` (adresse de l'API **avec** `/api`).

Ne jamais versionner `.env`. En production :

| Hébergeur | Variable | Valeur |
|---|---|---|
| Render (backend) | `NODE_ENV` | `production` |
| Render | `JWT_SECRET` | valeur forte, propre à la production |
| Render | `CORS_ORIGINS` | `https://biatoctogo.vercel.app` |
| Render | `APP_URL` | `https://biatoctogo.vercel.app` |
| Render | `DATA_DIR`, `STORAGE_DIR` | dossiers du **disque persistant** (sinon données perdues au redéploiement) |
| Render | `IA_ACTIVEE` | `false` |
| Vercel (frontend, Root Directory `Biat_app/frontend`) | `VITE_API_URL` | `https://biat-octogo.onrender.com/api` |

## Rôles et espaces

| Rôle | Entrée | Création du compte |
|---|---|---|
| Administrateur | `/admin/dashboard` | `npm run create-admin` ou un autre administrateur |
| Collaborateur | `/collaborateur/dashboard` | inscription publique (`/signup`) puis approbation, ou création par l'admin |
| Formateur | `/formateur/dashboard` | idem |

Les droits sont contrôlés **côté serveur** (`middleware/auth.js`, puis contrôle par
ressource dans chaque route). Le frontend ne fait que masquer ce qui n'est pas autorisé.

## Documentation

- `docs/AUDIT-BIAT-FORMATION-2026-12.md` : audit complet (décembre 2026), état, tests, tâches restantes.
- `docs/ARCHITECTURE-IA.md` : où et comment brancher les services d'IA.
- `docs/QUIZ-DOCUMENTS-ET-STOCKAGE.md`, `docs/ACCES-ROUTES-ET-TABLEAUX-DE-BORD.md`,
  `docs/MODULE-*.md`, `docs/PHASE-1-IA-NON-ACTIVEE.md` : documentation par module.
