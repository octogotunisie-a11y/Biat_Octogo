import React, { useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../AuthContext.jsx'
import {
  CalendarCheck2, Clock, Globe, Mail, MapPin, Phone,
  ShieldCheck, Sparkles, Send, CheckCircle2, AlertCircle, Loader2
} from 'lucide-react'

const C = {
  navy: '#0A1F44',
  blue: '#1B3A6B',
  blueMid: '#2C5282',
  blueLight: '#E8EEF7',
  orange: '#E85D25',
  orangeDark: '#C94A18',
  gold: '#C9A227',
  white: '#FFFFFF',
  gray50: '#F7F9FC',
  text: '#2A3441',
  muted: '#5A6779',
  border: '#DCE3EC',
  success: '#10B981',
  danger: '#C0392B',
}

const CONTACT_INFO = [
  { icon: Phone, title: 'Téléphone', value: '+216 71 000 000', href: 'tel:+21671000000' },
  { icon: Mail, title: 'Email', value: 'formation@biat.com.tn', href: 'mailto:formation@biat.com.tn' },
  { icon: Globe, title: 'Site institutionnel', value: 'www.biat.com.tn', href: 'https://www.biat.com.tn' },
  { icon: Clock, title: 'Horaires', value: 'Lundi – Vendredi · 8h30 – 17h30' },
]

const inputStyle = {
  width: '100%', padding: '12px 14px',
  border: `1.5px solid ${C.border}`, borderRadius: 9,
  fontSize: '0.92rem', color: C.text, background: C.white,
  outline: 'none', fontFamily: 'inherit',
}

const Contact = () => {
  const { user } = useAuth()
  const [form, setForm] = useState({
    name: user?.name || '',
    email: user?.email || '',
    phone: '',
    subject: '',
    message: '',
    date: '',
    slot: '',
  })
  const [status, setStatus] = useState({ kind: '', message: '' })
  const [loading, setLoading] = useState(false)

  const update = (k, v) => setForm((f) => ({ ...f, [k]: v }))

  const submit = async (e) => {
    e.preventDefault()
    setStatus({ kind: '', message: '' })
    if (!form.name || !form.email || !form.message) {
      setStatus({ kind: 'danger', message: 'Veuillez remplir tous les champs obligatoires.' })
      return
    }
    setLoading(true)
    try {
      // Backend : envoie vers ton endpoint si tu en as un.
      // Sinon on simule une réussite locale pour ne pas bloquer l'UI.
      await new Promise((r) => setTimeout(r, 900))
      setStatus({
        kind: 'success',
        message: 'Votre demande a bien été envoyée. Nous revenons vers vous sous 24 h.',
      })
      setForm((f) => ({ ...f, subject: '', message: '', date: '', slot: '' }))
    } catch {
      setStatus({ kind: 'danger', message: 'Erreur d\'envoi. Réessayez.' })
    } finally {
      setLoading(false)
    }
  }

  return (
    <div style={{ background: C.gray50, minHeight: '100vh' }}>
      {/* HERO */}
      <section style={{
        position: 'relative', overflow: 'hidden',
        padding: '5rem 24px 4rem',
        background: `linear-gradient(135deg, ${C.navy} 0%, ${C.blue} 60%, ${C.blueMid} 100%)`,
        color: C.white,
      }}>
        <div style={{ maxWidth: 1240, margin: '0 auto', position: 'relative', zIndex: 1 }}>
          <div style={{ maxWidth: 700 }}>
            <div style={{
              display: 'inline-flex', alignItems: 'center', gap: 8,
              padding: '6px 14px', borderRadius: 999,
              background: 'rgba(255,255,255,0.1)',
              border: '1px solid rgba(255,255,255,0.2)',
              fontSize: '0.75rem', fontWeight: 700,
              letterSpacing: '0.16em', textTransform: 'uppercase',
              color: '#F6C68A', marginBottom: '1.25rem',
            }}>
              <CalendarCheck2 size={14} /> Prendre rendez-vous
            </div>
            <h1 style={{
              fontSize: 'clamp(1.9rem, 4.5vw, 2.8rem)',
              fontWeight: 800, lineHeight: 1.15, letterSpacing: '-0.02em',
              marginBottom: '1rem',
            }}>
              Échangeons sur vos besoins de formation.
            </h1>
            <p style={{
              fontSize: '1.05rem', color: 'rgba(255,255,255,0.78)',
              maxWidth: 600, lineHeight: 1.7, marginBottom: '1.5rem',
            }}>
              Nos conseillers en ingénierie pédagogique vous accompagnent
              dans la construction de dispositifs adaptés à vos enjeux métier.
            </p>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '1rem 1.5rem', fontSize: '0.85rem', color: 'rgba(255,255,255,0.75)' }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <ShieldCheck size={15} style={{ color: '#F6C68A' }} /> Demande confidentielle
              </span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <Clock size={15} style={{ color: '#F6C68A' }} /> Réponse sous 24 h
              </span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <Sparkles size={15} style={{ color: '#F6C68A' }} /> Accompagnement sur mesure
              </span>
            </div>
          </div>
        </div>
      </section>

      <div style={{ maxWidth: 1240, margin: '0 auto', padding: '3rem 24px' }}>
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'minmax(0,0.9fr) minmax(0,1.4fr)',
          gap: '2rem',
        }} className="contact-grid">

          {/* COLONNE INFOS */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            <div style={{
              background: C.white, border: `1px solid ${C.border}`,
              borderRadius: 14, padding: '1.5rem',
            }}>
              <h2 style={{ fontSize: '1.15rem', fontWeight: 700, color: C.navy, marginBottom: 6 }}>
                Nos coordonnées
              </h2>
              <p style={{ fontSize: '0.88rem', color: C.muted, lineHeight: 1.6, marginBottom: 16 }}>
                Les équipes BIAT Formation vous accueillent à Tunis ou en visioconférence.
              </p>
              <div style={{ display: 'grid', gap: 10 }}>
                {CONTACT_INFO.map(({ icon: Icon, title, value, href }) => (
                  <div key={title} style={{
                    display: 'flex', alignItems: 'flex-start', gap: 12,
                    padding: '10px 12px', background: C.gray50,
                    borderRadius: 10, border: `1px solid ${C.border}`,
                  }}>
                    <span style={{
                      width: 34, height: 34, borderRadius: 9,
                      background: C.blueLight, color: C.blue,
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                      flexShrink: 0,
                    }}>
                      <Icon size={16} />
                    </span>
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontSize: '0.7rem', fontWeight: 700, letterSpacing: '0.1em', textTransform: 'uppercase', color: C.muted, marginBottom: 2 }}>
                        {title}
                      </div>
                      {href ? (
                        <a
                          href={href}
                          target={href.startsWith('http') ? '_blank' : undefined}
                          rel={href.startsWith('http') ? 'noopener noreferrer' : undefined}
                          style={{ fontSize: '0.9rem', fontWeight: 600, color: C.navy, textDecoration: 'none' }}
                        >
                          {value}
                        </a>
                      ) : (
                        <p style={{ fontSize: '0.9rem', fontWeight: 600, color: C.navy }}>{value}</p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div style={{
              background: C.white, border: `1px solid ${C.border}`,
              borderRadius: 14, overflow: 'hidden',
            }}>
              <div style={{
                display: 'flex', alignItems: 'center', gap: 12,
                padding: '14px 18px', borderBottom: `1px solid ${C.border}`,
              }}>
                <span style={{
                  width: 34, height: 34, borderRadius: 9,
                  background: `${C.orange}15`, color: C.orange,
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                }}>
                  <MapPin size={16} />
                </span>
                <div>
                  <div style={{ fontSize: '0.88rem', fontWeight: 700, color: C.navy }}>Notre localisation</div>
                  <div style={{ fontSize: '0.82rem', color: C.muted }}>Tunis, Tunisie</div>
                </div>
              </div>
              <iframe
                title="Localisation BIAT Tunis"
                src="https://www.google.com/maps?q=BIAT%20Tunis%20Tunisie&output=embed"
                style={{ width: '100%', height: 220, border: 'none', display: 'block' }}
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
              />
            </div>

            <div style={{
              background: `linear-gradient(135deg, ${C.navy} 0%, ${C.blue} 100%)`,
              borderRadius: 14, padding: '1.25rem', color: C.white,
            }}>
              <div style={{
                display: 'flex', alignItems: 'center', gap: 8,
                fontSize: '0.7rem', fontWeight: 700,
                letterSpacing: '0.14em', textTransform: 'uppercase',
                color: '#F6C68A', marginBottom: 8,
              }}>
                <ShieldCheck size={14} /> Confidentialité
              </div>
              <p style={{ fontSize: '0.85rem', lineHeight: 1.6, color: 'rgba(255,255,255,0.78)' }}>
                Vos informations sont utilisées uniquement pour le traitement de votre demande
                et conservées dans l'environnement sécurisé BIAT Formation.
              </p>
            </div>
          </div>

          {/* COLONNE FORMULAIRE */}
          <form onSubmit={submit} style={{
            background: C.white, border: `1px solid ${C.border}`,
            borderRadius: 14, padding: '2rem',
            display: 'flex', flexDirection: 'column', gap: 16,
          }}>
            <div>
              <h2 style={{ fontSize: '1.2rem', fontWeight: 700, color: C.navy, marginBottom: 4 }}>
                Formulaire de contact
              </h2>
              <p style={{ fontSize: '0.88rem', color: C.muted }}>
                {user ? `Connecté en tant que ${user.name}` : 'Renseignez vos coordonnées.'}
              </p>
            </div>

            {status.message && (
              <div style={{
                display: 'flex', alignItems: 'center', gap: 10,
                padding: '11px 14px', borderRadius: 9,
                background: status.kind === 'success' ? '#ECFDF5' : '#FEF2F2',
                color: status.kind === 'success' ? C.success : C.danger,
                border: `1px solid ${status.kind === 'success' ? C.success : C.danger}30`,
                fontSize: '0.88rem',
              }}>
                {status.kind === 'success' ? <CheckCircle2 size={16} /> : <AlertCircle size={16} />}
                {status.message}
              </div>
            )}

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
              <div>
                <label style={labelStyle}>Nom complet *</label>
                <input style={inputStyle} value={form.name} onChange={(e) => update('name', e.target.value)} required />
              </div>
              <div>
                <label style={labelStyle}>Email *</label>
                <input type="email" style={inputStyle} value={form.email} onChange={(e) => update('email', e.target.value)} required />
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
              <div>
                <label style={labelStyle}>Téléphone</label>
                <input style={inputStyle} value={form.phone} onChange={(e) => update('phone', e.target.value)} placeholder="+216 …" />
              </div>
              <div>
                <label style={labelStyle}>Sujet</label>
                <input style={inputStyle} value={form.subject} onChange={(e) => update('subject', e.target.value)} placeholder="Objet de la demande" />
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
              <div>
                <label style={labelStyle}>Date souhaitée</label>
                <input type="date" style={inputStyle} value={form.date} onChange={(e) => update('date', e.target.value)} />
              </div>
              <div>
                <label style={labelStyle}>Créneau</label>
                <select style={inputStyle} value={form.slot} onChange={(e) => update('slot', e.target.value)}>
                  <option value="">— Choisir —</option>
                  <option value="matin">Matin (9h–12h)</option>
                  <option value="apresmidi">Après-midi (14h–17h)</option>
                </select>
              </div>
            </div>

            <div>
              <label style={labelStyle}>Message *</label>
              <textarea
                style={{ ...inputStyle, minHeight: 130, resize: 'vertical' }}
                value={form.message}
                onChange={(e) => update('message', e.target.value)}
                placeholder="Décrivez votre besoin…"
                required
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              style={{
                display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 10,
                padding: '13px 24px', borderRadius: 10,
                background: loading ? C.muted : C.orange, color: C.white,
                border: 'none', fontSize: '0.95rem', fontWeight: 600,
                cursor: loading ? 'not-allowed' : 'pointer',
                boxShadow: '0 6px 18px rgba(232,93,37,0.3)',
                transition: 'all .2s ease',
              }}
              onMouseEnter={(e) => { if (!loading) e.currentTarget.style.background = C.orangeDark }}
              onMouseLeave={(e) => { if (!loading) e.currentTarget.style.background = C.orange }}
            >
              {loading ? <Loader2 size={18} style={{ animation: 'spin 1s linear infinite' }} /> : <Send size={18} />}
              {loading ? 'Envoi…' : 'Envoyer ma demande'}
            </button>
          </form>
        </div>
      </div>

      <style>{`
        @keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
        @media (max-width: 900px) {
          .contact-grid { grid-template-columns: 1fr !important; }
        }
      `}</style>
    </div>
  )
}

const labelStyle = {
  display: 'block',
  fontSize: '0.8rem',
  fontWeight: 600,
  color: C.navy,
  marginBottom: 6,
}

export default Contact