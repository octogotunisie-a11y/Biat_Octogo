import React, { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, LogIn, Award, Users, BookOpen, ShieldCheck } from 'lucide-react'

const Hero = () => {
  const [animated, setAnimated] = useState(false)
  const [stats, setStats] = useState({ annees: 0, formations: 0, satisfaction: 0 })

  useEffect(() => {
    setAnimated(true)
    const target = { annees: 48, formations: 120, satisfaction: 98 }
    const interval = setInterval(() => {
      setStats((prev) => {
        const next = {
          annees: Math.min(prev.annees + 2, target.annees),
          formations: Math.min(prev.formations + 4, target.formations),
          satisfaction: Math.min(prev.satisfaction + 2, target.satisfaction),
        }
        if (next.annees === target.annees &&
            next.formations === target.formations &&
            next.satisfaction === target.satisfaction) {
          clearInterval(interval)
        }
        return next
      })
    }, 30)
    return () => clearInterval(interval)
  }, [])

  return (
    <section style={{
      position: 'relative',
      overflow: 'hidden',
      padding: '5rem 0 6rem',
      background: 'linear-gradient(135deg, #0A1F44 0%, #1B3A6B 60%, #2C5282 100%)',
      color: '#FFFFFF',
      minHeight: 'calc(100vh - 72px)',
      display: 'flex',
      alignItems: 'center',
    }}>
      {/* Formes décoratives sobres */}
      <div style={{
        position: 'absolute',
        top: '-180px',
        right: '-180px',
        width: '520px',
        height: '520px',
        borderRadius: '50%',
        background: 'radial-gradient(circle, rgba(232,93,37,0.18) 0%, transparent 70%)',
        pointerEvents: 'none',
      }} />
      <div style={{
        position: 'absolute',
        bottom: '-220px',
        left: '-180px',
        width: '600px',
        height: '600px',
        borderRadius: '50%',
        background: 'radial-gradient(circle, rgba(232,238,247,0.10) 0%, transparent 70%)',
        pointerEvents: 'none',
      }} />

      <div className="container" style={{ position: 'relative', zIndex: 1 }}>
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'minmax(0, 1.15fr) minmax(0, 1fr)',
          gap: '3.5rem',
          alignItems: 'center',
        }} className="hero-grid">

          {/* TEXTE */}
          <div style={{
            opacity: animated ? 1 : 0,
            transform: animated ? 'translateY(0)' : 'translateY(16px)',
            transition: 'opacity 0.7s ease, transform 0.7s ease',
          }}>
            {/* Signature institutionnelle */}
            <div style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 10,
              padding: '7px 16px',
              background: 'rgba(255,255,255,0.08)',
              border: '1px solid rgba(255,255,255,0.18)',
              borderRadius: 999,
              fontSize: '0.78rem',
              fontWeight: 700,
              letterSpacing: '0.16em',
              textTransform: 'uppercase',
              color: '#F6C68A',
              marginBottom: '1.75rem',
            }}>
              <span style={{ width: 6, height: 6, borderRadius: '50%', background: '#E85D25' }} />
              Engagés avec vous
            </div>

            <h1 style={{
              fontSize: 'clamp(2.2rem, 4.6vw, 3.6rem)',
              fontWeight: 800,
              lineHeight: 1.12,
              letterSpacing: '-0.02em',
              marginBottom: '1.5rem',
              color: '#FFFFFF',
            }}>
              Développer les compétences,<br />
              <span style={{ color: '#F6C68A' }}>accompagner la performance.</span>
            </h1>

            <p style={{
              fontSize: '1.1rem',
              color: 'rgba(255,255,255,0.86)',
              lineHeight: 1.7,
              marginBottom: '2.25rem',
              maxWidth: 540,
            }}>
              Une plateforme dédiée à la gestion et au suivi des formations,
              favorisant le développement des compétences et l'accompagnement
              des collaborateurs au sein de la BIAT.
            </p>

            <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap', marginBottom: '3.5rem' }}>
              <Link to="/generation-programme" style={{
                display: 'inline-flex', alignItems: 'center', gap: 10,
                padding: '14px 28px', borderRadius: 10,
                background: '#E85D25', color: '#FFFFFF',
                fontSize: '0.95rem', fontWeight: 600, textDecoration: 'none',
                boxShadow: '0 6px 20px rgba(232,93,37,0.35)',
                transition: 'all 0.25s ease',
              }}
                onMouseEnter={(e) => { e.currentTarget.style.background = '#C94A18'; e.currentTarget.style.transform = 'translateY(-2px)' }}
                onMouseLeave={(e) => { e.currentTarget.style.background = '#E85D25'; e.currentTarget.style.transform = 'none' }}>
                Découvrir nos formations
                <ArrowRight size={18} />
              </Link>

              <Link to="/login" style={{
                display: 'inline-flex', alignItems: 'center', gap: 10,
                padding: '14px 28px', borderRadius: 10,
                background: 'transparent', color: '#FFFFFF',
                border: '1.5px solid rgba(255,255,255,0.4)',
                fontSize: '0.95rem', fontWeight: 600, textDecoration: 'none',
                transition: 'all 0.25s ease',
              }}
                onMouseEnter={(e) => { e.currentTarget.style.background = 'rgba(255,255,255,0.1)'; e.currentTarget.style.borderColor = '#FFFFFF' }}
                onMouseLeave={(e) => { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.borderColor = 'rgba(255,255,255,0.4)' }}>
                <LogIn size={18} />
                Accéder à mon espace
              </Link>
            </div>

            {/* STATS */}
            <div style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(3, 1fr)',
              gap: '1.25rem',
              paddingTop: '2rem',
              borderTop: '1px solid rgba(255,255,255,0.14)',
            }} className="hero-stats">
              {[
                { icon: Award, value: stats.annees, suffix: ' ans', label: "d'expérience" },
                { icon: BookOpen, value: stats.formations, suffix: '+', label: 'programmes de formation' },
                { icon: Users, value: stats.satisfaction, suffix: '%', label: 'satisfaction' },
              ].map((stat, i) => {
                const Icone = stat.icon
                return (
                  <div key={i} style={{
                    opacity: animated ? 1 : 0,
                    transform: animated ? 'translateY(0)' : 'translateY(16px)',
                    transition: `opacity 0.7s ease ${0.15 + i * 0.12}s, transform 0.7s ease ${0.15 + i * 0.12}s`,
                  }}>
                    <div style={{
                      display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                      width: 40, height: 40, borderRadius: 10,
                      background: 'rgba(255,255,255,0.08)',
                      border: '1px solid rgba(255,255,255,0.16)',
                      color: '#F6C68A', marginBottom: 12,
                    }}>
                      <Icone size={20} />
                    </div>
                    <div style={{
                      fontSize: 'clamp(1.6rem, 2.6vw, 2.1rem)',
                      fontWeight: 800, color: '#FFFFFF', lineHeight: 1,
                      marginBottom: 6, letterSpacing: '-0.02em',
                    }}>
                      {stat.value}{stat.suffix}
                    </div>
                    <div style={{
                      fontSize: '0.82rem', color: 'rgba(255,255,255,0.7)',
                      fontWeight: 500, lineHeight: 1.3,
                    }}>
                      {stat.label}
                    </div>
                  </div>
                )
              })}
            </div>
          </div>

          {/* VISUEL — Panneau institutionnel */}
          <div style={{
            opacity: animated ? 1 : 0,
            transform: animated ? 'translateY(0)' : 'translateY(20px)',
            transition: 'opacity 0.9s ease 0.2s, transform 0.9s ease 0.2s',
            position: 'relative',
          }} className="hero-visual">
            <div style={{
              borderRadius: 20,
              overflow: 'hidden',
              border: '1px solid rgba(255,255,255,0.14)',
              boxShadow: '0 24px 50px rgba(0,0,0,0.35)',
              background: '#FFFFFF',
            }}>
              {/* En-tête de carte */}
              <div style={{
                padding: '18px 22px',
                background: 'linear-gradient(135deg, #1B3A6B 0%, #0A1F44 100%)',
                display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                borderBottom: '1px solid rgba(255,255,255,0.1)',
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <div style={{
                    width: 36, height: 36, borderRadius: 9,
                    background: '#E85D25',
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    color: '#FFFFFF',
                  }}>
                    <ShieldCheck size={20} />
                  </div>
                  <div>
                    <div style={{ fontSize: 14, fontWeight: 700, color: '#FFFFFF' }}>Espace formation</div>
                    <div style={{ fontSize: 11.5, color: 'rgba(255,255,255,0.65)' }}>Suivi & accompagnement</div>
                  </div>
                </div>
                <span style={{
                  fontSize: '0.7rem', fontWeight: 700, letterSpacing: '0.1em',
                  color: '#F6C68A', padding: '4px 10px',
                  background: 'rgba(246,198,138,0.12)',
                  borderRadius: 999,
                }}>BIAT</span>
              </div>

              {/* Corps */}
              <div style={{ padding: '22px', background: '#F7F9FC' }}>
                {[
                  { t: 'Programmes sur mesure', d: 'Parcours adaptés aux métiers de la banque', c: '#E85D25' },
                  { t: 'Suivi personnalisé', d: 'Accompagnement des collaborateurs', c: '#1B3A6B' },
                  { t: 'Évaluation & impact', d: 'Mesure de la progression', c: '#C9A227' },
                ].map((item, i) => (
                  <div key={i} style={{
                    display: 'flex', alignItems: 'center', gap: 14,
                    padding: '14px 16px',
                    background: '#FFFFFF',
                    borderRadius: 12,
                    marginBottom: i < 2 ? 10 : 0,
                    border: '1px solid #DCE3EC',
                  }}>
                    <div style={{
                      width: 10, height: 10, borderRadius: '50%',
                      background: item.c, flexShrink: 0,
                    }} />
                    <div style={{ flex: 1 }}>
                      <div style={{ fontSize: 14, fontWeight: 600, color: '#0A1F44' }}>{item.t}</div>
                      <div style={{ fontSize: 12.5, color: '#5A6779', marginTop: 2 }}>{item.d}</div>
                    </div>
                  </div>
                ))}
              </div>

              {/* Pied */}
              <div style={{
                padding: '14px 22px',
                borderTop: '1px solid #DCE3EC',
                display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                background: '#FFFFFF',
              }}>
                <span style={{ fontSize: 12, color: '#5A6779', fontWeight: 500 }}>Banque Internationale Arabe de Tunisie</span>
                <span style={{ fontSize: 11, color: '#8A96A8', fontWeight: 600, letterSpacing: '0.08em' }}>DEPUIS 1976</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      <style>{`
        @media (max-width: 900px) {
          .hero-grid { grid-template-columns: 1fr !important; gap: 2.5rem !important; }
          .hero-stats { grid-template-columns: 1fr !important; gap: 1.5rem !important; }
          .hero-visual { display: none; }
        }
        @media (max-width: 640px) {
          section { padding: 3rem 0 4rem !important; }
        }
      `}</style>
    </section>
  )
}

export default Hero