// Mise en page des espaces Collaborateur et Formateur : sidebar propre au rôle,
// en-tête avec l'utilisateur connecté, contenu responsive.
import React, { useState } from 'react'
import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import { Home, UserCircle, LogOut, Menu, X, Library, MessageCircle, Route as IconeParcours, ClipboardCheck, Award } from 'lucide-react'
import { useAuth } from '../AuthContext.jsx'
import { ROLES } from '../config/roles.js'
import { C } from '../components/ui/kit.jsx'

// Entrées de navigation par rôle. Chaque module ajoutera les siennes ici.
const NAVIGATION = {
  collaborateur: [
    { to: '/collaborateur', label: 'Accueil', icone: Home, fin: true },
    { to: '/collaborateur/evaluations', label: 'Mes évaluations', icone: ClipboardCheck },
    { to: '/collaborateur/attestations', label: 'Mes attestations', icone: Award },
    { to: '/collaborateur/knowledge-bank', label: 'Bibliothèque', icone: Library },
    { to: '/collaborateur/assistant', label: 'Assistant IA', icone: MessageCircle },
    { to: '/collaborateur/parcours-ia', label: 'Apprentissage personnalisé', icone: IconeParcours },
    { to: '/collaborateur/profil', label: 'Mon profil', icone: UserCircle },
  ],
  formateur: [
    { to: '/formateur', label: 'Accueil', icone: Home, fin: true },
    { to: '/formateur/suivi', label: 'Suivi pédagogique', icone: ClipboardCheck },
    { to: '/formateur/knowledge-bank', label: 'Knowledge Bank', icone: Library },
    { to: '/formateur/assistant', label: 'Assistant IA', icone: MessageCircle },
    { to: '/formateur/profil', label: 'Mon profil', icone: UserCircle },
  ],
}

export default function EspaceLayout({ role }) {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const [ouvert, setOuvert] = useState(false)
  const items = NAVIGATION[role] || []

  const deconnexion = () => { logout(); navigate('/login', { replace: true }) }

  return (
    <div style={{ minHeight: '100vh', background: C.gray50, display: 'flex' }}>
      <aside className={`espace-sidebar${ouvert ? ' ouvert' : ''}`} style={{
        width: 248, background: C.navy, color: C.white, display: 'flex', flexDirection: 'column',
        position: 'fixed', top: 0, bottom: 0, left: 0, zIndex: 50,
      }}>
        <div style={{ padding: '20px 20px 14px', borderBottom: '1px solid rgba(255,255,255,0.1)' }}>
          <div style={{ fontWeight: 800, fontSize: '1.1rem', letterSpacing: '-0.01em' }}>Octogo AI</div>
          <div style={{ fontSize: '0.72rem', color: '#F6C68A', textTransform: 'uppercase', letterSpacing: '0.12em', marginTop: 4 }}>
            Espace {ROLES[role].libelle}
          </div>
        </div>
        <nav style={{ padding: 12, flex: 1 }} aria-label={`Navigation ${ROLES[role].libelle}`}>
          {items.map(({ to, label, icone: Icone, fin }) => (
            <NavLink key={to} to={to} end={fin} onClick={() => setOuvert(false)} style={({ isActive }) => ({
              display: 'flex', alignItems: 'center', gap: 10, padding: '10px 12px', borderRadius: 8, marginBottom: 4,
              color: isActive ? C.white : 'rgba(255,255,255,0.75)', background: isActive ? 'rgba(232,93,37,0.9)' : 'transparent',
              textDecoration: 'none', fontSize: '0.9rem', fontWeight: 600,
            })}>
              <Icone size={17} /> {label}
            </NavLink>
          ))}
        </nav>
        <button onClick={deconnexion} style={{
          display: 'flex', alignItems: 'center', gap: 10, margin: 12, padding: '10px 12px', borderRadius: 8,
          background: 'rgba(255,255,255,0.08)', color: C.white, border: 'none', cursor: 'pointer', fontFamily: 'inherit', fontWeight: 600,
        }}>
          <LogOut size={17} /> Se déconnecter
        </button>
      </aside>

      <div className="espace-contenu" style={{ flex: 1, marginLeft: 248, minWidth: 0 }}>
        <header style={{
          height: 64, background: C.white, borderBottom: `1px solid ${C.border}`, display: 'flex', alignItems: 'center',
          justifyContent: 'space-between', padding: '0 24px', position: 'sticky', top: 0, zIndex: 40,
        }}>
          <button className="espace-burger" onClick={() => setOuvert((v) => !v)} aria-label="Menu" style={{ display: 'none', background: 'none', border: 'none', cursor: 'pointer', color: C.navy }}>
            {ouvert ? <X size={22} /> : <Menu size={22} />}
          </button>
          <div style={{ fontWeight: 700, color: C.navy }}>Bonjour {user.prenom || user.name}</div>
          {/* Initiales calculées localement : aucun nom n'est envoyé à un service externe d'avatars. */}
          <div aria-hidden="true" style={{ width: 36, height: 36, borderRadius: '50%', background: C.blue, color: C.white, display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, fontSize: '0.8rem' }}>
            {`${(user.prenom || user.name || '?')[0]}${(user.nom || '')[0] || ''}`.toUpperCase()}
          </div>
        </header>
        <main style={{ padding: 24 }}>
          <Outlet />
        </main>
      </div>
      <style>{`
        @media (max-width: 900px) {
          .espace-sidebar { transform: translateX(-100%); transition: transform .2s ease; }
          .espace-sidebar.ouvert { transform: none; }
          .espace-contenu { margin-left: 0 !important; }
          .espace-burger { display: inline-flex !important; }
        }
      `}</style>
    </div>
  )
}
