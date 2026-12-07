import React, { useState, useEffect } from 'react'
import { NavLink } from 'react-router-dom'
import { useAuth } from '../AuthContext.jsx'
import {
  Menu, X, User, LogOut, Home as HomeIcon, Users, Mail,
  Sparkles, ChevronDown, Library
} from 'lucide-react'

const COLORS = {
  navy: '#0A1F44',
  blue: '#1B3A6B',
  blueLight: '#E8EEF7',
  orange: '#E85D25',
  orangeDark: '#C94A18',
  white: '#FFFFFF',
  dark: '#2A3441',
  text: '#2A3441',
  muted: '#5A6779',
  light: '#F7F9FC',
  border: '#DCE3EC',
}

// ⚠️ Adapte /presentation et /clients selon tes routes réelles
const NAV_ITEMS = [
  { path: '/', label: 'Accueil', icon: HomeIcon },
  { path: '/clients', label: 'Nos références', icon: Users },
  { path: '/bibliotheque', label: 'Bibliothèque', icon: Library },
  { path: '/contact', label: 'Contact', icon: Mail },
  { path: '/generation-programme', label: 'Génération de Programme', shortLabel: 'Générateur', icon: Sparkles, highlight: true },
]

const Navbar = () => {
  const { isAuthenticated, user, logout } = useAuth()
  const [width, setWidth] = useState(typeof window !== 'undefined' ? window.innerWidth : 1280)
  const [isMenuOpen, setIsMenuOpen] = useState(false)
  const [userMenuOpen, setUserMenuOpen] = useState(false)

  useEffect(() => {
    const onResize = () => setWidth(window.innerWidth)
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])

  const isMobile = width < 992
  const isCompact = width < 1280

  const closeMenu = () => { setIsMenuOpen(false); setUserMenuOpen(false) }
  const handleLogout = () => { logout(); window.location.href = '/' }
  const getInitials = (name) => {
    if (!name) return 'US'
    return name.split(' ').map((p) => p[0]).join('').toUpperCase().substring(0, 2)
  }

  const S = {
    nav: {
      position: 'fixed', top: 0, left: 0, width: '100%', height: 72,
      background: COLORS.white,
      borderBottom: `1px solid ${COLORS.border}`,
      zIndex: 1000,
      boxShadow: '0 1px 8px rgba(10,31,68,0.06)',
    },
    container: {
      height: '100%', maxWidth: 1600, margin: '0 auto',
      padding: isMobile ? '0 16px' : '0 28px',
      display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16,
    },
    logo: { display: 'flex', alignItems: 'center', textDecoration: 'none', flexShrink: 0 },
    logoImg: {
      height: isMobile ? 38 : 44,
      width: 'auto',
      objectFit: 'contain',
      display: 'block',
    },
    desktopNav: {
      display: 'flex', alignItems: 'center', gap: 2, flex: '1 1 auto',
      justifyContent: 'center', flexWrap: 'nowrap',
      minWidth: 0, overflowX: 'auto', overflowY: 'hidden',
      scrollbarWidth: 'none', msOverflowStyle: 'none',
    },
    link: {
      flexShrink: 0,
      display: 'inline-flex', alignItems: 'center', gap: 6,
      padding: isCompact ? '9px 11px' : '9px 14px',
      fontSize: isCompact ? 13.5 : 14, fontWeight: 500, lineHeight: 1,
      color: COLORS.text, textDecoration: 'none', borderRadius: 8,
      whiteSpace: 'nowrap', transition: 'color .18s, background .18s',
    },
    cta: {
      flexShrink: 0,
      display: 'inline-flex', alignItems: 'center', gap: 7,
      padding: isCompact ? '9px 13px' : '10px 17px',
      fontSize: isCompact ? 13.5 : 14, fontWeight: 600, lineHeight: 1,
      color: COLORS.white, textDecoration: 'none', borderRadius: 8,
      whiteSpace: 'nowrap', background: COLORS.orange,
      boxShadow: '0 3px 10px rgba(232,93,37,0.28)', marginLeft: 6,
    },
    right: { display: 'flex', alignItems: 'center', gap: 10, flexShrink: 0, minWidth: 'max-content' },
    btnOutline: {
      padding: '9px 16px', background: 'transparent',
      border: `1.5px solid ${COLORS.blue}`, color: COLORS.blue,
      borderRadius: 8, fontSize: 14, fontWeight: 600,
      textDecoration: 'none', cursor: 'pointer', whiteSpace: 'nowrap',
    },
    btnSolid: {
      padding: '9px 16px', background: COLORS.blue, border: 'none', color: COLORS.white,
      borderRadius: 8, fontSize: 14, fontWeight: 600,
      textDecoration: 'none', cursor: 'pointer', whiteSpace: 'nowrap',
    },
    avatar: {
      width: 38, height: 38, borderRadius: '50%', flexShrink: 0,
      background: COLORS.blue,
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      color: COLORS.white, fontWeight: 700, fontSize: 14,
    },
    burger: {
      background: 'transparent', border: 'none', padding: 8, borderRadius: 8,
      color: COLORS.blue, cursor: 'pointer',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      width: 44, height: 44,
    },
    userWrap: { position: 'relative' },
    userBtn: {
      display: 'flex', alignItems: 'center', gap: 8, padding: '6px 10px 6px 6px',
      borderRadius: 999, border: `1px solid ${COLORS.border}`,
      background: COLORS.white, cursor: 'pointer',
    },
    userDropdown: {
      position: 'absolute', top: 'calc(100% + 10px)', right: 0, minWidth: 220,
      background: COLORS.white, border: `1px solid ${COLORS.border}`,
      borderRadius: 12, boxShadow: '0 12px 30px rgba(10,31,68,0.14)',
      padding: 8, zIndex: 1100,
    },
    dropItem: {
      display: 'flex', alignItems: 'center', gap: 10, padding: '10px 12px',
      borderRadius: 8, textDecoration: 'none', color: COLORS.text,
      fontSize: 14, fontWeight: 500, cursor: 'pointer',
      width: '100%', border: 'none', background: 'transparent', textAlign: 'left',
    },
    mobilePanel: {
      position: 'fixed', top: 72, left: 0, right: 0, background: COLORS.white, zIndex: 999,
      boxShadow: '0 12px 30px rgba(10,31,68,0.14)',
      maxHeight: 'calc(100vh - 72px)', overflowY: 'auto',
      padding: '10px 0 24px', borderTop: `1px solid ${COLORS.border}`,
    },
    mobileItem: {
      display: 'flex', alignItems: 'center', gap: 12, padding: '14px 20px',
      textDecoration: 'none', color: COLORS.text, fontSize: 15.5, fontWeight: 500,
    },
  }

  const linkStyle = ({ isActive }) => ({
    ...S.link,
    color: isActive ? COLORS.blue : COLORS.text,
    background: isActive ? COLORS.blueLight : 'transparent',
    fontWeight: isActive ? 600 : 500,
  })

  return (
    <>
      <style>{'.biat-nav-liens::-webkit-scrollbar{display:none}'}</style>

      <nav style={S.nav}>
        <div style={S.container}>
          {/* ===== LOGO BIAT ===== */}
          <NavLink to="/" style={S.logo} onClick={closeMenu} aria-label="BIAT Formation — Accueil">
            <img
              src="/src/images/biat.png"
              alt="BIAT"
              style={S.logoImg}
              onError={(e) => {
                e.target.onerror = null
                e.target.style.display = 'none'
                const wrap = e.target.parentElement
                if (!wrap.querySelector('[data-biat-fallback]')) {
                  const brand = document.createElement('div')
                  brand.setAttribute('data-biat-fallback', '1')
                  brand.style.cssText = `
                    display:flex;flex-direction:column;line-height:1.05;
                    border-left:3px solid ${COLORS.orange};padding-left:10px;
                  `
                  brand.innerHTML = `
                    <span style="font-size:${isMobile ? 16 : 19}px;font-weight:800;color:${COLORS.navy};letter-spacing:0.02em;">BIAT</span>
                    <span style="font-size:${isMobile ? 9.5 : 10.5}px;font-weight:600;color:${COLORS.muted};letter-spacing:0.14em;text-transform:uppercase;">Formation</span>
                  `
                  wrap.appendChild(brand)
                }
              }}
            />
          </NavLink>

          {/* NAVIGATION DESKTOP */}
          {!isMobile && (
            <div className="biat-nav-liens" style={S.desktopNav}>
              {NAV_ITEMS.filter((i) => !i.highlight).map((item) => {
                const Icone = item.icon
                return (
                  <NavLink key={item.path} to={item.path} style={linkStyle}
                    onMouseEnter={(e) => {
                      if (e.currentTarget.getAttribute('aria-current') !== 'page') {
                        e.currentTarget.style.background = COLORS.light
                      }
                    }}
                    onMouseLeave={(e) => {
                      const active = e.currentTarget.getAttribute('aria-current') === 'page'
                      e.currentTarget.style.background = active ? COLORS.blueLight : 'transparent'
                    }}>
                    {!isCompact && <Icone size={15} />}
                    {isCompact ? (item.shortLabel || item.label) : item.label}
                  </NavLink>
                )
              })}
            </div>
          )}

          {/* CTA */}
          {!isMobile && (
            <div style={{ display: 'flex', flexShrink: 0 }}>
              {NAV_ITEMS.filter((i) => i.highlight).map((item) => {
                const Icone = item.icon
                return (
                  <NavLink key={item.path} to={item.path} style={S.cta}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.background = COLORS.orangeDark
                      e.currentTarget.style.transform = 'translateY(-1px)'
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.background = COLORS.orange
                      e.currentTarget.style.transform = 'none'
                    }}>
                    <Icone size={15} />
                    {isCompact ? (item.shortLabel || item.label) : item.label}
                  </NavLink>
                )
              })}
            </div>
          )}

          <div style={S.right}>
            {isAuthenticated ? (
              !isMobile ? (
                <div style={S.userWrap}>
                  <button style={S.userBtn} onClick={() => setUserMenuOpen((v) => !v)} aria-haspopup="menu" aria-expanded={userMenuOpen}>
                    <div style={S.avatar}>{getInitials((user || {}).name)}</div>
                    <span style={{ fontSize: 14, fontWeight: 600, color: COLORS.dark, maxWidth: 120, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {((user || {}).name || '').split(' ')[0]}
                    </span>
                    <ChevronDown size={16} color={COLORS.muted} />
                  </button>
                  {userMenuOpen && (
                    <div style={S.userDropdown} role="menu">
                      <div style={{ padding: '8px 12px 10px', borderBottom: `1px solid ${COLORS.border}`, marginBottom: 6 }}>
                        <div style={{ fontSize: 14, fontWeight: 700, color: COLORS.dark }}>{(user || {}).name}</div>
                        <div style={{ fontSize: 12.5, color: COLORS.muted, overflow: 'hidden', textOverflow: 'ellipsis' }}>{(user || {}).email}</div>
                      </div>
                      <NavLink to="/dashboard" style={S.dropItem} onClick={closeMenu}>
                        <User size={18} /> Mon espace
                      </NavLink>
                      <button style={{ ...S.dropItem, color: '#C0392B' }} onClick={handleLogout}>
                        <LogOut size={18} /> Déconnexion
                      </button>
                    </div>
                  )}
                </div>
              ) : (
                <button style={S.burger} onClick={() => setIsMenuOpen((v) => !v)} aria-label="Menu">
                  {isMenuOpen ? <X size={24} /> : <Menu size={24} />}
                </button>
              )
            ) : (
              !isMobile ? (
                <>
                  <NavLink to="/login" style={S.btnOutline}
                    onMouseEnter={(e) => { e.currentTarget.style.background = COLORS.blue; e.currentTarget.style.color = COLORS.white }}
                    onMouseLeave={(e) => { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.color = COLORS.blue }}>
                    Se connecter
                  </NavLink>
                  <NavLink to="/register" style={S.btnSolid}
                    onMouseEnter={(e) => { e.currentTarget.style.background = COLORS.orange }}
                    onMouseLeave={(e) => { e.currentTarget.style.background = COLORS.blue }}>
                    Inscription
                  </NavLink>
                </>
              ) : (
                <button style={S.burger} onClick={() => setIsMenuOpen((v) => !v)} aria-label="Menu">
                  {isMenuOpen ? <X size={24} /> : <Menu size={24} />}
                </button>
              )
            )}
          </div>
        </div>

        {/* MENU MOBILE */}
        {isMobile && isMenuOpen && (
          <div style={S.mobilePanel}>
            {NAV_ITEMS.map((item) => {
              const Icone = item.icon
              return (
                <NavLink key={item.path} to={item.path} onClick={closeMenu}
                  style={({ isActive }) => ({
                    ...S.mobileItem,
                    color: item.highlight ? COLORS.orange : isActive ? COLORS.blue : COLORS.text,
                    background: isActive ? COLORS.blueLight : 'transparent',
                    fontWeight: item.highlight ? 700 : 500,
                  })}>
                  <Icone size={20} color={item.highlight ? COLORS.orange : COLORS.blue} />
                  {item.label}
                </NavLink>
              )
            })}
            <div style={{ borderTop: `1px solid ${COLORS.border}`, marginTop: 8, padding: '16px 20px 0' }}>
              {isAuthenticated ? (
                <>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: 12, background: COLORS.light, borderRadius: 12, marginBottom: 12 }}>
                    <div style={S.avatar}>{getInitials((user || {}).name)}</div>
                    <div style={{ overflow: 'hidden' }}>
                      <div style={{ fontWeight: 700, color: COLORS.dark, fontSize: 15 }}>{(user || {}).name}</div>
                      <div style={{ fontSize: 13, color: COLORS.muted, overflow: 'hidden', textOverflow: 'ellipsis' }}>{(user || {}).email}</div>
                    </div>
                  </div>
                  <NavLink to="/dashboard" style={{ ...S.btnSolid, display: 'block', textAlign: 'center', marginBottom: 10 }} onClick={closeMenu}>
                    Mon espace
                  </NavLink>
                  <button onClick={handleLogout} style={{ ...S.btnOutline, width: '100%', border: '1.5px solid #C0392B', color: '#C0392B' }}>
                    Déconnexion
                  </button>
                </>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  <NavLink to="/login" style={{ ...S.btnOutline, textAlign: 'center' }} onClick={closeMenu}>Se connecter</NavLink>
                  <NavLink to="/register" style={{ ...S.btnSolid, textAlign: 'center', background: COLORS.orange }} onClick={closeMenu}>Inscription</NavLink>
                </div>
              )}
            </div>
          </div>
        )}
      </nav>

      <div style={{ height: 72, width: '100%' }} />
    </>
  )
}

export default Navbar