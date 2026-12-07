import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowRight, Award, BookOpen, Briefcase, Building2, Check, Compass, Cpu, Eye,
  GraduationCap, Globe, HeartHandshake, Handshake, Layers, LineChart, ShieldCheck,
  Sparkles, Sun, Target, TrendingUp, Users,
} from 'lucide-react'

/* ============================================================
   CONSTANTES — palette, images, contenus
   Images : photographies libres (Pexels) à usage d'illustration.
   Aucune n'est présentée comme une photo officielle de la BIAT.
   ============================================================ */
const C = {
  navy: '#0A1F44',
  navyDeep: '#061530',
  blue: '#1B3A6B',
  orange: '#E85D25',
  orangeSoft: '#FF8A5B',
  white: '#FFFFFF',
  gray: '#F4F6FA',
}

const px = (id, w, h) =>
  `https://images.pexels.com/photos/${id}/pexels-photo-${id}.jpeg?auto=compress&cs=tinysrgb&fit=crop&w=${w}&h=${h}`

const TIMELINE = [
  { year: '1976', title: 'Création de la BIAT', text: 'Fondation de la Banque Internationale Arabe de Tunisie, banque universelle.' },
  { year: '2025', title: 'Repères publiés', text: '206 agences, 2 897 collaborateurs et près de 950 000 clients.' },
  { year: 'Aujourd’hui', title: 'Engagés avec vous', text: 'Accompagner clients, partenaires et collaborateurs au quotidien.' },
]

const FORMATS = [
  {
    icon: Target, tag: 'Parcours', title: 'Parcours métiers',
    desc: 'Des itinéraires de formation structurés par métier, pour accompagner la progression étape par étape.',
    points: ['Parcours progressifs', 'Étapes successives', 'Adaptés au métier'], tone: 'blue', mid: false,
  },
  {
    icon: BookOpen, tag: 'Programmes', title: 'Programmes thématiques',
    desc: 'Des modules ciblés pour répondre à des besoins précis de montée en compétences.',
    points: ['Format court ou long', 'Animation experte', 'Cas pratiques bancaires'], tone: 'orange', mid: true,
  },
  {
    icon: Award, tag: 'Accompagnement', title: 'Accompagnement individualisé',
    desc: 'Un suivi personnalisé pour les collaborateurs et les responsables d’équipe.',
    points: ['Entretiens individuels', 'Plan de progression', 'Suivi dans la durée'], tone: 'blue', mid: false,
  },
]

const ETAPES = [
  { n: '01', title: 'Analyse du besoin', desc: 'Identification des compétences à développer et des objectifs de progression.' },
  { n: '02', title: 'Conception du parcours', desc: 'Élaboration d’un itinéraire adapté au métier, au niveau et au contexte.' },
  { n: '03', title: 'Mise en œuvre', desc: 'Animation des modules, mises en situation et cas pratiques.' },
  { n: '04', title: 'Évaluation & suivi', desc: 'Mesure des acquis, retour d’expérience et ajustements.' },
]

const DOMAINES = [
  { icon: Building2, title: 'Banque & finance', desc: 'Activités bancaires, produits financiers, réglementation.' },
  { icon: Users, title: 'Management & leadership', desc: 'Pilotage d’équipe, décision, posture managériale.' },
  { icon: HeartHandshake, title: 'Relation client', desc: 'Qualité de service, écoute, fidélisation.' },
  { icon: TrendingUp, title: 'Commercial & développement', desc: 'Prospection, négociation, développement du portefeuille.' },
  { icon: Globe, title: 'Digitalisation & innovation', desc: 'Outils numériques, transformation, agilité.' },
  { icon: ShieldCheck, title: 'Conformité & risques', desc: 'Cadre réglementaire, contrôle interne, gestion des risques.' },
  { icon: Sparkles, title: 'Développement personnel', desc: 'Confiance, gestion du stress, efficacité professionnelle.' },
  { icon: Briefcase, title: 'Communication & soft skills', desc: 'Prise de parole, écrits professionnels, collaboration.' },
]

const TRANSFORMATION = [
  { icon: Cpu, title: 'Innovation', desc: 'Explorer des solutions qui enrichissent le service et les savoir-faire.' },
  { icon: Layers, title: 'Transformation digitale', desc: 'Faire évoluer les outils et les processus pour gagner en efficacité.' },
  { icon: Compass, title: 'Modernisation', desc: 'Adapter l’organisation et les pratiques aux exigences de demain.' },
  { icon: Users, title: 'Expérience client', desc: 'Rendre chaque parcours client plus simple, plus clair et plus proche.' },
  { icon: HeartHandshake, title: 'Accompagnement', desc: 'Accompagner clients et collaborateurs à chaque étape du changement.' },
]

/* ============================================================
   UTILITAIRES — préférences, hooks, navigation
   ============================================================ */
const isReduced = () =>
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

const hasSeenIntro = () => {
  try {
    return sessionStorage.getItem('biat-intro-seen') === '1'
  } catch {
    return false
  }
}

const useMedia = (query) => {
  const [matches, setMatches] = useState(() =>
    typeof window !== 'undefined' && window.matchMedia(query).matches
  )
  useEffect(() => {
    const mq = window.matchMedia(query)
    const handler = () => setMatches(mq.matches)
    mq.addEventListener('change', handler)
    return () => mq.removeEventListener('change', handler)
  }, [query])
  return matches
}

const useInView = (threshold = 0.15) => {
  const ref = useRef(null)
  const [inView, setInView] = useState(false)
  useEffect(() => {
    const el = ref.current
    if (!el) return undefined
    if (typeof IntersectionObserver === 'undefined') {
      setInView(true)
      return undefined
    }
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setInView(true)
          io.disconnect()
        }
      },
      { threshold, rootMargin: '0px 0px -6% 0px' }
    )
    io.observe(el)
    return () => io.disconnect()
  }, [threshold])
  return [ref, inView]
}

// Parallaxe souris légère : écrit uniquement des variables CSS (pas de re-rendu React)
const useParallax = (ref, enabled) => {
  useEffect(() => {
    const el = ref.current
    if (!el || !enabled || isReduced()) return undefined
    let raf = 0
    let tx = 0
    let ty = 0
    let cx = 0
    let cy = 0
    const loop = () => {
      cx += (tx - cx) * 0.08
      cy += (ty - cy) * 0.08
      el.style.setProperty('--mx', cx.toFixed(4))
      el.style.setProperty('--my', cy.toFixed(4))
      if (Math.abs(tx - cx) > 0.001 || Math.abs(ty - cy) > 0.001) {
        raf = requestAnimationFrame(loop)
      } else {
        raf = 0
      }
    }
    const onMove = (e) => {
      const r = el.getBoundingClientRect()
      tx = (e.clientX - r.left) / r.width - 0.5
      ty = (e.clientY - r.top) / r.height - 0.5
      if (!raf) raf = requestAnimationFrame(loop)
    }
    el.addEventListener('mousemove', onMove)
    return () => {
      el.removeEventListener('mousemove', onMove)
      cancelAnimationFrame(raf)
    }
  }, [ref, enabled])
}

