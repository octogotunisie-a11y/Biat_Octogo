import React, { useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Mail, Phone, MapPin, Globe, ArrowRight, Send, ShieldCheck
} from 'lucide-react'

import {
  FaFacebookF,
  FaLinkedinIn,
  FaInstagram
} from 'react-icons/fa'

const COLORS = {
  navy: '#0A1F44',
  navyDark: '#061530',
  blue: '#1B3A6B',
  orange: '#E85D25',
  gold: '#C9A227',
  white: '#FFFFFF',
  text: '#DCE3EC',
  muted: 'rgba(255,255,255,0.62)',
  border: 'rgba(255,255,255,0.1)',
}

const Footer = () => {
  const [email, setEmail] = useState('')
  const [subscribed, setSubscribed] = useState(false)
  const currentYear = new Date().getFullYear()

  const handleSubscribe = (e) => {
    e.preventDefault()
    if (email) {
      setSubscribed(true)
      setTimeout(() => { setSubscribed(false); setEmail('') }, 3000)
    }
  }

  const navigation = [
    { to: '/', label: 'Accueil' },
    { to: '/presentation', label: 'Présentation' },
    { to: '/clients', label: 'Nos références' },
    { to: '/bibliotheque', label: 'Bibliothèque sectorielle' },
    { to: '/generation-programme', label: 'Génération de programme' },
    { to: '/contact', label: 'Contact' },
  ]

  const domaines = [
    'Banque & finance',
    'Management & leadership',
    'Relation client',
    'Digitalisation',
    'Conformité & risques',
    'Développement personnel',
  ]

  return (
    <footer style={{
      background: COLORS.navy,
      color: COLORS.text,
      paddingTop: '4.5rem',
      position: 'relative',
      overflow: 'hidden',
    }}>
      {/* Liseré orange supérieur */}
      <div style={{
        position: 'absolute', top: 0, left: 0, right: 0, height: 3,
        background: `linear-gradient(90deg, ${COLORS.orange} 0%, ${COLORS.gold} 100%)`,
      }} />

      <div style={{ maxWidth: 1280, margin: '0 auto', padding: '0 24px', position: 'relative', zIndex: 1 }}>
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'minmax(0, 1.4fr) minmax(0, 1fr) minmax(0, 1fr) minmax(0, 1.2fr)',
          gap: '3rem',
          marginBottom: '3rem',
        }} className="footer-grid">

          {/* COLONNE 1 — Identité + newsletter */}
          <div>
  <Link to="/" style={{ display: 'flex', alignItems: 'center', textDecoration: 'none', marginBottom: '1.25rem' }}>
    <img
      src="/biat.png"
      alt="BIAT"
      style={{ height: 52, width: 'auto', objectFit: 'contain' }}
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
            <span style="font-size:20px;font-weight:800;color:#FFFFFF;letter-spacing:0.02em;">BIAT</span>
            <span style="font-size:10.5px;font-weight:600;color:rgba(255,255,255,0.62);letter-spacing:0.16em;text-transform:uppercase;">Formation</span>
          `
          wrap.appendChild(brand)
        }
      }}
    />
  </Link>

            <p style={{
              color: COLORS.muted, fontSize: '0.95rem', lineHeight: 1.7,
              marginBottom: '1.5rem', maxWidth: 340,
            }}>
              Plateforme institutionnelle dédiée au développement des compétences
              et à l'accompagnement des collaborateurs.
            </p>

            {/* Signature */}
            <div style={{
              display: 'inline-flex', alignItems: 'center', gap: 8,
              padding: '6px 14px', marginBottom: '2rem',
              border: `1px solid ${COLORS.border}`,
              borderRadius: 999,
              fontSize: '0.72rem', fontWeight: 700,
              letterSpacing: '0.14em', textTransform: 'uppercase',
              color: COLORS.gold,
            }}>
              <span style={{ width: 6, height: 6, borderRadius: '50%', background: COLORS.orange }} />
              Engagés avec vous
            </div>

            {/* Newsletter */}
            <div>
              <p style={{ fontSize: '0.85rem', fontWeight: 600, color: COLORS.white, marginBottom: 10 }}>
                Recevez nos actualités
              </p>
              <form onSubmit={handleSubscribe} style={{ display: 'flex', gap: 8 }}>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="votre@email.tn"
                  required
                  style={{
                    flex: 1, minWidth: 0,
                    padding: '11px 14px',
                    background: 'rgba(255,255,255,0.06)',
                    border: `1px solid ${COLORS.border}`,
                    borderRadius: 8,
                    color: COLORS.white,
                    fontSize: '0.9rem',
                    outline: 'none',
                  }}
                />
                <button
                  type="submit"
                  disabled={subscribed}
                  style={{
                    padding: '11px 16px',
                    background: subscribed ? '#10B981' : COLORS.orange,
                    color: COLORS.white,
                    border: 'none', borderRadius: 8,
                    fontWeight: 600, fontSize: '0.88rem',
                    cursor: subscribed ? 'default' : 'pointer',
                    display: 'flex', alignItems: 'center', gap: 8,
                    transition: 'all 0.25s ease',
                    whiteSpace: 'nowrap',
                  }}
                  onMouseEnter={(e) => { if (!subscribed) e.currentTarget.style.background = '#C94A18' }}
                  onMouseLeave={(e) => { if (!subscribed) e.currentTarget.style.background = COLORS.orange }}
                >
                  {subscribed ? 'Merci !' : (<><Send size={14} /> S'abonner</>)}
                </button>
              </form>
            </div>
          </div>

          {/* COLONNE 2 — Navigation */}
          <div>
            <h4 style={{
              color: COLORS.white, fontSize: '0.82rem', fontWeight: 700,
              letterSpacing: '0.14em', textTransform: 'uppercase',
              marginBottom: '1.25rem', position: 'relative', paddingBottom: '0.7rem',
            }}>
              Navigation
              <span style={{
                position: 'absolute', bottom: 0, left: 0,
                width: 28, height: 2, background: COLORS.orange,
              }} />
            </h4>
            <ul style={{ listStyle: 'none', padding: 0, margin: 0 }}>
              {navigation.map((item, i) => (
                <li key={i} style={{ marginBottom: '0.65rem' }}>
                  <Link
                    to={item.to}
                    style={{
                      color: COLORS.muted, textDecoration: 'none',
                      fontSize: '0.92rem', display: 'inline-flex',
                      alignItems: 'center', gap: 6,
                      transition: 'all 0.2s ease',
                    }}
                    onMouseEnter={(e) => { e.currentTarget.style.color = COLORS.white; e.currentTarget.style.transform = 'translateX(3px)' }}
                    onMouseLeave={(e) => { e.currentTarget.style.color = COLORS.muted; e.currentTarget.style.transform = 'none' }}>
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* COLONNE 3 — Domaines */}
          <div>
            <h4 style={{
              color: COLORS.white, fontSize: '0.82rem', fontWeight: 700,
              letterSpacing: '0.14em', textTransform: 'uppercase',
              marginBottom: '1.25rem', position: 'relative', paddingBottom: '0.7rem',
            }}>
              Domaines
              <span style={{
                position: 'absolute', bottom: 0, left: 0,
                width: 28, height: 2, background: COLORS.gold,
              }} />
            </h4>
            <ul style={{ listStyle: 'none', padding: 0, margin: 0 }}>
              {domaines.map((d, i) => (
                <li key={i} style={{
                  color: COLORS.muted, fontSize: '0.9rem',
                  marginBottom: '0.55rem',
                  display: 'flex', alignItems: 'center', gap: 8,
                }}>
                  <span style={{
                    width: 4, height: 4, borderRadius: '50%',
                    background: COLORS.orange, flexShrink: 0,
                  }} />
                  {d}
                </li>
              ))}
            </ul>
          </div>

          {/* COLONNE 4 — Contact + réseaux */}
          <div>
            <h4 style={{
              color: COLORS.white, fontSize: '0.82rem', fontWeight: 700,
              letterSpacing: '0.14em', textTransform: 'uppercase',
              marginBottom: '1.25rem', position: 'relative', paddingBottom: '0.7rem',
            }}>
              Contact
              <span style={{
                position: 'absolute', bottom: 0, left: 0,
                width: 28, height: 2, background: COLORS.orange,
              }} />
            </h4>

            <ul style={{ listStyle: 'none', padding: 0, margin: 0 }}>
              {[
                { icon: MapPin, label: 'Tunis, Tunisie' },
                { icon: Phone, label: '+216 71 000 000', href: 'tel:+21671000000' },
                { icon: Mail, label: 'formation@biat.com.tn', href: 'mailto:formation@biat.com.tn' },
                { icon: Globe, label: 'www.biat.com.tn', href: 'https://www.biat.com.tn', external: true },
              ].map((item, i) => {
                const Icone = item.icon
                const content = (
                  <>
                    <Icone size={15} style={{ color: COLORS.gold, flexShrink: 0 }} />
                    <span>{item.label}</span>
                  </>
                )
                return (
                  <li key={i} style={{ marginBottom: '0.7rem' }}>
                    {item.href ? (
                      <a
                        href={item.href}
                        target={item.external ? '_blank' : undefined}
                        rel={item.external ? 'noopener noreferrer' : undefined}
                        style={{
                          color: COLORS.muted, textDecoration: 'none',
                          fontSize: '0.9rem',
                          display: 'inline-flex', alignItems: 'center', gap: 10,
                          transition: 'color 0.2s ease',
                        }}
                        onMouseEnter={(e) => { e.currentTarget.style.color = COLORS.white }}
                        onMouseLeave={(e) => { e.currentTarget.style.color = COLORS.muted }}>
                        {content}
                      </a>
                    ) : (
                      <span style={{
                        color: COLORS.muted, fontSize: '0.9rem',
                        display: 'inline-flex', alignItems: 'center', gap: 10,
                      }}>{content}</span>
                    )}
                  </li>
                )
              })}
            </ul>

            {/* Réseaux sociaux */}
            <div style={{ marginTop: '1.5rem' }}>
              <p style={{ fontSize: '0.72rem', fontWeight: 700, letterSpacing: '0.14em', textTransform: 'uppercase', color: COLORS.muted, marginBottom: 10 }}>
                Suivez-nous
              </p>
              <div style={{ display: 'flex', gap: 10 }}>
  {[
    { Icon: FaFacebookF, url: 'https://www.facebook.com/', label: 'Facebook' },
    { Icon: FaLinkedinIn, url: 'https://www.linkedin.com/', label: 'LinkedIn' },
    { Icon: FaInstagram, url: 'https://www.instagram.com/', label: 'Instagram' },
  ].map(({ Icon, url, label }, i) => (
    <a
      key={i}
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={label}
      style={{
        width: 38,
        height: 38,
        borderRadius: 9,
        background: 'rgba(255,255,255,0.06)',
        border: `1px solid ${COLORS.border}`,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        color: COLORS.white,
        textDecoration: 'none',
        transition: 'all 0.25s ease',
      }}
      onMouseEnter={(e) => {
        e.currentTarget.style.background = COLORS.orange
        e.currentTarget.style.borderColor = COLORS.orange
        e.currentTarget.style.transform = 'translateY(-2px)'
      }}
      onMouseLeave={(e) => {
        e.currentTarget.style.background = 'rgba(255,255,255,0.06)'
        e.currentTarget.style.borderColor = COLORS.border
        e.currentTarget.style.transform = 'none'
      }}
    >
      <Icon size={16} />
    </a>
  ))}
</div>
            </div>
          </div>
        </div>

        {/* Barre inférieure */}
        <div style={{
          borderTop: `1px solid ${COLORS.border}`,
          padding: '1.5rem 0',
          display: 'flex',
          flexDirection: 'row',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '1rem',
          fontSize: '0.82rem',
          color: COLORS.muted,
        }} className="footer-bottom">
          <p style={{ margin: 0 }}>
            © {currentYear} <strong style={{ color: COLORS.white, fontWeight: 600 }}>BIAT</strong> — Banque Internationale Arabe de Tunisie.
            Tous droits réservés.
          </p>
          <div style={{ display: 'flex', gap: '1.5rem', flexWrap: 'wrap' }}>
            {['Mentions légales', 'Politique de confidentialité', 'Cookies'].map((l, i) => (
              <a
                key={i}
                href="#"
                onClick={(e) => e.preventDefault()}
                style={{ color: COLORS.muted, textDecoration: 'none', fontSize: '0.82rem', transition: 'color 0.2s ease' }}
                onMouseEnter={(e) => { e.currentTarget.style.color = COLORS.white }}
                onMouseLeave={(e) => { e.currentTarget.style.color = COLORS.muted }}>
                {l}
              </a>
            ))}
          </div>
        </div>
      </div>

      <style>{`
        @media (max-width: 1024px) {
          .footer-grid { grid-template-columns: 1fr 1fr !important; gap: 2.5rem !important; }
        }
        @media (max-width: 640px) {
          .footer-grid { grid-template-columns: 1fr !important; }
          .footer-bottom { flex-direction: column !important; text-align: center !important; }
        }
      `}</style>
    </footer>
  )
}

export default Footer