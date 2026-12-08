# Module 1 — Comptes, rôles et permissions

## Ce que fait le module

- **Trois rôles BIAT** : `admin`, `collaborateur`, `formateur`. Le rôle historique `client` (site vitrine Octogo) est conservé et garde son tableau de bord `/dashboard-client`.
- **Inscription publique** (`/register`) limitée à deux choix : Collaborateur ou Formateur. Un compte administrateur ne peut pas être créé par l'inscription.
- **Statuts de compte** : `actif`, `en_attente`, `suspendu`, `archive`.
  - Collaborateur : actif dès l'inscription (réglable par `AUTO_ACTIVER_COLLABORATEURS` et `DOMAINES_PROFESSIONNELS`).
  - Formateur : en attente jusqu'à validation par un administrateur.
- **Redirection après connexion** : admin → `/admin`, collaborateur → `/collaborateur`, formateur → `/formateur`, client → `/dashboard-client`.
- **Permissions vérifiées côté serveur** à chaque requête : le rôle et le statut sont relus dans les données, pas dans le jeton. Un compte suspendu, archivé ou dont le rôle change perd ses sessions immédiatement.
- **Mots de passe** hachés (bcrypt, coût 12). Politique : 10 caractères minimum, majuscule, minuscule, chiffre. Les mots de passe existants en clair sont hachés automatiquement au premier démarrage (migration `001`), sans changer leur valeur.
- **Mot de passe oublié** : lien à usage unique valable 1 heure, envoyé par SMTP. L'admin peut aussi fixer un mot de passe provisoire.
- **Limitation** : 5 échecs de connexion par e-mail et adresse IP bloquent 15 minutes.
- **Journal d'audit** (`/admin/activity`) : connexions, inscriptions, changements de rôle et de statut, mots de passe. Sans mot de passe, jeton ni hash.
- **Gestion des utilisateurs** (`/admin/users`) : recherche, filtres (rôle, statut, département), création de tout type de compte, modification, validation, suspension, réactivation, archivage, mot de passe, historique.

## Installation (poste Windows ou Linux)

```bash
cd Biat_app/backend
npm install                 # ajoute bcryptjs, helmet, dotenv
copy .env.example .env      # Linux/macOS : cp .env.example .env
# Renseigner JWT_SECRET dans .env (voir la commande indiquée dans le fichier)
npm run create-admin        # crée un administrateur (saisie au clavier)
npm run dev                 # au démarrage, la migration 001 hache les mots de passe existants
npm test                    # 10 tests : rôles, statuts, permissions, audit, limitation
```

```bash
cd Biat_app/frontend
npm install
npm run dev                 # http://localhost:5173
```

## API

| Méthode | Route | Accès |
| --- | --- | --- |
| POST | `/api/auth/register` | public (collaborateur, formateur) |
| POST | `/api/auth/login` | public |
| POST | `/api/auth/logout` | connecté — ferme toutes ses sessions |
| POST | `/api/auth/forgot-password` | public — réponse identique que le compte existe ou non |
| POST | `/api/auth/reset-password` | public, avec le jeton reçu |
| GET / PUT | `/api/users/me` | connecté |
| PUT | `/api/users/me/password` | connecté |
| GET / POST | `/api/admin/users` | admin |
| GET / PUT / DELETE | `/api/admin/users/:id` | admin (DELETE = archivage) |
| PATCH | `/api/admin/users/:id/status` | admin |
| POST | `/api/admin/users/:id/reset-password` | admin |
| GET | `/api/admin/audit` | admin |

Modules existants désormais réservés à l'admin côté serveur : formations, participants, groupes, programmes, agenda, e-mails. Génération : admin et client. Documents et notifications : tout compte connecté.

## Données (fichiers JSON, `backend/data/`)

| Fichier | Contenu |
| --- | --- |
| `users.json` | comptes ; nouveaux champs `prenom`, `nom`, `status`, `tokenVersion`, `profil` |
| `audit_logs.json` | journal d'audit (20 000 entrées max.) |
| `password_resets.json` | empreintes SHA-256 des liens de réinitialisation |
| `_migrations.json` | migrations déjà appliquées |

Toute nouvelle donnée passe par `backend/store/index.js`. Les évolutions de structure se font par un script `backend/store/migrations/NNN_nom.js`, exécuté une seule fois au démarrage.

## Limites et points à traiter

- Les fichiers `backend/data/users.json`, `database.json` et des devis PDF sont encore versionnés dans GitHub avec d'anciens mots de passe en clair. Ils restent dans l'historique du dépôt : **changer ces mots de passe** et retirer ces fichiers du suivi Git dans une prochaine étape.
- `/uploads` est servi sans authentification : à protéger avec le module Knowledge Bank (module 4).
- La limitation des tentatives est en mémoire : elle repart à zéro au redémarrage du serveur.
- Sans SMTP configuré, le lien « mot de passe oublié » n'est pas envoyé (il est seulement affiché dans la console du serveur en développement) ; l'admin fixe alors un mot de passe provisoire.
- Authentification unique BIAT (SSO / Active Directory) : à prévoir si la DSI le demande.