const useCountUp = (target, active, duration = 1600) => {
  const [value, setValue] = useState(0)
  useEffect(() => {
    if (!active) return undefined
    if (isReduced()) {
      setValue(target)
      return undefined
    }
    let raf = 0
    let start = 0
    const tick = (now) => {
      if (start === 0) start = now
      const p = Math.min((now - start) / duration, 1)
      const eased = 1 - Math.pow(1 - p, 3)
      setValue(Math.round(target * eased))
      if (p < 1) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [active, target, duration])
  return value
}

const goTo = (id) => (e) => {
  e.preventDefault()
  const el = document.getElementById(id)
  if (!el) return
  el.scrollIntoView({ behavior: isReduced() ? 'auto' : 'smooth', block: 'start' })
}

/* ============================================================
   PETITS COMPOSANTS RÉUTILISABLES
   ============================================================ */
const Reveal = ({ children, delay = 0, className = '', style }) => {
  const [ref, inView] = useInView(0.12)
  return (
    <div
      ref={ref}
      className={`biat-reveal${inView ? ' is-in' : ''} ${className}`}
      style={{ '--d': `${delay}ms`, ...style }}
    >
      {children}
    </div>
  )
}

const Eyebrow = ({ children }) => <span className="biat-eyebrow">{children}</span>

// Compteur animé : `to` est un entier, `decimals` place la virgule (1 442 → 1,442)
const Counter = ({ to, decimals = 0, active }) => {
  const v = useCountUp(to, active)
  const shown = decimals ? v / 10 ** decimals : v
  return shown.toLocaleString('fr-FR', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })
}

// Inclinaison 3D au survol (désactivée en mouvement réduit)
const Tilt = ({ children, className = '', max = 6 }) => {
  const ref = useRef(null)
  const onMove = (e) => {
    const el = ref.current
    if (!el || isReduced()) return
    const r = el.getBoundingClientRect()
    const x = (e.clientX - r.left) / r.width - 0.5
    const y = (e.clientY - r.top) / r.height - 0.5
    el.style.transform = `perspective(1000px) rotateX(${(-y * max).toFixed(2)}deg) rotateY(${(x * max).toFixed(2)}deg)`
  }
  const onLeave = () => {
    if (ref.current) ref.current.style.transform = ''
  }
  return (
    <div ref={ref} className={`biat-tilt ${className}`} onMouseMove={onMove} onMouseLeave={onLeave}>
      {children}
    </div>
  )
}

// Photo avec repli de dégradé si l'image ne charge pas (aucune image cassée)
const Photo = ({ src, alt, label, className = '' }) => {
  const [failed, setFailed] = useState(false)
  return (
    <div className={`biat-photo ${className}`}>
      {failed ? (
        <div className="biat-photo-fallback" role="img" aria-label={alt} />
      ) : (
        <img
          src={src}
          alt={alt}
          loading="lazy"
          decoding="async"
          onError={() => setFailed(true)}
        />
      )}
      {label && <span className="biat-photo-label">{label}</span>}
    </div>
  )
}

// Logo BIAT recomposé en SVG (remplacer par le logo officiel si disponible)
const BiatLogo = ({ height = 40 }) => (
  <svg height={height} viewBox="0 0 210 64" role="img" aria-label="BIAT" style={{ display: 'block', overflow: 'visible' }}>
    <rect x="0" y="0" width="64" height="64" rx="16" fill={C.orange} />
    <path d="M15 46 Q32 8 49 46" fill="none" stroke="#FFFFFF" strokeWidth="6" strokeLinecap="round" />
    <circle cx="32" cy="34" r="4" fill="#FFFFFF" />
    <text x="80" y="46" fill="#FFFFFF" fontFamily="'Plus Jakarta Sans', Inter, sans-serif" fontWeight="800" fontSize="40" letterSpacing="1">BIAT</text>
  </svg>
)

/* ============================================================
   INTRO — ouverture courte, une seule fois par session
   ============================================================ */
const Intro = ({ onDone }) => {
  const [out, setOut] = useState(false)

  useEffect(() => {
    const t1 = setTimeout(() => setOut(true), 1500)
    const t2 = setTimeout(onDone, 2150)
    return () => {
      clearTimeout(t1)
      clearTimeout(t2)
    }
  }, [onDone])

  const skip = () => {
    setOut(true)
    setTimeout(onDone, 600)
  }

  return (
    <div className={`biat-intro${out ? ' is-out' : ''}`} onClick={skip} aria-hidden="true">
      <div className="biat-intro-glow" />
      <div className="biat-intro-stage">
        <div className="biat-intro-logo">
          <BiatLogo height={64} />
        </div>
        <div className="biat-intro-line" />
        <p className="biat-intro-title">Engagés avec vous.</p>
      </div>
    </div>
  )
}

/* ============================================================
   SECTION 1 — HERO
   ============================================================ */
const Hero = () => {
  const ref = useRef(null)
  const canHover = useMedia('(min-width: 901px) and (hover: hover) and (pointer: fine)')
  useParallax(ref, canHover)

  return (
    <section className="biat-hero biat-navy" ref={ref}>
      <div className="biat-hero-glow" aria-hidden="true" />
      <div className="biat-hero-grid" aria-hidden="true" />

      <div className="biat-wrap biat-hero-inner">
        <div className="biat-hero-copy">
          <Reveal delay={150}>
            <Eyebrow>BIAT · Banque Internationale Arabe de Tunisie</Eyebrow>
          </Reveal>
          <Reveal delay={260}>
            <h1 className="biat-display">
              L’avenir se construit avec <em>les talents</em> d’aujourd’hui.
            </h1>
          </Reveal>
          <Reveal delay={380}>
            <p className="biat-lead">
              Chez BIAT, l’engagement se traduit aussi par le développement des compétences, le partage des connaissances et l’accompagnement de chaque collaborateur.
            </p>
          </Reveal>
          <Reveal delay={480}>
            <p className="biat-hero-sign">
              <span className="biat-sign-line" aria-hidden="true" />
              Engagés avec vous.
            </p>
          </Reveal>
          <Reveal delay={580}>
            <div className="biat-cta-row">
              <a href="#institution" onClick={goTo('institution')} className="biat-btn biat-btn-primary">
                Découvrir la BIAT <ArrowRight size={18} />
              </a>
              <Link to="/generation-programme" className="biat-btn biat-btn-ghost">
                Explorer notre univers formation
              </Link>
            </div>
          </Reveal>
        </div>

        <Reveal delay={300} className="biat-hero-visual">
          <div className="biat-hero-stage">
            <div className="biat-ring" aria-hidden="true" />

            <div className="biat-par-photo">
              <div className="biat-hero-photo">
                <img
                  src={px(18878257, 1000, 1200)}
                  alt="Bâtiment de bureaux au design contemporain"
                  fetchPriority="high"
                  decoding="async"
                  onError={(e) => { e.currentTarget.style.display = 'none' }}
                />
                <span className="biat-glare" aria-hidden="true" />
                
              </div>
            </div>

            <div className="biat-par-float">
              <div className="biat-float biat-glass">
                <div className="biat-float-num">1976</div>
                <div className="biat-float-cap">Année de création de la BIAT, banque universelle</div>
              </div>
            </div>

            <div className="biat-par-chip">
              <div className="biat-chip-glass biat-glass">
                <GraduationCap size={18} className="biat-chip-icon" />
                Développement des compétences
              </div>
            </div>

            <div className="biat-par-cube" aria-hidden="true">
              <div className="biat-cube-wrap">
                <div className="biat-cube">
                  <span /><span /><span /><span /><span /><span />
                </div>
              </div>
            </div>
          </div>
        </Reveal>
      </div>

      <a href="#institution" onClick={goTo('institution')} className="biat-scroll" aria-label="Défiler vers la présentation de la BIAT">
        <span className="biat-scroll-track" />
        <span>Défiler</span>
      </a>
    </section>
  )
}

/* ============================================================
   SECTION 2 — LA BIAT EN QUELQUES MOTS
   ============================================================ */
const Institution = () => (
  <section id="institution" className="biat-section biat-white">
    <div className="biat-wrap biat-inst-grid">
      <div>
        <Reveal>
          <Eyebrow>La BIAT en quelques mots</Eyebrow>
        </Reveal>
        <Reveal delay={80}>
          <h2 className="biat-h2">
            Une banque, une vision, <span className="biat-orange">un engagement.</span>
          </h2>
        </Reveal>
        <Reveal delay={160}>
          <p className="biat-body">
            Fondée en 1976, la Banque Internationale Arabe de Tunisie s’est progressivement imposée comme un acteur majeur du paysage financier tunisien. Banque universelle, la BIAT accompagne une clientèle diversifiée et met son expertise au service de ses clients, de ses partenaires et de l’économie tunisienne.
          </p>
        </Reveal>
        <Reveal delay={240}>
          <ol className="biat-timeline">
            {TIMELINE.map((t) => (
              <li key={t.year} className="biat-tl-item">
                <span className="biat-tl-year">{t.year}</span>
                <div>
                  <h3>{t.title}</h3>
                  <p>{t.text}</p>
                </div>
              </li>
            ))}
          </ol>
        </Reveal>
      </div>

      <div className="biat-inst-visual">
        <Reveal>
          <span className="biat-year-mark" aria-hidden="true">1976</span>
        </Reveal>
        <Reveal delay={150}>
          <Tilt max={4}>
            <Photo
              className="biat-inst-photo"
              src={px(33800416, 1100, 1300)}
              alt="Façade vitrée d’un immeuble de bureaux moderne"
              
            />
          </Tilt>
        </Reveal>
      </div>
    </div>
  </section>
)

/* ============================================================
   SECTION 3 — CHIFFRES CLÉS (données publiées 2025)
   ============================================================ */
const StatCard = ({ to, staticValue, prefix, label, active, hero = false }) => {
  const shown = staticValue ?? <Counter to={to} active={active} />
  return (
    <div className={`biat-stat${hero ? ' is-hero' : ''}`}>
      {prefix && <span className="biat-stat-prefix">{prefix}</span>}
      <div className="biat-stat-num">{shown}</div>
      <div className="biat-stat-label">{label}</div>
    </div>
  )
}

const Chiffres = () => {
  const [ref, inView] = useInView(0.2)
  return (
    <section id="chiffres" className="biat-section biat-navy" ref={ref}>
      <div className="biat-glow-navy" aria-hidden="true" />
      <div className="biat-wrap">
        <div className="biat-head-row">
          <div>
            <Reveal>
              <Eyebrow>Chiffres clés</Eyebrow>
            </Reveal>
            <Reveal delay={80}>
              <h2 className="biat-h2">
                Une institution <span className="biat-orange">en chiffres.</span>
              </h2>
            </Reveal>
          </div>
          <Reveal delay={160}>
            <p className="biat-body biat-head-note">
              Repères institutionnels publiés par la BIAT. <strong>Données de référence : 2025.</strong>
            </p>
          </Reveal>
        </div>

        <div className="biat-stats">
          <Reveal className="biat-c7" delay={0}>
            <StatCard hero to={2897} label="collaborateurs" active={inView} />
          </Reveal>
          <Reveal className="biat-c5" delay={120}>
            <StatCard to={206} label="agences" active={inView} />
          </Reveal>
          <Reveal className="biat-c4" delay={0}>
            <StatCard to={950000} prefix="Près de" label="clients" active={inView} />
          </Reveal>
          <Reveal className="biat-c4" delay={120}>
            <StatCard to={1500} prefix="Près de" label="banques correspondantes internationales" active={inView} />
          </Reveal>
          <Reveal className="biat-c4" delay={240}>
            <StatCard staticValue="1976" label="Année de création" active={inView} />
          </Reveal>
        </div>
      </div>
    </section>
  )
}

/* ============================================================
   SECTION 4 — LE CAPITAL HUMAIN
   ============================================================ */
const CapitalHumain = () => (
  <section id="capital-humain" className="biat-section biat-gray">
    <div className="biat-wrap biat-cap-grid">
      <div>
        <Reveal>
          <Eyebrow>Capital humain</Eyebrow>
        </Reveal>
        <Reveal delay={80}>
          <h2 className="biat-h2">
            La force d’une banque <span className="biat-orange">réside dans ses talents.</span>
          </h2>
        </Reveal>
        <Reveal delay={160}>
          <p className="biat-body">
            Le développement du capital humain constitue un levier essentiel de la dynamique de la BIAT. L’accompagnement des collaborateurs, le développement des compétences et la transmission des savoir-faire contribuent à construire une organisation tournée vers l’avenir.
          </p>
        </Reveal>
        <Reveal delay={240}>
          <ul className="biat-chips">
            <li className="biat-chip"><GraduationCap size={16} /> Formation professionnelle</li>
            <li className="biat-chip"><Users size={16} /> Échanges et collaboration</li>
            <li className="biat-chip"><Target size={16} /> Leadership</li>
            <li className="biat-chip"><Sparkles size={16} /> Innovation</li>
          </ul>
        </Reveal>
      </div>

      <Reveal delay={120} className="biat-mosaic-wrap">
        <div className="biat-mosaic">
          <div className="biat-mosaic-col">
            <Tilt>
              <Photo className="biat-h-lg" src={px(12903168, 900, 1200)} alt="Équipe en collaboration dans un bureau lumineux" label="Collaboration" />
            </Tilt>
          </div>
          <div className="biat-mosaic-col is-offset">
            <Tilt>
              <Photo className="biat-h-sm" src={px(5583966, 900, 700)} alt="Collaborateur en réunion, prenant des notes" label="Leadership" />
            </Tilt>
            <Tilt>
              <Photo className="biat-h-sm" src={px(7693739, 900, 700)} alt="Équipe diverse au travail dans un bureau moderne" label="Échanges" />
            </Tilt>
          </div>
        </div>
        <div className="biat-chip-float">
          <GraduationCap size={20} className="biat-chip-icon" />
          <span>Développement des compétences</span>
        </div>
      </Reveal>
    </div>
  </section>
)

/* ============================================================
   SECTION 5 — BIAT SKILLS ACADEMY
   ============================================================ */
const Academy = () => (
  <section id="academy" className="biat-section biat-navy biat-academy">
    <div className="biat-academy-bg" aria-hidden="true">
      <img src={px(7648050, 1800, 1000)} alt="" loading="lazy" decoding="async" />
    </div>
    <div className="biat-academy-shade" aria-hidden="true" />

    <div className="biat-wrap biat-academy-grid">
      <div>
        <Reveal>
          <Eyebrow>BIAT Skills Academy</Eyebrow>
        </Reveal>
        <Reveal delay={80}>
          <h2 className="biat-academy-title">
            BIAT Skills Academy —<br />
            <span className="biat-orange-soft">Révéler les talents,</span> développer les compétences.
          </h2>
        </Reveal>
        <Reveal delay={160}>
          <p className="biat-body">
            Le développement des compétences et l’apprentissage continu occupent une place importante dans la dynamique de la BIAT. La BIAT Skills Academy incarne cet engagement en faveur du capital humain et de l’évolution professionnelle des collaborateurs.
          </p>
        </Reveal>
        <Reveal delay={220}>
          <p className="biat-body biat-small">
            La BIAT dispose d’un centre de formation portant ce nom, anciennement appelé Centre de Développement des Compétences.
          </p>
        </Reveal>
        <Reveal delay={300}>
          <div className="biat-cta-row">
            <Link to="/generation-programme" className="biat-btn biat-btn-primary">
              Découvrir notre univers formation <ArrowRight size={18} />
            </Link>
          </div>
        </Reveal>
      </div>

      <div className="biat-stack">
        <div className="biat-stack-card biat-glass s1">
          <span className="biat-icon biat-icon-glass"><Sparkles size={22} /></span>
          <div>
            <h3>Révéler les talents</h3>
            <p>Repérer les potentiels et valoriser l’expérience de chaque collaborateur.</p>
          </div>
        </div>
        <div className="biat-stack-card biat-glass s2">
          <span className="biat-icon biat-icon-glass"><Target size={22} /></span>
          <div>
            <h3>Développer les compétences</h3>
            <p>Renforcer les savoir-faire et accompagner l’évolution professionnelle.</p>
          </div>
        </div>
        <div className="biat-stack-card biat-glass s3">
          <span className="biat-icon biat-icon-glass"><BookOpen size={22} /></span>
          <div>
            <h3>Apprentissage continu</h3>
            <p>Faire de la formation un engagement durable, au service de la banque et de ses équipes.</p>
          </div>
        </div>
      </div>
    </div>
  </section>
)

/* ============================================================
   SECTION 6 — BIAT FORMATION : PLATEFORME ET FORMATS
   ============================================================ */
const Plateforme = () => {
  const rows = [
    { icon: LineChart, title: 'Suivi des parcours', desc: 'Visualisation de la progression individuelle et collective.' },
    { icon: ShieldCheck, title: 'Espaces sécurisés', desc: 'Accès distincts selon les rôles et les permissions.' },
    { icon: Target, title: 'Pilotage stratégique', desc: 'Indicateurs pour orienter les décisions de formation.' },
  ]
  return (
    <section id="plateforme" className="biat-section biat-white">
      <div className="biat-wrap">
        <div className="biat-head">
          <Reveal>
            <Eyebrow>BIAT Formation</Eyebrow>
          </Reveal>
          <Reveal delay={80}>
            <h2 className="biat-h2">
              Une plateforme au service du <span className="biat-orange">développement des compétences.</span>
            </h2>
          </Reveal>
          <Reveal delay={160}>
            <p className="biat-body">
              BIAT Formation centralise la gestion, le suivi et l’évaluation des formations pour accompagner la montée en compétences des collaborateurs et des partenaires de la banque.
            </p>
          </Reveal>
        </div>

        <div className="biat-features">
          <Reveal className="biat-fmw">
            <div className="biat-feature-main">
              <div className="biat-ring biat-ring-soft biat-ring-corner" aria-hidden="true" />
              <span className="biat-icon biat-icon-glass"><BookOpen size={24} /></span>
              <div>
                <h3>Catalogue structuré</h3>
                <p>Une offre de formation organisée par domaine et par niveau.</p>
              </div>
            </div>
          </Reveal>
          <div className="biat-feature-list">
            {rows.map((r, i) => {
              const Icon = r.icon
              return (
                <Reveal key={r.title} delay={i * 110}>
                  <div className="biat-feature-row">
                    <span className="biat-icon biat-icon-blue"><Icon size={24} /></span>
                    <div>
                      <h3>{r.title}</h3>
                      <p>{r.desc}</p>
                    </div>
                  </div>
                </Reveal>
              )
            })}
          </div>
        </div>

        <div className="biat-sub-head">
          <Reveal>
            <h3 className="biat-h3">Nos formats</h3>
          </Reveal>
        </div>
        <div className="biat-formats">
          {FORMATS.map((f, i) => {
            const Icon = f.icon
            return (
              <Reveal key={f.title} delay={i * 110} className={f.mid ? 'biat-mid' : ''}>
                <article className="biat-format">
                  <span className={`biat-icon ${f.tone === 'orange' ? 'biat-icon-orange' : 'biat-icon-blue'}`}>
                    <Icon size={24} />
                  </span>
                  <span className="biat-format-tag">{f.tag}</span>
                  <h4>{f.title}</h4>
                  <p>{f.desc}</p>
                  <ul>
                    {f.points.map((p) => (
                      <li key={p}>
                        <Check size={16} className="biat-check" /> {p}
                      </li>
                    ))}
                  </ul>
                </article>
              </Reveal>
            )
          })}
        </div>
      </div>
    </section>
  )
}

/* ============================================================
   SECTION 7 — APPROCHE PÉDAGOGIQUE ET DOMAINES
   ============================================================ */
const Approche = () => {
  const [ref, inView] = useInView(0.3)
  return (
    <section id="approche" className="biat-section biat-gray">
      <div className="biat-wrap">
        <div className="biat-head">
          <Reveal>
            <Eyebrow>Notre approche</Eyebrow>
          </Reveal>
          <Reveal delay={80}>
            <h2 className="biat-h2">
              Une pédagogie structurée <span className="biat-orange">et progressive.</span>
            </h2>
          </Reveal>
          <Reveal delay={160}>
            <p className="biat-body">
              De l’analyse du besoin à l’évaluation, chaque étape est pensée pour garantir l’efficacité et la cohérence du parcours.
            </p>
          </Reveal>
        </div>

        <div className="biat-steps" ref={ref}>
          <div className="biat-steps-line" aria-hidden="true">
            <div className={`biat-steps-fill${inView ? ' is-in' : ''}`} />
          </div>
          {ETAPES.map((e, i) => (
            <Reveal key={e.n} delay={i * 120}>
              <div className="biat-step">
                <span className="biat-step-dot">{e.n}</span>
                <h3>{e.title}</h3>
                <p>{e.desc}</p>
              </div>
            </Reveal>
          ))}
        </div>

        <div className="biat-sub-head biat-sub-head-spaced">
          <Reveal>
            <h3 className="biat-h3">Nos domaines de formation</h3>
          </Reveal>
          <Reveal delay={100}>
            <p className="biat-body">
              Des thématiques structurées pour couvrir l’ensemble des métiers et des compétences attendues dans le secteur bancaire.
            </p>
          </Reveal>
        </div>
        <div className="biat-domains">
          {DOMAINES.map((d, i) => {
            const Icon = d.icon
            return (
              <Reveal key={d.title} delay={(i % 2) * 90}>
                <div className="biat-domain">
                  <span className="biat-icon biat-icon-orange biat-icon-sm"><Icon size={20} /></span>
                  <div>
                    <h4>{d.title}</h4>
                    <p>{d.desc}</p>
                  </div>
                </div>
              </Reveal>
            )
          })}
        </div>
      </div>
    </section>
  )
}

/* ============================================================
   SECTION 8 — INDICATEURS DE FORMATION 2025
   ============================================================ */
const Indicateurs = () => {
  const [ref, inView] = useInView(0.2)
  const ratio = (2043 / 2897) * 100
  const gaugeR = 62
  const gaugeC = 2 * Math.PI * gaugeR
  return (
    <section id="indicateurs" className="biat-section biat-white">
      <div className="biat-wrap" ref={ref}>
        <div className="biat-head">
          <Reveal>
            <Eyebrow>Indicateurs RH de la formation · 2025</Eyebrow>
          </Reveal>
          <Reveal delay={80}>
            <h2 className="biat-h2">
              Former, <span className="biat-orange">mesurer, progresser.</span>
            </h2>
          </Reveal>
          <Reveal delay={160}>
            <p className="biat-body">
              Données RH publiées par la BIAT pour l’année 2025. Ces indicateurs institutionnels sont distincts des statistiques de cette application.
            </p>
          </Reveal>
        </div>

        <div className="biat-ind">
          <Reveal delay={0}>
            <div className="biat-ind-card">
              <span className="biat-ind-kicker">Collaborateurs formés</span>
              <div className="biat-ind-num"><Counter to={2043} active={inView} /></div>
              <p className="biat-ind-label">collaborateurs ayant bénéficié d’une formation</p>
              <div className="biat-bar">
                <div className={`biat-bar-fill${inView ? ' is-in' : ''}`} style={{ '--w': `${ratio.toFixed(2)}%` }} />
              </div>
              <p className="biat-ind-foot">2 043 sur 2 897 collaborateurs (effectif publié pour 2025)</p>
            </div>
          </Reveal>

          <Reveal delay={120}>
            <div className="biat-ind-card">
              <span className="biat-ind-kicker">Masse salariale</span>
              <div className="biat-ind-num">
                <Counter to={1442} decimals={3} active={inView} />&nbsp;%
              </div>
              <p className="biat-ind-label">de la masse salariale consacrée à la formation</p>
              <div className="biat-gauge">
                <svg viewBox="0 0 160 160" width="150" height="150" aria-hidden="true">
                  <circle cx="80" cy="80" r={gaugeR} fill="none" stroke="#E8EEF7" strokeWidth="14" />
                  <circle
                    cx="80"
                    cy="80"
                    r={gaugeR}
                    fill="none"
                    stroke="#E85D25"
                    strokeWidth="14"
                    strokeLinecap="round"
                    strokeDasharray={gaugeC}
                    strokeDashoffset={inView ? gaugeC * (1 - 0.01442) : gaugeC}
                    transform="rotate(-90 80 80)"
                    style={{ transition: 'stroke-dashoffset 1.8s cubic-bezier(.2,.7,.2,1) .3s' }}
                  />
                </svg>
                <span className="biat-ind-foot">Échelle : 100 % de la masse salariale</span>
              </div>
            </div>
          </Reveal>

          <Reveal delay={240}>
            <div className="biat-ind-card">
              <span className="biat-ind-kicker">Durée moyenne</span>
              <div className="biat-ind-num">
                <Counter to={15} decimals={1} active={inView} />&nbsp;jour
              </div>
              <p className="biat-ind-label">de formation par personne et par an, en moyenne</p>
              <div className="biat-segs" aria-hidden="true">
                {[0, 1, 2].map((i) => (
                  <span
                    key={i}
                    className={`biat-seg${inView ? ' is-in' : ''}`}
                    style={{ '--sd': `${0.3 + i * 0.25}s` }}
                  />
                ))}
              </div>
              <p className="biat-ind-foot">1,5 jour correspond à trois demi-journées.</p>
            </div>
          </Reveal>
        </div>
      </div>
    </section>
  )
}

/* ============================================================
   SECTION 9 — NOS VALEURS (trois compositions distinctes)
   ============================================================ */
const Valeurs = () => (
  <section id="valeurs" className="biat-section biat-gray">
    <div className="biat-wrap">
      <div className="biat-head">
        <Reveal>
          <Eyebrow>Nos engagements et nos valeurs</Eyebrow>
        </Reveal>
        <Reveal delay={80}>
          <h2 className="biat-h2">
            Transparence, optimisme, <span className="biat-orange">engagement.</span>
          </h2>
        </Reveal>
        <Reveal delay={160}>
          <p className="biat-body">
            Trois valeurs institutionnelles qui guident la relation de la BIAT avec ses clients, ses partenaires et ses collaborateurs.
          </p>
        </Reveal>
      </div>

      <div className="biat-values">
        <Reveal className="biat-value-a">
          <div className="biat-value biat-value-navy">
            <svg className="biat-deco biat-deco-rings" viewBox="0 0 400 400" aria-hidden="true">
              {[60, 110, 160, 210].map((r) => (
                <circle key={r} cx="200" cy="200" r={r} fill="none" stroke="rgba(255,255,255,0.14)" strokeWidth="1.2" />
              ))}
              <circle className="biat-core" cx="200" cy="200" r="22" fill={C.orange} />
            </svg>
            <span className="biat-value-icon biat-value-icon-light"><Eye size={26} /></span>
            <h3>Transparence</h3>
            <p>Une information claire et accessible, pour que chaque collaborateur et chaque client comprenne ses choix et ses engagements.</p>
          </div>
        </Reveal>

        <Reveal delay={120}>
          <div className="biat-value biat-value-sun">
            <svg className="biat-deco biat-deco-sun" viewBox="0 0 400 240" aria-hidden="true">
              <path d="M20 240 A180 180 0 0 1 380 240 Z" fill="rgba(232,93,37,0.14)" />
              <path d="M70 240 A130 130 0 0 1 330 240" fill="none" stroke={C.orange} strokeWidth="2" />
              <path d="M120 240 A80 80 0 0 1 280 240" fill="none" stroke={C.orange} strokeWidth="2" opacity="0.6" />
              <circle cx="200" cy="240" r="34" fill={C.orange} />
            </svg>
            <span className="biat-value-icon"><Sun size={26} /></span>
            <h3>Optimisme</h3>
            <p>Croire en la capacité de chacun à progresser, et faire de l’évolution professionnelle une source de confiance.</p>
          </div>
        </Reveal>

        <Reveal delay={240}>
          <div className="biat-value biat-value-blue">
            <svg className="biat-deco biat-deco-union" viewBox="0 0 300 200" aria-hidden="true">
              <circle cx="110" cy="100" r="60" fill="rgba(232,93,37,0.35)" />
              <circle cx="190" cy="100" r="60" fill="rgba(255,255,255,0.22)" />
              <circle cx="150" cy="100" r="60" fill="none" stroke="rgba(255,255,255,0.5)" strokeWidth="1.2" />
            </svg>
            <span className="biat-value-icon biat-value-icon-light"><Handshake size={26} /></span>
            <h3>Engagement</h3>
            <p>Être présent aux côtés de chaque client, partenaire et collaborateur, dans la durée.</p>
          </div>
        </Reveal>
      </div>
    </div>
  </section>
)

/* ============================================================
   SECTION 10 — TRANSFORMATION ET INNOVATION
   ============================================================ */
const Transformation = () => (
  <section id="transformation" className="biat-section biat-white">
    <div className="biat-wrap">
      <div className="biat-head">
        <Reveal>
          <Eyebrow>Transformation &amp; innovation</Eyebrow>
        </Reveal>
        <Reveal delay={80}>
          <h2 className="biat-h2">
            Construire aujourd’hui <span className="biat-orange">la banque de demain.</span>
          </h2>
        </Reveal>
      </div>

      <div className="biat-transf">
        <Reveal className="biat-transf-visual">
          <div className="biat-ring biat-ring-soft biat-ring-visual" aria-hidden="true" />
          <Tilt max={4}>
            <Photo
              className="biat-h-xl"
              src={px(8353793, 1000, 1200)}
              alt="Analyse de données financières sur des écrans"
              label="Transformation digitale"
            />
          </Tilt>
          <div className="biat-transf-small">
            <Photo
              className="biat-h-sm2"
              src={px(8069140, 700, 500)}
              alt="Collaborateur travaillant sur une tablette"
            />
          </div>
        </Reveal>

        <ol className="biat-tlist">
          {TRANSFORMATION.map((t, i) => {
            const Icon = t.icon
            return (
              <Reveal key={t.title} delay={i * 90}>
                <li>
                  <span className="biat-icon biat-icon-orange"><Icon size={22} /></span>
                  <div>
                    <h3>
                      <span className="biat-num">0{i + 1}</span> {t.title}
                    </h3>
                    <p>{t.desc}</p>
                  </div>
                </li>
              </Reveal>
            )
          })}
        </ol>
      </div>
    </div>
  </section>
)

/* ============================================================
   SECTION 11 — SIGNATURE FINALE
   ============================================================ */
const Signature = () => (
  <section id="signature" className="biat-section biat-final biat-navy">
    <div className="biat-final-glow" aria-hidden="true" />
    <div className="biat-ring biat-ring-final" aria-hidden="true" />
    <div className="biat-wrap biat-final-inner">
      <Reveal>
        <Eyebrow>Signature BIAT</Eyebrow>
      </Reveal>
      <Reveal delay={80}>
        <h2 className="biat-final-title">
          Ensemble, construisons <span className="biat-orange-soft">les réussites de demain.</span>
        </h2>
      </Reveal>
      <Reveal delay={160}>
        <p className="biat-body biat-final-sub">
          Parce que chaque talent compte et que chaque compétence ouvre de nouvelles perspectives.
        </p>
      </Reveal>
      <Reveal delay={240}>
        <p className="biat-signature-big">BIAT — Engagés avec vous.</p>
      </Reveal>
      <Reveal delay={320}>
        <div className="biat-cta-row biat-cta-center">
          <Link to="/login" className="biat-btn biat-btn-primary">
            Accéder à mon espace <ArrowRight size={18} />
          </Link>
          <Link to="/generation-programme" className="biat-btn biat-btn-ghost">
            Explorer notre univers formation
          </Link>
        </div>
      </Reveal>
      <Reveal delay={400}>
        <p className="biat-contact-line">
          Un projet de formation ? <Link to="/contact" className="biat-inline-link">Contactez l’équipe BIAT Formation</Link>
        </p>
      </Reveal>
    </div>
    <div className="biat-final-fade" aria-hidden="true" />
  </section>
)

/* ============================================================
   STYLES — intégrés dans le fichier
   ============================================================ */
const CSS = `
@import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Plus+Jakarta+Sans:wght@500;600;700;800&display=swap');

.biat-root{font-family:'Inter',-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;color:#2A3441;background:#fff;width:100%;overflow-x:hidden;-webkit-font-smoothing:antialiased;text-rendering:optimizeLegibility}
.biat-root *,.biat-root *::before,.biat-root *::after{box-sizing:border-box}
.biat-root h1,.biat-root h2,.biat-root h3,.biat-root h4,.biat-root p,.biat-root ul,.biat-root ol{margin:0;padding:0}
.biat-root ul,.biat-root ol{list-style:none}
.biat-root h1,.biat-root h2,.biat-root h3,.biat-root h4{font-family:'Plus Jakarta Sans','Inter',sans-serif}
.biat-root a{color:inherit;text-decoration:none}
.biat-root a:focus-visible,.biat-root button:focus-visible{outline:3px solid #FF8A5B;outline-offset:4px;border-radius:8px}

.biat-wrap{max-width:1280px;margin:0 auto;padding:0 clamp(20px,4vw,40px);position:relative;z-index:2}
.biat-section{position:relative;padding:clamp(5rem,9vw,8rem) 0;overflow:hidden;scroll-margin-top:72px}
.biat-navy{background:#0A1F44;color:#fff}
.biat-gray{background:#F4F6FA}
.biat-white{background:#fff}
.biat-orange{color:#E85D25}
.biat-orange-soft{color:#FF8A5B}

.biat-eyebrow{display:inline-flex;align-items:center;gap:12px;font-size:.74rem;font-weight:700;letter-spacing:.2em;text-transform:uppercase;color:#C94A18;margin-bottom:1.25rem}
.biat-eyebrow::before{content:'';width:28px;height:2px;border-radius:2px;background:#E85D25}
.biat-navy .biat-eyebrow{color:#FFB38F}

.biat-h2{font-size:clamp(2.1rem,4.6vw,3.9rem);font-weight:800;line-height:1.04;letter-spacing:-.035em;color:#0A1F44}
.biat-navy .biat-h2{color:#fff}
.biat-h3{font-size:clamp(1.6rem,2.8vw,2.2rem);font-weight:800;letter-spacing:-.03em;line-height:1.1;color:#0A1F44}
.biat-body{font-size:1.04rem;line-height:1.78;color:#5A6779;margin-top:1.25rem;max-width:640px}
.biat-navy .biat-body{color:rgba(255,255,255,.8)}
.biat-small{font-size:.94rem}

.biat-head{max-width:820px;margin-bottom:3.5rem}
.biat-head-row{display:flex;justify-content:space-between;align-items:flex-end;gap:2.5rem;flex-wrap:wrap;margin-bottom:3.5rem}
.biat-head-note{max-width:380px;margin-top:0}
.biat-head-note strong{color:#FF8A5B;font-weight:700}
.biat-sub-head{margin-top:5.5rem;max-width:720px}
.biat-sub-head-spaced{margin-top:6rem}
.biat-sub-head .biat-body{margin-top:1rem}

.biat-btn{display:inline-flex;align-items:center;justify-content:center;gap:10px;min-height:52px;padding:14px 26px;border-radius:12px;font-weight:600;font-size:.96rem;line-height:1.3;text-align:center;cursor:pointer;border:1.5px solid transparent;transition:transform .35s cubic-bezier(.2,.7,.2,1),background-color .3s,box-shadow .3s,border-color .3s,color .3s}
.biat-btn:hover{transform:translateY(-2px)}
.biat-btn-primary{background:#E85D25;color:#fff;box-shadow:0 14px 30px -12px rgba(232,93,37,.7)}
.biat-btn-primary:hover{background:#C94A18;box-shadow:0 18px 36px -12px rgba(232,93,37,.8)}
.biat-btn-ghost{background:rgba(255,255,255,.06);color:#fff;border-color:rgba(255,255,255,.35)}
.biat-btn-ghost:hover{background:#fff;color:#0A1F44;border-color:#fff}
.biat-cta-row{display:flex;flex-wrap:wrap;gap:14px;margin-top:2.4rem}
.biat-cta-center{justify-content:center}
.biat-inline-link{color:#FF8A5B;font-weight:600;border-bottom:1px solid rgba(255,138,91,.5);padding-bottom:1px}
.biat-inline-link:hover{border-color:#FF8A5B}

.biat-reveal{opacity:0;transform:translate3d(0,26px,0);transition:opacity .9s cubic-bezier(.2,.7,.2,1) var(--d,0ms),transform .9s cubic-bezier(.2,.7,.2,1) var(--d,0ms)}
.biat-reveal.is-in{opacity:1;transform:none}

.biat-glass{background:linear-gradient(145deg,rgba(255,255,255,.18),rgba(255,255,255,.05));border:1px solid rgba(255,255,255,.22);-webkit-backdrop-filter:blur(14px);backdrop-filter:blur(14px);box-shadow:0 30px 60px -24px rgba(0,0,0,.5),inset 0 1px 0 rgba(255,255,255,.25);border-radius:20px}

.biat-icon{width:52px;height:52px;border-radius:15px;display:inline-flex;align-items:center;justify-content:center;flex-shrink:0}
.biat-icon-sm{width:44px;height:44px;border-radius:12px}
.biat-icon-blue{background:#E8EEF7;color:#1B3A6B}
.biat-icon-orange{background:rgba(232,93,37,.12);color:#E85D25}
.biat-icon-glass{background:rgba(255,255,255,.1);color:#FF8A5B;border:1px solid rgba(255,255,255,.18)}

.biat-photo{position:relative;border-radius:24px;overflow:hidden;background:linear-gradient(135deg,#1B3A6B,#0A1F44);box-shadow:0 34px 60px -30px rgba(10,31,68,.6);height:100%;min-height:200px}
.biat-photo img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;display:block;transition:transform 1.4s cubic-bezier(.2,.7,.2,1)}
.biat-photo:hover img{transform:scale(1.04)}
.biat-photo-fallback{position:absolute;inset:0;background:radial-gradient(circle at 70% 30%,rgba(232,93,37,.35),transparent 60%),linear-gradient(135deg,#1B3A6B,#0A1F44)}
.biat-photo-label{position:absolute;left:14px;bottom:14px;z-index:2;padding:7px 13px;border-radius:999px;background:rgba(6,21,48,.62);-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px);color:#fff;font-size:.72rem;font-weight:600;letter-spacing:.04em}
.biat-tilt{transition:transform .6s cubic-bezier(.2,.7,.2,1);transform-style:preserve-3d;height:100%}

.biat-ring{position:absolute;left:50%;top:50%;width:min(112%,580px);aspect-ratio:1/1;border-radius:50%;border:1.5px solid rgba(255,138,91,.45);transform:translate(-50%,-50%) rotateX(68deg);animation:biatRing 18s linear infinite;pointer-events:none}
.biat-ring::after{content:'';position:absolute;left:50%;top:-5px;width:9px;height:9px;margin-left:-4.5px;border-radius:50%;background:#FF8A5B;box-shadow:0 0 18px #FF8A5B}
.biat-ring-soft{border-color:rgba(10,31,68,.14)}
.biat-ring-soft::after{background:#E85D25;box-shadow:0 0 14px rgba(232,93,37,.6)}
.biat-ring-corner{left:auto;right:-120px;top:auto;bottom:-140px;width:420px;transform:translate(0,0) rotateX(68deg);border-color:rgba(255,138,91,.3)}
.biat-ring-visual{width:110%;top:46%}
.biat-ring-final{width:min(120%,760px);border-color:rgba(255,138,91,.22)}
@keyframes biatRing{from{transform:translate(-50%,-50%) rotateX(68deg) rotateZ(0deg)}to{transform:translate(-50%,-50%) rotateX(68deg) rotateZ(360deg)}}
.biat-ring-corner{animation-name:biatRingCorner}
@keyframes biatRingCorner{from{transform:rotateX(68deg) rotateZ(0deg)}to{transform:rotateX(68deg) rotateZ(360deg)}}

@keyframes biatFloat{0%,100%{transform:translate3d(0,0,0)}50%{transform:translate3d(0,-12px,0)}}
@keyframes biatCube{from{transform:rotateX(-20deg) rotateY(0deg)}to{transform:rotateX(-20deg) rotateY(360deg)}}
@keyframes biatSheen{0%{transform:translateX(-120%)}60%,100%{transform:translateX(120%)}}
@keyframes biatScrollDot{0%{transform:translateY(0);opacity:0}25%{opacity:1}100%{transform:translateY(16px);opacity:0}}
@keyframes biatGlowIn{from{opacity:0;transform:scale(.6)}to{opacity:1;transform:scale(1)}}
@keyframes biatPulse{0%,100%{transform:scale(1);opacity:1}50%{transform:scale(1.25);opacity:.8}}

/* ---------- INTRO ---------- */
.biat-intro{position:fixed;inset:0;z-index:1000;background:#061530;display:flex;align-items:center;justify-content:center;overflow:hidden;cursor:pointer;transition:opacity .6s ease,visibility .6s ease;perspective:1000px}
.biat-intro.is-out{opacity:0;visibility:hidden}
.biat-intro-glow{position:absolute;width:75vmax;height:75vmax;border-radius:50%;background:radial-gradient(circle,rgba(232,93,37,.32),rgba(27,58,107,.18) 40%,transparent 65%);animation:biatGlowIn 1.4s cubic-bezier(.2,.7,.2,1) both}
.biat-intro-stage{position:relative;display:flex;flex-direction:column;align-items:center;gap:22px;padding:0 24px;text-align:center}
.biat-intro-logo{animation:biatIntroTilt 1.2s cubic-bezier(.2,.7,.2,1) both;transform-style:preserve-3d}
@keyframes biatIntroTilt{from{opacity:0;transform:rotateX(35deg) rotateY(-22deg) translateZ(-140px)}to{opacity:1;transform:none}}
.biat-intro-line{width:0;height:2px;border-radius:2px;background:linear-gradient(90deg,transparent,#E85D25,transparent);animation:biatLineGrow 1s ease .45s forwards}
@keyframes biatLineGrow{to{width:min(320px,70vw)}}
.biat-intro-title{font-family:'Plus Jakarta Sans',sans-serif;font-size:clamp(1.4rem,3.4vw,2.2rem);font-weight:700;letter-spacing:-.02em;color:#fff;animation:biatIntroRise .9s cubic-bezier(.2,.7,.2,1) .65s both}
@keyframes biatIntroRise{from{opacity:0;transform:translate3d(0,22px,0)}to{opacity:1;transform:none}}

/* ---------- HERO ---------- */
.biat-hero{position:relative;min-height:100vh;min-height:100svh;display:flex;flex-direction:column;justify-content:center;padding:clamp(7rem,15vh,9.5rem) 0 clamp(6rem,12vh,7.5rem);overflow:hidden;--mx:0;--my:0}
.biat-hero-glow{position:absolute;inset:0;pointer-events:none;background:radial-gradient(60% 50% at 88% 18%,rgba(232,93,37,.3),transparent 70%),radial-gradient(55% 60% at 4% 92%,rgba(70,120,200,.38),transparent 70%),radial-gradient(40% 40% at 50% 50%,rgba(27,58,107,.35),transparent 80%)}
.biat-hero-grid{position:absolute;inset:0;pointer-events:none;background-image:linear-gradient(rgba(255,255,255,.05) 1px,transparent 1px),linear-gradient(90deg,rgba(255,255,255,.05) 1px,transparent 1px);background-size:80px 80px;-webkit-mask-image:radial-gradient(ellipse at center,#000 30%,transparent 75%);mask-image:radial-gradient(ellipse at center,#000 30%,transparent 75%)}
.biat-hero-inner{display:grid;grid-template-columns:minmax(0,1.1fr) minmax(0,.9fr);gap:clamp(2rem,5vw,5rem);align-items:center}
.biat-display{margin-top:1.4rem;font-size:clamp(2.5rem,5.9vw,5.4rem);font-weight:800;line-height:.98;letter-spacing:-.045em;color:#fff;overflow-wrap:break-word}
.biat-display em{font-style:normal;color:#FF8A5B}
.biat-lead{font-size:clamp(1rem,1.25vw,1.12rem);line-height:1.75;color:rgba(255,255,255,.84);margin-top:1.8rem;max-width:560px}
.biat-hero-sign{display:flex;align-items:center;gap:14px;margin-top:1.8rem;font-family:'Plus Jakarta Sans',sans-serif;font-weight:700;font-size:1.15rem;color:#FFB38F}
.biat-sign-line{width:44px;height:2px;border-radius:2px;background:#E85D25;flex-shrink:0}

.biat-hero-visual{position:relative;min-width:0}
.biat-hero-stage{position:relative;width:100%;max-width:540px;aspect-ratio:4/5;margin-left:auto;perspective:1400px;transform-style:preserve-3d}
.biat-par-photo{position:absolute;left:8%;right:4%;top:4%;bottom:10%;transform:translate3d(calc(var(--mx)*-16px),calc(var(--my)*-12px),0) rotateY(calc(var(--mx)*-8deg)) rotateX(calc(var(--my)*6deg));transform-style:preserve-3d}
.biat-hero-photo{position:absolute;inset:0;border-radius:28px;overflow:hidden;background:#0A1F44;box-shadow:0 50px 90px -34px rgba(0,0,0,.7),0 0 0 1px rgba(255,255,255,.12)}
.biat-hero-photo img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;filter:saturate(.9) contrast(1.02)}
.biat-hero-photo::after{content:'';position:absolute;inset:0;background:linear-gradient(180deg,rgba(10,31,68,0) 45%,rgba(10,31,68,.55) 100%);pointer-events:none}
.biat-glare{position:absolute;inset:0;z-index:2;pointer-events:none;background:linear-gradient(115deg,transparent 40%,rgba(255,255,255,.2) 50%,transparent 60%);animation:biatSheen 6s ease-in-out 1s infinite}
.biat-hero-photo .biat-photo-label{z-index:3}
.biat-par-float{position:absolute;left:-3%;bottom:6%;width:62%;transform:translate3d(calc(var(--mx)*26px),calc(var(--my)*18px),60px);z-index:4}
.biat-float{padding:20px 24px;color:#fff;animation:biatFloat 8s ease-in-out infinite}
.biat-float-num{font-family:'Plus Jakarta Sans',sans-serif;font-weight:800;font-size:clamp(2.4rem,4.2vw,3.4rem);letter-spacing:-.04em;line-height:1;color:#fff}
.biat-float-cap{font-size:.86rem;line-height:1.45;color:rgba(255,255,255,.8);margin-top:10px}
.biat-par-chip{position:absolute;right:-3%;top:9%;transform:translate3d(calc(var(--mx)*-22px),calc(var(--my)*14px),40px);z-index:4}
.biat-chip-glass{display:inline-flex;align-items:center;gap:10px;padding:12px 18px;border-radius:999px;color:#fff;font-size:.86rem;font-weight:600;white-space:nowrap;animation:biatFloat 9s ease-in-out -2s infinite}
.biat-chip-icon{color:#FF8A5B;flex-shrink:0}
.biat-par-cube{position:absolute;left:0;top:4%;transform:translate3d(calc(var(--mx)*30px),calc(var(--my)*20px),0);z-index:1}
.biat-cube-wrap{position:relative;width:120px;height:120px;perspective:600px}
.biat-cube{position:absolute;inset:0;transform-style:preserve-3d;animation:biatCube 18s linear infinite}
.biat-cube span{position:absolute;inset:0;border:1.5px solid rgba(255,138,91,.75);background:rgba(232,93,37,.07)}
.biat-cube span:nth-child(1){transform:translateZ(60px)}
.biat-cube span:nth-child(2){transform:rotateY(180deg) translateZ(60px)}
.biat-cube span:nth-child(3){transform:rotateY(90deg) translateZ(60px)}
.biat-cube span:nth-child(4){transform:rotateY(-90deg) translateZ(60px)}
.biat-cube span:nth-child(5){transform:rotateX(90deg) translateZ(60px)}
.biat-cube span:nth-child(6){transform:rotateX(-90deg) translateZ(60px)}

.biat-scroll{position:absolute;left:50%;bottom:26px;transform:translateX(-50%);z-index:3;display:flex;flex-direction:column;align-items:center;gap:10px;color:rgba(255,255,255,.72);font-size:.68rem;font-weight:600;letter-spacing:.24em;text-transform:uppercase}
.biat-scroll-track{position:relative;width:22px;height:36px;border:1.5px solid rgba(255,255,255,.5);border-radius:12px}
.biat-scroll-track::after{content:'';position:absolute;left:50%;top:6px;width:4px;height:8px;margin-left:-2px;border-radius:2px;background:#FF8A5B;animation:biatScrollDot 2s ease-in-out infinite}

/* ---------- INSTITUTION ---------- */
.biat-inst-grid{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,.95fr);gap:clamp(3rem,6vw,6rem);align-items:center}
.biat-timeline{margin-top:2.6rem;border-bottom:1px solid #DCE3EC}
.biat-tl-item{display:grid;grid-template-columns:132px minmax(0,1fr);gap:20px;padding:18px 0;border-top:1px solid #DCE3EC}
.biat-tl-year{font-family:'Plus Jakarta Sans',sans-serif;font-weight:800;font-size:1.25rem;letter-spacing:-.02em;color:#1B3A6B;line-height:1.3}
.biat-tl-item:first-child .biat-tl-year{color:#E85D25}
.biat-tl-item h3{font-size:1.02rem;font-weight:700;color:#0A1F44;margin-bottom:4px}
.biat-tl-item p{font-size:.94rem;line-height:1.6;color:#5A6779}
.biat-inst-visual{position:relative;padding-top:56px}
.biat-year-mark{position:absolute;top:0;left:-6px;z-index:4;font-family:'Plus Jakarta Sans',sans-serif;font-weight:800;font-size:clamp(5rem,10vw,9rem);line-height:.8;letter-spacing:-.06em;color:#E85D25;text-shadow:0 20px 40px rgba(232,93,37,.25)}
.biat-inst-photo{height:520px}

/* ---------- CHIFFRES ---------- */
.biat-glow-navy{position:absolute;top:-220px;right:-160px;width:640px;height:640px;border-radius:50%;background:radial-gradient(circle,rgba(232,93,37,.22),transparent 65%);pointer-events:none}
.biat-stats{display:grid;grid-template-columns:repeat(12,minmax(0,1fr));gap:20px}
.biat-c7{grid-column:span 7}
.biat-c5{grid-column:span 5}
.biat-c4{grid-column:span 4}
.biat-stat{position:relative;height:100%;min-height:230px;padding:2.2rem 2.2rem 2rem;border-radius:24px;display:flex;flex-direction:column;justify-content:flex-end;overflow:hidden;background:linear-gradient(160deg,rgba(255,255,255,.1),rgba(255,255,255,.025));border:1px solid rgba(255,255,255,.13);box-shadow:0 36px 60px -34px rgba(0,0,0,.7);transition:transform .5s cubic-bezier(.2,.7,.2,1),border-color .4s,box-shadow .5s}
.biat-stat::before{content:'';position:absolute;top:0;left:0;right:0;height:3px;background:linear-gradient(90deg,#E85D25,transparent 80%)}
.biat-stat:hover{transform:translateY(-6px);border-color:rgba(255,138,91,.45);box-shadow:0 46px 70px -34px rgba(0,0,0,.8)}
.biat-stat.is-hero{background:linear-gradient(150deg,#E85D25 0%,#C94A18 100%);border-color:transparent}
.biat-stat.is-hero::before{background:rgba(255,255,255,.5)}
.biat-stat-prefix{font-size:.82rem;font-weight:600;letter-spacing:.08em;text-transform:uppercase;color:#FFB38F;margin-bottom:10px}
.biat-stat-num{font-family:'Plus Jakarta Sans',sans-serif;font-weight:800;font-size:clamp(2.6rem,4.6vw,4.1rem);letter-spacing:-.05em;line-height:1;color:#fff;font-variant-numeric:tabular-nums;white-space:nowrap}
.biat-stat-label{margin-top:14px;font-size:.98rem;line-height:1.5;color:rgba(255,255,255,.8);max-width:300px}
.biat-stat.is-hero .biat-stat-label{color:rgba(255,255,255,.92)}

/* ---------- CAPITAL HUMAIN ---------- */
.biat-cap-grid{display:grid;grid-template-columns:minmax(0,.9fr) minmax(0,1.1fr);gap:clamp(3rem,6vw,6rem);align-items:center}
.biat-chips{display:flex;flex-wrap:wrap;gap:10px;margin-top:2.2rem}
.biat-chip{display:inline-flex;align-items:center;gap:8px;padding:10px 16px;border-radius:999px;background:#fff;border:1px solid #DCE3EC;font-size:.9rem;font-weight:600;color:#0A1F44}
.biat-chip svg{color:#E85D25}
.biat-mosaic-wrap{position:relative}
.biat-mosaic{display:grid;grid-template-columns:minmax(0,1.05fr) minmax(0,1fr);gap:18px;align-items:start}
.biat-mosaic-col{display:flex;flex-direction:column;gap:18px;min-width:0}
.biat-mosaic-col.is-offset{margin-top:90px}
.biat-h-lg{height:540px}
.biat-h-sm{height:262px}
.biat-chip-float{position:absolute;left:-26px;bottom:44px;z-index:5;display:flex;align-items:center;gap:12px;padding:15px 20px;border-radius:18px;background:#0A1F44;color:#fff;font-size:.9rem;font-weight:600;box-shadow:0 26px 44px -18px rgba(10,31,68,.65);animation:biatFloat 8s ease-in-out infinite}
.biat-chip-float .biat-chip-icon{color:#FF8A5B}

/* ---------- ACADEMY ---------- */
.biat-academy{padding-bottom:clamp(5.5rem,10vw,8rem)}
.biat-academy-bg{position:absolute;inset:0;z-index:0}
.biat-academy-bg img{width:100%;height:100%;object-fit:cover;opacity:.42;filter:saturate(.75)}
.biat-academy-shade{position:absolute;inset:0;z-index:1;background:linear-gradient(90deg,#0A1F44 6%,rgba(10,31,68,.86) 50%,rgba(10,31,68,.6) 100%)}
.biat-academy-grid{display:grid;grid-template-columns:minmax(0,1.1fr) minmax(0,.9fr);gap:clamp(3rem,6vw,5rem);align-items:center}
.biat-academy-title{margin-top:0;font-size:clamp(2.3rem,5.2vw,4.5rem);font-weight:800;line-height:1.02;letter-spacing:-.045em;color:#fff}
.biat-academy .biat-body{margin-top:1.4rem}
.biat-academy .biat-small{margin-top:1rem}
.biat-stack{position:relative;height:500px;perspective:1200px}
.biat-stack-card{position:absolute;left:0;right:0;display:flex;gap:18px;align-items:flex-start;padding:24px 26px;color:#fff;transition:transform .7s cubic-bezier(.2,.7,.2,1)}
.biat-stack-card h3{font-size:1.12rem;font-weight:700;color:#fff;letter-spacing:-.01em}
.biat-stack-card p{margin-top:6px;font-size:.92rem;line-height:1.6;color:rgba(255,255,255,.78)}
.biat-stack-card.s1{top:0;transform:rotateY(-8deg) translateZ(30px)}
.biat-stack-card.s2{top:170px;left:44px;transform:rotateY(-4deg)}
.biat-stack-card.s3{top:340px;left:0;right:50px;transform:rotateY(-10deg) translateZ(-30px)}
.biat-stack-card:hover{transform:rotateY(0deg) translateZ(60px)}

/* ---------- PLATEFORME ---------- */
.biat-features{display:grid;grid-template-columns:minmax(0,1.05fr) minmax(0,1fr);gap:20px;align-items:stretch}
.biat-fmw{height:100%}
.biat-feature-main{position:relative;height:100%;min-height:440px;border-radius:28px;padding:clamp(2rem,4vw,3.2rem);background:linear-gradient(160deg,#1B3A6B 0%,#0A1F44 75%);color:#fff;overflow:hidden;display:flex;flex-direction:column;justify-content:space-between;gap:2rem}
.biat-feature-main h3{font-family:'Plus Jakarta Sans',sans-serif;font-size:clamp(1.9rem,3.4vw,2.7rem);font-weight:800;letter-spacing:-.03em;line-height:1.08;color:#fff}
.biat-feature-main p{margin-top:14px;max-width:420px;line-height:1.7;color:rgba(255,255,255,.8)}
.biat-feature-main .biat-icon{position:relative;z-index:2}
.biat-feature-list{display:flex;flex-direction:column;gap:16px}
.biat-feature-list > *{flex:1}
.biat-feature-row{height:100%;display:flex;gap:18px;align-items:flex-start;padding:26px 28px;border-radius:20px;background:#F4F6FA;border:1px solid rgba(10,31,68,.07);transition:transform .45s cubic-bezier(.2,.7,.2,1),box-shadow .45s,background-color .4s}
.biat-feature-row:hover{transform:translateX(6px);background:#fff;box-shadow:0 22px 44px -26px rgba(10,31,68,.4)}
.biat-feature-row h3{font-size:1.1rem;font-weight:700;color:#0A1F44}
.biat-feature-row p{margin-top:6px;font-size:.93rem;line-height:1.6;color:#5A6779}
.biat-formats{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:20px;align-items:start;margin-top:2rem}
.biat-mid{margin-top:56px}
.biat-format{height:100%;display:flex;flex-direction:column;padding:2.2rem 2rem 2rem;border-radius:24px;background:#fff;border:1px solid #DCE3EC;transition:transform .5s cubic-bezier(.2,.7,.2,1),box-shadow .5s,border-color .4s}
.biat-format:hover{transform:translateY(-8px);border-color:rgba(232,93,37,.4);box-shadow:0 34px 60px -32px rgba(10,31,68,.4)}
.biat-format-tag{margin-top:1.4rem;font-size:.7rem;font-weight:700;letter-spacing:.16em;text-transform:uppercase;color:#C94A18}
.biat-format h4{font-size:1.2rem;font-weight:700;letter-spacing:-.01em;color:#0A1F44;margin:.5rem 0 .6rem}
.biat-format p{font-size:.94rem;line-height:1.65;color:#5A6779}
.biat-format ul{margin-top:auto;padding-top:1.4rem}
.biat-format li{display:flex;align-items:center;gap:10px;padding:6px 0;font-size:.9rem;color:#2A3441}
.biat-check{color:#E85D25;flex-shrink:0}

/* ---------- APPROCHE & DOMAINES ---------- */
.biat-steps{position:relative;display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:24px;margin-top:3rem}
.biat-steps-line{position:absolute;top:27px;left:27px;right:27px;height:2px;background:#DCE3EC;border-radius:2px;overflow:hidden}
.biat-steps-fill{height:100%;width:0;background:linear-gradient(90deg,#E85D25,#1B3A6B);transition:width 1.8s cubic-bezier(.2,.7,.2,1) .2s}
.biat-steps-fill.is-in{width:100%}
.biat-step{position:relative}
.biat-step-dot{position:relative;z-index:1;display:inline-flex;align-items:center;justify-content:center;width:54px;height:54px;border-radius:50%;background:#fff;border:2px solid #1B3A6B;color:#0A1F44;font-family:'Plus Jakarta Sans',sans-serif;font-weight:800;font-size:.95rem;box-shadow:0 0 0 8px #F4F6FA}
.biat-step h3{margin-top:1.3rem;font-size:1.1rem;font-weight:700;color:#0A1F44}
.biat-step p{margin-top:.5rem;max-width:280px;font-size:.93rem;line-height:1.6;color:#5A6779}
.biat-domains{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);column-gap:4.5rem;margin-top:2.5rem;border-bottom:1px solid #DCE3EC}
.biat-domain{display:grid;grid-template-columns:44px minmax(0,1fr);gap:18px;padding:24px 0;border-top:1px solid #DCE3EC;transition:transform .4s cubic-bezier(.2,.7,.2,1)}
.biat-domain:hover{transform:translateX(6px)}
.biat-domain h4{font-size:1.05rem;font-weight:700;color:#0A1F44}
.biat-domain p{margin-top:4px;font-size:.92rem;line-height:1.6;color:#5A6779}

/* ---------- INDICATEURS ---------- */
.biat-ind{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:20px;margin-top:0}
.biat-ind-card{height:100%;display:flex;flex-direction:column;gap:14px;padding:2.2rem 2rem;border-radius:24px;background:#fff;border:1px solid #DCE3EC;box-shadow:0 40px 70px -44px rgba(10,31,68,.45);transition:transform .5s cubic-bezier(.2,.7,.2,1),box-shadow .5s}
.biat-ind-card:hover{transform:translateY(-6px);box-shadow:0 50px 80px -44px rgba(10,31,68,.5)}
.biat-ind-kicker{font-size:.72rem;font-weight:700;letter-spacing:.16em;text-transform:uppercase;color:#C94A18}
.biat-ind-num{font-family:'Plus Jakarta Sans',sans-serif;font-weight:800;font-size:clamp(2.6rem,4.4vw,3.6rem);letter-spacing:-.04em;line-height:1;color:#0A1F44;font-variant-numeric:tabular-nums;white-space:nowrap}
.biat-ind-label{font-size:.96rem;line-height:1.55;color:#2A3441;min-height:3em}
.biat-ind-foot{font-size:.84rem;line-height:1.5;color:#5A6779;margin-top:auto}
.biat-bar{height:14px;border-radius:999px;background:#E8EEF7;overflow:hidden;margin-top:6px}
.biat-bar-fill{height:100%;width:0;border-radius:999px;background:linear-gradient(90deg,#1B3A6B,#E85D25);transition:width 1.8s cubic-bezier(.2,.7,.2,1) .3s}
.biat-bar-fill.is-in{width:var(--w)}
.biat-gauge{display:flex;align-items:center;gap:18px;flex-wrap:wrap;margin-top:4px}
.biat-gauge .biat-ind-foot{margin-top:0;max-width:150px}
.biat-segs{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin-top:6px}
.biat-seg{height:64px;border-radius:14px;background:#E8EEF7;position:relative;overflow:hidden}
.biat-seg::after{content:'';position:absolute;inset:0;background:linear-gradient(135deg,#E85D25,#FF8A5B);transform:scaleX(0);transform-origin:left center;transition:transform .8s cubic-bezier(.2,.7,.2,1) var(--sd,0s)}
.biat-seg.is-in::after{transform:scaleX(1)}

/* ---------- VALEURS ---------- */
.biat-values{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.25fr);grid-template-rows:auto auto;gap:20px;margin-top:0}
.biat-value-a{grid-row:span 2}
.biat-value-a > .biat-value{height:100%}
.biat-value{position:relative;height:100%;min-height:270px;padding:clamp(2rem,4vw,3rem);border-radius:28px;overflow:hidden;display:flex;flex-direction:column;justify-content:flex-end;transition:transform .5s cubic-bezier(.2,.7,.2,1),box-shadow .5s}
.biat-value:hover{transform:translateY(-6px);box-shadow:0 40px 70px -40px rgba(10,31,68,.5)}
.biat-value h3{font-family:'Plus Jakarta Sans',sans-serif;font-size:clamp(1.7rem,2.8vw,2.3rem);font-weight:800;letter-spacing:-.03em;margin-top:1.4rem;line-height:1.1}
.biat-value p{margin-top:.8rem;max-width:460px;font-size:.98rem;line-height:1.7}
.biat-value-icon{width:58px;height:58px;border-radius:18px;display:inline-flex;align-items:center;justify-content:center;background:rgba(232,93,37,.12);color:#E85D25;position:relative;z-index:2}
.biat-value-icon-light{background:rgba(255,255,255,.1);color:#FF8A5B;border:1px solid rgba(255,255,255,.18)}
.biat-value-navy{background:linear-gradient(160deg,#1B3A6B 0%,#0A1F44 80%);color:#fff;min-height:540px}
.biat-value-navy p{color:rgba(255,255,255,.8)}
.biat-value-sun{background:#fff;border:1px solid #DCE3EC;color:#0A1F44}
.biat-value-sun p{color:#5A6779}
.biat-value-blue{background:#E8EEF7;color:#0A1F44}
.biat-value-blue p{color:#3E4C63}
.biat-value-blue .biat-value-icon-light{background:#1B3A6B;color:#fff;border:none}
.biat-deco{position:absolute;pointer-events:none;z-index:1}
.biat-deco-rings{top:-60px;right:-90px;width:440px;height:440px}
.biat-core{transform-origin:200px 200px;animation:biatPulse 5s ease-in-out infinite}
.biat-deco-sun{top:24px;right:-30px;width:300px;height:180px}
.biat-deco-union{top:-10px;right:-40px;width:320px;height:220px}

/* ---------- TRANSFORMATION ---------- */
.biat-transf{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:clamp(3rem,6vw,6rem);align-items:center;margin-top:1rem}
.biat-transf-visual{position:relative;padding-bottom:70px}
.biat-h-xl{height:520px}
.biat-transf-small{position:absolute;right:-16px;bottom:0;z-index:4;width:50%;height:230px;padding:7px;border-radius:26px;background:#fff;box-shadow:0 30px 60px -24px rgba(10,31,68,.5)}
.biat-h-sm2{height:100%;border-radius:20px}
.biat-tlist li{display:grid;grid-template-columns:auto minmax(0,1fr);gap:18px;padding:22px 0;border-top:1px solid #DCE3EC}
.biat-tlist li:last-child{border-bottom:1px solid #DCE3EC}
.biat-tlist h3{display:flex;align-items:center;gap:10px;flex-wrap:wrap;font-size:1.15rem;font-weight:700;color:#0A1F44}
.biat-tlist .biat-num{font-size:.78rem;font-weight:800;letter-spacing:.08em;color:#C94A18}
.biat-tlist p{margin-top:6px;font-size:.95rem;line-height:1.6;color:#5A6779}

/* ---------- SIGNATURE FINALE ---------- */
.biat-final{padding:clamp(6rem,11vw,9rem) 0 clamp(8rem,13vw,11rem);text-align:center;background:radial-gradient(70% 60% at 50% 0%,#1B3A6B 0%,#0A1F44 60%)}
.biat-final-glow{position:absolute;left:50%;top:-180px;width:720px;height:720px;margin-left:-360px;border-radius:50%;background:radial-gradient(circle,rgba(232,93,37,.25),transparent 62%);pointer-events:none}
.biat-final .biat-ring{top:45%}
.biat-final-inner{display:flex;flex-direction:column;align-items:center}
.biat-final-inner .biat-eyebrow{margin-bottom:1.25rem}
.biat-final-title{max-width:920px;font-family:'Plus Jakarta Sans',sans-serif;font-size:clamp(2.4rem,5.4vw,4.8rem);font-weight:800;line-height:1.02;letter-spacing:-.045em;color:#fff}
.biat-final-sub{max-width:600px;margin-top:1.6rem;font-size:clamp(1rem,1.3vw,1.14rem)}
.biat-signature-big{margin-top:2.2rem;font-family:'Plus Jakarta Sans',sans-serif;font-weight:800;font-size:clamp(1.4rem,2.9vw,2.1rem);letter-spacing:-.02em;color:#FF8A5B}
.biat-final .biat-cta-row{margin-top:2.6rem}
.biat-contact-line{margin-top:2rem;font-size:.96rem;color:rgba(255,255,255,.78)}
.biat-final-fade{position:absolute;left:0;right:0;bottom:0;height:140px;z-index:1;background:linear-gradient(180deg,rgba(6,21,48,0) 0%,#061530 100%);pointer-events:none}

/* ---------- RESPONSIVE ---------- */
@media (max-width: 1080px){
  .biat-academy-grid{grid-template-columns:1fr}
  .biat-stack{height:460px}
  .biat-stack-card.s2{top:160px}
  .biat-stack-card.s3{top:320px}
}
@media (max-width: 900px){
  .biat-hero{min-height:auto;padding-top:7.5rem;padding-bottom:4rem}
  .biat-hero-inner{grid-template-columns:1fr}
  .biat-hero-stage{max-width:460px;aspect-ratio:1/1;margin:0 auto}
  .biat-scroll{position:relative;left:auto;bottom:auto;transform:none;margin:3rem auto 0}
  .biat-inst-grid{grid-template-columns:1fr}
  .biat-inst-visual{padding-top:40px}
  .biat-inst-photo{height:420px}
  .biat-head-row{align-items:flex-start}
  .biat-c7,.biat-c5{grid-column:span 12}
  .biat-c4{grid-column:span 6}
  .biat-cap-grid{grid-template-columns:1fr}
  .biat-mosaic-col.is-offset{margin-top:0}
  .biat-h-lg{height:420px}
  .biat-h-sm{height:230px}
  .biat-chip-float{left:12px;bottom:-22px}
  .biat-features{grid-template-columns:1fr}
  .biat-feature-main{min-height:340px}
  .biat-formats{grid-template-columns:1fr}
  .biat-mid{margin-top:0}
  .biat-steps{grid-template-columns:1fr 1fr;row-gap:2.6rem}
  .biat-steps-line{display:none}
  .biat-domains{grid-template-columns:1fr}
  .biat-ind{grid-template-columns:1fr}
  .biat-values{grid-template-columns:1fr}
  .biat-value-a{grid-row:auto}
  .biat-value-navy{min-height:420px}
  .biat-transf{grid-template-columns:1fr}
  .biat-h-xl{height:440px}
  .biat-transf-small{height:190px}
  .biat-stack{height:auto;display:flex;flex-direction:column;gap:14px;perspective:none}
  .biat-stack-card{position:relative;top:auto!important;left:auto!important;right:auto!important;transform:none!important}
  .biat-stack-card:hover{transform:none!important}
}
@media (max-width: 640px){
  .biat-section{padding:4.5rem 0}
  .biat-head{margin-bottom:2.5rem}
  .biat-wrap{padding:0 20px}
  .biat-c4{grid-column:span 12}
  .biat-stat{padding:1.6rem 1.5rem}
  .biat-cta-row .biat-btn{width:100%}
  .biat-tl-item{grid-template-columns:96px minmax(0,1fr);gap:14px}
  .biat-tl-year{font-size:1.05rem}
  .biat-hero-stage{aspect-ratio:4/4.4}
  .biat-par-float{width:70%;left:-2%}
  .biat-par-chip{right:-2%;top:4%}
  .biat-chip-glass{font-size:.78rem;padding:10px 14px}
  .biat-cube-wrap{width:84px;height:84px}
  .biat-cube span:nth-child(1){transform:translateZ(42px)}
  .biat-cube span:nth-child(2){transform:rotateY(180deg) translateZ(42px)}
  .biat-cube span:nth-child(3){transform:rotateY(90deg) translateZ(42px)}
  .biat-cube span:nth-child(4){transform:rotateY(-90deg) translateZ(42px)}
  .biat-cube span:nth-child(5){transform:rotateX(90deg) translateZ(42px)}
  .biat-cube span:nth-child(6){transform:rotateX(-90deg) translateZ(42px)}
  .biat-year-mark{font-size:4.6rem}
  .biat-inst-photo{height:340px}
  .biat-h-lg{height:360px}
  .biat-h-sm{height:200px}
  .biat-h-xl{height:360px}
  .biat-transf-small{width:56%;height:160px;right:-6px}
  .biat-steps{grid-template-columns:1fr}
  .biat-domains{column-gap:0}
  .biat-stack-card{padding:20px}
  .biat-feature-row{padding:22px}
  .biat-format{padding:1.8rem 1.5rem}
  .biat-ind-card{padding:1.8rem 1.5rem}
  .biat-ring{width:140%}
  .biat-chip-float{font-size:.82rem;padding:12px 15px}
}

/* ---------- MOUVEMENT RÉDUIT ---------- */
@media (prefers-reduced-motion: reduce){
  .biat-root *,.biat-root *::before,.biat-root *::after{animation:none!important;transition:none!important;scroll-behavior:auto!important}
  .biat-reveal{opacity:1;transform:none}
  .biat-hero-stage{perspective:none}
  .biat-par-photo,.biat-par-float,.biat-par-chip,.biat-par-cube{transform:none!important}
  .biat-tilt{transform:none!important}
}
`

const Styles = () => <style>{CSS}</style>

/* ============================================================
   COMPOSANT PAGE D'ACCUEIL
   ============================================================ */
const Home = () => {
  const [showIntro, setShowIntro] = useState(() => !isReduced() && !hasSeenIntro())

  const finishIntro = useCallback(() => {
    setShowIntro(false)
    try {
      sessionStorage.setItem('biat-intro-seen', '1')
    } catch {
      /* stockage indisponible : l'intro reste simplement non mémorisée */
    }
  }, [])

  return (
    <div className="biat-root">
      <Styles />
      {showIntro && <Intro onDone={finishIntro} />}
      <Hero />
      <Institution />
      <Chiffres />
      <CapitalHumain />
      <Academy />
      <Plateforme />
      <Approche />
      <Indicateurs />
      <Valeurs />
      <Transformation />
      <Signature />
    </div>
  )
}

export default Home
