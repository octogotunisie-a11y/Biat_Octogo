import React, { useState, useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../AuthContext.jsx'
import { accueilPour, controlerMotDePasse } from '../config/roles.js'
import {
  Mail, Lock, Eye, EyeOff, Loader2, AlertCircle, User, Building2,
  Briefcase, ShieldCheck, Sparkles, ArrowRight, GraduationCap, Users, CheckCircle2, IdCard, Phone,
} from 'lucide-react'

const C = {
  navy: '#0A1F44', blue: '#1B3A6B', blueLight: '#E8EEF7', orange: '#E85D25', orangeDark: '#C94A18',
  white: '#FFFFFF', gray50: '#F7F9FC', text: '#2A3441', muted: '#5A6779', border: '#DCE3EC',
  danger: '#C0392B', success: '#15803D',
}

const inputStyle = (icone = true) => ({
  width: '100%', padding: icone ? '12px 14px 12px 42px' : '12px 14px',
  border: `1.5px solid ${C.border}`, borderRadius: 9,
  fontSize: '0.93rem', color: C.text, background: C.white, outline: 'none', fontFamily: 'inherit',
})
const labelStyle = { display: 'block', fontSize: '0.8rem', fontWeight: 600, color: C.navy, marginBottom: 6 }
const iconStyle = { position: 'absolute', left: 13, top: '50%', transform: 'translateY(-50%)', color: C.muted }

const TYPES = [
  {
    role: 'collaborateur', titre: 'Collaborateur', icone: Users,
    texte: 'Suivez vos formations, vos ressources et votre progression. Accès après validation par un administrateur.',
  },
  {
    role: 'formateur', titre: 'Formateur', icone: GraduationCap,
    texte: 'Animez vos formations et suivez vos groupes. Compte validé par un administrateur.',
  },
]

const VIDE = {
  prenom: '', nom: '', email: '', telephone: '', password: '', confirm: '',
  departement: '', fonction: '', matricule: '',
  specialite: '', domainesExpertise: '', experience: '', presentation: '', competences: '',
}

function Champ({ label, icone: Icone, requis, id, children }) {
  return (
    <div>
      <label style={labelStyle} htmlFor={id}>{label}{requis ? ' *' : ' (facultatif)'}</label>
      <div style={{ position: 'relative' }}>
        {Icone && <Icone size={17} style={iconStyle} />}
        {children}
      </div>
    </div>
  )
}

const Register = () => {
  const { register, isAuthenticated, user } = useAuth()
  const navigate = useNavigate()
  const [role, setRole] = useState(null)
  const [form, setForm] = useState(VIDE)
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [attente, setAttente] = useState('')

  useEffect(() => {
    if (isAuthenticated && user) navigate(accueilPour(user.role), { replace: true })
  }, [isAuthenticated, user, navigate])

  const update = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }))

  const submit = async (e) => {
    e.preventDefault()
    setError('')
    if (!form.prenom.trim() || !form.nom.trim() || !form.email.trim()) return setError('Le nom, le prénom et l\'adresse e-mail sont obligatoires.')
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(form.email.trim())) return setError('Adresse e-mail invalide.')
    if (form.telephone && !/^[+0-9 ().-]{6,30}$/.test(form.telephone)) return setError('Numéro de téléphone invalide.')
    if (form.password !== form.confirm) return setError('Les mots de passe ne correspondent pas.')
    const errMdp = controlerMotDePasse(form.password)
    if (errMdp) return setError(errMdp)
    setLoading(true)
    try {
      const { confirm, ...donnees } = form
      // La confirmation est aussi vérifiée par le serveur. Le rôle envoyé n'est
      // qu'une demande : le serveur refuse « admin » et l'administrateur confirme.
      const result = await register({ ...donnees, confirmation: confirm, role })
      if (result.success && result.enAttente) {
        setAttente(result.message)
      } else if (result.success) {
        navigate(accueilPour(result.user.role), { replace: true })
      } else {
        setError(result.message || "Erreur d'inscription")
      }
    } catch (err) {
      setError(err.message || 'Erreur de connexion')
    } finally {
      setLoading(false)
    }
  }

  const type = TYPES.find((t) => t.role === role)

  return (
    <div style={{ background: C.gray50, minHeight: 'calc(100vh - 72px)', display: 'grid', gridTemplateColumns: 'minmax(0,1fr) minmax(0,1.2fr)' }} className="register-grid">
      {/* GAUCHE — visuel */}
      <div style={{
        background: `linear-gradient(135deg, ${C.navy} 0%, ${C.blue} 100%)`, color: C.white,
        padding: '4rem 3rem', display: 'flex', flexDirection: 'column', justifyContent: 'center',
        position: 'relative', overflow: 'hidden',
      }} className="register-visual">
        <div style={{ position: 'relative', zIndex: 1, maxWidth: 440 }}>
          <div style={{
            display: 'inline-flex', alignItems: 'center', gap: 8, padding: '6px 14px', borderRadius: 999,
            background: 'rgba(255,255,255,0.1)', border: '1px solid rgba(255,255,255,0.2)',
            fontSize: '0.72rem', fontWeight: 700, letterSpacing: '0.16em', textTransform: 'uppercase',
            color: '#F6C68A', marginBottom: '1.5rem',
          }}>
            <Sparkles size={13} /> BIAT Skills Academy
          </div>
          <h1 style={{ fontSize: 'clamp(1.8rem, 3.4vw, 2.4rem)', fontWeight: 800, lineHeight: 1.15, marginBottom: '1rem' }}>
            Rejoignez BIAT Skills Academy.
          </h1>
          <p style={{ fontSize: '1rem', color: 'rgba(255,255,255,0.78)', lineHeight: 1.7, marginBottom: '2rem' }}>
            Un espace dédié à chaque profil pour créer, suivre et faire vivre les formations.
          </p>
          {[
            { icon: ShieldCheck, text: 'Accès contrôlé selon votre rôle' },
            { icon: Building2, text: 'Formations et ressources de votre organisation' },
            { icon: Sparkles, text: 'Assistant pédagogique : IA non activée — intégration prévue' },
          ].map(({ icon: Icon, text }) => (
            <div key={text} style={{ display: 'flex', alignItems: 'center', gap: 12, fontSize: '0.92rem', marginBottom: 12 }}>
              <span style={{ width: 32, height: 32, borderRadius: 8, background: 'rgba(255,255,255,0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#F6C68A' }}>
                <Icon size={15} />
              </span>
              <span style={{ color: 'rgba(255,255,255,0.85)' }}>{text}</span>
            </div>
          ))}
        </div>
      </div>

      {/* DROITE — choix du compte puis formulaire */}
      <div style={{ padding: '3rem 2rem', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <div style={{ width: '100%', maxWidth: 560 }}>
          {attente ? (
            <div style={{ background: C.white, border: `1px solid ${C.border}`, borderRadius: 14, padding: '2rem', textAlign: 'center' }}>
              <CheckCircle2 size={42} color={C.success} style={{ marginBottom: 12 }} />
              <h2 style={{ fontSize: '1.4rem', fontWeight: 800, color: C.navy, marginBottom: 8 }}>Demande enregistrée — en attente d'approbation</h2>
              <p style={{ color: C.muted, lineHeight: 1.6, marginBottom: 20 }}>{attente}</p>
              <Link to="/login" style={{ color: C.blue, fontWeight: 700, textDecoration: 'none' }}>Retour à la connexion</Link>
            </div>
          ) : (
            <>
              <h2 style={{ fontSize: '1.6rem', fontWeight: 800, color: C.navy, marginBottom: 6 }}>Demande d'accès</h2>
              <p style={{ fontSize: '0.92rem', color: C.muted, marginBottom: '1.5rem' }}>
                {role ? `Compte ${type.titre}` : 'Choisissez le type de compte à créer.'}
              </p>

              <div role="radiogroup" aria-label="Type de compte" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 20 }}>
                {TYPES.map(({ role: r, titre, icone: Icone, texte }) => {
                  const actif = role === r
                  return (
                    <button
                      key={r} type="button" role="radio" aria-checked={actif}
                      onClick={() => { setRole(r); setError('') }}
                      style={{
                        textAlign: 'left', padding: '14px 16px', borderRadius: 12, cursor: 'pointer',
                        border: `2px solid ${actif ? C.orange : C.border}`, background: actif ? '#FFF6F1' : C.white,
                        fontFamily: 'inherit',
                      }}
                    >
                      <Icone size={20} color={actif ? C.orange : C.blue} />
                      <div style={{ fontWeight: 700, color: C.navy, margin: '6px 0 4px' }}>{titre}</div>
                      <div style={{ fontSize: '0.8rem', color: C.muted, lineHeight: 1.45 }}>{texte}</div>
                    </button>
                  )
                })}
              </div>

              {error && (
                <div role="alert" style={{
                  display: 'flex', alignItems: 'center', gap: 10, padding: '11px 14px', borderRadius: 9,
                  background: '#FEF2F2', color: C.danger, border: `1px solid ${C.danger}30`, fontSize: '0.85rem', marginBottom: 16,
                }}>
                  <AlertCircle size={16} /> {error}
                </div>
              )}

              {role && (
                <form onSubmit={submit} style={{ display: 'grid', gap: 14 }}>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                    <Champ label="Prénom" icone={User} requis id="s-prenom">
                      <input id="s-prenom" value={form.prenom} onChange={update('prenom')} required autoComplete="given-name" style={inputStyle()} />
                    </Champ>
                    <Champ label="Nom" requis id="s-nom">
                      <input id="s-nom" value={form.nom} onChange={update('nom')} required autoComplete="family-name" style={inputStyle(false)} />
                    </Champ>
                  </div>
                  <Champ label="Adresse e-mail professionnelle" icone={Mail} requis id="s-email">
                    <input id="s-email" type="email" value={form.email} onChange={update('email')} required autoComplete="email" style={inputStyle()} />
                  </Champ>
                  <Champ label="Téléphone" icone={Phone} id="s-tel">
                    <input id="s-tel" type="tel" value={form.telephone} onChange={update('telephone')} autoComplete="tel" style={inputStyle()} />
                  </Champ>

                  {role === 'collaborateur' && (
                    <>
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                        <Champ label="Département ou service" icone={Building2} id="s-dep">
                          <input id="s-dep" value={form.departement} onChange={update('departement')} style={inputStyle()} />
                        </Champ>
                        <Champ label="Fonction occupée" icone={Briefcase} id="s-fonction">
                          <input id="s-fonction" value={form.fonction} onChange={update('fonction')} style={inputStyle()} />
                        </Champ>
                      </div>
                      <Champ label="Identifiant professionnel (matricule)" icone={IdCard} id="s-matricule">
                        <input id="s-matricule" value={form.matricule} onChange={update('matricule')} style={inputStyle()} />
                      </Champ>
                    </>
                  )}

                  {role === 'formateur' && (
                    <>
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                        <Champ label="Spécialité" icone={GraduationCap} id="s-specialite">
                          <input id="s-specialite" value={form.specialite} onChange={update('specialite')} style={inputStyle()} />
                        </Champ>
                        <Champ label="Domaines d'expertise" id="s-domaines">
                          <input id="s-domaines" value={form.domainesExpertise} onChange={update('domainesExpertise')} placeholder="Séparés par des virgules" style={inputStyle(false)} />
                        </Champ>
                      </div>
                      <Champ label="Expérience professionnelle" id="s-exp">
                        <textarea id="s-exp" value={form.experience} onChange={update('experience')} rows={3} style={{ ...inputStyle(false), resize: 'vertical' }} />
                      </Champ>
                      <Champ label="Présentation" id="s-pres">
                        <textarea id="s-pres" value={form.presentation} onChange={update('presentation')} rows={3} style={{ ...inputStyle(false), resize: 'vertical' }} />
                      </Champ>
                      <Champ label="Compétences" id="s-comp">
                        <input id="s-comp" value={form.competences} onChange={update('competences')} placeholder="Séparées par des virgules" style={inputStyle(false)} />
                      </Champ>
                    </>
                  )}

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                    <Champ label="Mot de passe" icone={Lock} requis id="s-mdp">
                      <input id="s-mdp" type={showPassword ? 'text' : 'password'} value={form.password} onChange={update('password')} required autoComplete="new-password" style={{ ...inputStyle(), paddingRight: 42 }} />
                      <button type="button" onClick={() => setShowPassword((v) => !v)} aria-label={showPassword ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
                        style={{ position: 'absolute', right: 10, top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', cursor: 'pointer', color: C.muted }}>
                        {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                      </button>
                    </Champ>
                    <Champ label="Confirmation du mot de passe" icone={Lock} requis id="s-confirm">
                      <input id="s-confirm" type={showPassword ? 'text' : 'password'} value={form.confirm} onChange={update('confirm')} required autoComplete="new-password" style={inputStyle()} />
                    </Champ>
                  </div>
                  <p style={{ fontSize: '0.76rem', color: C.muted, marginTop: -6 }}>
                    10 caractères minimum, avec une majuscule, une minuscule et un chiffre.
                  </p>

                  <button type="submit" disabled={loading} style={{
                    display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, padding: '13px 18px',
                    borderRadius: 9, border: 'none', background: loading ? C.orangeDark : C.orange, color: C.white,
                    fontWeight: 700, fontSize: '0.95rem', cursor: loading ? 'wait' : 'pointer', fontFamily: 'inherit',
                  }}>
                    {loading ? <Loader2 size={17} className="animate-spin" /> : <ArrowRight size={17} />}
                    {loading ? 'Envoi de la demande…' : `Demander un accès ${type.titre.toLowerCase()}`}
                  </button>
                </form>
              )}

              <p style={{ textAlign: 'center', fontSize: '0.88rem', color: C.muted, marginTop: 20 }}>
                Déjà inscrit ?{' '}
                <Link to="/login" style={{ color: C.blue, fontWeight: 600, textDecoration: 'none' }}>Se connecter</Link>
              </p>
            </>
          )}
        </div>
      </div>
      <style>{`
        @media (max-width: 900px) {
          .register-grid { grid-template-columns: 1fr !important; }
          .register-visual { display: none !important; }
        }
      `}</style>
    </div>
  )
}

export default Register
