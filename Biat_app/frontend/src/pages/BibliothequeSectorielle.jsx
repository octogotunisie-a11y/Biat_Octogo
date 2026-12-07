import React, { useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowRight, BookMarked, BookOpen, Compass, Layers, Sparkles,
  Target, ShieldCheck, Globe, Users, Briefcase, Search, X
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
const DOMAINS = [
  {
    icon: Compass,
    title: 'Banque & finance',
    level: 'Fondamentaux',
    summary:
      'Cadre réglementaire, produits et services, analyse financière et qualité de conseil. Un socle pour tout collaborateur du réseau.',
    modules: ['Environnement bancaire', 'Produits & services', 'Analyse de risque client'],
  },
  {
    icon: Layers,
    title: 'Management & leadership',
    level: 'Intermédiaire à avancé',
    summary:
      "Posture managériale, animation d'équipe, feedback et pilotage de la performance commerciale.",
    modules: ['Posture & communication', "Pilotage d'activité", 'Entretiens de management'],
  },
  {
    icon: Target,
    title: 'Relation client',
    level: 'Tous niveaux',
    summary:
      'Écoute active, découverte du besoin, argumentation et traitement des situations sensibles.',
    modules: ['Entretien de vente conseil', 'Traitement des objections', 'Gestion de la réclamation'],
  },
  {
    icon: ShieldCheck,
    title: 'Conformité & risques',
    level: 'Obligatoire',
    summary:
      'KYC, vigilance, protection des données et éthique professionnelle : contenus structurés pour des sessions courtes.',
    modules: ['KYC & vigilance', 'Protection des données', 'Déontologie'],
  },
  {
    icon: Globe,
    title: 'Digitalisation',
    level: 'Intermédiaire',
    summary:
      "Outils collaboratifs, hygiène numérique et accompagnement du changement pour les équipes.",
    modules: ['Outils collaboratifs', 'Cybersécurité au quotidien', 'Conduite du changement'],
  },
  {
    icon: Users,
    title: 'Commercial & développement',
    level: 'Tous niveaux',
    summary:
      'Prospection, négociation, développement du portefeuille et fidélisation de la relation.',
    modules: ['Prospection commerciale', 'Négociation', 'Développement du portefeuille'],
  },
  {
    icon: BookMarked,
    title: 'Développement personnel',
    level: 'Tous niveaux',
    summary:
      'Gestion du temps, communication écrite et orale, équilibre professionnel et confiance en soi.',
    modules: ['Priorisation', 'Communication écrite', 'Gestion du stress'],
  },
  {
    icon: Briefcase,
    title: 'Communication & soft skills',
    level: 'Tous niveaux',
    summary:
      'Prise de parole, écrits professionnels, collaboration et intelligence relationnelle.',
    modules: ['Prise de parole en public', 'Écrits professionnels', 'Collaboration'],
  },
]

/* ============================================================
   PAGE
   ============================================================ */
const BibliothequeSectorielle = () => {
  const [search, setSearch] = useState('')

  const filtered = DOMAINS.filter((d) => {
    if (!search.trim()) return true
    const q = search.toLowerCase()
    return (
      d.title.toLowerCase().includes(q) ||
      d.summary.toLowerCase().includes(q) ||
      d.modules.some((m) => m.toLowerCase().includes(q))
    )
  })

  return (
    <div style={{ background: C.gray50, minHeight: '100vh' }}>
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
              <BookOpen size={14} /> Bibliothèque sectorielle
            </div>
            <h1 style={{
              fontSize: 'clamp(1.9rem, 4.5vw, 2.8rem)',
              fontWeight: 800, lineHeight: 1.15, letterSpacing: '-0.02em',
              marginBottom: '1rem',
            }}>
              Repères pédagogiques par domaine métier.
            </h1>
            <p style={{
              fontSize: '1.05rem', color: 'rgba(255,255,255,0.78)',
              maxWidth: 640, lineHeight: 1.7,
            }}>
              Une base de travail pour cadrer vos besoins : chaque domaine propose
              des repères de contenu et des modules types à adapter dans l'assistant
              de génération de programme.
            </p>
          </div>
        </div>
      </section>

      {/* ============ RECHERCHE ============ */}
      <section style={{ maxWidth: 1240, margin: '0 auto', padding: '2rem 24px 0' }}>
        <div style={{
          position: 'relative', maxWidth: 420,
        }}>
          <Search size={18} style={{
            position: 'absolute', left: 14, top: '50%',
            transform: 'translateY(-50%)', color: C.muted,
          }} />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Rechercher un domaine, un module…"
            style={{
              width: '100%', padding: '12px 40px 12px 42px',
              border: `1.5px solid ${C.border}`, borderRadius: 10,
              fontSize: '0.92rem', color: C.text, background: C.white,
              outline: 'none', transition: 'border-color .2s ease',
            }}
            onFocus={(e) => { e.target.style.borderColor = C.blue }}
            onBlur={(e) => { e.target.style.borderColor = C.border }}
          />
          {search && (
            <button
              onClick={() => setSearch('')}
              style={{
                position: 'absolute', right: 12, top: '50%',
                transform: 'translateY(-50%)',
                background: 'transparent', border: 'none',
                color: C.muted, cursor: 'pointer', display: 'flex',
              }}
            >
              <X size={16} />
            </button>
          )}
        </div>
      </section>

      {/* ============ GRILLE DE DOMAINES ============ */}
      <section style={{ maxWidth: 1240, margin: '0 auto', padding: '2rem 24px 4rem' }}>
        {filtered.length === 0 ? (
          <div style={{
            background: C.white, border: `1px solid ${C.border}`,
            borderRadius: 14, padding: '3rem', textAlign: 'center',
          }}>
            <Sparkles size={40} style={{ color: C.orange, marginBottom: 12 }} />
            <h3 style={{ fontSize: '1.1rem', fontWeight: 700, color: C.navy, marginBottom: 6 }}>
              Aucun résultat
            </h3>
            <p style={{ color: C.muted, fontSize: '0.9rem' }}>
              Essayez avec un autre mot-clé.
            </p>
          </div>
        ) : (
          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
            gap: '1.25rem',
          }}>
            {filtered.map(({ icon: Icon, title, level, summary, modules }, i) => (
              <article
                key={title}
                style={{
                  background: C.white,
                  border: `1px solid ${C.border}`,
                  borderRadius: 14,
                  padding: '1.5rem',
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
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
                  <div style={{
                    width: 42, height: 42, borderRadius: 11,
                    background: C.blueLight, color: C.blue,
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                  }}>
                    <Icon size={20} />
                  </div>
                  <span style={{
                    padding: '4px 10px', borderRadius: 999,
                    background: `${C.orange}15`, color: C.orange,
                    fontSize: '0.7rem', fontWeight: 700,
                    letterSpacing: '0.08em', textTransform: 'uppercase',
                  }}>
                    {level}
                  </span>
                </div>

                <h2 style={{
                  fontSize: '1.05rem', fontWeight: 700,
                  color: C.navy, marginBottom: 8,
                }}>{title}</h2>

                <p style={{
                  fontSize: '0.88rem', color: C.muted,
                  lineHeight: 1.6, marginBottom: 14, flex: 1,
                }}>{summary}</p>

                <ul style={{
                  listStyle: 'none', padding: 0, margin: 0,
                  borderTop: `1px solid ${C.border}`,
                  paddingTop: 12, marginBottom: 16,
                }}>
                  {modules.map((m) => (
                    <li key={m} style={{
                      display: 'flex', alignItems: 'center', gap: 8,
                      fontSize: '0.85rem', color: C.text,
                      marginBottom: 6,
                    }}>
                      <span style={{
                        width: 5, height: 5, borderRadius: '50%',
                        background: C.orange, flexShrink: 0,
                      }} />
                      {m}
                    </li>
                  ))}
                </ul>

                <Link
                  to="/generation-programme"
                  style={{
                    display: 'inline-flex', alignItems: 'center', gap: 6,
                    fontSize: '0.88rem', fontWeight: 700,
                    color: C.blue, textDecoration: 'none',
                    marginTop: 'auto',
                    transition: 'color .2s ease',
                  }}
                  onMouseEnter={(e) => { e.currentTarget.style.color = C.orange }}
                  onMouseLeave={(e) => { e.currentTarget.style.color = C.blue }}
                >
                  Utiliser dans un programme <ArrowRight size={14} />
                </Link>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* ============ CTA ============ */}
      <section style={{ maxWidth: 1100, margin: '0 auto', padding: '0 24px 4rem' }}>
        <div style={{
          background: `linear-gradient(135deg, ${C.navy} 0%, ${C.blue} 100%)`,
          borderRadius: 20, padding: '2.5rem 2rem',
          color: C.white, textAlign: 'center',
        }}>
          <h2 style={{
            fontSize: 'clamp(1.4rem, 3vw, 1.9rem)',
            fontWeight: 800, marginBottom: 10, letterSpacing: '-0.02em',
          }}>
            Prêt à construire votre programme ?
          </h2>
          <p style={{
            fontSize: '1rem', color: 'rgba(255,255,255,0.78)',
            marginBottom: 22, maxWidth: 560, margin: '0 auto 22px',
            lineHeight: 1.6,
          }}>
            Utilisez l'assistant de génération pour structurer un programme
            adapté à vos objectifs, en quelques minutes.
          </p>
          <Link to="/generation-programme" style={{
            display: 'inline-flex', alignItems: 'center', gap: 10,
            padding: '13px 26px', borderRadius: 10,
            background: C.orange, color: C.white,
            fontSize: '0.95rem', fontWeight: 600, textDecoration: 'none',
            boxShadow: '0 6px 20px rgba(232,93,37,0.35)',
            transition: 'all .2s ease',
          }}
            onMouseEnter={(e) => { e.currentTarget.style.background = C.orangeDark; e.currentTarget.style.transform = 'translateY(-2px)' }}
            onMouseLeave={(e) => { e.currentTarget.style.background = C.orange; e.currentTarget.style.transform = 'none' }}
          >
            Démarrer la génération <ArrowRight size={18} />
          </Link>
        </div>
      </section>
    </div>
  )
}

export default BibliothequeSectorielle