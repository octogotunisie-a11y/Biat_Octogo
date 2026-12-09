// Mise en page des espaces Collaborateur et Formateur : sidebar propre au rôle,
// en-tête avec l'utilisateur connecté, contenu responsive.
import React, { useState, useEffect } from 'react'
import { NavLink, Link, Outlet, useNavigate, useLocation } from 'react-router-dom'
import { LayoutDashboard, GraduationCap, Route as IconeParcours, Target, ClipboardCheck, Award, MessageCircle, Sparkles, Library, UserCircle, LogOut, Menu, X, Layers, Users, PenSquare, ChevronLeft, ChevronRight, ListChecks, FolderOpen, BarChart3 } from 'lucide-react'
import { useAuth } from '../AuthContext.jsx'
import { ROLES } from '../config/roles.js'
import { C } from '../components/ui/kit.jsx'
import AideRubrique, { STYLE_AIDE } from '../components/ui/AideRubrique.jsx'
import { aidePour } from '../config/aideRubriques.js'

// Entrées de navigation par rôle (chaque entrée correspond à une route d'App.jsx).
const NAVIGATION = {
  collaborateur: [
    { to: '/collaborateur/dashboard', label: 'Tableau de bord', icone: LayoutDashboard },
    { to: '/collaborateur/formations', label: 'Mes formations', icone: GraduationCap },
    { to: '/collaborateur/parcours', label: 'Mon parcours', icone: IconeParcours },
    { to: '/collaborateur/competences', label: 'Mes compétences', icone: Target },
    { to: '/collaborateur/evaluations', label: 'Mes évaluations', icone: ClipboardCheck },
    { to: '/collaborateur/quiz', label: 'Mes Quiz', icone: ListChecks },
    { to: '/collaborateur/attestations', label: 'Mes attestations', icone: Award },
    { to: '/collaborateur/assistant', label: 'Assistant pédagogique', icone: MessageCircle },
    { to: '/collaborateur/parcours-ia', label: 'Apprentissage personnalisé', icone: Sparkles },
    { to: '/collaborateur/bibliotheque', label: 'Bibliothèque pédagogique', icone: Library },
    { to: '/collaborateur/documents', label: 'Mes documents', icone: FolderOpen },
    { to: '/collaborateur/profil', label: 'Mon profil', icone: UserCircle },
  ],
  formateur: [
    { to: '/formateur/dashboard', label: 'Tableau de bord', icone: LayoutDashboard },
    { to: '/formateur/formations', label: 'Mes formations', icone: GraduationCap },
    { to: '/formateur/groupes', label: 'Mes groupes', icone: Layers },
    { to: '/formateur/participants', label: 'Gestion des participants', icone: Users },
    { to: '/formateur/exercices', label: 'Exercices et activités', icone: PenSquare },
    { to: '/formateur/quiz', label: 'Quiz et questionnaires', icone: ListChecks },
    { to: '/formateur/evaluations', label: 'Évaluations', icone: ClipboardCheck },
    { to: '/formateur/resultats', label: 'Résultats des participants', icone: BarChart3 },
    { to: '/formateur/assistant', label: 'Assistant pédagogique', icone: MessageCircle },
    { to: '/formateur/knowledge-bank', label: 'Knowledge Bank', icone: Library },
    { to: '/formateur/documents', label: 'Mes documents', icone: FolderOpen },
    { to: '/formateur/profil', label: 'Mon profil', icone: UserCircle },
  ],
}

