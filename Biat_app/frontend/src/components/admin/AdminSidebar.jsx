import React, { useState } from 'react'
import { NavLink, Link, useLocation } from 'react-router-dom'
import AideRubrique, { STYLE_AIDE } from '../ui/AideRubrique.jsx'
import { aidePour, AIDE_GROUPES } from '../../config/aideRubriques.js'
import { useAuth } from '../../AuthContext.jsx'
import {
  LayoutDashboard, FileText, Users, Layers, BookOpen, Sparkles,
  GraduationCap, CalendarDays, Mail, ClipboardList, BarChart3,
  Bell, Activity, UserCog, Settings, ChevronLeft, ChevronRight,
  LogOut, X, ChevronDown, Cpu, Library, Wand2, FileStack, ClipboardCheck, LineChart, Target, UserPlus, Wallet, ListChecks
} from 'lucide-react'

const C = {
  navy: '#0A1F44',
  navyDark: '#061530',
  blue: '#1B3A6B',
  blueLight: '#E8EEF7',
  orange: '#E85D25',
  gold: '#C9A227',
  white: '#FFFFFF',
  text: '#2A3441',
  muted: '#5A6779',
  border: 'rgba(255,255,255,0.1)',
}

// Chaque entrée correspond à une route d'App.jsx (aucun lien mort).
const NAV_GROUPS = [
  {
    label: 'Pilotage',
    items: [
      { to: '/admin/dashboard', label: 'Tableau de bord', icon: LayoutDashboard },
      { to: '/admin/analytics', label: 'Analytics et Reporting', icon: LineChart },
      { to: '/admin/budget-roi', label: 'Budget et ROI', icon: Wallet },
    ],
  },
  {
    label: 'Comptes',
    items: [
      { to: '/admin/comptes', label: 'Gestion des comptes', icon: UserCog },
      { to: '/admin/demandes', label: "Demandes d'inscription", icon: UserPlus },
      { to: '/admin/collaborateurs', label: 'Gestion des collaborateurs', icon: Users },
      { to: '/admin/formateurs', label: 'Gestion des formateurs', icon: GraduationCap },
    ],
  },
  {
    label: 'Formation',
    items: [
      { to: '/admin/formations', label: 'Gestion des formations', icon: BookOpen },
      { to: '/admin/groupes', label: 'Gestion des groupes', icon: Layers },
      { to: '/admin/quiz', label: 'Gestion des Quiz', icon: ListChecks },
      { to: '/admin/quiz-resultats', label: 'Réponses et résultats', icon: BarChart3 },
      { to: '/admin/knowledge-bank', label: 'Knowledge Bank', icon: Library },
      { to: '/admin/documents', label: 'Gestion documentaire', icon: FileText },
      { to: '/admin/programmes', label: 'Programmes', icon: ClipboardList },
      { to: '/admin/participants', label: 'Participants (annuaire)', icon: Users },
      { to: '/admin/agenda', label: 'Agenda', icon: CalendarDays },
      { to: '/admin/generation', label: 'Génération (modèles)', icon: Sparkles },
    ],
  },
  {
    label: 'OCTOGO AI',
    items: [
      { to: '/admin/octogo-ai', label: 'Génération IA (état)', icon: Cpu, end: true },
      { to: '/admin/octogo-ai/programmes', label: 'Génération programmes', icon: Wand2 },
      { to: '/admin/octogo-ai/supports', label: 'Génération supports', icon: FileStack },
      { to: '/admin/octogo-ai/knowledge', label: 'AI Knowledge Bank', icon: Library },
      { to: '/admin/octogo-ai/evaluation', label: 'AI Évaluation', icon: ClipboardCheck },
      { to: '/admin/octogo-ai/analyse', label: 'AI Analyse & Reporting', icon: BarChart3 },
    ],
  },
  {
    label: 'Communication et suivi',
    items: [
      { to: '/admin/notifications', label: 'Notifications', icon: Bell },
      { to: '/admin/emails', label: 'Emails', icon: Mail },
      { to: '/admin/activites', label: "Journal d'activité", icon: Activity },
    ],
  },
  {
    label: 'Administration',
    items: [
      { to: '/admin/parametres', label: 'Paramètres et permissions', icon: Settings },
      { to: '/admin/parametres-ia', label: 'Paramètres IA', icon: Cpu },
    ],
  },
]

