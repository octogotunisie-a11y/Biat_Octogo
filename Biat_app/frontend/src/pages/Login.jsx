import React, { useState, useEffect } from 'react'
import { Link, useNavigate, useLocation } from 'react-router-dom'
import { accueilPour } from '../config/roles.js'
import { useAuth } from '../AuthContext.jsx'
import {
  Building2, Users, Sparkles, ShieldCheck, Mail, Lock, Eye, EyeOff,
  Loader2, AlertCircle, ArrowRight
} from 'lucide-react'

/* ============================================================
   PALETTE BIAT
   ============================================================ */
const C = {
  navy: '#0A1F44',
  navyDark: '#061530',
  blue: '#1B3A6B',
  blueMid: '#2C5282',
  blueLight: '#E8EEF7',
  orange: '#E85D25',
  orangeDark: '#C94A18',
  gold: '#C9A227',
  white: '#FFFFFF',
  gray50: '#F7F9FC',
  gray100: '#EEF2F7',
  gray200: '#DCE3EC',
  text: '#2A3441',
  muted: '#5A6779',
  border: '#DCE3EC',
  danger: '#C0392B',
}

const HIGHLIGHTS = [
  { icon: Users, title: 'Participants & groupes', text: 'Import CSV/Excel, fiches complètes et affectations.' },
  { icon: Sparkles, title: 'Programmes assistés', text: 'Génération structurée à partir de vos documents sources.' },
  { icon: ShieldCheck, title: 'Rôles & permissions', text: 'Quatre niveaux d\'accès contrôlés côté serveur.' },
]

const inputStyle = {
  width: '100%',
  padding: '12px 14px 12px 40px',
  border: `1.5px solid ${C.border}`,
  borderRadius: 9,
  fontSize: '0.95rem',
  color: C.text,
  background: C.white,
  outline: 'none',
  fontFamily: 'inherit',
  transition: 'border-color .2s ease, box-shadow .2s ease',
}

const labelStyle = {
  display: 'block',
  fontSize: '0.8rem',
  fontWeight: 600,
  color: C.navy,
  marginBottom: 6,
}

// Titre affiché au-dessus du message renvoyé par le serveur, selon le cas.
const TITRES_ERREUR = {
  COMPTE_INEXISTANT: 'Compte inexistant',
  IDENTIFIANTS_INCORRECTS: 'Identifiants incorrects',
  COMPTE_EN_ATTENTE: "Compte en attente d'approbation",
  COMPTE_REFUSE: 'Demande non approuvée',
  COMPTE_SUSPENDU: 'Compte désactivé',
  COMPTE_ARCHIVE: 'Compte désactivé',
  TROP_DE_TENTATIVES: 'Trop de tentatives',
  CHAMPS_MANQUANTS: 'Champs obligatoires',
  SERVEUR_INJOIGNABLE: 'Serveur injoignable',
  ERREUR_SERVEUR: 'Erreur serveur',
  ROUTE_INTROUVABLE: 'Service introuvable',
}

