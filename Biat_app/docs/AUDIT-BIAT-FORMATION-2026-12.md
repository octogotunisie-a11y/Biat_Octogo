# Audit complet — application BIAT Formation

**Date** : 9 décembre 2026 · **Périmètre** : dépôt `octogotunisie-a11y/Biat_Octogo`, dossier `Biat_app` (branche `main` = `fe403f7`, corrections sur la branche `claude/project-thread-4584zt`) · **Environnement de test** : conteneur local (Node 22, Chromium/Playwright), données fictives isolées dans un dossier temporaire. La production (Render, Vercel) n'est pas joignable depuis cet environnement : **aucun test n'a été fait sur la production**.

---

## 1. Résumé exécutif

**État général.** L'application est fonctionnelle de bout en bout sur ses trois espaces (Administrateur, Collaborateur, Formateur). Les 54 pages des trois sidebars s'ouvrent, chargent des données réelles depuis l'API et ne produisent aucune erreur JavaScript ni erreur d'API après corrections. Les parcours clés ont été exécutés réellement : inscription → demande en attente → approbation/refus → connexion → redirection par rôle ; formation → groupe → quiz → envoi au groupe → réponses → correction automatique et manuelle → publication des résultats → consultation par le collaborateur ; import, téléchargement et cloisonnement des documents.

**Niveau de maturité.** Prototype avancé / pré-recette. Le socle métier (comptes, rôles, formations, groupes, quiz, documents, Knowledge Bank, suivi pédagogique, notifications, journal) est en place et testé (92 tests backend). Ce n'est pas encore une application de production pour la BIAT : stockage en fichiers JSON, pas de base de données, hébergement non validé par la DSI, données d'exécution versionnées dans Git.

**Principaux problèmes trouvés.**

| Gravité | Problème | Statut |
|---|---|---|
| **Critique** | `backend/data/users.json` (versionné dans GitHub) contient un compte administrateur `admin@octogo.com` dont le mot de passe est `admin123` (haché, mais trivial et vérifié). Si la production utilise ce fichier, n'importe qui peut se connecter en administrateur. | **Non corrigé** (données d'exécution : action de Fredj requise, voir §10) |
| **Critique** | `backend/database.json` (versionné) contenait des mots de passe **en clair**. | Fichier supprimé du dépôt (inutilisé) ; reste dans l'historique Git → changer ces mots de passe |
| Haute | Ancien module `/api/documents` : tout utilisateur connecté pouvait **télécharger et renommer le document d'un autre** (contrôle de propriété absent). | Corrigé + test |
| Haute | Erreurs serveur renvoyées en page HTML avec la pile d'appels et les chemins du serveur (ex. JSON mal formé). | Corrigé + test |
| Moyenne | Écran « Devis & activité du site » : appel à `/api/devis` qui n'existe pas (404), tuile « Formations » affichant le nombre de devis. | Écran retiré du menu, ancienne adresse redirigée vers le journal |
| Moyenne | Chatbot « assistant virtuel d'OCTOGO » sur le site public : faux assistant à mots-clés, marque OCTOGO, 5 liens vers des pages inexistantes. | Retiré |
| Moyenne | Logo BIAT et favicon cassés (`/biat.png` absent, chemin `/src/images/biat.png` faux en production). | Corrigé |
| Moyenne | Notifications admin : expéditeur affiché par son identifiant numérique, destinataire absent. | Corrigé |
| Faible | Bundle JavaScript unique de 1,6 Mo ; ~110 fichiers morts (pages Next.js, maquettes, mocks, anciens services) ; dépendances inutilisées. | Corrigé (bundle initial 0,4 Mo) |

**Points forts.** Contrôle des droits côté serveur relu à chaque requête (rôle, statut, révocation des sessions) ; limitation des tentatives de connexion ; mots de passe hachés (bcrypt) ; journal d'audit ; quiz complets (envoi ciblé, correction, exports Excel/PDF) ; documents centralisés avec partage, versions, corbeille ; IA honnêtement désactivée (« IA non activée — intégration prévue », aucun résultat simulé).

**Préparation à l'IA.** Bonne : un moteur central existe déjà (`backend/ai/`), avec interrupteur, fournisseurs, affectation des modèles par tâche, quotas et journal de consommation. Deux tâches ont été ajoutées (assistant administratif, analyse des besoins). Les routes `/api/ia/*` des assistants restent à créer. Voir `docs/ARCHITECTURE-IA.md`.

---

## 2. Analyse du document client

### 2.1 Nature du document

Le seul document client fourni est **« OCTOGO AI — Compte rendu de séance et note argumentaire »** (séance du 25 novembre 2026, Centre de développement des compétences de la BIAT, statut « projet soumis à validation — ne pas diffuser avant accord »). Ce n'est **pas un cahier des charges fonctionnel** : il ne décrit ni écrans, ni sidebars, ni rôles applicatifs, et précise lui-même : « Il ne contient pas de proposition chiffrée, pas de périmètre fonctionnel détaillé, pas de dossier de sécurité ». La liste des rubriques des trois dashboards provient de la demande d'OCTOGO (Fredj), pas du client. La comparaison ci-dessous distingue donc :

- **[CR]** : exigence ou attente exprimée dans le compte rendu client ;
- **[OCT]** : rubrique demandée par OCTOGO pour les dashboards.

### 2.2 Exigences extraites du compte rendu

| # | Exigence [CR] | Type | Section du CR |
|---|---|---|---|
| E1 | Aucun déploiement, aucune donnée réelle, aucune interconnexion avant validation de la DSI | Contrainte bloquante | §11 |
| E2 | Sécurité, hébergement, flux de données, services d'IA, conformité tunisienne : autorité exclusive de la DSI ; documentation à produire (architecture d'hébergement, cartographie des flux, inventaire des services IA, cloisonnement, journalisation, gestion des accès) | Sécurité | §11 |
| E3 | Distinguer clairement ce qui existe de ce qui reste à produire (fonctions opérationnelles / à développer / jeux de données / environnement) | Gouvernance | §2 |
| E4 | Produire, à partir de supports métiers, des parcours structurés et évaluables (cours, présentations, exercices, cas, questionnaires) | Pédagogique / IA | §3 |
| E5 | Formaliser le savoir didactique et le savoir-faire des formateurs expérimentés ; organiser la transmission formateur sortant → entrant | Pédagogique / KB | §3, §9 |
| E6 | Contenu de référence normalisé, tenu à jour, avec responsable de mise à jour identifié | Documentaire | §3, §9 |
| E7 | Banque de savoir-faire : consigner, protéger (gouvernance des accès, confidentialité, propriété), développer (versions) | Knowledge Bank | §9 |
| E8 | Contenus produits validés par des experts habilités avant toute publication ; arbitrages par les responsables habilités | Processus | §4, §6 |
| E9 | Traçabilité besoin → compétence visée → objectif pédagogique → modalité | Pédagogique | §3, §5 |
| E10 | Parcours amont (WeLearn) / présentiel (pratique) / aval (réactivation, évaluation, certification) | Pédagogique | §6 |
| E11 | Deux configurations : avec ou sans interconnexion WeLearn ; la configuration sans interface doit rester pleinement opérante (publication manuelle) | Intégration | §6 |
| E12 | Huit niveaux de mesure : réalisation, satisfaction, apprentissage, rétention, transfert, transformation, impact opérationnel, impact stratégique ; mesures de référence, intermédiaires, différées | Reporting | §7 |
| E13 | ROI = (bénéfices attribuables − coût complet) / coût complet × 100 ; ROE si monétisation non fiable ; aucun gain annoncé avant mesure | Reporting | §7 |
| E14 | Suivi budgétaire : budget alloué, dépenses réalisées, engagements, prévisions, coût prévisionnel à la clôture, solde, écarts et alertes ; budget N+1 par scénarios | Budget | §8 |
| E15 | Time to Competency comme indicateur central | Reporting | §5, §12 |
| E16 | Suivi des consommations d'IA, plafonds et alertes | IA / Budget | §8, §11 |
| E17 | Transfert Hot Label : code source, documentation technique et fonctionnelle, procédures de déploiement, portabilité des données, inventaire des licences et dépendances, redéploiement autonome | Livrable | §10 |
| E18 | Équité territoriale (participants des régions) | Organisation | §3, §6 |
| E19 | Indicateurs d'évaluation : stratégique, pédagogique, digital, opérationnel, patrimonial (volume de savoir formalisé), économique, budgétaire, technologique | Reporting | §12 |

