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
import DashboardAdmin from './pages/DashboardAdmin';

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
  if (user.role === 'admin') return <Navigate to="/admin" />;
  return children;
};

const AdminRoute = ({ children }) => {
  const { user, loading } = useAuth();

  if (loading) {
    return <LoadingScreen label="Vérification des droits admin..." />;
  }
  if (!user) return <Navigate to="/login" />;
  if (user.role !== 'admin') return <Navigate to="/dashboard-client" />;
  return children;
};

const PublicRoute = ({ children }) => {
  const { user, loading } = useAuth();

  if (loading) {
    return <LoadingScreen label="Chargement..." />;
  }
  if (user) {
    return <Navigate to={user.role === 'admin' ? '/admin' : '/dashboard-client'} />;
  }
  return children;
};

const SmartDashboardRoute = () => {
  const { user, loading } = useAuth();

  if (loading) {
    return <LoadingScreen label="Redirection..." />;
  }
  if (!user) return <Navigate to="/login" />;
  return <Navigate to={user.role === 'admin' ? '/admin' : '/dashboard-client'} />;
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

        {/* Modules en attente de développement */}
        <Route path="groupes" element={<AdminPlaceholder />} />
        <Route path="formations" element={<AdminPlaceholder />} />
        <Route path="agenda" element={<AdminPlaceholder />} />
        <Route path="emails" element={<AdminPlaceholder />} />
        <Route path="documents-admin" element={<AdminPlaceholder />} />
        <Route path="rapports" element={<AdminPlaceholder />} />
        <Route path="notifications" element={<AdminPlaceholder />} />
        <Route path="activity" element={<AdminPlaceholder />} />
        <Route path="users" element={<AdminPlaceholder />} />
        <Route path="settings" element={<AdminPlaceholder />} />
        <Route path="groupes" element={<AdminGroupes />} />
<Route path="agenda" element={<AdminAgenda />} />
<Route path="formations" element={<AdminFormations />} />
<Route path="emails" element={<AdminEmails />} />
<Route path="notifications" element={<AdminNotifications />} />
      </Route>

      {/* ========== ESPACE PUBLIC ========== */}
      <Route
        path="/*"
        element={
          isAdminArea ? null : (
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

export default App;