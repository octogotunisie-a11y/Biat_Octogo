import React, { lazy, Suspense } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { AuthProvider, useAuth } from './AuthContext.jsx';

// Layouts
import AdminLayout from './layouts/AdminLayout';

// Composants publics
import Navbar from './components/Navbar';
import Footer from './components/Footer';

// Pages publiques
import Home from './pages/Home';
import Login from './pages/Login';

// Dashboards

// ===== PAGES ADMIN DÉJÀ CODÉES =====


// ===== PAGES ADMIN EN PLACEHOLDER (à coder ensuite) =====
import EspaceLayout from './layouts/EspaceLayout';
import { accueilPour } from './config/roles.js';
import { PageIntrouvable, AccesRefuse } from './pages/Erreurs';

// Pages chargées à la demande (découpage du bundle : chaque espace ne télécharge
// que ses écrans).
const Services = lazy(() => import('./pages/Services'));
const Clients = lazy(() => import('./pages/clients'));
const Contact = lazy(() => import('./pages/Contact'));
const BibliothequeSectorielle = lazy(() => import('./pages/BibliothequeSectorielle.jsx'));
const Register = lazy(() => import('./pages/Register'));
const GenerationProgramme = lazy(() => import('./pages/GenerationProgramme'));
const DashboardClient = lazy(() => import('./pages/DashboardClient'));
const DashboardAdmin = lazy(() => import('./pages/admin/TableauDeBordAdmin'));
const AdminSuiviPedagogique = lazy(() => import('./pages/admin/AdminSuiviPedagogique'));
const MesEvaluations = lazy(() => import('./pages/espace/MesEvaluations'));
const MesAttestations = lazy(() => import('./pages/espace/MesAttestations'));
const AdminDocuments = lazy(() => import('./pages/admin/AdminDocuments'));
const AdminParticipants = lazy(() => import('./pages/admin/AdminParticipants'));
const AdminProgrammes = lazy(() => import('./pages/admin/AdminProgrammes'));
const AdminGroupes = lazy(() => import('./pages/admin/AdminGroupes'));
const AdminAgenda = lazy(() => import('./pages/admin/AdminAgenda'));
const AdminFormations = lazy(() => import('./pages/admin/AdminFormations'));
const AdminEmails = lazy(() => import('./pages/admin/AdminEmails'));
const AdminNotifications = lazy(() => import('./pages/admin/AdminNotifications'));
const AdminUtilisateurs = lazy(() => import('./pages/admin/AdminUtilisateurs'));
const AdminJournal = lazy(() => import('./pages/admin/AdminJournal'));
const AdminParametresIA = lazy(() => import('./pages/admin/AdminParametresIA'));
const AdminKnowledgeBank = lazy(() => import('./pages/admin/AdminKnowledgeBank'));
const EspaceKnowledgeBank = lazy(() => import('./pages/espace/EspaceKnowledgeBank'));
const AdminGenerationIA = lazy(() => import('./pages/admin/AdminGenerationIA'));
const OctogoAIEngine = lazy(() => import('./pages/ia/ModulesIA').then((m) => ({ default: m.OctogoAIEngine })));
const AIKnowledgeBank = lazy(() => import('./pages/ia/ModulesIA').then((m) => ({ default: m.AIKnowledgeBank })));
const AIEvaluation = lazy(() => import('./pages/ia/ModulesIA').then((m) => ({ default: m.AIEvaluation })));
const AIAnalyse = lazy(() => import('./pages/ia/ModulesIA').then((m) => ({ default: m.AIAnalyse })));
const AssistantIA = lazy(() => import('./pages/ia/ModulesIA').then((m) => ({ default: m.AssistantIA })));
const AssistantApprentissage = lazy(() => import('./pages/ia/ModulesIA').then((m) => ({ default: m.AssistantApprentissage })));
const MotDePasseOublie = lazy(() => import('./pages/MotDePasseOublie'));
const ReinitialiserMotDePasse = lazy(() => import('./pages/ReinitialiserMotDePasse'));
const AccueilEspace = lazy(() => import('./pages/espace/AccueilEspace'));
const MonProfil = lazy(() => import('./pages/espace/MonProfil'));
const AdminDemandes = lazy(() => import('./pages/admin/AdminDemandes'));
const AdminBudget = lazy(() => import('./pages/admin/AdminBudget'));
const AdminParametres = lazy(() => import('./pages/admin/AdminParametres'));
const GestionQuiz = lazy(() => import('./pages/quiz/GestionQuiz'));
const ResultatsQuiz = lazy(() => import('./pages/quiz/ResultatsQuiz'));
const MesQuiz = lazy(() => import('./pages/quiz/MesQuiz'));
const MesDocuments = lazy(() => import('./pages/documents/MesDocuments'));
const MesFormationsCollaborateur = lazy(() => import('./pages/espace/PagesCollaborateur').then((m) => ({ default: m.MesFormationsCollaborateur })));
const MonParcours = lazy(() => import('./pages/espace/PagesCollaborateur').then((m) => ({ default: m.MonParcours })));
const MesCompetences = lazy(() => import('./pages/espace/PagesCollaborateur').then((m) => ({ default: m.MesCompetences })));
const MesFormationsFormateur = lazy(() => import('./pages/espace/PagesFormateur').then((m) => ({ default: m.MesFormationsFormateur })));
const MesGroupes = lazy(() => import('./pages/espace/PagesFormateur').then((m) => ({ default: m.MesGroupes })));
const MesParticipants = lazy(() => import('./pages/espace/PagesFormateur').then((m) => ({ default: m.MesParticipants })));
const Exercices = lazy(() => import('./pages/espace/PagesFormateur').then((m) => ({ default: m.Exercices })));
const EvaluationsFormateur = lazy(() => import('./pages/espace/PagesFormateur').then((m) => ({ default: m.EvaluationsFormateur })));

