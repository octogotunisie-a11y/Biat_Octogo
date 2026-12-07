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
import AdminSuiviPedagogique, { ListeSuivi } from './pages/admin/AdminSuiviPedagogique';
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
import AdminPlaceholder from './pages/admin/AdminPlaceholder';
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

/* ============================================================
   GARDES DE ROUTES
   ============================================================ */

const AuthRoute = ({ children }) => {
  const { user, loading } = useAuth();
  if (loading) return null;
  if (!user) {
    try {
      sessionStorage.setItem(
        'octogo_retour_apres_login',
        window.location.pathname + window.location.search
      );
    } catch (e) { /* ignoré */ }
    return (
      <Navigate to="/login?message=Connectez-vous pour accéder à la génération de programme" />
    );
  }
  return children;
};

const ClientRoute = ({ children }) => {
  const { user, loading } = useAuth();

  if (loading) {
    return <LoadingScreen label="Vérification de l'authentification..." />;
  }
  if (!user) return <Navigate to="/login" />;
  if (user.role !== 'client') return <Navigate to={accueilPour(user.role)} />;
  return children;
};

// Garde générique : seul le rôle indiqué entre ; les autres sont renvoyés vers
// leur propre espace. Le backend refuse de toute façon les appels hors rôle.
const RoleRoute = ({ role, children }) => {
  const { user, loading } = useAuth();
  if (loading) return <LoadingScreen label="Vérification des droits..." />;
  if (!user) return <Navigate to="/login" />;
  if (user.role !== role) return <Navigate to={accueilPour(user.role)} replace />;
  return children;
};

const AdminRoute = ({ children }) => {
  const { user, loading } = useAuth();

  if (loading) {
    return <LoadingScreen label="Vérification des droits admin..." />;
  }
  if (!user) return <Navigate to="/login" />;
  if (user.role !== 'admin') return <Navigate to={accueilPour(user.role)} />;
  return children;
};

const PublicRoute = ({ children }) => {
  const { user, loading } = useAuth();

  if (loading) {
    return <LoadingScreen label="Chargement..." />;
  }
  if (user) {
    return <Navigate to={accueilPour(user.role)} />;
  }
  return children;
};

