import React, { useState, useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../AuthContext.jsx'
import {
  Mail, Lock, Eye, EyeOff, Loader2, AlertCircle, User,
  Building2, Phone, ShieldCheck, Sparkles, ArrowRight
} from 'lucide-react'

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

const inputStyle = {
  width: '100%', padding: '13px 14px 13px 42px',
  border: `1.5px solid ${C.border}`, borderRadius: 9,
  fontSize: '0.95rem', color: C.text, background: C.white,
  outline: 'none', transition: 'border-color .2s ease',
}
const labelStyle = { display: 'block', fontSize: '0.82rem', fontWeight: 600, color: C.navy, marginBottom: 6 }

const Register = () => {
  const { register, isAuthenticated, user } = useAuth()
  const navigate = useNavigate()

  const [form, setForm] = useState({
    name: '', email: '', password: '', confirm: '',
    phone: '', company: '', matriculeFiscale: '',
  })
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (isAuthenticated && user) {
      navigate(user.role === 'admin' ? '/admin/dashboard' : '/dashboard-client', { replace: true })
    }
  }, [isAuthenticated, user, navigate])

  const update = (k, v) => setForm((f) => ({ ...f, [k]: v }))

  const submit = async (e) => {
    e.preventDefault()
    setError('')
    if (form.password !== form.confirm) {
      setError('Les mots de passe ne correspondent pas.')
      return
    }
    if (form.password.length < 6) {
      setError('Le mot de passe doit contenir au moins 6 caractères.')
      return
    }
    setLoading(true)
    try {
      const result = await register({
        name: form.name,
        email: form.email,
        password: form.password,
        phone: form.phone,
        company: form.company,
        matriculeFiscale: form.matriculeFiscale,
      })
      if (result.success) {
        navigate('/dashboard-client', { replace: true })
      } else {
        setError(result.message || "Erreur d'inscription")
      }
    } catch (err) {
      setError(err.message || 'Erreur de connexion')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div style={{
      background: C.gray50, minHeight: 'calc(100vh - 72px)',
      display: 'grid',
      gridTemplateColumns: 'minmax(0,1fr) minmax(0,1fr)',
    }} className="register-grid">

      {/* GAUCHE — visuel */}
      <div style={{
        background: `linear-gradient(135deg, ${C.navy} 0%, ${C.blue} 100%)`,
        color: C.white, padding: '4rem 3rem',
        display: 'flex', flexDirection: 'column', justifyContent: 'center',
        position: 'relative', overflow: 'hidden',
      }} className="register-visual">
        <div style={{
          position: 'absolute', bottom: -140, left: -140,
          width: 400, height: 400, borderRadius: '50%',
          background: 'radial-gradient(circle, rgba(232,93,37,0.2) 0%, transparent 70%)',
          pointerEvents: 'none',
        }} />
        <div style={{ position: 'relative', zIndex: 1, maxWidth: 460 }}>
          <div style={{
            display: 'inline-flex', alignItems: 'center', gap: 8,
            padding: '6px 14px', borderRadius: 999,
            background: 'rgba(255,255,255,0.1)',
            border: '1px solid rgba(255,255,255,0.2)',
            fontSize: '0.72rem', fontWeight: 700,
            letterSpacing: '0.16em', textTransform: 'uppercase',
            color: '#F6C68A', marginBottom: '1.5rem',
          }}>
            <Sparkles size={13} /> Nouveau collaborateur
          </div>
          <h1 style={{
            fontSize: 'clamp(1.8rem, 3.4vw, 2.4rem)',
            fontWeight: 800, lineHeight: 1.15, letterSpacing: '-0.02em',
            marginBottom: '1rem',
          }}>
            Rejoignez votre espace BIAT Formation.
          </h1>
          <p style={{
            fontSize: '1rem', color: 'rgba(255,255,255,0.78)',
            lineHeight: 1.7, marginBottom: '2rem',
          }}>
            Accédez à votre environnement professionnel et découvrez les
            possibilités offertes par la plateforme.
          </p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {[
              { icon: ShieldCheck, text: 'Inscription sécurisée' },
              { icon: Building2, text: 'Accès aux programmes de formation' },
              { icon: Sparkles, text: 'Suivi personnalisé de votre parcours' },
            ].map((f, i) => {
              const Icon = f.icon
              return (
                <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 12, fontSize: '0.92rem' }}>
                  <span style={{
                    width: 32, height: 32, borderRadius: 8,
                    background: 'rgba(255,255,255,0.1)',
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    color: '#F6C68A', flexShrink: 0,
                  }}>
                    <Icon size={15} />
                  </span>
                  <span style={{ color: 'rgba(255,255,255,0.85)' }}>{f.text}</span>
                </div>
              )
            })}
          </div>
        </div>
      </div>

      {/* DROITE — formulaire */}
      <div style={{ padding: '4rem 2rem', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <div style={{ width: '100%', maxWidth: 460 }}>
          <div style={{ marginBottom: '2rem' }}>
            <h2 style={{ fontSize: '1.6rem', fontWeight: 800, color: C.navy, marginBottom: 6 }}>
              Créer un compte
            </h2>
            <p style={{ fontSize: '0.92rem', color: C.muted }}>
              Rejoignez la plateforme BIAT Formation.
            </p>
          </div>

          {error && (
            <div style={{
              display: 'flex', alignItems: 'center', gap: 10,
              padding: '11px 14px', borderRadius: 9,
              background: '#FEF2F2', color: C.danger,
              border: `1px solid ${C.danger}30`,
              fontSize: '0.85rem', marginBottom: 16,
            }}>
              <AlertCircle size={16} />
              {error}
            </div>
          )}

          <form onSubmit={submit} style={{ display: 'grid', gap: 14 }}>
            <div>
              <label style={labelStyle}>Nom complet *</label>
              <div style={{ position: 'relative' }}>
                <User size={17} style={{ position: 'absolute', left: 13, top: '50%', transform: 'translateY(-50%)', color: C.muted }} />
                <input
                  type="text"
                  value={form.name}
                  onChange={(e) => update('name', e.target.value)}
                  placeholder="Prénom Nom"
                  required
                  style={inputStyle}
                  onFocus={(e) => { e.target.style.borderColor = C.blue }}
                  onBlur={(e) => { e.target.style.borderColor = C.border }}
                />
              </div>
            </div>

            <div>
              <label style={labelStyle}>Adresse email *</label>
              <div style={{ position: 'relative' }}>
                <Mail size={17} style={{ position: 'absolute', left: 13, top: '50%', transform: 'translateY(-50%)', color: C.muted }} />
                <input
                  type="email"
                  value={form.email}
                  onChange={(e) => update('email', e.target.value)}
                  placeholder="votre.email@biat.com.tn"
                  required
                  style={inputStyle}
                  onFocus={(e) => { e.target.style.borderColor = C.blue }}
                  onBlur={(e) => { e.target.style.borderColor = C.border }}
                />
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
              <div>
                <label style={labelStyle}>Téléphone</label>
                <div style={{ position: 'relative' }}>
                  <Phone size={17} style={{ position: 'absolute', left: 13, top: '50%', transform: 'translateY(-50%)', color: C.muted }} />
                  <input
                    type="tel"
                    value={form.phone}
                    onChange={(e) => update('phone', e.target.value)}
                    placeholder="+216 …"
                    style={inputStyle}
                    onFocus={(e) => { e.target.style.borderColor = C.blue }}
                    onBlur={(e) => { e.target.style.borderColor = C.border }}
                  />
                </div>
              </div>
              <div>
                <label style={labelStyle}>Société</label>
                <div style={{ position: 'relative' }}>
                  <Building2 size={17} style={{ position: 'absolute', left: 13, top: '50%', transform: 'translateY(-50%)', color: C.muted }} />
                  <input
                    type="text"
                    value={form.company}
                    onChange={(e) => update('company', e.target.value)}
                    placeholder="Nom de la société"
                    style={inputStyle}
                    onFocus={(e) => { e.target.style.borderColor = C.blue }}
                    onBlur={(e) => { e.target.style.borderColor = C.border }}
                  />
                </div>
              </div>
            </div>

            <div>
              <label style={labelStyle}>Matricule fiscale</label>
              <input
                type="text"
                value={form.matriculeFiscale}
                onChange={(e) => update('matriculeFiscale', e.target.value)}
                placeholder="Optionnel"
                style={{ ...inputStyle, paddingLeft: 14 }}
                onFocus={(e) => { e.target.style.borderColor = C.blue }}
                onBlur={(e) => { e.target.style.borderColor = C.border }}
              />
            </div>

            <div>
              <label style={labelStyle}>Mot de passe *</label>
              <div style={{ position: 'relative' }}>
                <Lock size={17} style={{ position: 'absolute', left: 13, top: '50%', transform: 'translateY(-50%)', color: C.muted }} />
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={form.password}
                  onChange={(e) => update('password', e.target.value)}
                  placeholder="••••••••"
                  required
                  style={{ ...inputStyle, paddingRight: 42 }}
                  onFocus={(e) => { e.target.style.borderColor = C.blue }}
                  onBlur={(e) => { e.target.style.borderColor = C.border }}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  style={{
                    position: 'absolute', right: 12, top: '50%', transform: 'translateY(-50%)',
                    background: 'transparent', border: 'none', color: C.muted, cursor: 'pointer',
                  }}
                >
                  {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                </button>
              </div>
            </div>

            <div>
              <label style={labelStyle}>Confirmer le mot de passe *</label>
              <div style={{ position: 'relative' }}>
                <Lock size={17} style={{ position: 'absolute', left: 13, top: '50%', transform: 'translateY(-50%)', color: C.muted }} />
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={form.confirm}
                  onChange={(e) => update('confirm', e.target.value)}
                  placeholder="••••••••"
                  required
                  style={inputStyle}
                  onFocus={(e) => { e.target.style.borderColor = C.blue }}
                  onBlur={(e) => { e.target.style.borderColor = C.border }}
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              style={{
                display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 10,
                padding: '13px 24px', borderRadius: 10, marginTop: 4,
                background: loading ? C.muted : C.orange, color: C.white,
                border: 'none', fontSize: '0.95rem', fontWeight: 600,
                cursor: loading ? 'not-allowed' : 'pointer',
                boxShadow: '0 6px 18px rgba(232,93,37,0.3)',
                transition: 'all .2s ease',
              }}
              onMouseEnter={(e) => { if (!loading) e.currentTarget.style.background = C.orangeDark }}
              onMouseLeave={(e) => { if (!loading) e.currentTarget.style.background = C.orange }}
            >
              {loading ? <Loader2 size={18} style={{ animation: 'spin 1s linear infinite' }} /> : null}
              {loading ? 'Inscription…' : <>Créer mon compte <ArrowRight size={16} /></>}
            </button>
          </form>

          <div style={{ marginTop: '1.5rem', textAlign: 'center', fontSize: '0.88rem', color: C.muted }}>
            Déjà un compte ?{' '}
            <Link to="/login" style={{ color: C.blue, fontWeight: 600, textDecoration: 'none' }}>
              Se connecter
            </Link>
          </div>
        </div>
      </div>

      <style>{`
        @keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
        @media (max-width: 900px) {
          .register-grid { grid-template-columns: 1fr !important; }
          .register-visual { display: none; }
        }
      `}</style>
    </div>
  )
}

export default Register