import React from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowRight, Building2, CheckCircle2, Landmark, LineChart,
  ShieldCheck, Users, Sparkles
} from 'lucide-react'

/* ============================================================
   PALETTE BIAT
   ============================================================ */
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
  gray100: '#EEF2F7',
  gray200: '#DCE3EC',
  text: '#2A3441',
  muted: '#5A6779',
  border: '#DCE3EC',
}

/* ============================================================
   DONNÉES
   ============================================================ */
const SECTORS = [
  {
    icon: Landmark,
    title: 'Réseau bancaire',
    text: "Chargés de clientèle, responsables d'agence et conseillers : relation client, vente conseil, conformité et maîtrise des risques.",
    items: ['Entretien de vente conseil', 'KYC & vigilance', 'Traitement des réclamations'],
  },
  {
    icon: Users,
    title: 'Management & encadrement',
    text: 'Managers de proximité et cadres dirigeants : posture managériale, pilotage de la performance et conduite du changement.',
    items: ['Leadership opérationnel', 'Entretiens de recadrage', "Cohésion d'équipe"],
  },
  {
    icon: Building2,
    title: 'Fonctions support',
    text: 'Ressources humaines, juridique, audit et informatique : efficacité professionnelle et collaboration transverse.',
    items: ['Gestion de projet', 'Communication professionnelle', 'Digitalisation'],
  },
  {
    icon: ShieldCheck,
    title: 'Conformité & risques',
    text: 'Dispositifs réglementaires et culture du risque : formations obligatoires, sensibilisation et évaluation des acquis.',
    items: ['Lutte anti-blanchiment', 'Protection des données', 'Éthique & déontologie'],
  },
  {
    icon: LineChart,
    title: 'Parcours certifiants',
    text: 'Programmes progressifs structurés sur plusieurs modules, avec positionnement, évaluation et plan de progression.',
    items: ['Diagnostic de positionnement', 'Modules progressifs', 'Évaluation finale'],
  },
  {
    icon: CheckCircle2,
    title: 'Team building',
    text: "Séquences collectives pour renforcer la coopération, la communication et l'appartenance au sein des équipes.",
    items: ['Ateliers collaboratifs', 'Défis collectifs', "Rituels d'équipe"],
  },
]

const STATS = [
  ['6', "domaines d'intervention"],
  ['5', 'étapes de conception'],
  ['PDF / Word', 'documents livrables'],
  ['100 %', 'ancrage métier'],
]

/* ============================================================
   PAGE
   ============================================================ */