/* ============================================================
   GARDES DE ROUTES
   ============================================================ */

// Mémorise la page demandée pour y revenir après la connexion.
const versConnexion = (location, message) => (
  <Navigate to={`/login${message ? `?message=${encodeURIComponent(message)}` : ''}`} replace state={{ from: location.pathname + location.search }} />
);

// Connexion requise (tout rôle) : page de génération du site vitrine.
const AuthRoute = ({ children }) => {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) return <LoadingScreen label="Vérification de l'authentification..." />;
  if (!user) return versConnexion(location, 'Connectez-vous pour accéder à la génération de programme');
  return children;
};

// ProtectedRoute + RoleGuard : il faut être connecté, avec un compte actif, et
// avoir l'un des rôles indiqués. Sinon : page de connexion, ou « Accès refusé ».
// Le serveur refuse de toute façon les appels hors rôle (middleware requireRole).
const RoleGuard = ({ roles, children }) => {
  const { user, loading, logout } = useAuth();
  const location = useLocation();
  if (loading) return <LoadingScreen label="Vérification des droits..." />;
  if (!user) return versConnexion(location);
  if (user.status && user.status !== 'actif') {
    logout();
    return <Navigate to="/login?message=Votre compte n'est pas actif." replace />;
  }
  if (!roles.includes(user.role)) return <AccesRefuse />;
  return children;
};

// PublicRoute : un utilisateur connecté qui ouvre /login ou /signup est renvoyé
// vers son tableau de bord.
const PublicRoute = ({ children }) => {
  const { user, loading } = useAuth();
  if (loading) return <LoadingScreen label="Chargement..." />;
  if (user) return <Navigate to={accueilPour(user.role)} replace />;
  return children;
};

const SmartDashboardRoute = () => {
  const { user, loading } = useAuth();
  if (loading) return <LoadingScreen label="Redirection..." />;
  if (!user) return <Navigate to="/login" replace />;
  return <Navigate to={accueilPour(user.role)} replace />;
};

// Ancienne adresse → nouvelle adresse (liens et favoris existants).
const Ancien = ({ to }) => {
  const { search } = useLocation();
  return <Navigate to={to + search} replace />;
};

// La recherche de la barre admin change ?q= : on remonte la page pour relire le filtre.
const ComptesAvecRecherche = () => {
  const { search } = useLocation();
  return <AdminUtilisateurs key={search} />;
};

/* ============================================================
   ÉCRAN DE CHARGEMENT
   ============================================================ */
const LoadingScreen = ({ label = 'Chargement...' }) => (
  <div style={{
    display: 'flex', justifyContent: 'center', alignItems: 'center',
    height: '100vh', width: '100vw', backgroundColor: '#F7F9FC',
  }}>
    <div style={{ textAlign: 'center' }}>
      <div style={{
        width: 56, height: 56, borderRadius: '50%',
        border: '3px solid #DCE3EC', borderTopColor: '#E85D25',
        animation: 'spin 1s linear infinite',
        margin: '0 auto 16px',
      }} />
      <p style={{ color: '#5A6779', fontSize: '0.9rem' }}>{label}</p>
      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
    </div>
  </div>
);