const SmartDashboardRoute = () => {
  const { user, loading } = useAuth();

  if (loading) {
    return <LoadingScreen label="Redirection..." />;
  }
  if (!user) return <Navigate to="/login" />;
  return <Navigate to={accueilPour(user.role)} />;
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
  const location = useLocation();

  if (loading) {
    return <LoadingScreen label="Initialisation de l'application..." />;
  }

  const isAdminArea = location.pathname.startsWith('/admin');
  const isEspaceArea = /^\/(collaborateur|formateur)(\/|$)/.test(location.pathname);

  return (
    <Routes>
      {/* ========== ESPACE ADMIN ========== */}
      <Route
        path="/admin"
        element={
          <AdminRoute>
            <AdminLayout />
          </AdminRoute>
        }
      >
        {/* Dashboard principal */}
        <Route index element={<DashboardAdmin />} />

        {/* Modules fonctionnels (branchés) */}
        <Route path="documents" element={<AdminDocuments />} />
        <Route path="participants" element={<AdminParticipants />} />
        <Route path="programmes" element={<AdminProgrammes />} />
        <Route path="generation" element={<GenerationProgramme />} />
        <Route path="groupes" element={<AdminGroupes />} />
        <Route path="agenda" element={<AdminAgenda />} />
        <Route path="formations" element={<AdminFormations />} />
        <Route path="suivi-pedagogique" element={<AdminSuiviPedagogique />} />
        <Route path="devis-activite" element={<AdminDevisActivite />} />
        <Route path="emails" element={<AdminEmails />} />
        <Route path="notifications" element={<AdminNotifications />} />

        {/* Modules en attente de développement */}
        <Route path="documents-admin" element={<AdminPlaceholder />} />
        <Route path="rapports" element={<AdminSuiviPedagogique />} />
        <Route path="activity" element={<AdminJournal />} />
        <Route path="users" element={<AdminUtilisateurs />} />
        <Route path="parametres-ia" element={<AdminParametresIA />} />
        <Route path="knowledge-bank" element={<AdminKnowledgeBank />} />
        <Route path="settings" element={<AdminPlaceholder />} />

        {/* OCTOGO AI (phase 1 : IA non activée, interfaces prêtes) */}
        <Route path="octogo-ai" element={<OctogoAIEngine />} />
        <Route path="octogo-ai/programmes" element={<AdminGenerationIA key="programme" filtre="programme" />} />
        <Route path="octogo-ai/supports" element={<AdminGenerationIA key="contenu" filtre="contenu" />} />
        <Route path="octogo-ai/knowledge" element={<AIKnowledgeBank />} />
        <Route path="octogo-ai/evaluation" element={<AIEvaluation />} />
        <Route path="octogo-ai/analyse" element={<AIAnalyse />} />
      </Route>

      {/* ========== ESPACES COLLABORATEUR ET FORMATEUR ========== */}
      {['collaborateur', 'formateur'].map((role) => (
        <Route
          key={role}
          path={`/${role}`}
          element={<RoleRoute role={role}><EspaceLayout role={role} /></RoleRoute>}
        >
          <Route index element={<AccueilEspace />} />
          <Route path="profil" element={<MonProfil />} />
          <Route path="knowledge-bank" element={<EspaceKnowledgeBank />} />
          <Route path="assistant" element={<AssistantIA role={role} />} />
          {role === 'collaborateur' && <Route path="parcours-ia" element={<AssistantApprentissage />} />}
          {role === 'collaborateur' && <Route path="evaluations" element={<MesEvaluations />} />}
          {role === 'collaborateur' && <Route path="attestations" element={<MesAttestations />} />}
          {role === 'formateur' && <Route path="suivi" element={<SuiviFormateur />} />}
          <Route path="*" element={<Navigate to={`/${role}`} replace />} />
        </Route>
      ))}

      {/* ========== ESPACE PUBLIC ========== */}
      <Route
        path="/*"
        element={
          isAdminArea || isEspaceArea ? null : (
            <PublicLayout>
              <Routes>
                <Route path="/" element={<Home />} />
                <Route path="/services" element={<Services />} />
                <Route path="/clients" element={<Clients />} />
                <Route path="/bibliotheque" element={<BibliothequeSectorielle />} />
                <Route path="/contact" element={<Contact />} />

                <Route
                  path="/generation-programme"
                  element={
                    <AuthRoute>
                      <GenerationProgramme />
                    </AuthRoute>
                  }
                />

                <Route
                  path="/login"
                  element={
                    <PublicRoute>
                      <Login />
                    </PublicRoute>
                  }
                />
                <Route
                  path="/register"
                  element={
                    <PublicRoute>
                      <Register />
                    </PublicRoute>
                  }
                />

                <Route path="/mot-de-passe-oublie" element={<PublicRoute><MotDePasseOublie /></PublicRoute>} />
                <Route path="/reinitialiser-mot-de-passe" element={<ReinitialiserMotDePasse />} />

                <Route path="/dashboard" element={<SmartDashboardRoute />} />
                <Route
                  path="/dashboard-client"
                  element={
                    <ClientRoute>
                      <DashboardClient />
                    </ClientRoute>
                  }
                />

                {/* Ancienne route admin → redirige vers /admin */}
                <Route path="/admin/dashboard" element={<Navigate to="/admin" replace />} />

                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </PublicLayout>
          )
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

function SuiviFormateur() {
  return (
    <div style={{ display: 'grid', gap: 14, maxWidth: 1200 }}>
      <div>
        <h1 style={{ margin: 0, fontSize: '1.5rem', fontWeight: 800, color: '#0A1F44' }}>Suivi pédagogique</h1>
        <p style={{ margin: '4px 0 0', color: '#5A6779', fontSize: '0.88rem' }}>Présences, évaluations, résultats, observations et compétences de vos participants.</p>
      </div>
      <ListeSuivi titreVide="Aucune formation publiée ne vous est affectée." />
    </div>
  );
}

export default App;