const Login = () => {
  const { login, isAuthenticated, user } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [codeErreur, setCodeErreur] = useState('')

  const params = new URLSearchParams(location.search)
  const redirectMessage = params.get('message')

  // Redirection si déjà connecté
  useEffect(() => {
    if (isAuthenticated && user) {
      navigate(accueilPour(user.role), { replace: true })
    }
  }, [isAuthenticated, user, navigate])

  const submit = async (e) => {
    e.preventDefault()
    setError('')
    setCodeErreur('')
    if (!email.trim() || !password) {
      setCodeErreur('CHAMPS_MANQUANTS')
      setError('Saisissez votre adresse e-mail et votre mot de passe.')
      return
    }
    setLoading(true)
    try {
      const result = await login(email.trim(), password)
      if (result.success) {
        // Retour à la page demandée avant la connexion, si elle appartient à l'espace du rôle.
        const demande = location.state && location.state.from
        const espace = accueilPour(result.user.role).replace(/\/dashboard$/, '')
        navigate(demande && demande.startsWith(espace) ? demande : accueilPour(result.user.role), { replace: true })
      } else {
        setCodeErreur(result.code || '')
        setError(result.message)
      }
    } catch (err) {
      setError(err.message || 'Erreur de connexion au serveur')
    } finally {
      setLoading(false)
    }
  }

  return (
    <main style={{
      display: 'flex',
      minHeight: 'calc(100vh - 72px)',
      flexWrap: 'wrap',
    }} className="login-main">

      {/* ============ GAUCHE — VISUEL INSTITUTIONNEL ============ */}
      <section style={{
        position: 'relative',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        padding: '3rem 2.5rem',
        color: C.white,
        background: `linear-gradient(150deg, ${C.navyDark} 0%, ${C.navy} 52%, ${C.blueMid} 100%)`,
        overflow: 'hidden',
        flex: '1 1 52%',
        minWidth: 320,
      }} className="login-visual">
        {/* Cercles décoratifs */}
        <div style={{
          position: 'absolute', top: -120, right: -120,
          width: 400, height: 400, borderRadius: '50%',
          background: 'radial-gradient(circle, rgba(232,93,37,0.28) 0%, transparent 70%)',
          pointerEvents: 'none',
        }} />
        <div style={{
          position: 'absolute', bottom: -100, left: -80,
          width: 320, height: 320, borderRadius: '50%',
          background: 'radial-gradient(circle, rgba(255,255,255,0.09) 0%, transparent 70%)',
          pointerEvents: 'none',
        }} />

        <div style={{ position: 'relative', zIndex: 1 }}>
          {/* Logo BIAT */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: '2.5rem' }}>
            <span style={{
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              width: 46, height: 46, borderRadius: 12,
              background: C.white, color: C.navy,
              boxShadow: '0 4px 12px rgba(0,0,0,0.15)',
            }}>
              <Building2 size={22} />
            </span>
            <div>
              <p style={{ fontSize: '1rem', fontWeight: 800, letterSpacing: '0.04em', color: C.white, margin: 0 }}>
                BIAT FORMATION
              </p>
              <p style={{
                fontSize: '0.62rem', textTransform: 'uppercase',
                letterSpacing: '0.22em', color: 'rgba(255,255,255,0.5)',
                margin: 0, marginTop: 2,
              }}>
                Banque Internationale Arabe de Tunisie
              </p>
            </div>
          </div>

          {/* Titre */}
          <h1 style={{
            fontSize: 'clamp(1.7rem, 3vw, 2.3rem)',
            fontWeight: 800, lineHeight: 1.15, letterSpacing: '-0.02em',
            maxWidth: 480, marginBottom: '1rem',
          }}>
            Le pilotage complet de votre activité formation.
          </h1>
          <p style={{
            fontSize: '0.92rem', lineHeight: 1.7,
            color: 'rgba(255,255,255,0.72)',
            maxWidth: 480, marginBottom: '2rem',
          }}>
            Documents, participants, programmes, sessions, agenda, emails et reporting
            réunis dans un back-office administrateur unique, sécurisé et connecté
            à vos données réelles.
          </p>

          {/* Highlights */}
          <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'grid', gap: 16 }}>
            {HIGHLIGHTS.map(({ icon: Icon, title, text }) => (
              <li key={title} style={{ display: 'flex', alignItems: 'flex-start', gap: 12 }}>
                <span style={{
                  width: 36, height: 36, borderRadius: 9,
                  border: '1px solid rgba(255,255,255,0.15)',
                  background: 'rgba(255,255,255,0.1)',
                  color: '#F6C68A',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  flexShrink: 0, marginTop: 2,
                }}>
                  <Icon size={16} />
                </span>
                <div>
                  <p style={{ fontSize: '0.88rem', fontWeight: 600, margin: 0 }}>{title}</p>
                  <p style={{ fontSize: '0.78rem', color: 'rgba(255,255,255,0.6)', margin: 0, marginTop: 2 }}>
                    {text}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        </div>

        <p style={{
          position: 'relative', zIndex: 1,
          fontSize: '0.7rem', color: 'rgba(255,255,255,0.4)',
          marginTop: '2.5rem', maxWidth: 480, lineHeight: 1.6,
        }}>
          Accès strictement réservé aux collaborateurs habilités de la BIAT.
          Toute connexion est journalisée.
        </p>
      </section>

      {/* ============ DROITE — FORMULAIRE ============ */}
      <section style={{
        flex: '1 1 48%',
        minWidth: 320,
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        padding: '3rem 2rem',
        background: C.gray50,
      }}>
        <div style={{ width: '100%', maxWidth: 440 }}>
          <div style={{
            background: C.white, border: `1px solid ${C.border}`,
            borderRadius: 16, padding: '2rem',
            boxShadow: '0 8px 24px rgba(10,31,68,0.06)',
          }}>
            <p style={{
              fontSize: '0.68rem', fontWeight: 700,
              letterSpacing: '0.18em', textTransform: 'uppercase',
              color: C.orange, marginBottom: 4,
            }}>
              BIAT Skills Academy
            </p>
            <h2 style={{
              fontSize: '1.6rem', fontWeight: 800,
              color: C.navy, marginBottom: 4, letterSpacing: '-0.02em',
            }}>
              Connexion
            </h2>
            <p style={{ fontSize: '0.88rem', color: C.muted, marginBottom: '1.5rem' }}>
              Identifiez-vous pour accéder à votre espace : administrateur, formateur ou collaborateur.
            </p>

            {redirectMessage && (
              <div style={{
                display: 'flex', alignItems: 'center', gap: 8,
                padding: '10px 12px', borderRadius: 8,
                background: C.blueLight, color: C.blue,
                border: `1px solid ${C.blue}30`,
                fontSize: '0.82rem', marginBottom: 16,
              }}>
                <AlertCircle size={15} /> {redirectMessage}
              </div>
            )}

            {error && (
              <div style={{
                display: 'flex', alignItems: 'center', gap: 8,
                padding: '10px 12px', borderRadius: 8,
                background: '#FEF2F2', color: C.danger,
                border: `1px solid ${C.danger}30`,
                fontSize: '0.82rem', marginBottom: 16,
              }}>
                <AlertCircle size={15} style={{ flexShrink: 0 }} />
                <div role="alert">
                  {TITRES_ERREUR[codeErreur] && <strong style={{ display: 'block' }}>{TITRES_ERREUR[codeErreur]}</strong>}
                  {error}
                  {codeErreur === 'COMPTE_INEXISTANT' && <> <Link to="/signup" style={{ color: C.danger, fontWeight: 700 }}>Demander un accès</Link></>}
                </div>
              </div>
            )}

            <form onSubmit={submit} style={{ display: 'grid', gap: 14 }}>
              <div>
                <label htmlFor="email" style={labelStyle}>
                  Adresse email professionnelle
                </label>
                <div style={{ position: 'relative' }}>
                  <Mail size={15} style={{
                    position: 'absolute', left: 12, top: '50%',
                    transform: 'translateY(-50%)', color: '#98A4B5',
                    pointerEvents: 'none',
                  }} />
                  <input
                    id="email"
                    type="email"
                    required
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="prenom.nom@biat.com.tn"
                    style={inputStyle}
                    onFocus={(e) => { e.target.style.borderColor = C.blue; e.target.style.boxShadow = `0 0 0 3px ${C.blue}15` }}
                    onBlur={(e) => { e.target.style.borderColor = C.border; e.target.style.boxShadow = 'none' }}
                  />
                </div>
              </div>

              <div>
                <label htmlFor="password" style={labelStyle}>Mot de passe</label>
                <div style={{ position: 'relative' }}>
                  <Lock size={15} style={{
                    position: 'absolute', left: 12, top: '50%',
                    transform: 'translateY(-50%)', color: '#98A4B5',
                    pointerEvents: 'none',
                  }} />
                  <input
                    id="password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    style={{ ...inputStyle, paddingRight: 42 }}
                    onFocus={(e) => { e.target.style.borderColor = C.blue; e.target.style.boxShadow = `0 0 0 3px ${C.blue}15` }}
                    onBlur={(e) => { e.target.style.borderColor = C.border; e.target.style.boxShadow = 'none' }}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
                    style={{
                      position: 'absolute', right: 8, top: '50%',
                      transform: 'translateY(-50%)',
                      background: 'transparent', border: 'none',
                      color: C.muted, cursor: 'pointer',
                      padding: 4, display: 'flex',
                    }}
                  >
                    {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                style={{
                  display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 8,
                  padding: '12px 24px', borderRadius: 9, marginTop: 4,
                  background: loading ? C.muted : C.orange,
                  color: C.white, border: 'none',
                  fontSize: '0.92rem', fontWeight: 600,
                  cursor: loading ? 'not-allowed' : 'pointer',
                  boxShadow: '0 4px 14px rgba(232,93,37,0.3)',
                  transition: 'all .2s ease',
                }}
                onMouseEnter={(e) => { if (!loading) e.currentTarget.style.background = C.orangeDark }}
                onMouseLeave={(e) => { if (!loading) e.currentTarget.style.background = C.orange }}
              >
                {loading ? <Loader2 size={16} style={{ animation: 'spin 1s linear infinite' }} /> : <ShieldCheck size={16} />}
                {loading ? 'Connexion…' : 'Se connecter'}
              </button>
            </form>

            <div style={{ marginTop: '1rem', textAlign: 'right' }}>
              <Link to="/forgot-password" style={{ fontSize: '0.82rem', color: C.blue, fontWeight: 600, textDecoration: 'none' }}>
                Mot de passe oublié ?
              </Link>
            </div>

            <div style={{
              marginTop: '1.25rem', textAlign: 'center',
              fontSize: '0.82rem', color: C.muted,
            }}>
              Pas encore de compte ?{' '}
              <Link to="/signup" style={{ color: C.blue, fontWeight: 600, textDecoration: 'none' }}>
                Demander un accès
              </Link>
            </div>
          </div>

          <p style={{
            marginTop: '1rem', textAlign: 'center',
            fontSize: '0.7rem', color: C.muted,
          }}>
            BIAT Formation · Application autonome — aucune connexion à un système tiers.
          </p>
        </div>
      </section>

      <style>{`
        @keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
        @media (max-width: 900px) {
          .login-main { flex-direction: column !important; }
          .login-visual { min-height: 280px !important; padding: 2rem 1.5rem !important; }
          .login-visual h1 { font-size: 1.5rem !important; }
          .login-visual ul { display: none !important; }
        }
      `}</style>
    </main>
  )
}

export default Login