/* ============================================================
   LAYOUT PUBLIC
   ============================================================ */
const PublicLayout = ({ children }) => (
  <div style={{ width: '100vw', maxWidth: '100vw', overflowX: 'hidden' }}>
    <Navbar />
    <main style={{
      minHeight: 'calc(100vh - 160px)',
      paddingTop: 72,
      backgroundColor: '#F7F9FC',
      width: '100vw',
      maxWidth: '100vw',
      overflowX: 'hidden',
    }}>
      {children}
    </main>
    <Footer />
  </div>
);

/* ============================================================
   APP CONTENT
   ============================================================ */
function AppContent() {
  const { loading } = useAuth();

  if (loading) {
    return <LoadingScreen label="Initialisation de l'application..." />;
  }

  return (
    <Suspense fallback={<LoadingScreen label="Chargement de la page..." />}>
    <Routes>
      {/* ========== ESPACE ADMINISTRATEUR ========== */}
      <Route path="/admin" element={<RoleGuard roles={['admin']}><AdminLayout /></RoleGuard>}>
        <Route index element={<Navigate to="/admin/dashboard" replace />} />
        <Route path="dashboard" element={<DashboardAdmin />} />
        <Route path="comptes" element={<ComptesAvecRecherche />} />
        <Route path="demandes" element={<AdminDemandes />} />
        <Route path="collaborateurs" element={<AdminUtilisateurs key="collaborateur" roleFixe="collaborateur" titre="Gestion des collaborateurs" sousTitre="Comptes collaborateurs : statut, profil professionnel, activation et historique." />} />
        <Route path="formateurs" element={<AdminUtilisateurs key="formateur" roleFixe="formateur" titre="Gestion des formateurs" sousTitre="Comptes formateurs : spécialités, statut, activation et historique." />} />
        <Route path="formations" element={<AdminFormations />} />
        <Route path="groupes" element={<AdminGroupes />} />
        <Route path="knowledge-bank" element={<AdminKnowledgeBank />} />
        <Route path="budget-roi" element={<AdminBudget />} />
        <Route path="analytics" element={<AdminSuiviPedagogique />} />
        <Route path="quiz" element={<GestionQuiz role="admin" />} />
        <Route path="quiz-resultats" element={<ResultatsQuiz role="admin" />} />
        <Route path="documents" element={<MesDocuments role="admin" />} />
        <Route path="documents-historique" element={<AdminDocuments />} />
        <Route path="notifications" element={<AdminNotifications />} />
        <Route path="activites" element={<AdminJournal />} />
        <Route path="parametres" element={<AdminParametres />} />
        <Route path="profil" element={<MonProfil />} />

        {/* Modules existants conservés */}
        <Route path="participants" element={<AdminParticipants />} />
        <Route path="programmes" element={<AdminProgrammes />} />
        <Route path="generation" element={<GenerationProgramme />} />
        <Route path="agenda" element={<AdminAgenda />} />
        <Route path="emails" element={<AdminEmails />} />
        <Route path="parametres-ia" element={<AdminParametresIA />} />

        {/* OCTOGO AI (phase 1 : IA non activée, interfaces prêtes) */}
        <Route path="octogo-ai" element={<OctogoAIEngine />} />
        <Route path="octogo-ai/programmes" element={<AdminGenerationIA key="programme" filtre="programme" />} />
        <Route path="octogo-ai/supports" element={<AdminGenerationIA key="contenu" filtre="contenu" />} />
        <Route path="octogo-ai/knowledge" element={<AIKnowledgeBank />} />
        <Route path="octogo-ai/evaluation" element={<AIEvaluation />} />
        <Route path="octogo-ai/analyse" element={<AIAnalyse />} />

        {/* Anciennes adresses */}
        <Route path="users" element={<Ancien to="/admin/comptes" />} />
        <Route path="activity" element={<Ancien to="/admin/activites" />} />
        <Route path="settings" element={<Ancien to="/admin/parametres" />} />
        <Route path="suivi-pedagogique" element={<Ancien to="/admin/analytics" />} />
        <Route path="rapports" element={<Ancien to="/admin/analytics" />} />
        <Route path="documents-admin" element={<Ancien to="/admin/documents" />} />
        {/* Ancien écran « Devis & activité du site » (OCTOGO) : aucune API /api/devis ;
            l'activité est consultable dans le journal. */}
        <Route path="devis-activite" element={<Ancien to="/admin/activites" />} />

        <Route path="*" element={<PageIntrouvable />} />
      </Route>

      {/* ========== ESPACE COLLABORATEUR ========== */}
      <Route path="/collaborateur" element={<RoleGuard roles={['collaborateur']}><EspaceLayout role="collaborateur" /></RoleGuard>}>
        <Route index element={<Navigate to="/collaborateur/dashboard" replace />} />
        <Route path="dashboard" element={<AccueilEspace />} />
        <Route path="formations" element={<MesFormationsCollaborateur />} />
        <Route path="parcours" element={<MonParcours />} />
        <Route path="competences" element={<MesCompetences />} />
        <Route path="evaluations" element={<MesEvaluations />} />
        <Route path="attestations" element={<MesAttestations />} />
        <Route path="bibliotheque" element={<EspaceKnowledgeBank />} />
        <Route path="quiz" element={<MesQuiz />} />
        <Route path="documents" element={<MesDocuments role="collaborateur" />} />
        <Route path="assistant" element={<AssistantIA role="collaborateur" />} />
        <Route path="parcours-ia" element={<AssistantApprentissage />} />
        <Route path="profil" element={<MonProfil />} />
        <Route path="knowledge-bank" element={<Ancien to="/collaborateur/bibliotheque" />} />
        <Route path="*" element={<PageIntrouvable />} />
      </Route>

      {/* ========== ESPACE FORMATEUR ========== */}
      <Route path="/formateur" element={<RoleGuard roles={['formateur']}><EspaceLayout role="formateur" /></RoleGuard>}>
        <Route index element={<Navigate to="/formateur/dashboard" replace />} />
        <Route path="dashboard" element={<AccueilEspace />} />
        <Route path="formations" element={<MesFormationsFormateur />} />
        <Route path="groupes" element={<MesGroupes />} />
        <Route path="participants" element={<MesParticipants />} />
        <Route path="exercices" element={<Exercices />} />
        <Route path="evaluations" element={<EvaluationsFormateur />} />
        <Route path="knowledge-bank" element={<EspaceKnowledgeBank />} />
        <Route path="quiz" element={<GestionQuiz role="formateur" />} />
        <Route path="resultats" element={<ResultatsQuiz role="formateur" />} />
        <Route path="documents" element={<MesDocuments role="formateur" />} />
        <Route path="assistant" element={<AssistantIA role="formateur" />} />
        <Route path="profil" element={<MonProfil />} />
        <Route path="suivi" element={<Ancien to="/formateur/formations" />} />
        <Route path="*" element={<PageIntrouvable />} />
      </Route>

      {/* ========== ESPACE PUBLIC ========== */}
      <Route
        path="/*"
        element={
          <PublicLayout>
            <Routes>
              <Route path="/" element={<Home />} />
              <Route path="/services" element={<Services />} />
              <Route path="/clients" element={<Clients />} />
              <Route path="/bibliotheque" element={<BibliothequeSectorielle />} />
              <Route path="/contact" element={<Contact />} />
              <Route path="/generation-programme" element={<AuthRoute><GenerationProgramme /></AuthRoute>} />

              <Route path="/login" element={<PublicRoute><Login /></PublicRoute>} />
              <Route path="/signup" element={<PublicRoute><Register /></PublicRoute>} />
              <Route path="/forgot-password" element={<PublicRoute><MotDePasseOublie /></PublicRoute>} />
              <Route path="/reinitialiser-mot-de-passe" element={<ReinitialiserMotDePasse />} />
              <Route path="/register" element={<Ancien to="/signup" />} />
              <Route path="/mot-de-passe-oublie" element={<Ancien to="/forgot-password" />} />

              <Route path="/dashboard" element={<SmartDashboardRoute />} />
              <Route path="/dashboard-client" element={<RoleGuard roles={['client']}><DashboardClient /></RoleGuard>} />

              <Route path="*" element={<PageIntrouvable />} />
            </Routes>
          </PublicLayout>
        }
      />
    </Routes>
    </Suspense>
  );
}

/* ============================================================
   APP
   ============================================================ */
function App() {
  return (
    <Router>
      <AuthProvider>
        <AppContent />
      </AuthProvider>
    </Router>
  );
}

export default App;