const Clients = () => {
  return (
    <div style={{ background: C.white, minHeight: '100vh' }}>
      {/* ============ HERO ============ */}
      <section style={{
        position: 'relative',
        overflow: 'hidden',
        padding: '5rem 24px 4rem',
        background: `linear-gradient(135deg, ${C.navy} 0%, ${C.blue} 60%, ${C.blueMid} 100%)`,
        color: C.white,
      }}>
        <div style={{
          position: 'absolute', top: -160, right: -160,
          width: 480, height: 480, borderRadius: '50%',
          background: 'radial-gradient(circle, rgba(232,93,37,0.18) 0%, transparent 70%)',
          pointerEvents: 'none',
        }} />
        <div style={{ maxWidth: 1240, margin: '0 auto', position: 'relative', zIndex: 1 }}>
          <div style={{ maxWidth: 720 }}>
            <div style={{
              display: 'inline-flex', alignItems: 'center', gap: 8,
              padding: '6px 14px', borderRadius: 999,
              background: 'rgba(255,255,255,0.1)',
              border: '1px solid rgba(255,255,255,0.2)',
              fontSize: '0.75rem', fontWeight: 700,
              letterSpacing: '0.16em', textTransform: 'uppercase',
              color: '#F6C68A', marginBottom: '1.25rem',
            }}>
              <Users size={14} /> Publics accompagnés
            </div>
            <h1 style={{
              fontSize: 'clamp(1.9rem, 4.5vw, 2.8rem)',
              fontWeight: 800, lineHeight: 1.15, letterSpacing: '-0.02em',
              marginBottom: '1rem',
            }}>
              Des programmes ancrés dans les métiers de la banque.
            </h1>
            <p style={{
              fontSize: '1.05rem', color: 'rgba(255,255,255,0.78)',
              maxWidth: 640, lineHeight: 1.7,
            }}>
              BIAT Formation intervient auprès des directions du réseau, du management
              et des fonctions support, avec une ingénierie pédagogique orientée
              application terrain.
            </p>
          </div>

          {/* Chiffres */}
          <div style={{
            display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
            gap: 12, marginTop: '2.5rem', maxWidth: 780,
          }}>
            {STATS.map(([value, label]) => (
              <div key={label} style={{
                padding: '12px 16px', borderRadius: 12,
                background: 'rgba(255,255,255,0.06)',
                border: '1px solid rgba(255,255,255,0.12)',
              }}>
                <div style={{
                  fontSize: '1.3rem', fontWeight: 800,
                  color: C.white, lineHeight: 1, marginBottom: 6,
                }}>{value}</div>
                <div style={{ fontSize: '0.75rem', color: 'rgba(255,255,255,0.6)', lineHeight: 1.4 }}>
                  {label}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ============ GRILLE SECTEURS ============ */}
      <section style={{ maxWidth: 1240, margin: '0 auto', padding: '4rem 24px' }}>
        <div style={{ marginBottom: '2rem', maxWidth: 640 }}>
          <div style={{
            display: 'inline-flex', alignItems: 'center', gap: 8,
            fontSize: '0.72rem', fontWeight: 700,
            letterSpacing: '0.16em', textTransform: 'uppercase',
            color: C.orange, marginBottom: 10,
          }}>
            <span style={{ width: 24, height: 2, background: C.orange, borderRadius: 2 }} />
            Domaines de référence
          </div>
          <h2 style={{
            fontSize: 'clamp(1.6rem, 3.5vw, 2.2rem)',
            fontWeight: 800, color: C.navy,
            lineHeight: 1.2, letterSpacing: '-0.02em',
          }}>
            Une expertise construite autour de vos enjeux
          </h2>
        </div>

        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
          gap: '1.25rem',
        }}>
          {SECTORS.map(({ icon: Icon, title, text, items }) => (
            <article
              key={title}
              style={{
                background: C.white,
                border: `1px solid ${C.border}`,
                borderRadius: 14,
                padding: '1.75rem',
                display: 'flex', flexDirection: 'column',
                transition: 'all .25s ease',
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.transform = 'translateY(-4px)'
                e.currentTarget.style.boxShadow = '0 12px 28px rgba(10,31,68,0.1)'
                e.currentTarget.style.borderColor = C.orange
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.transform = 'none'
                e.currentTarget.style.boxShadow = 'none'
                e.currentTarget.style.borderColor = C.border
              }}
            >
              <div style={{
                width: 44, height: 44, borderRadius: 12,
                background: `linear-gradient(135deg, ${C.navy} 0%, ${C.blue} 100%)`,
                color: C.white,
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                marginBottom: 16,
              }}>
                <Icon size={20} />
              </div>
              <h3 style={{
                fontSize: '1.02rem', fontWeight: 700,
                color: C.navy, marginBottom: 8,
              }}>{title}</h3>
              <p style={{
                fontSize: '0.88rem', color: C.muted,
                lineHeight: 1.6, marginBottom: 16, flex: 1,
              }}>{text}</p>
              <ul style={{
                listStyle: 'none', padding: 0, margin: 0,
                borderTop: `1px solid ${C.border}`, paddingTop: 14,
              }}>
                {items.map((item) => (
                  <li key={item} style={{
                    display: 'flex', alignItems: 'center', gap: 8,
                    fontSize: '0.85rem', color: C.text,
                    fontWeight: 500, marginBottom: 7,
                  }}>
                    <CheckCircle2 size={14} style={{ color: C.orange, flexShrink: 0 }} />
                    {item}
                  </li>
                ))}
              </ul>
            </article>
          ))}
        </div>
      </section>

      {/* ============ CTA ============ */}
      <section style={{ maxWidth: 1240, margin: '0 auto', padding: '0 24px 4rem' }}>
        <div style={{
          background: `linear-gradient(135deg, ${C.navy} 0%, ${C.blue} 100%)`,
          borderRadius: 18,
          padding: '2.5rem 2rem',
          color: C.white,
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          gap: '1.5rem', flexWrap: 'wrap',
        }}>
          <div style={{ flex: '1 1 320px' }}>
            <h2 style={{
              fontSize: 'clamp(1.3rem, 3vw, 1.8rem)',
              fontWeight: 800, marginBottom: 8, letterSpacing: '-0.02em',
            }}>
              Un besoin spécifique à structurer ?
            </h2>
            <p style={{
              fontSize: '0.92rem', color: 'rgba(255,255,255,0.72)',
              maxWidth: 540, lineHeight: 1.6,
            }}>
              Construisez votre programme en quelques minutes ou échangez avec nos
              conseillers pédagogiques pour un accompagnement personnalisé.
            </p>
          </div>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <Link to="/generation-programme" style={{
              display: 'inline-flex', alignItems: 'center', gap: 8,
              padding: '12px 22px', borderRadius: 10,
              background: C.orange, color: C.white,
              fontSize: '0.9rem', fontWeight: 600, textDecoration: 'none',
              boxShadow: '0 6px 18px rgba(232,93,37,0.3)',
              transition: 'all .2s ease',
            }}
              onMouseEnter={(e) => { e.currentTarget.style.background = C.orangeDark; e.currentTarget.style.transform = 'translateY(-2px)' }}
              onMouseLeave={(e) => { e.currentTarget.style.background = C.orange; e.currentTarget.style.transform = 'none' }}
            >
              <Sparkles size={16} /> Générer un programme <ArrowRight size={15} />
            </Link>
            <Link to="/contact" style={{
              display: 'inline-flex', alignItems: 'center', gap: 8,
              padding: '12px 22px', borderRadius: 10,
              background: 'transparent', color: C.white,
              border: '1px solid rgba(255,255,255,0.3)',
              fontSize: '0.9rem', fontWeight: 600, textDecoration: 'none',
              transition: 'all .2s ease',
            }}
              onMouseEnter={(e) => { e.currentTarget.style.background = 'rgba(255,255,255,0.08)' }}
              onMouseLeave={(e) => { e.currentTarget.style.background = 'transparent' }}
            >
              Nous contacter
            </Link>
          </div>
        </div>
      </section>
    </div>
  )
}

export default Clients