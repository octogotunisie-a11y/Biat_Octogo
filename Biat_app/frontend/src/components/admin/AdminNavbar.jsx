import React, { useState, useEffect } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { get, put } from '../../services/apiClient.js'
import { useAuth } from '../../AuthContext.jsx'
import {
  Menu, Search, Bell, ChevronDown, User, Settings, LogOut,
  Home, ShieldCheck
} from 'lucide-react'
import AideRubrique from '../ui/AideRubrique.jsx'
import { aidePour } from '../../config/aideRubriques.js'

const C = {
  navy: '#0A1F44',
  blue: '#1B3A6B',
  blueLight: '#E8EEF7',
  orange: '#E85D25',
  orangeDark: '#C94A18',
  white: '#FFFFFF',
  gray50: '#F7F9FC',
  text: '#2A3441',
  muted: '#5A6779',
  border: '#DCE3EC',
  danger: '#C0392B',
}

// Mappe les routes aux titres de page
const PAGE_TITLES = {
  '/admin/dashboard': 'Tableau de bord',
  '/admin/comptes': 'Gestion des comptes',
  '/admin/demandes': "Demandes d'inscription",
  '/admin/collaborateurs': 'Gestion des collaborateurs',
  '/admin/formateurs': 'Gestion des formateurs',
  '/admin/formations': 'Gestion des formations',
  '/admin/groupes': 'Gestion des groupes',
  '/admin/knowledge-bank': 'Knowledge Bank',
  '/admin/budget-roi': 'Budget et ROI',
  '/admin/analytics': 'Analytics et Reporting',
  '/admin/documents': 'Gestion documentaire',
  '/admin/notifications': 'Notifications',
  '/admin/activites': "Journal d'activité",
  '/admin/parametres': 'Paramètres et permissions',
  '/admin/parametres-ia': 'Paramètres IA',
  '/admin/participants': 'Participants',
  '/admin/programmes': 'Programmes',
  '/admin/generation': 'Génération (modèles)',
  '/admin/agenda': 'Agenda',
  '/admin/emails': 'Emails',
  '/admin/profil': 'Mon profil',
  '/admin/octogo-ai': 'Génération IA',
}