**Fonctionnalités obligatoires** (conditionnent toute suite) : E1, E2, E3, E8, E17. **Fonctionnalités cœur** : E4 à E7, E9, E12 à E14. **Secondaires / à instruire** : E10, E11, E15, E16, E18, E19.
**Rôles** cités : DRH, BIAT Skills Academy (centre), experts métiers validateurs, formateurs, participants, DSI, fonctions financières. **Contraintes métier** : validation humaine, pas de chiffre annoncé avant mesure, indépendance technologique de la BIAT.

---

## 3. Diagnostic technique

### 3.1 Architecture

| Élément | Constat |
|---|---|
| Frontend | React 19, Vite 7, React Router 7, Tailwind 4 + styles en ligne, `lucide-react`, `recharts`. Point d'entrée `src/main.jsx` → `App.jsx` (routes, gardes `RoleGuard`, `PublicRoute`, 404, « Accès refusé »). Layouts : `AdminLayout` (sidebar `components/admin/AdminSidebar.jsx`), `EspaceLayout` (collaborateur et formateur). Configuration API : `src/config/api.js` (`VITE_API_URL`). |
| Backend | Express 4 (`server.js`), routes dans `Routes/`, logique dans `services/`, `middleware/auth.js` (jeton JWT + compte relu à chaque requête), `security/` (bcrypt, rôles, audit), `store/` (collections JSON avec écriture atomique et migrations numérotées). |
| Données | Fichiers JSON dans `DATA_DIR` (défaut `backend/data`), fichiers déposés dans `STORAGE_DIR` (défaut `backend/storage`, non servi en statique). **Pas de base de données.** Sur Render sans disque persistant, les données sont perdues à chaque redéploiement. |
| API | ~25 modules montés sous `/api` : comptes, admin, formations, groupes, pedagogie, quiz, fichiers, kb, notifications, generation-ia, admin/ai, participants, programmes, agenda, emails, documents (ancien), generation (modèles). 404 JSON pour toute route inconnue. |
| Authentification | JWT (8 h par défaut), révocation à la déconnexion (`tokenVersion`), statut relu à chaque requête (suspension effective immédiatement — testé), 5 échecs / 15 min par e-mail et IP. Jeton stocké dans `localStorage` (exposé en cas de XSS : à migrer vers un cookie `HttpOnly` avant production). |
| Sécurité | `helmet`, CORS restreint par `CORS_ORIGINS`, mots de passe ≥ 10 caractères avec majuscule, minuscule, chiffre. Absents : `trust proxy` (sur Render l'IP vue est celle du proxy), politique CSP adaptée (polices et icônes chargées depuis des CDN externes), antivirus sur les fichiers déposés. |
| Stockage documentaire | Documents centralisés (`/api/fichiers`) : dossiers, partage avec utilisateurs/formations, versions, corbeille, accès global validé par l'admin, aperçu, contrôle du contenu réel des fichiers. Knowledge Bank (`/api/kb`) : dépôt, validation, versions, visibilité personnel / partagé / global, recherche par mots-clés. L'ancien module `/api/documents` subsiste (écran « Bibliothèque documentaire », hors menu). |
| Dépendances | Backend : 13 dépendances, toutes utilisées (`@anthropic-ai/sdk` n'est appelé que si l'IA est activée). Frontend : `docx`, `pdf-lib`, `typescript`, `@types/react*` inutilisés → retirés. |
| Build | `npm run build` : OK. Avant : avertissements (`@import` Tailwind en double, clé `position` en double dans la sidebar) et bundle de 1,6 Mo. Après : aucun avertissement hors taille, bundle initial 403 Ko (120 Ko gzip) grâce au chargement des pages à la demande. |

### 3.2 Problèmes identifiés (fichier, gravité, correction)

| # | Fichier / localisation | Problème | Gravité | Correction |
|---|---|---|---|---|
| D1 | `backend/data/users.json` | Compte admin `admin@octogo.com` / `admin123` + 3 comptes « client » de démonstration versionnés | Critique | **À faire par Fredj** : changer le mot de passe (ou archiver le compte) en production, retirer les données d'exécution du suivi Git |
| D2 | `backend/database.json` | Mots de passe en clair (fichier inutilisé, lu seulement par `database.js` inutilisé) | Critique | Supprimés ; rotation des mots de passe concernés |
| D3 | `backend/Routes/documentsRoutes.js` (`GET /:id/download`, `PUT /:id/rename`) | Pas de contrôle de propriété (IDOR) | Haute | Corrigé : propriétaire ou admin, 404 sinon |
| D4 | `backend/Routes/documentsRoutes.js` (`authenticate` local) | Remplaçait le `req.user` vérifié par le contenu brut du jeton | Moyenne | Corrigé : réutilise `req.user` |
| D5 | `backend/server.js` | Pas de gestionnaire d'erreurs : page HTML avec pile d'appels | Haute | Corrigé : réponses JSON (400, 413, 500) |
| D6 | `frontend/src/pages/admin/AdminDevisActivite.jsx` | `/api/devis` inexistant (404), indicateurs faux | Moyenne | Écran retiré, `/admin/devis-activite` → `/admin/activites` |
| D7 | `frontend/src/pages/chatbot.jsx` | Faux assistant OCTOGO, liens morts (`/articles`, `/coaching`, `/formations`, `/parcours`, `/team-building`) | Moyenne | Retiré |
| D8 | `frontend/index.html`, `Footer.jsx`, `AdminSidebar.jsx`, `Navbar.jsx` | `/biat.png` inexistant ; `/src/images/biat.png` (casse incorrecte, chemin de développement) | Moyenne | `public/biat.png` créé, chemins unifiés |
| D9 | `backend/Routes/notificationsRoutes.js`, `AdminNotifications.jsx` | Expéditeur = identifiant numérique, destinataire non affiché | Moyenne | Noms résolus côté serveur |
| D10 | `frontend/src/styles.css` l. 398 | `@import "tailwindcss"` en double, après d'autres règles | Faible | Supprimé |
| D11 | `AdminSidebar.jsx` l. 286 | Clé `position` en double | Faible | Corrigé (comportement inchangé) |
| D12 | `frontend/src/` | 103 fichiers jamais importés (pages Next.js `page.tsx`, `layout.tsx`, maquettes, mocks, anciens services, ancien moteur d'évaluation, `auth.jsx` avec identifiants en dur) | Faible | Supprimés (liste §8) |
| D13 | `frontend/` | `vite.config.ts` (plugins non installés), `tsconfig.json`, `eslint.config.mjs` (Next.js), `drizzle.config.json` (PostgreSQL inexistant) | Faible | Supprimés |
| D14 | `App.jsx` | Toutes les pages dans un seul bundle | Faible | Chargement à la demande (`React.lazy`) |
| D15 | Rôle `client` et `/dashboard-client`, `/generation-programme` | Héritage du site OCTOGO, aucun parcours BIAT ne crée de compte « client » | Faible | Conservé ; à décider (§10) |
| D16 | « Participants (annuaire) » (`/api/participants`) | Annuaire séparé des comptes collaborateurs : doublon de données | Faible | Conservé ; à fusionner ou retirer (§10) |
| D17 | Bibliothèque documentaire ancienne (`/admin/documents-historique`, `/api/documents`) | Doublon de la Gestion documentaire, fichiers hors `STORAGE_DIR` | Faible | Conservé (sécurisé), à retirer après vérification de la migration 004 en production |
| D18 | `backend/uploads/devis/*.pdf` (5 PDF) versionnés | Devis OCTOGO potentiellement nominatifs dans le dépôt BIAT | Moyenne | Non supprimés (données) : à retirer après accord |
| D19 | Polices/icônes chargées depuis des CDN (`cdn.jsdelivr.net`, Google Fonts) | Flux sortants à déclarer à la DSI | Faible | À héberger localement avant recette |
| D20 | `localStorage` pour le jeton | Exposition en cas de XSS | Moyenne | Cookie `HttpOnly` à prévoir |
| D21 | Render sans disque persistant | Perte des JSON et fichiers au redéploiement | Haute (exploitation) | Configurer `DATA_DIR`/`STORAGE_DIR` sur disque persistant |

---

## 4. Comparaison client / application

Statuts : **Conforme et fonctionnel** (vérifié par test) · **Présent mais incomplet** · **Présent mais défectueux** · **Présent uniquement visuellement** · **Absent** · **Impossible à vérifier** · **À améliorer**.

| Fonctionnalité | Exigence | État actuel (vérifié) | Problème constaté | Action nécessaire | Priorité |
|---|---|---|---|---|---|
| Authentification | [OCT] inscription, connexion, rôles ; [CR] E2 gestion des accès | **Conforme et fonctionnel** : inscription en attente, approbation/refus, codes d'erreur distincts, redirection par rôle, révocation, suspension immédiate (tests API + interface) | Jeton en `localStorage` ; compte admin par défaut versionné (D1) | D1 immédiat ; cookie `HttpOnly` | Critique |
| Gestion des comptes et des rôles | [OCT] | **Conforme et fonctionnel** (création, modification, statut, réinitialisation, archivage ; 5 statuts) | — | — | — |
| Dashboard Admin | [OCT] | **Conforme et fonctionnel** (indicateurs réels, raccourcis, export CSV) | Rubriques héritées OCTOGO dans la sidebar (Programmes, Génération (modèles), Agenda, Emails) | Regrouper sous « Outils » ou retirer après décision | Moyenne |
| Dashboard Collaborateur | [OCT] | **Conforme et fonctionnel** (quiz, résultats, documents, parcours, sessions) | Libellés « À faire / Terminées » des formations à côté des quiz : ambigus | Renommer en « Formations à venir / terminées » | Faible |
| Dashboard Formateur | [OCT] | **Conforme et fonctionnel** (quiz envoyés, calendrier, suivi) ; cloisonnement par formation vérifié | Le formateur ne peut pas ajouter de participant (admin uniquement) | Conforme au modèle de droits ; à confirmer | Faible |
| Formations | [CR] E4, E9 ; [OCT] | **Conforme et fonctionnel** : cycle brouillon → validation → publiée → en cours → terminée, sessions, formateurs, participants | Traçabilité besoin → compétence → objectif → modalité partielle (objectifs et domaine, pas de « besoin » ni de lien explicite aux compétences) | Ajouter « besoin d'origine » et compétences visées à la formation | Haute |
| Groupes | [OCT] | **Conforme et fonctionnel** (création, membres notifiés, formateur référent) | — | — | — |
| Gestion des documents | [CR] E6, E7 ; [OCT] | **Conforme et fonctionnel** : import multiple, téléchargement, aperçu, dossiers, partage, versions, corbeille, cloisonnement (testé) | Ancien module en double (D17) | Retirer l'ancien module | Moyenne |
| Knowledge Bank | [CR] E5, E6, E7 | **Présent mais incomplet** : dépôt, validation par l'admin, versions, visibilité, recherche par mots-clés | Pas de « responsable de mise à jour », pas de modèle de fiche « savoir didactique » (découpage, progression, exemples, erreurs typiques), pas de transmission sortant → entrant | Fiche structurée de savoir didactique + responsable + date de revue | Haute |
| Quiz et évaluations | [CR] E4 ; [OCT] | **Conforme et fonctionnel** : création, modification, envoi à une personne / plusieurs / un groupe / une formation, réception, soumission, correction automatique et manuelle, publication, statistiques, exports | Pas de banque de questions réutilisable | Banque de questions | Moyenne |
| Validation par des experts | [CR] E8 | **Présent mais incomplet** : validation des formations (option quatre yeux), des documents KB et globaux, des générations IA | Pas de rôle « expert validateur » distinct de l'admin | Rôle ou permission « validateur » | Haute |
| Suivi pédagogique (présences, évaluations, compétences, attestations) | [CR] E12 (réalisation, apprentissage) | **Conforme et fonctionnel** pour présences, évaluations, compétences avant/après, attestations PDF (tests backend) | — | — | — |
| Huit niveaux de mesure | [CR] E12 | **Absent** pour satisfaction, rétention, transfert, transformation, impacts | Seuls réalisation et apprentissage sont mesurés | Questionnaires à froid (J+30/J+90), indicateurs de transfert | Haute |
| ROI / ROE | [CR] E13 | **Présent mais incomplet** : ROI explicitement « non calculé » faute de données de gains (honnête, conforme à « aucun gain annoncé avant mesure ») | ROE absent ; formule du CR non implémentée | Saisie des bénéfices attribuables + ROE (objectifs convenus) | Moyenne |
| Budget | [CR] E14 | **Présent mais incomplet** : budget prévu, coût réel, écart, coût par participant | Manquent engagements, prévisions, coût prévisionnel à la clôture, solde, alertes, scénarios N+1 | Étendre `budgets` (§10) | Haute |
| Time to Competency | [CR] E15 | **Absent** | — | Date du besoin → date de validation de la compétence | Moyenne |
| Analytics et reporting | [CR] E19 ; [OCT] | **Présent mais incomplet** : rapports par formation / groupe / collaborateur, export CSV | Indicateurs patrimoniaux, digitaux, opérationnels absents | Compléter avec E12, E15 | Moyenne |
| Notifications | [OCT] | **Conforme et fonctionnel** (par utilisateur et par rôle, lues/non lues, envoi admin) ; affichage corrigé (D9) | E-mail seulement si SMTP configuré (annoncé honnêtement) | Configurer SMTP en production | Faible |
| Journal d'activité | [CR] E2 journalisation | **Conforme et fonctionnel** (module, résultat, filtres) | Fichier JSON local, pas d'export SIEM | Export pour la DSI | Moyenne |
| Paramètres et permissions | [OCT] | **Présent mais incomplet** : matrice des rôles en lecture | Permissions non modifiables depuis l'écran (codées) | Acceptable en phase 1 | Faible |
| Intelligence artificielle | [CR] E4, E16 ; [OCT] | **Présent uniquement visuellement (volontairement)** : écrans prêts, bandeau « IA non activée », moteur central prêt (quotas, consommation) | Aucun modèle — conforme à la décision phase 1 | Voir `docs/ARCHITECTURE-IA.md` | Intégration IA |
| Interconnexion WeLearn | [CR] E10, E11 | **Absent** ; la configuration « sans interface » (publication manuelle) est de fait la seule disponible | — | Export des parcours validés (SCORM/xAPI) à instruire avec la DSI | Faible |
| Hébergement, conformité, documentation DSI | [CR] E1, E2 | **Impossible à vérifier** depuis cet environnement (production injoignable) ; documentation partielle | Pas de dossier d'architecture d'hébergement ni de cartographie des flux | Produire le dossier DSI | Critique (avant toute suite) |
| Transfert Hot Label | [CR] E17 | **Présent mais incomplet** : code, README, `.env.example`, docs par module, tests | Inventaire des licences des dépendances, procédure de redéploiement autonome | Générer l'inventaire des licences, procédure de déploiement | Haute |
| Indépendance BIAT / OCTOGO | [OCT] | **À améliorer** : comptes et données séparés, mais reliquats OCTOGO (rôle client, génération par modèles, devis versionnés, mention « OCTOGO AI » dans les écrans IA) | — | Décider du sort des reliquats (§10) | Moyenne |

### 4.1 Fonctionnalités développées non demandées par le client

| Fonctionnalité | Évaluation | Recommandation |
|---|---|---|
| Agenda (`/admin/agenda`) | Utile (planning des sessions) mais séparé des sessions de formation | Conserver ; à relier aux sessions |
| Emails (`/admin/emails`) | Utile si SMTP ; redondant avec les notifications | Conserver |
| Programmes + Génération (modèles) | Héritage OCTOGO ; assemble des thèmes prédéfinis (pas d'IA) ; redondant avec « Génération programmes » (IA) | Regrouper sous un seul menu après décision |
| Participants (annuaire) | Redondant avec les comptes collaborateurs | Fusionner ou retirer |
| Bibliothèque documentaire (ancienne) | Redondante | Retirer après vérification de la migration |
| Espace client / site vitrine (services, clients, bibliothèque sectorielle) | Héritage OCTOGO, complexifie | À décider : site public minimal BIAT |
| Devis & activité du site | Inutile pour la BIAT, défectueux | **Retiré** |
| Chatbot public | Faux assistant, marque OCTOGO | **Retiré** |
| Attestations PDF, exports Excel/PDF des quiz | Utiles | Conserver |

---

## 5. Rapport des trois dashboards

Légende État : ✅ fonctionnel vérifié (page ouverte, données réelles, aucune erreur console ni API) · 🟡 fonctionnel mais incomplet · 🔒 IA non activée (volontaire).
« Route fonctionnelle » = ouverte par le navigateur de test avec un compte du rôle, sans 404 ni page blanche (54 pages, 0 anomalie après corrections).

### 5.A Administrateur BIAT (`/admin/*`, rôle `admin`)

| Élément de la sidebar | Fonction exacte | Page | Route | Actions disponibles | Permissions (serveur) | État | Corrections / améliorations |
|---|---|---|---|---|---|---|---|
| Tableau de bord | Vue d'ensemble : comptes, demandes, formations, quiz, documents, sessions, activité | `TableauDeBordAdmin.jsx` | `/admin/dashboard` ✅ | Actualiser, export CSV, raccourcis | `requireRole('admin')` sur `/api/admin/*`, `/api/pedagogie/tableau-de-bord` | ✅ | — |
| Analytics et Reporting | Suivi des formations, référentiel de compétences, rapports par dimension | `AdminSuiviPedagogique.jsx` | `/admin/analytics` ✅ | Ouvrir le suivi, référentiel, rapports, export CSV | admin | 🟡 | Ajouter les 8 niveaux de mesure, Time to Competency |
| Budget et ROI | Budget prévu / coût réel par formation, coût par participant | `AdminBudget.jsx` | `/admin/budget-roi` ✅ | Saisir | admin | 🟡 | Engagements, prévisions, solde, alertes ; ROI/ROE |
| Gestion des comptes | Tous les comptes : création, modification, statut, mot de passe, historique, archivage | `AdminUtilisateurs.jsx` | `/admin/comptes` ✅ | Ajouter, Modifier, Mot de passe, Historique, Archiver, Désactiver, Réactiver, filtre département | admin | ✅ | — |
| Demandes d'inscription | Approuver / refuser les inscriptions publiques | `AdminDemandes.jsx` | `/admin/demandes` ✅ | Filtres (en attente, approuvées, refusées…), Approuver, Refuser | admin | ✅ (testé API) | — |
| Gestion des collaborateurs | Comptes collaborateurs | `AdminUtilisateurs roleFixe="collaborateur"` | `/admin/collaborateurs` ✅ | idem comptes | admin | ✅ | — |
| Gestion des formateurs | Comptes formateurs (spécialités) | `AdminUtilisateurs roleFixe="formateur"` | `/admin/formateurs` ✅ | idem comptes | admin | ✅ | — |
| Gestion des formations | Cycle de vie, sessions, formateurs, participants | `AdminFormations.jsx` | `/admin/formations` ✅ | Nouvelle formation, filtres par statut, transitions | création admin (formateur/collaborateur refusés — testé) | ✅ | Besoin d'origine, compétences visées |
| Gestion des groupes | Groupes rattachés à une formation, formateur référent | `AdminGroupes.jsx` | `/admin/groupes` ✅ | Nouveau groupe, Modifier, Supprimer | admin | ✅ | — |
| Gestion des Quiz | Création, modification, aperçu, envoi ciblé, duplication, fermeture | `quiz/GestionQuiz.jsx` | `/admin/quiz` ✅ | Nouveau, Modifier, Aperçu, Envoyer, Résultats, Dupliquer, Fermer, Supprimer (archivage si envoyé) | admin : tous ; formateur : ses formations | ✅ | Banque de questions |
| Réponses et résultats | Copies, correction manuelle, publication, relances, exports | `quiz/ResultatsQuiz.jsx` | `/admin/quiz-resultats` ✅ | Export Excel/PDF, Relancer, Publier, Voir la copie | admin ; formateur de la formation | ✅ | — |
| Knowledge Bank | Dépôt, validation, versions, recherche | `AdminKnowledgeBank.jsx` | `/admin/knowledge-bank` ✅ | Déposer, filtres de statut, Rechercher, décision, archiver | admin (validation) | 🟡 | Fiche « savoir didactique », responsable de mise à jour |
| Gestion documentaire | Documents centralisés de tous les espaces | `documents/MesDocuments role="admin"` | `/admin/documents` ✅ | Importer, dossiers, Aperçu, Télécharger, Renommer, Partager, Versions, Corbeille, validation globale | admin : tout ; purge réservée admin | ✅ | — |
| Programmes | Programmes de formation (héritage) | `AdminProgrammes.jsx` | `/admin/programmes` ✅ | Générer, Nouveau | admin | 🟡 | Doublon avec Génération : à regrouper |
| Participants (annuaire) | Annuaire indépendant des comptes | `AdminParticipants.jsx` | `/admin/participants` ✅ | Importer CSV, Exporter, Ajouter | admin | 🟡 | Doublon des collaborateurs |
| Agenda | Événements du calendrier | `AdminAgenda.jsx` | `/admin/agenda` ✅ | Nouvel événement, navigation | admin | 🟡 | Relier aux sessions |
| Génération (modèles) | Assemblage de programmes à partir de thèmes prédéfinis (sans IA) | `GenerationProgramme.jsx` | `/admin/generation` ✅ | Démarrer la conception, Nouveau programme | admin, client | 🟡 | Héritage OCTOGO |
| Génération IA (état) | État du moteur IA et des six modules | `ia/ModulesIA.jsx` (`OctogoAIEngine`) | `/admin/octogo-ai` ✅ | Lecture | admin | 🔒 | — |
| Génération programmes | Demandes de génération IA avec validation | `AdminGenerationIA.jsx` | `/admin/octogo-ai/programmes` ✅ | Nouveau programme (refusé tant que l'IA est coupée) | admin | 🔒 | Intégration IA |
| Génération supports | idem, supports | `AdminGenerationIA.jsx` | `/admin/octogo-ai/supports` ✅ | Nouveau support | admin | 🔒 | Intégration IA |
| AI Knowledge Bank | Questions à la KB avec sources | `AIKnowledgeBank` | `/admin/octogo-ai/knowledge` ✅ | Formulaire désactivé | admin | 🔒 | Intégration IA |
| AI Évaluation | Génération de questions | `AIEvaluation` | `/admin/octogo-ai/evaluation` ✅ | Lecture | admin | 🔒 | Intégration IA |
| AI Analyse & Reporting | Analyse des résultats | `AIAnalyse` | `/admin/octogo-ai/analyse` ✅ | Exports des indicateurs | admin | 🔒 | Intégration IA |
| Notifications | Reçues et envoyées, envoi ciblé | `AdminNotifications.jsx` | `/admin/notifications` ✅ | Nouvelle notification, Tout marquer lu, Marquer lu, Supprimer | envoi/suppression : admin | ✅ (corrigé) | — |
| Emails | Composer et historique (SMTP) | `AdminEmails.jsx` | `/admin/emails` ✅ | Envoyer | admin | 🟡 | Dépend de SMTP |
| Journal d'activité | Journal d'audit filtrable | `AdminJournal.jsx` | `/admin/activites` ✅ | Filtres module/résultat, pagination | admin | ✅ | Export pour la DSI |
| Paramètres et permissions | Matrice rôles / modules, comptes par statut | `AdminParametres.jsx` | `/admin/parametres` ✅ | Lecture | admin | 🟡 | Permissions non modifiables |
| Paramètres IA | Fournisseurs, modèles, tâches, quotas, essai | `AdminParametresIA.jsx` | `/admin/parametres-ia` ✅ | Lecture seule (IA coupée) | admin | 🔒 | — |
| Mon profil (menu du haut) | Profil et mot de passe | `espace/MonProfil.jsx` | `/admin/profil` ✅ | Enregistrer, Changer le mot de passe | soi-même | ✅ | — |
| Déconnexion | Révoque la session | sidebar | ✅ (testé) | — | — | ✅ | — |
| ~~Devis & activité du site~~ | — | supprimé | redirigé vers `/admin/activites` | — | — | Retiré | `/api/devis` inexistant |

### 5.B Collaborateur (`/collaborateur/*`, rôle `collaborateur`)

| Élément | Fonction | Page | Route | Actions | Permissions | État | Améliorations |
|---|---|---|---|---|---|---|---|
| Tableau de bord | Quiz à faire, résultats, documents récents, parcours, compétences, sessions | `AccueilEspace.jsx` | `/collaborateur/dashboard` ✅ | Liens vers chaque rubrique | ses données uniquement | ✅ | Libellés formations/quiz |
| Mes formations | Formations affectées, documents partagés | `PagesCollaborateur.jsx` | `/collaborateur/formations` ✅ | Bibliothèque, documents partagés | `mes-formations` filtré (testé) | ✅ | — |
| Mon parcours | En cours / à faire / terminées | idem | `/collaborateur/parcours` ✅ | Lecture | soi | ✅ | Temporalité amont / présentiel / aval (E10) |
| Mes compétences | Acquises / à développer | idem | `/collaborateur/competences` ✅ | Lecture | soi | ✅ | — |
| Mes évaluations | À passer, résultats, retours | `MesEvaluations.jsx` | `/collaborateur/evaluations` ✅ | Répondre | soi | ✅ | — |
| Mes Quiz | À faire, en correction, résultats | `quiz/MesQuiz.jsx` | `/collaborateur/quiz` ✅ | Commencer, enregistrer, soumettre, voir le résultat publié | destinataire uniquement (copie d'autrui → 404, testé) | ✅ | — |
| Mes attestations | Attestations PDF (assiduité ≥ seuil) | `MesAttestations.jsx` | `/collaborateur/attestations` ✅ | Télécharger | soi | ✅ | — |
| Assistant pédagogique | Questions sur les formations | `AssistantIA` | `/collaborateur/assistant` ✅ | Formulaire désactivé | — | 🔒 | Route `/api/ia/assistant` |
| Apprentissage personnalisé | Recommandations de parcours | `AssistantApprentissage` | `/collaborateur/parcours-ia` ✅ | Lien évaluations | — | 🔒 | Tâche `recommandation` |
| Bibliothèque pédagogique | Documents KB autorisés | `EspaceKnowledgeBank.jsx` | `/collaborateur/bibliotheque` ✅ | Rechercher ; « Poser une question (IA) » désactivé | lecture des documents visibles | ✅ | — |
| Mes documents | Espace personnel, partagés, globaux | `MesDocuments role="collaborateur"` | `/collaborateur/documents` ✅ | Nouveau dossier, Importer, Aperçu, Télécharger, Renommer, Partager, Corbeille | propriétaire (document d'autrui → 404, testé) | ✅ | — |
| Mon profil | Profil, mot de passe | `MonProfil.jsx` | `/collaborateur/profil` ✅ | Enregistrer, Changer le mot de passe | soi ; rôle non modifiable (testé) | ✅ | — |
| Déconnexion | | | ✅ testé | | | ✅ | — |

### 5.C Formateur (`/formateur/*`, rôle `formateur`)

| Élément | Fonction | Page | Route | Actions | Permissions | État | Améliorations |
|---|---|---|---|---|---|---|---|
| Tableau de bord | Quiz envoyés, calendrier, suivi, notifications | `AccueilEspace.jsx` | `/formateur/dashboard` ✅ | Raccourcis | ses formations | ✅ | — |
| Mes formations | Formations dont il est formateur | `PagesFormateur.jsx` | `/formateur/formations` ✅ | Ouvrir le suivi (présences, évaluations, observations) | formation non affectée → 403 (testé) | ✅ | — |
| Mes groupes | Groupes de ses formations | idem | `/formateur/groupes` ✅ | Lecture | ses groupes | ✅ | — |
| Gestion des participants | Participants de ses formations | idem | `/formateur/participants` ✅ | Lecture | ses participants | 🟡 | Ajout réservé à l'admin (à confirmer) |
| Exercices et activités | Activités pédagogiques | idem | `/formateur/exercices` ✅ | Nouvelle activité | ses formations | ✅ | — |
| Quiz et questionnaires | Création et envoi à ses participants | `GestionQuiz role="formateur"` | `/formateur/quiz` ✅ | Nouveau, Modifier, Envoyer, Dupliquer, Fermer | envoi limité à ses participants (tests backend) | ✅ | — |
| Évaluations | Évaluations par formation | `EvaluationsFormateur` | `/formateur/evaluations` ✅ | Ouvrir | ses formations | ✅ | — |
| Résultats des participants | Copies, correction, publication, exports | `ResultatsQuiz role="formateur"` | `/formateur/resultats` ✅ | Export Excel/PDF, Publier, Voir la copie | formateur non affecté → 403 (testé) | ✅ | — |
| Assistant pédagogique | Aide à la préparation | `AssistantIA role="formateur"` | `/formateur/assistant` ✅ | Formulaire désactivé | — | 🔒 | Intégration IA |
| Knowledge Bank | Consulter, déposer | `EspaceKnowledgeBank.jsx` | `/formateur/knowledge-bank` ✅ | Ajouter un document, Rechercher | contributeur ; publication après validation admin | 🟡 | Fiche savoir didactique (E5) |
| Mes documents | Espace documentaire | `MesDocuments role="formateur"` | `/formateur/documents` ✅ | idem collaborateur | propriétaire | ✅ | — |
| Mon profil | | `MonProfil.jsx` | `/formateur/profil` ✅ | | soi | ✅ | — |
| Déconnexion | | | ✅ testé | | | ✅ | — |

---

## 6. Rapport des tests

Tous les tests ci-dessous ont été **réellement exécutés** dans le conteneur, sur des données fictives (comptes `*@test.local`, dossier de données temporaire). Aucune donnée réelle ni la production n'ont été touchées.

### 6.1 Tests techniques

| Test | Résultat | Détail |
|---|---|---|
| `npm ci` backend et frontend | Réussi | |
| `npm test` backend (avant) | Réussi | 89/89 |
| `npm test` backend (après) | Réussi | 92/92 (3 nouveaux tests ; ils échouent sur l'ancien code, vérifié) |
| `npm run build` frontend (avant) | Partiellement réussi | Build OK, 2 avertissements (CSS, clé en double), bundle 1,6 Mo |
| `npm run build` frontend (après) | Réussi | Aucun avertissement hors taille ; bundle initial 403 Ko |
| Imports et routes | Réussi | Analyse du graphe d'imports : 0 import cassé ; 103 fichiers non importés supprimés |
| Réponse à un JSON mal formé | Échoué → Réussi | Page HTML avec pile d'appels → JSON 400 |
| Tests en production (Render, Vercel) | Bloqué par un accès manquant | Hôtes injoignables depuis le conteneur (proxy) |
| `npm run lint` | Non testé | ESLint non installé (configuration Next.js orpheline supprimée) |

### 6.2 Scénario API de bout en bout (71 contrôles)

| Domaine | Contrôles | Résultat |
|---|---|---|
| Authentification (connexion, erreurs, inscription en attente, doublon, mot de passe faible, rôle admin interdit à l'inscription, refus, redirection par rôle, déconnexion = révocation) | 14 | Réussi |
| Escalade de privilège via `PUT /users/me` | 1 | Réussi (rôle inchangé) |
| Suspension → session coupée immédiatement | 1 | Réussi |
| Formations (création, transitions, droits, visibilité par rôle) | 7 | Réussi |
| Groupes | 2 | Réussi |
| Quiz (création, modification, envoi au groupe, réception, non-destinataire, soumission, correction auto, correction manuelle formateur, refus formateur tiers, publication, résultat visible, export Excel) | 12 | Réussi |
| Documents (import, téléchargement propriétaire, cloisonnement collaborateur et formateur tiers, liste persistée) | 6 | Réussi |
| Matrice de permissions (16 routes admin × anonyme / collaborateur / formateur) | 17 | 16 Réussi ; `GET /api/documents` renvoie 200 aux non-admins : **conforme** (liste filtrée sur leurs propres documents) — la vraie faille était au téléchargement, corrigée |
| Tableaux de bord API (3 rôles), notifications, état IA | 6 | Réussi |
| `/api/devis` | 1 | Échoué (404, endpoint inexistant) → écran retiré |

### 6.3 Parcours dans le navigateur (Playwright, Chromium)

| Parcours | Avant | Après |
|---|---|---|
| Route protégée sans session → connexion | Réussi | Réussi |
| Route inexistante → page 404 | Réussi | Réussi |
| Compte refusé / mot de passe incorrect → message | Réussi | Réussi |
| Connexion par l'interface et redirection (3 rôles) | Réussi | Réussi |
| Session conservée après actualisation (3 rôles) | Réussi | Réussi |
| Accès croisé → « Accès refusé » (3 rôles) | Réussi | Réussi |
| Déconnexion puis retour au tableau de bord → connexion (3 rôles) | Réussi | Réussi |
| Téléphone 390 px, sans défilement horizontal (collaborateur, admin) | Réussi | Réussi |
| Pages publiques sans erreur JavaScript | Réussi | Réussi |
| Logo / favicon `/biat.png` servi comme image | Échoué (non vérifié avant : absent du dépôt) | Réussi |
| `/admin/devis-activite` → journal | — | Réussi |
| Ouverture des pages des sidebars (31 admin + 12 collaborateur + 12 formateur avant ; 54 après) | 1 page en erreur (Devis : 404 API) | 0 page en erreur, 0 page blanche, 0 erreur console |

Les erreurs `ERR_TUNNEL_CONNECTION_FAILED` observées viennent des polices et icônes chargées depuis des CDN externes, bloquées par le réseau du conteneur (voir D19).

### 6.4 Tests non effectués

| Test | Statut | Raison |
|---|---|---|
| Production Render / Vercel | Bloqué par un accès manquant | Réseau du conteneur |
| Envoi réel d'e-mails | Non testé | Pas de SMTP (comportement sans SMTP vérifié par les tests backend) |
| Fonctions IA réelles | Non testé | IA désactivée par décision (phase 1) |
| Persistance sur Render après redéploiement | Bloqué | Dépend du disque persistant |
| Navigateurs autres que Chromium, lecteurs d'écran | Non testé | |
| Charge et performances serveur | Non testé | |

---

## 7. Rapport des corrections

| # | Ancien problème | Fichier | Modification | Résultat | Validation |
|---|---|---|---|---|---|
| C1 | Téléchargement / renommage du document d'autrui | `backend/Routes/documentsRoutes.js` | Contrôle propriétaire ou admin (404 sinon) ; `req.user` vérifié conservé ; nom borné à 200 caractères | Corrigé | `tests/audit-securite.test.js` (échoue sur l'ancien code) |
| C2 | Erreurs HTML avec pile d'appels | `backend/server.js` | Gestionnaire d'erreurs JSON (400/413/500) | Corrigé | idem |
| C3 | Notifications : ID au lieu du nom | `backend/Routes/notificationsRoutes.js`, `frontend/src/pages/admin/AdminNotifications.jsx` | `destinataireNom`, `auteurNom` | Corrigé | test + capture |
| C4 | Logo / favicon cassés | `frontend/public/biat.png` (déplacé depuis `src/images/BIAT.png`), `Navbar.jsx` | Chemin unique `/biat.png` | Corrigé | parcours Playwright |
| C5 | Écran Devis défectueux | `App.jsx`, `AdminSidebar.jsx`, `AdminNavbar.jsx`, `AdminDevisActivite.jsx` supprimé | Entrée retirée, redirection vers le journal | Corrigé | parcours Playwright |
| C6 | Faux chatbot OCTOGO | `App.jsx`, `pages/chatbot.jsx` supprimé | Retiré du site public | Corrigé | pages publiques sans erreur |
| C7 | Avertissements de build | `styles.css`, `AdminSidebar.jsx` | `@import` et clé en double supprimés | Corrigé | build |
| C8 | Bundle de 1,6 Mo | `App.jsx` | 50 pages en `React.lazy` + `Suspense` | 403 Ko initial | build + 54 pages ouvertes |
| C9 | Fichiers morts | 117 fichiers | Supprimés (liste §8) | Corrigé | build, tests, graphe d'imports |
| C10 | Dépendances inutiles | `frontend/package.json` | `docx`, `pdf-lib`, `typescript`, `@types/react`, `@types/react-dom` retirés | Corrigé | build |
| C11 | Tâches IA manquantes | `backend/ai/taches.js`, `ai/modules.js` | `assistant_admin`, `analyse_besoins` | Ajouté | tests IA 14/14 |
| C12 | Documentation | `README.md`, `docs/ARCHITECTURE-IA.md`, ce rapport | Créés | — | — |

---

## 8. Rapport de nettoyage GitHub

**Branche dédiée** : `claude/project-thread-4584zt` (rien n'est modifié sur `main` ; les fichiers supprimés restent récupérables dans l'historique).

### 8.1 Fichiers supprimés

**Backend (7)** : `Routes/authRoutes.js`, `Routes/collaborateursRoutes.js`, `Routes/formateursRoutes.js` (remplacés par `comptesRoutes.js` et `adminUsersRoutes.js`), `Routes/moteurIA.js` (ancien moteur à règles, jamais monté), `check-routes.js` (diagnostic de l'ancien dossier `routes/`), `database.js` + `database.json` (ancienne base avec mots de passe en clair, jamais lue).

**Frontend — configuration (5)** : `vite.config.ts` (plugins non installés ; Vite utilisait `vite.config.js`), `tsconfig.json`, `eslint.config.mjs` (Next.js), `drizzle.config.json` (PostgreSQL inexistant), `Biat_app/package-lock.json` (vide).

**Frontend — code et ressources (105)** :
- Pages Next.js jamais routées : `src/layout.tsx`, `src/{activity,agenda,documents,exports,groups,notifications,reports,search,sessions,settings,trainers,users}/page.tsx`, `src/emails/**`, `src/participants/**`, `src/programs/**`, `src/trainings/**`.
- Anciennes maquettes et doublons : `src/admin/*` (AdminMock, AdminPanel, UtilisateursRoles + test, useAdminData), `src/client/*` sauf `EspaceClient.jsx` (MesDocuments + test, api/, docStore, generationEngine, ui/, useClientData), `src/evaluation/*` (7 fichiers, ancien moteur d'évaluation remplacé par les quiz), `src/mock/mockStore.jsx`, `src/workflow/seedDemo.js`.
- Anciens fichiers racine : `src/api.js`, `src/auth.jsx` (identifiants de démonstration en dur), `src/catalogueApi.js`.
- Pages non routées : `pages/AIChatWidget.jsx`, `CatalogueAdmin.jsx`, `Coaching.jsx`, `Formations.jsx`, `Parcours.jsx`, `Resultat.jsx`, `TeamBuilding.jsx`, `Test.jsx`, `UsersPage.jsx`, `WelcomeModal.jsx`, `aiService.jsx`, `programmeExport.js`, `programmeGenerator.js`, `admin/AdminCollaborateurs.jsx`, `admin/AdminPlaceholder.jsx`, `admin/AdminDevisActivite.jsx`, `chatbot.jsx`.
- Composants et services non importés : `components/Hero.jsx`, `components/generation/*` (21 fichiers), `components/admin/EmptyState.jsx`, `StatCard.jsx`, `config/contextMessages.js`, `config/theme.js`, `constants/generationConstants.js`, `hooks/useAccess.js`, `hooks/useGenerationRequest.js`, `services/{adminService,documentsService,generationService,kpiCalculator,mockEvaluationGenerator,mockReportGenerator}.js`, `utils/durationCalculator.js`, `styles/responsive.css`.
- Image : `src/images/1.png` (utilisée uniquement par des pages supprimées).

Méthode : graphe d'imports calculé depuis `src/main.jsx` (imports statiques et dynamiques, `require`, `new URL`), recherche des chemins construits (`/src/images/...`, `client${i}`), puis build et ouverture des 54 pages.

### 8.2 Images

| Catégorie | Images |
|---|---|
| Réellement utilisées | `public/biat.png` (favicon, Navbar, Footer, sidebar admin) |
| Utiles mais non utilisées (conservées) | `src/images/clients/client1-20.png` (logos clients OCTOGO), `src/images/secteur/*.jpg` (6 visuels sectoriels) — aucune référence statique ni dynamique ; à supprimer seulement après décision (site BIAT indépendant d'OCTOGO) |
| Inutilisées / supprimées | `src/images/1.png` |
| Référencées mais absentes | aucune après correction (les chemins `src/images/tb/*`, `src/images/coaching/*` appartenaient aux pages supprimées) |

### 8.3 Fichiers conservés volontairement (à décider)

- `backend/data/*.json` versionnés (données d'exécution, dont `users.json` — voir D1), `backend/data/users.json.bak`, `generationRequests.json` / `generation_requests.json` (doublon de nom), `backend/uploads/devis/*.pdf`, `backend/uploads/documents/*` : **non touchés** conformément à la consigne.
- `backend/evaluation/*`, `programmeEngine.js`, `simulationEngine.js` + `data/simulation/`, `documentGenerator.js`, `googleAgendaSync.js` : non importés mais documentés comme points d'intégration ou outils ; à revoir.
- `backend/diagnostic.js`, `backend/test-conformite.js` : scripts manuels.

### 8.4 Nouvelle organisation

Aucune réorganisation de dossiers : la structure actuelle (`pages/admin`, `pages/espace`, `pages/quiz`, `pages/documents`, `pages/ia`, `components/*`, `config/*`) est cohérente une fois les doublons retirés. Déplacer des fichiers aurait cassé l'historique sans gain fonctionnel.

---

## 9. Architecture recommandée pour l'IA

Résumé ; le détail (fichiers, routes, flux, sécurité) est dans `docs/ARCHITECTURE-IA.md`.

- **Point d'entrée unique** : `backend/ai/service.js` (`executer`, `embeddings`). Aucun écran ni route ne doit appeler un fournisseur directement.
- **Modules concernés** : assistants (collaborateur, formateur, administratif), génération de programmes et supports, analyse documentaire, Knowledge Bank (questions, embeddings), analyse des résultats de quiz, recommandations, analyse des besoins.
- **Frontend** : écrans prêts dans `pages/ia/ModulesIA.jsx`, `AdminGenerationIA.jsx`, `components/kb/KnowledgeBank.jsx` ; bandeau `components/ia/EtatIA.jsx`.
- **Backend à créer** : `Routes/iaRoutes.js` (`/api/ia/assistant`, `/assistant-admin`, `/analyse-quiz/:id`, `/recommandations`, `/besoins`, `/questions-quiz`).
- **Permissions** : contexte construit après les contrôles d'accès existants ; l'IA ne voit que ce que l'utilisateur voit.
- **Flux** : écran → route `/api/ia/*` → contrôle d'accès → contexte autorisé → `ai/service` (quota) → fournisseur → réponse avec sources → journal.
- **Prérequis** : validation DSI (fournisseur, hébergement, données), recette séparée, plafonds configurés.

---

## 10. Tâches restantes

| Priorité | Tâche | Module | Fichiers | Travail attendu | Dépendances |
|---|---|---|---|---|---|
| **Critique** | Neutraliser le compte `admin@octogo.com` / `admin123` en production | Comptes | `backend/data/users.json` (prod) | Se connecter en admin sur la prod, changer le mot de passe ou archiver le compte ; vérifier les comptes « client » de démonstration | Accès Render |
| **Critique** | Retirer les données d'exécution du suivi Git | Dépôt | `backend/data/*.json`, `*.bak`, `uploads/devis/*.pdf` | `git rm --cached`, `.gitignore`, rotation des mots de passe de `database.json` | Accord de Fredj |
| **Critique** | Disque persistant Render | Exploitation | Variables `DATA_DIR`, `STORAGE_DIR` | Monter un disque, y pointer les deux variables | Plan Render |
| **Critique** | Dossier DSI (hébergement, flux, services IA, cloisonnement, journalisation) | Gouvernance | `docs/` | Rédiger à partir de ce rapport | Échange DSI |
| Haute | Budget complet (E14) | Budget | `Routes/pedagogieRoutes.js` (budgets), `AdminBudget.jsx` | Engagements, prévisions, coût à la clôture, solde, alertes d'écart | — |
| Haute | Mesure des 8 niveaux (E12) | Pédagogie | `services/pedagogie.js`, quiz | Questionnaires de satisfaction et à froid (J+30, J+90), indicateurs de transfert | Quiz |
| Haute | Fiche « savoir didactique » et transmission (E5, E7) | Knowledge Bank | `kb/service.js`, `AdminKnowledgeBank.jsx` | Gabarit (découpage, progression, exemples, erreurs typiques), responsable de mise à jour, date de revue | — |
| Haute | Rôle ou permission « expert validateur » (E8) | Comptes | `security/roles.js`, routes de validation | Validation sans être administrateur | — |
| Haute | Traçabilité besoin → compétence → objectif → modalité (E9) | Formations | `services/formations.js`, `AdminFormations.jsx` | Champs besoin et compétences visées | Référentiel |
| Haute | Inventaire des licences et procédure de redéploiement (E17) | Transfert | `docs/` | `npx license-checker`, procédure pas à pas | — |
| Haute | Jeton en cookie `HttpOnly` + CSP | Sécurité | `middleware/auth.js`, `AuthContext.jsx`, `server.js` | Remplacer `localStorage` | Domaines prod |
| Moyenne | Décider du sort des reliquats OCTOGO | Organisation | rôle `client`, `DashboardClient`, `GenerationProgramme`, `Programmes`, `Participants`, site vitrine, images `clients/`, `secteur/` | Garder, regrouper ou retirer | Décision Fredj |
| Moyenne | Retirer l'ancien module documents | Documents | `Routes/documentsRoutes.js`, `AdminDocuments.jsx` | Après vérification de la migration 004 en prod | Accès prod |
| Moyenne | Time to Competency, ROE | Reporting | `pedagogieRoutes.js` | Dates de besoin et de validation | Budget |
| Moyenne | Héberger polices et icônes localement | Sécurité | `index.html` | Supprimer les CDN | — |
| Moyenne | Base de données (PostgreSQL ou SGBD choisi par la DSI) | Données | `store/` | Remplacer les collections JSON (l'interface `collection()` isole déjà l'accès) | DSI |
| Faible | Banque de questions de quiz | Quiz | `services/quiz.js` | Réutilisation de questions | — |
| Faible | `trust proxy` sur Render | Sécurité | `server.js` | `app.set('trust proxy', 1)` en production | — |
| Faible | Export WeLearn (SCORM / xAPI) | Intégration | — | À instruire | DSI |
| Intégration IA | Voir `docs/ARCHITECTURE-IA.md` §7 | IA | `backend/ai/*`, `Routes/iaRoutes.js` (à créer), `pages/ia/ModulesIA.jsx` | Huit étapes décrites | Validation DSI |

---

## 11. Conclusion et transmission au développeur

**Ce qui existe et fonctionne** (vérifié) : comptes et rôles avec validation des inscriptions ; trois espaces complets ; formations avec cycle de vie ; groupes ; quiz de bout en bout ; documents centralisés avec partage et cloisonnement ; Knowledge Bank avec validation ; suivi pédagogique et attestations ; notifications ; journal d'audit ; moteur IA central désactivé.

**Ce qui a été corrigé** : faille d'accès aux anciens documents, fuite d'informations dans les erreurs, écran Devis, faux chatbot, logo, notifications, avertissements de build, poids du bundle, 117 fichiers morts, dépendances inutiles.

**Ce qui manque** : budget complet, mesure des 8 niveaux, Time to Competency, savoir didactique structuré, rôle de validateur, dossier DSI, base de données, IA réelle.

**À ne pas refaire** : authentification (`middleware/auth.js`, `services/comptes.js`), quiz (`services/quiz.js`), documents (`services/documents.js`), moteur IA (`backend/ai/`), stockage (`store/`). Les étendre, ne pas les dupliquer.

**Où intégrer l'IA** : uniquement via `backend/ai/service.js`, dans de nouvelles routes `/api/ia/*` protégées comme les autres, en branchant les écrans de `pages/ia/ModulesIA.jsx`.

**Précautions** : aucune donnée réelle ni déploiement avant validation DSI ; jamais de résultat IA présenté sans mention ni validation humaine ; ne jamais versionner `.env`, données d'exécution ou fichiers déposés ; lancer `npm test` (backend) et `npm run build` (frontend) avant chaque livraison.

---

## 12. Audit et amélioration des interactions des sidebars

**Méthode.** Chaque rubrique de chaque sidebar a été ouverte et examinée (route, page cible, données, droits). Son rôle réel a été établi à partir du code de la page et des routes backend, puis une aide rédigée sur ce rôle réel (fichier `frontend/src/config/aideRubriques.js`). Aucune rubrique décorative n'a été ajoutée. Le design BIAT (couleurs, polices, icônes) est conservé. Tests Playwright automatisés sur ordinateur (1440 px), tablette (820 px, tactile) et mobile (390 px, tactile) : **64 vérifications, 64 réussies, 0 erreur JavaScript**. Non-régression : 54 pages et 26 parcours rejoués sans nouvelle anomalie ; tests backend 92/92 ; build OK.

**Mécanisme commun.** Chaque rubrique a désormais :
- une **infobulle** (survol ou focus clavier) qui résume la rubrique en une phrase ;
- une **icône « i »** qui ouvre une fenêtre d'aide en cinq parties : *À quoi sert cette rubrique*, *Ce que vous pouvez y faire*, *Ce que vous y trouvez*, *Comment l'utiliser*, *Accès et permissions*. La fenêtre a un bouton « Ouvrir la rubrique » (masqué si on y est déjà) et se ferme par Échap, la croix ou un clic à l'extérieur. Sur écran tactile, l'icône est visible en permanence et agrandie à 32 px ;
- une **aide de la page ouverte** dans l'en-tête (icône « i » à côté du titre), utile sur mobile où le menu est replié.

### 12.1 Dashboard Admin (28 rubriques, 6 groupes)

| Sidebar / Rubrique | Problème initial | Interaction ajoutée ou correction | Comportement attendu | Test effectué | Résultat |
|---|---|---|---|---|---|
| Titres de groupes (Pilotage, Comptes, Formation, OCTOGO AI, Communication et suivi, Administration) | Simples titres sans action ; menu de 28 lignes à faire défiler | Groupes **repliables** (bouton, chevron, `aria-expanded`), état mémorisé dans le navigateur ; le groupe de la page ouverte reste toujours déplié ; infobulle décrivant le groupe | Un clic replie / déplie ; l'état survit à l'actualisation | Repli « Comptes », actualisation, dépli, tentative de repli de « Pilotage » sur le tableau de bord | Réussi |
| Les 28 rubriques (Tableau de bord, Analytics et Reporting, Budget et ROI, Gestion des comptes, Demandes d'inscription, Gestion des collaborateurs, Gestion des formateurs, Gestion des formations, Gestion des groupes, Gestion des Quiz, Réponses et résultats, Knowledge Bank, Gestion documentaire, Programmes, Participants, Agenda, Génération (modèles), Génération IA (état) et ses 5 sous-rubriques IA, Notifications, Emails, Journal d'activité, Paramètres et permissions, Paramètres IA) | Lien seul, aucune explication de ce que contient la rubrique ni de qui y a accès | Infobulle + icône « i » + fenêtre d'aide (5 parties) ; les rubriques IA indiquent clairement « IA non activée — intégration prévue » | Survol : résumé ; clic « i » : aide ; « Ouvrir » : navigation | 28 infobulles, 28 icônes, aide « Budget et ROI » (5 parties), Échap, bouton Ouvrir → `/admin/budget-roi` | Réussi |
| Bouton de réduction du menu | Icône sans libellé (illisible pour lecteur d'écran) | `aria-label` et infobulle « Réduire / Déplier le menu » | Libellé annoncé | Lecture de l'attribut | Réussi |
| Menu réduit (icônes seules) | Icônes sans nom visible | Chaque icône porte une infobulle « Nom — résumé » et un `aria-label` | Survol d'une icône : nom de la rubrique | 0 icône sans infobulle | Réussi |
| En-tête : titre de page | Aucune aide | Icône « i » de la page ouverte ; sur mobile, l'icône décorative du titre est masquée pour éviter le débordement | Aide disponible sur toutes les tailles | Ouverture depuis l'en-tête | Réussi |
| Menu mobile (tiroir) | Bouton fermer sans libellé ; burger sans libellé | `aria-label` « Ouvrir le menu » / « Fermer le menu » | Accessible au clavier et lecteur d'écran | Ouverture du menu, aide au toucher, navigation vers Gestion des groupes (tablette et mobile) | Réussi |

### 12.2 Dashboard Collaborateur (12 rubriques)

| Sidebar / Rubrique | Problème initial | Interaction ajoutée ou correction | Comportement attendu | Test effectué | Résultat |
|---|---|---|---|---|---|
| Les 12 rubriques (Tableau de bord, Mes formations, Mon parcours, Mes compétences, Mes évaluations, Mes Quiz, Mes attestations, Assistant pédagogique, Apprentissage personnalisé, Bibliothèque pédagogique, Mes documents, Mon profil) | Aucune explication | Infobulle + icône « i » + fenêtre d'aide ; « Ouvrir » ferme le tiroir mobile puis navigue | Idem Admin | 12 infobulles, 12 icônes, aide « Mon parcours », Échap, Ouvrir → `/collaborateur/parcours` | Réussi |
| Tiroir mobile | Pas de fond sombre, impossible de fermer en touchant à côté, Échap sans effet | Voile sombre cliquable + fermeture par Échap (Échap ferme d'abord une aide ouverte, puis le menu) | Le menu se ferme au toucher hors menu ou par Échap | Tablette et mobile : clic sur le voile, Échap | Réussi |
| Avatar de l'en-tête | Pastille décorative sans action | Lien vers « Mon profil » avec infobulle | Clic → profil | Crawl de non-régression | Réussi |
| En-tête | Aucune aide sur la page ouverte | Icône « i » de la page ouverte | Aide accessible sur mobile | Ouverture depuis l'en-tête | Réussi |

### 12.3 Dashboard Formateur (12 rubriques)

| Sidebar / Rubrique | Problème initial | Interaction ajoutée ou correction | Comportement attendu | Test effectué | Résultat |
|---|---|---|---|---|---|
| Les 12 rubriques (Tableau de bord, Mes formations, Mes groupes, Gestion des participants, Exercices et activités, Quiz et questionnaires, Évaluations, Résultats des participants, Assistant pédagogique, Knowledge Bank, Mes documents, Mon profil) | Aucune explication | Infobulle + icône « i » + fenêtre d'aide | Idem | 12 infobulles, 12 icônes, aide « Mes groupes », Ouvrir → `/formateur/groupes` | Réussi |
| Tiroir mobile, avatar, en-tête | Mêmes défauts que l'espace Collaborateur (layout partagé) | Mêmes corrections | Idem | Tablette et mobile : voile, Échap, aide au toucher | Réussi |
| Pages sur téléphone | Le contenu débordait à droite (page de 626 px dans un écran de 390 px) | Règle CSS globale : les grilles de page ne s'élargissent plus au-delà de l'écran | Pas de défilement horizontal | Mesure de la largeur de page à 390 px | Réussi |

### 12.4 Espace Client (« APA », 14 onglets)

| Sidebar / Rubrique | Problème initial | Interaction ajoutée ou correction | Comportement attendu | Test effectué | Résultat |
|---|---|---|---|---|---|
| Onglets actifs (Vue d'ensemble, Évaluations et KPI, Mes formations, Mes résultats, Compétences et parcours, Mes documents, Génération IA, Mon feedback, Mon profil) | Aucune explication | Infobulle + icône « i » + fenêtre d'aide ; « Ouvrir » sélectionne l'onglet | Idem | 14 infobulles, 14 icônes, aide « Évaluations et KPI », Ouvrir | Réussi |
| Onglets verrouillés (Besoins et stratégie, Participants, Ressources pédagogiques, Budget et prestataires) et « Documents et devis » | Cadenas sans explication | Infobulle et aide indiquant « non disponible : fonction backend non développée » ; cadenas annoncé « Non disponible » | L'utilisateur comprend pourquoi l'onglet est vide | Lecture des infobulles | Réussi |
| Icônes du menu | Chargées depuis un CDN externe (bloqué sur réseau filtré, dépendance réseau à valider DSI) | Icônes `bootstrap-icons` installées dans le projet et servies localement | Icônes affichées sans accès Internet | Police chargée, icône de 16 px rendue | Réussi |
| Bouton de fermeture mobile | Sans libellé | `aria-label` « Fermer le menu » | Accessible | Tablette et mobile | Réussi |

### 12.5 Synthèse

- **Rubriques qui étaient sans interaction explicative** : toutes (28 Admin, 12 Collaborateur, 12 Formateur, 14 Client) ; les 6 titres de groupes Admin ; l'avatar de l'espace Collaborateur/Formateur.
- **Rubriques dotées d'une icône « i »** : les 66 rubriques ci-dessus, plus l'aide de la page ouverte dans les en-têtes Admin et Espace.
- **Rubriques dotées d'une infobulle** : les 66 rubriques, les 6 groupes Admin, les icônes du menu Admin réduit, les boutons menu / fermer / réduire, l'avatar.
- **Menus corrigés** : groupes Admin repliables et mémorisés ; tiroir mobile Collaborateur/Formateur avec voile et Échap ; libellés d'accessibilité des boutons de menu (Admin, Espace, Client) ; débordement horizontal sur téléphone supprimé.
- **Navigations réparées ou ajoutées** : avatar → Mon profil ; bouton « Ouvrir la rubrique » dans chaque aide ; fermeture automatique du tiroir après navigation depuis une aide.
- **Pages ou onglets encore inaccessibles** : onglets Client « Besoins et stratégie », « Participants », « Ressources pédagogiques », « Budget et prestataires » (verrouillés) ; « Documents et devis » (l'API `/api/devis` n'existe pas) ; les écrans IA restent en mode « IA non activée ».
- **Fonctionnalités nécessitant un développement backend** : API des besoins client, des participants et ressources côté client, budget et prestataires côté client, devis (`/api/devis`) ; activation de l'IA via `backend/ai/service.js` après validation DSI.

**Fichiers modifiés pour cette partie** : `frontend/src/config/aideRubriques.js` (nouveau), `frontend/src/components/ui/AideRubrique.jsx` (nouveau), `frontend/src/components/admin/AdminSidebar.jsx`, `frontend/src/components/admin/AdminNavbar.jsx`, `frontend/src/layouts/EspaceLayout.jsx`, `frontend/src/pages/DashboardClient.jsx`, `frontend/src/styles.css`, `frontend/src/main.jsx`, `frontend/index.html`, `frontend/package.json`, `frontend/package-lock.json`, `docs/AUDIT-BIAT-FORMATION-2026-12.md`.