export default function EspaceLayout({ role }) {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const [ouvert, setOuvert] = useState(false)
  const [reduitChoisi, setReduit] = useState(() => { try { return localStorage.getItem('espace_sidebar_reduite') === '1' } catch { return false } })
  // Sur mobile, le menu s'ouvre toujours en entier (tiroir).
  const reduit = reduitChoisi && typeof window !== 'undefined' && window.innerWidth > 900
  const basculer = () => setReduit((v) => { try { localStorage.setItem('espace_sidebar_reduite', v ? '0' : '1') } catch { /* ignoré */ } return !v })
  const largeur = reduit ? 72 : 248
  const items = NAVIGATION[role] || []
  const { pathname } = useLocation()
  const aideCourante = aidePour(pathname)
  const libelleCourant = (items.find((i) => i.to === pathname) || {}).label || 'cette page'

  const deconnexion = () => { logout(); navigate('/login', { replace: true }) }
  useEffect(() => {
    if (!ouvert) return
    // Échap ferme d'abord une fenêtre d'aide ouverte, puis seulement le menu.
    const esc = (e) => { if (e.key === 'Escape' && !document.querySelector('[role=dialog]')) setOuvert(false) }
    window.addEventListener('keydown', esc)
    return () => window.removeEventListener('keydown', esc)
  }, [ouvert])

  return (
    <div style={{ minHeight: '100vh', background: C.gray50, display: 'flex' }}>
      <aside className={`espace-sidebar${ouvert ? ' ouvert' : ''}`} style={{
        width: largeur, background: C.navy, transition: 'width .2s ease', color: C.white, display: 'flex', flexDirection: 'column',
        position: 'fixed', top: 0, bottom: 0, left: 0, zIndex: 50,
      }}>
        <div style={{ padding: '20px 20px 14px', borderBottom: '1px solid rgba(255,255,255,0.1)' }}>
          <div style={{ fontWeight: 800, fontSize: '1.1rem', letterSpacing: '-0.01em' }}>{reduit ? 'BIAT' : 'BIAT Skills Academy'}</div>
          {!reduit && <div style={{ fontSize: '0.72rem', color: '#F6C68A', textTransform: 'uppercase', letterSpacing: '0.12em', marginTop: 4 }}>
            Espace {ROLES[role].libelle}
          </div>}
        </div>
        <nav style={{ padding: 12, flex: 1, overflowY: 'auto' }} aria-label={`Navigation ${ROLES[role].libelle}`}>
          {items.map(({ to, label, icone: Icone }) => (
            <div key={to} className="rubrique-ligne" style={{ marginBottom: 4 }}>
            <NavLink to={to} title={reduit ? `${label} — ${aidePour(to)?.court || ''}` : aidePour(to)?.court} aria-label={reduit ? label : undefined} onClick={() => setOuvert(false)} style={({ isActive }) => ({
              display: 'flex', alignItems: 'center', gap: 10, padding: '10px 12px', borderRadius: 8,
              color: isActive ? C.white : 'rgba(255,255,255,0.75)', background: isActive ? 'rgba(232,93,37,0.9)' : 'transparent',
              textDecoration: 'none', fontSize: '0.9rem', fontWeight: 600,
            })}>
              <Icone size={17} style={{ flexShrink: 0 }} /> {!reduit && label}
            </NavLink>
            {!reduit && <AideRubrique libelle={label} aide={aidePour(to)} cible={to} onOuvrir={() => { setOuvert(false); navigate(to) }} />}
            </div>
          ))}
        </nav>
        <style>{STYLE_AIDE}</style>
        <button onClick={deconnexion} title="Se déconnecter et fermer la session" style={{
          display: 'flex', alignItems: 'center', gap: 10, margin: 12, padding: '10px 12px', borderRadius: 8,
          background: 'rgba(255,255,255,0.08)', color: C.white, border: 'none', cursor: 'pointer', fontFamily: 'inherit', fontWeight: 600,
        }}>
          <LogOut size={17} /> {!reduit && 'Déconnexion'}
        </button>
        <button className="espace-reduire" onClick={basculer} aria-label={reduit ? 'Déplier le menu' : 'Réduire le menu'} style={{
          display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 12px 12px', padding: 6, borderRadius: 8,
          background: 'transparent', color: 'rgba(255,255,255,0.6)', border: '1px solid rgba(255,255,255,0.15)', cursor: 'pointer',
        }}>
          {reduit ? <ChevronRight size={16} /> : <ChevronLeft size={16} />}
        </button>
      </aside>

      {/* Fond sombre derrière le menu mobile : un clic ou Échap le referme. */}
      {ouvert && <div className="espace-voile" onClick={() => setOuvert(false)} aria-hidden="true" style={{ position: 'fixed', inset: 0, background: 'rgba(10,31,68,0.45)', zIndex: 45 }} />}

      <div className="espace-contenu" style={{ flex: 1, marginLeft: largeur, minWidth: 0, transition: 'margin-left .2s ease' }}>
        <header style={{
          height: 64, background: C.white, borderBottom: `1px solid ${C.border}`, display: 'flex', alignItems: 'center',
          justifyContent: 'space-between', padding: '0 24px', position: 'sticky', top: 0, zIndex: 40,
        }}>
          <button className="espace-burger" onClick={() => setOuvert((v) => !v)} aria-label={ouvert ? 'Fermer le menu' : 'Ouvrir le menu'} aria-expanded={ouvert} title={ouvert ? 'Fermer le menu' : 'Ouvrir le menu'} style={{ display: 'none', background: 'none', border: 'none', cursor: 'pointer', color: C.navy }}>
            {ouvert ? <X size={22} /> : <Menu size={22} />}
          </button>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
            <div style={{ fontWeight: 700, color: C.navy, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{user.name} · {ROLES[role].libelle}</div>
            {/* Aide de la page ouverte (utile sur mobile, où le menu est replié). */}
            {aideCourante && <AideRubrique libelle={libelleCourant} aide={aideCourante} sombre={false} className="aide-page" />}
          </div>
          {/* Initiales calculées localement : aucun nom n'est envoyé à un service externe d'avatars. */}
          <Link to={`/${role}/profil`} title="Mon profil" aria-label="Ouvrir mon profil" style={{ width: 36, height: 36, borderRadius: '50%', background: C.blue, color: C.white, display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, fontSize: '0.8rem', textDecoration: 'none' }}>
            {`${(user.prenom || user.name || '?')[0]}${(user.nom || '')[0] || ''}`.toUpperCase()}
          </Link>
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
          .espace-reduire { display: none !important; }
          .espace-sidebar { width: 248px !important; }
        }
      @media (min-width: 901px) { .espace-voile { display: none; } }
      `}</style>
    </div>
  )
}