const AdminNavbar = ({ onToggleMobile }) => {
  const { user, logout } = useAuth()
  const location = useLocation()
  const [userMenuOpen, setUserMenuOpen] = useState(false)
  const [notifOpen, setNotifOpen] = useState(false)
  const [searchOpen, setSearchOpen] = useState(false)
  const [search, setSearch] = useState('')

  const title = PAGE_TITLES[location.pathname] || (location.pathname.startsWith('/admin/octogo-ai') ? 'OCTOGO AI' : 'Administration')
  const navigate = useNavigate()
  const [notifs, setNotifs] = useState(null)
  const chargerNotifs = () => get('/api/notifications').then((r) => setNotifs(r.notifications)).catch(() => setNotifs([]))
  useEffect(() => { chargerNotifs() }, [location.pathname])
  const nonLues = (notifs || []).filter((n) => !n.read).length
  const toutLire = () => put('/api/notifications/read-all', {}).then(chargerNotifs).catch(() => {})
  const rechercher = (e) => {
    e.preventDefault()
    const q = search.trim()
    if (q) navigate(`/admin/comptes?q=${encodeURIComponent(q)}`)
  }

  useEffect(() => {
    setUserMenuOpen(false)
    setNotifOpen(false)
  }, [location.pathname])

  const handleLogout = () => { logout(); window.location.href = '/login' }

  return (
    <header style={{
      position: 'sticky', top: 0, zIndex: 50,
      background: C.white,
      borderBottom: `1px solid ${C.border}`,
      height: 64,
      display: 'flex', alignItems: 'center',
      padding: '0 16px',
      gap: 12,
    }}>
      {/* Toggle mobile */}
      <button
        onClick={onToggleMobile}
        aria-label="Ouvrir le menu"
        title="Ouvrir le menu"
        className="admin-navbar-burger"
        style={{
          display: 'none',
          background: 'transparent', border: 'none',
          color: C.navy, cursor: 'pointer', padding: 8,
        }}
      >
        <Menu size={22} />
      </button>

      {/* Titre page */}
      <div style={{
        display: 'flex', alignItems: 'center', gap: 10,
        flexShrink: 0,
      }}>
        <div className="admin-page-icone" style={{
          width: 32, height: 32, borderRadius: 9,
          background: C.blueLight, color: C.blue,
          display: 'flex', alignItems: 'center', justifyContent: 'center',
        }}>
          <ShieldCheck size={16} />
        </div>
        <h1 style={{
          fontSize: '1rem', fontWeight: 700, color: C.navy,
          margin: 0, letterSpacing: '-0.01em',
          whiteSpace: 'nowrap',
        }} className="admin-page-title">
          {title}
        </h1>
        {/* Aide de la page ouverte : même contenu que l'icône « i » du menu,
            accessible aussi sur mobile où le menu est replié. */}
        <AideRubrique libelle={title} aide={aidePour(location.pathname)} sombre={false} className="aide-page" />
      </div>

      {/* Barre de recherche */}
      <div style={{
        flex: 1, maxWidth: 480, position: 'relative',
        display: 'flex', justifyContent: 'center',
      }} className="admin-search-wrap">
        <form role="search" onSubmit={rechercher} style={{
          position: 'relative', width: '100%', maxWidth: 400,
        }}>
          <Search size={16} style={{
            position: 'absolute', left: 12, top: '50%',
            transform: 'translateY(-50%)', color: C.muted,
          }} />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-label="Rechercher un compte"
            placeholder="Rechercher un compte (nom, e-mail, département)…"
            style={{
              width: '100%',
              padding: '9px 14px 9px 38px',
              border: `1.5px solid ${C.border}`,
              borderRadius: 9,
              fontSize: '0.88rem',
              color: C.text,
              background: C.gray50,
              outline: 'none',
              fontFamily: 'inherit',
            }}
          />
        </form>
      </div>

      {/* Actions */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 4, flexShrink: 0 }}>
        {/* Retour au site */}
        <Link
          to="/"
          title="Retour au site"
          style={{
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            width: 38, height: 38, borderRadius: 9,
            background: 'transparent', color: C.muted,
            textDecoration: 'none',
          }}
          onMouseEnter={(e) => { e.currentTarget.style.background = C.gray50 }}
          onMouseLeave={(e) => { e.currentTarget.style.background = 'transparent' }}
        >
          <Home size={18} />
        </Link>

        {/* Notifications */}
        <div style={{ position: 'relative' }}>
          <button
            onClick={() => { setNotifOpen((v) => !v); setUserMenuOpen(false) }}
            title="Notifications"
            aria-label={nonLues ? `Notifications (${nonLues} non lue(s))` : 'Notifications'}
            aria-expanded={notifOpen}
            style={{
              position: 'relative',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              width: 38, height: 38, borderRadius: 9,
              background: notifOpen ? C.gray50 : 'transparent',
              border: 'none', color: C.muted, cursor: 'pointer',
            }}
          >
            <Bell size={18} />
            {nonLues > 0 && <span aria-hidden="true" style={{
              position: 'absolute', top: 4, right: 4, minWidth: 16, height: 16, borderRadius: 8, padding: '0 4px',
              background: C.orange, color: C.white, fontSize: 10, fontWeight: 700, lineHeight: '16px', textAlign: 'center',
            }}>{nonLues}</span>}
          </button>

          {notifOpen && (
            <div style={{
              position: 'absolute', top: 'calc(100% + 8px)', right: 0,
              width: 320, background: C.white,
              border: `1px solid ${C.border}`, borderRadius: 12,
              boxShadow: '0 12px 32px rgba(10,31,68,0.15)',
              padding: '12px 0', zIndex: 100,
            }}>
              <div style={{
                padding: '4px 16px 10px', borderBottom: `1px solid ${C.border}`,
                display: 'flex', justifyContent: 'space-between', alignItems: 'center',
              }}>
                <span style={{ fontSize: '0.85rem', fontWeight: 700, color: C.navy }}>
                  Notifications
                </span>
                <button onClick={toutLire} disabled={!nonLues} style={{
                  fontSize: '0.7rem', fontWeight: 600, color: nonLues ? C.orange : C.muted, background: 'none', border: 'none',
                  cursor: nonLues ? 'pointer' : 'default', fontFamily: 'inherit',
                }}>
                  Tout marquer lu
                </button>
              </div>
              {!notifs ? null : notifs.length === 0 ? (
                <div style={{ padding: '16px', textAlign: 'center', color: C.muted, fontSize: '0.85rem' }}>Aucune notification</div>
              ) : notifs.slice(0, 5).map((n) => (
                <Link key={n.id} to={n.lien || '/admin/notifications'} style={{ display: 'block', padding: '10px 16px', textDecoration: 'none', borderBottom: `1px solid ${C.gray50}`, opacity: n.read ? 0.6 : 1 }}>
                  <div style={{ fontSize: '0.82rem', fontWeight: 700, color: C.navy }}>{n.titre}</div>
                  <div style={{ fontSize: '0.78rem', color: C.text }}>{n.message}</div>
                </Link>
              ))}
              <Link to="/admin/notifications" style={{ display: 'block', padding: '10px 16px 2px', fontSize: '0.78rem', fontWeight: 600, color: C.blue, textDecoration: 'none' }}>Toutes les notifications</Link>
            </div>
          )}
        </div>

        {/* Profil */}
        <div style={{ position: 'relative', marginLeft: 4 }}>
          <button
            onClick={() => { setUserMenuOpen((v) => !v); setNotifOpen(false) }}
            style={{
              display: 'flex', alignItems: 'center', gap: 8,
              padding: '5px 10px 5px 5px', borderRadius: 999,
              border: `1px solid ${C.border}`,
              background: C.white, cursor: 'pointer',
            }}
          >
            <div style={{
              width: 30, height: 30, borderRadius: '50%',
              background: C.orange, color: C.white,
              fontWeight: 700, fontSize: 11,
              display: 'flex', alignItems: 'center', justifyContent: 'center',
            }}>
              {(user?.name || 'A').split(' ').map((p) => p[0]).join('').slice(0, 2).toUpperCase()}
            </div>
            <span style={{
              fontSize: '0.85rem', fontWeight: 600, color: C.navy,
              maxWidth: 100, overflow: 'hidden', textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
            }} className="admin-profile-name">
              {(user?.name || '').split(' ')[0] || 'Admin'}
            </span>
            <ChevronDown size={14} color={C.muted} />
          </button>

          {userMenuOpen && (
            <div style={{
              position: 'absolute', top: 'calc(100% + 8px)', right: 0,
              width: 240, background: C.white,
              border: `1px solid ${C.border}`, borderRadius: 12,
              boxShadow: '0 12px 32px rgba(10,31,68,0.15)',
              padding: 8, zIndex: 100,
            }}>
              <div style={{
                padding: '8px 12px 12px', borderBottom: `1px solid ${C.border}`,
                marginBottom: 6,
              }}>
                <div style={{ fontSize: '0.88rem', fontWeight: 700, color: C.navy }}>
                  {user?.name || 'Administrateur'}
                </div>
                <div style={{ fontSize: '0.75rem', color: C.muted, overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {user?.email || ''}
                </div>
              </div>
              <Link to="/admin/profil" style={menuItemStyle}>
                <User size={16} /> Mon profil
              </Link>
              <Link to="/admin/parametres" style={menuItemStyle}>
                <Settings size={16} /> Paramètres et permissions
              </Link>
              <div style={{ height: 1, background: C.border, margin: '6px 0' }} />
              <button
                onClick={handleLogout}
                style={{ ...menuItemStyle, color: C.danger, width: '100%', border: 'none', background: 'transparent', textAlign: 'left', cursor: 'pointer' }}
                onMouseEnter={(e) => { e.currentTarget.style.background = '#FEF2F2' }}
                onMouseLeave={(e) => { e.currentTarget.style.background = 'transparent' }}
              >
                <LogOut size={16} /> Déconnexion
              </button>
            </div>
          )}
        </div>
      </div>

      <style>{`
        @media (max-width: 900px) {
          .admin-navbar-burger { display: flex !important; }
          .admin-page-title { display: none; }
          .admin-page-icone { display: none !important; }
          .admin-search-wrap { display: none; }
          .admin-profile-name { display: none; }
        }
      `}</style>
    </header>
  )
}

const menuItemStyle = {
  display: 'flex', alignItems: 'center', gap: 10,
  padding: '9px 12px', borderRadius: 8,
  textDecoration: 'none', color: C.text,
  fontSize: '0.85rem', fontWeight: 500,
  cursor: 'pointer',
  transition: 'background .15s ease',
}

export default AdminNavbar