const AdminSidebar = ({ collapsed, setCollapsed, mobileOpen, setMobileOpen }) => {
  const { user, logout } = useAuth()

  const width = collapsed ? 72 : 260

  const handleLogout = () => { logout(); window.location.href = '/login' }

  // Groupes repliables : l'état est mémorisé ; le groupe de la page ouverte
  // reste toujours déplié pour que la rubrique active soit visible.
  const { pathname } = useLocation()
  const [replies, setReplies] = useState(() => {
    try { return JSON.parse(localStorage.getItem('admin_groupes_replies') || '[]') } catch { return [] }
  })
  const basculerGroupe = (label) => setReplies((liste) => {
    const suivante = liste.includes(label) ? liste.filter((l) => l !== label) : [...liste, label]
    try { localStorage.setItem('admin_groupes_replies', JSON.stringify(suivante)) } catch { /* ignoré */ }
    return suivante
  })
  const contientActive = (group) => group.items.some(({ to, end }) => (end ? pathname === to : pathname === to || pathname.startsWith(to + '/')))

  const contenu = (variante) => (
    <>
      {/* Logo */}
      <div style={{
        padding: collapsed ? '16px 12px' : '18px 20px',
        borderBottom: `1px solid ${C.border}`,
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        minHeight: 72,
      }}>
        <Link to="/" style={{
          display: 'flex', alignItems: 'center', gap: 10,
          textDecoration: 'none', overflow: 'hidden',
        }}>
          <img
            src="/biat.png"
            alt="BIAT"
            style={{
              height: 32, width: 'auto',
              filter: 'brightness(0) invert(1)',
              flexShrink: 0,
            }}
            onError={(e) => { e.target.style.display = 'none' }}
          />
          {!collapsed && (
            <div style={{
              display: 'flex', flexDirection: 'column', lineHeight: 1.1,
              whiteSpace: 'nowrap',
            }}>
              <span style={{ fontSize: 15, fontWeight: 800, color: C.white, letterSpacing: '0.04em' }}>
                BIAT
              </span>
              <span style={{
                fontSize: 9, fontWeight: 600, color: 'rgba(255,255,255,0.55)',
                letterSpacing: '0.16em', textTransform: 'uppercase',
              }}>
                Formation
              </span>
            </div>
          )}
        </Link>

        {/* Fermer mobile */}
        <button
          onClick={() => setMobileOpen(false)}
          aria-label="Fermer le menu"
          title="Fermer le menu"
          style={{
            display: 'none', background: 'transparent', border: 'none',
            color: 'rgba(255,255,255,0.7)', cursor: 'pointer', padding: 4,
          }}
          className="sidebar-close-btn"
        >
          <X size={20} />
        </button>
      </div>

      {/* Navigation */}
      <nav style={{
        flex: 1, overflowY: 'auto', padding: '12px 0',
      }}>
        {NAV_GROUPS.map((group) => {
          const actif = contientActive(group)
          const deplie = collapsed || actif || !replies.includes(group.label)
          const idGroupe = `groupe-${variante}-${group.label.replace(/\W+/g, '-').toLowerCase()}`
          return (
          <div key={group.label} style={{ marginBottom: 8 }}>
            {!collapsed && (
              <button type="button" className="groupe-entete" onClick={() => !actif && basculerGroupe(group.label)}
                aria-expanded={deplie} aria-controls={idGroupe}
                title={`${AIDE_GROUPES[group.label] || group.label}${actif ? ' (contient la page ouverte)' : deplie ? ' Cliquer pour replier.' : ' Cliquer pour déplier.'}`}
                style={{
                fontSize: 10, fontWeight: 700,
                color: 'rgba(255,255,255,0.5)',
                textTransform: 'uppercase', letterSpacing: '0.14em',
                padding: '10px 20px 6px', cursor: actif ? 'default' : 'pointer',
              }}>
                <span>{group.label}</span>
                <ChevronDown size={13} aria-hidden="true" style={{ transition: 'transform .15s', transform: deplie ? 'none' : 'rotate(-90deg)', opacity: actif ? 0.35 : 0.8 }} />
              </button>
            )}
            <div id={idGroupe} hidden={!deplie}>
            {group.items.map(({ to, label, icon: Icon, end }) => {
              const aide = aidePour(to)
              return (
              <div key={to} className="rubrique-ligne">
              <NavLink
                to={to}
                end={end}
                title={collapsed ? `${label} — ${aide ? aide.court : ''}` : (aide ? aide.court : undefined)}
                aria-label={collapsed ? label : undefined}
                style={({ isActive }) => ({
                  display: 'flex', alignItems: 'center',
                  gap: 12,
                  padding: collapsed ? '11px 20px' : '10px 16px',
                  margin: '2px 8px',
                  borderRadius: 8,
                  textDecoration: 'none',
                  color: isActive ? C.white : 'rgba(255,255,255,0.7)',
                  background: isActive ? C.orange : 'transparent',
                  fontWeight: isActive ? 600 : 500,
                  fontSize: 13.5,
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  transition: 'all .15s ease',
                  justifyContent: collapsed ? 'center' : 'flex-start',
                })}
                onMouseEnter={(e) => {
                  if (!e.currentTarget.getAttribute('aria-current')) {
                    e.currentTarget.style.background = 'rgba(255,255,255,0.06)'
                  }
                }}
                onMouseLeave={(e) => {
                  if (!e.currentTarget.getAttribute('aria-current')) {
                    e.currentTarget.style.background = 'transparent'
                  }
                }}
              >
                <Icon size={18} style={{ flexShrink: 0 }} />
                {!collapsed && <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{label}</span>}
              </NavLink>
              {!collapsed && <AideRubrique libelle={label} aide={aide} cible={to} />}
              </div>
              )
            })}
            </div>
          </div>
          )
        })}
      </nav>
      <style>{STYLE_AIDE}</style>

      {/* Profil utilisateur */}
      <div style={{
        borderTop: `1px solid ${C.border}`,
        padding: collapsed ? '12px 8px' : '12px 16px',
      }}>
        {!collapsed && (
          <div style={{
            display: 'flex', alignItems: 'center', gap: 10,
            marginBottom: 10,
          }}>
            <div style={{
              width: 34, height: 34, borderRadius: '50%',
              background: C.orange,
              color: C.white, fontWeight: 700, fontSize: 12,
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              flexShrink: 0,
            }}>
              {(user?.name || 'A').split(' ').map((p) => p[0]).join('').slice(0, 2).toUpperCase()}
            </div>
            <div style={{ minWidth: 0, flex: 1 }}>
              <div style={{
                fontSize: 13, fontWeight: 600, color: C.white,
                whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis',
              }}>
                {user?.name || 'Administrateur'}
              </div>
              <div style={{
                fontSize: 11, color: 'rgba(255,255,255,0.5)',
                whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis',
              }}>
                {user?.email || ''}
              </div>
            </div>
          </div>
        )}
        <button
          onClick={handleLogout}
          title="Déconnexion"
          style={{
            width: '100%',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            gap: 8, padding: '9px 12px', borderRadius: 8,
            background: 'rgba(232,93,37,0.12)', color: C.orange,
            border: 'none', cursor: 'pointer',
            fontSize: 12.5, fontWeight: 600,
          }}
          onMouseEnter={(e) => { e.currentTarget.style.background = 'rgba(232,93,37,0.25)' }}
          onMouseLeave={(e) => { e.currentTarget.style.background = 'rgba(232,93,37,0.12)' }}
        >
          <LogOut size={16} />
          {!collapsed && <span>Déconnexion</span>}
        </button>
      </div>

      {/* Bouton collapse (desktop only) */}
      <button
        onClick={() => setCollapsed((v) => !v)}
        aria-label={collapsed ? 'Déplier le menu' : 'Réduire le menu'}
        title={collapsed ? 'Déplier le menu' : 'Réduire le menu'}
        style={{
          position: 'absolute', top: 20, right: -14,
          width: 28, height: 28, borderRadius: '50%',
          background: C.orange, border: '2px solid #F7F9FC',
          color: C.white, cursor: 'pointer',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          zIndex: 10, padding: 0,
          boxShadow: '0 2px 8px rgba(0,0,0,0.15)',
        }}
        className="sidebar-collapse-btn"
      >
        {collapsed ? <ChevronRight size={14} /> : <ChevronLeft size={14} />}
      </button>
    </>
  )

  return (
    <>
      {/* Desktop */}
      <aside
        style={{
          width, background: `linear-gradient(180deg, ${C.navyDark} 0%, ${C.navy} 100%)`,
          color: C.white,
          display: 'flex', flexDirection: 'column',
          top: 0, height: '100vh',
          flexShrink: 0, position: 'relative',
          transition: 'width .25s ease',
          zIndex: 100,
        }}
        className="sidebar-desktop"
      >
        {contenu("bureau")}
      </aside>

      {/* Mobile overlay */}
      {mobileOpen && (
        <div
          onClick={() => setMobileOpen(false)}
          style={{
            position: 'fixed', inset: 0, background: 'rgba(10,31,68,0.5)',
            zIndex: 999,
          }}
          className="sidebar-mobile-overlay"
        />
      )}

      {/* Mobile drawer */}
      <aside
        style={{
          position: 'fixed', top: 0, left: 0, bottom: 0,
          width: 260,
          background: `linear-gradient(180deg, ${C.navyDark} 0%, ${C.navy} 100%)`,
          color: C.white,
          display: 'flex', flexDirection: 'column',
          transform: mobileOpen ? 'translateX(0)' : 'translateX(-100%)',
          transition: 'transform .25s ease',
          zIndex: 1000,
        }}
        className="sidebar-mobile"
      >
        {contenu("mobile")}
      </aside>

      <style>{`
        @media (max-width: 900px) {
          .sidebar-desktop { display: none !important; }
          .sidebar-close-btn { display: flex !important; }
          .sidebar-collapse-btn { display: none !important; }
        }
        @media (min-width: 901px) {
          .sidebar-mobile, .sidebar-mobile-overlay { display: none !important; }
        }
      `}</style>
    </>
  )
}

export default AdminSidebar