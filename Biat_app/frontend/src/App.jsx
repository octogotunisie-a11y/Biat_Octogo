import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { AuthProvider, useAuth } from './AuthContext.jsx';

// Layouts
import AdminLayout from './layouts/AdminLayout';

// Composants publics
import Navbar from './components/Navbar';
import Footer from './components/Footer';
import Chatbot from './pages/chatbot.jsx';

// Pages publiques
import Home from './pages/Home';
import Services from './pages/Services';
import Clients from './pages/clients';
import Contact from './pages/Contact';
import BibliothequeSectorielle from './pages/BibliothequeSectorielle.jsx';
import Login from './pages/Login';
import Register from './pages/Register';
import GenerationProgramme from './pages/GenerationProgramme';

// Dashboards
import DashboardClient from './pages/DashboardClient';
import DashboardAdmin from './pages/admin/TableauDeBordAdmin';
import AdminDevisActivite from './pages/admin/AdminDevisActivite';
import AdminSuiviPedagogique from './pages/admin/AdminSuiviPedagogique';
import MesEvaluations from './pages/espace/MesEvaluations';
import MesAttestations from './pages/espace/MesAttestations';

// ===== PAGES ADMIN DÉJÀ CODÉES =====
import AdminDocuments from './pages/admin/AdminDocuments';
import AdminParticipants from './pages/admin/AdminParticipants';
import AdminProgrammes from './pages/admin/AdminProgrammes';
import AdminGroupes from './pages/admin/AdminGroupes'
import AdminAgenda from './pages/admin/AdminAgenda'
import AdminFormations from './pages/admin/AdminFormations'
import AdminEmails from './pages/admin/AdminEmails'
import AdminNotifications from './pages/admin/AdminNotifications'


// ===== PAGES ADMIN EN PLACEHOLDER (à coder ensuite) =====
import AdminUtilisateurs from './pages/admin/AdminUtilisateurs';
import AdminJournal from './pages/admin/AdminJournal';
import AdminParametresIA from './pages/admin/AdminParametresIA';
import AdminKnowledgeBank from './pages/admin/AdminKnowledgeBank';
import EspaceKnowledgeBank from './pages/espace/EspaceKnowledgeBank';
import AdminGenerationIA from './pages/admin/AdminGenerationIA';
import { OctogoAIEngine, AIKnowledgeBank, AIEvaluation, AIAnalyse, AssistantIA, AssistantApprentissage } from './pages/ia/ModulesIA';
import MotDePasseOublie from './pages/MotDePasseOublie';
import ReinitialiserMotDePasse from './pages/ReinitialiserMotDePasse';
import EspaceLayout from './layouts/EspaceLayout';
import AccueilEspace from './pages/espace/AccueilEspace';
import MonProfil from './pages/espace/MonProfil';
import { accueilPour } from './config/roles.js';
import AdminDemandes from './pages/admin/AdminDemandes';
import AdminBudget from './pages/admin/AdminBudget';
import AdminParametres from './pages/admin/AdminParametres';
import { PageIntrouvable, AccesRefuse } from './pages/Erreurs';
import GestionQuiz from './pages/quiz/GestionQuiz';
import ResultatsQuiz from './pages/quiz/ResultatsQuiz';
import MesQuiz from './pages/quiz/MesQuiz';
import MesDocuments from './pages/documents/MesDocuments';
import { MesFormationsCollaborateur, MonParcours, MesCompetences } from './pages/espace/PagesCollaborateur';
import { MesFormationsFormateur, MesGroupes, MesParticipants, Exercices, EvaluationsFormateur } from './pages/espace/PagesFormateur';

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
    <Chatbot />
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
        <Route path="devis-activite" element={<AdminDevisActivite />} />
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