import React, { useState, useEffect, useCallback } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../AuthContext.jsx'
import {
  Sparkles, ArrowRight, ShieldCheck, BrainCircuit, Users, Target,
  Clock3, FileText, Wand2, Download, RefreshCw, CheckCircle2,
  AlertCircle, Loader2, Plus, Trash2, ChevronRight, Calendar,
  UserCheck, Receipt, CreditCard, BarChart3, Eye, X, Save
} from 'lucide-react'
import { API_ROOT } from '../config/api.js';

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
  success: '#10B981',
  danger: '#C0392B',
  border: '#DCE3EC',
}

const API = `${API_ROOT}/api/generation`

/* ============================================================
   HELPERS
   ============================================================ */
const getToken = () => localStorage.getItem('token') || ''

const apiCall = async (path, options = {}) => {
  const res = await fetch(`${API}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${getToken()}`,
      ...(options.headers || {}),
    },
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) {
    throw new Error(data.message || `Erreur HTTP ${res.status}`)
  }
  return data
}

const formatDate = (iso) => {
  if (!iso) return '—'
  try {
    return new Date(iso).toLocaleDateString('fr-FR', {
      day: '2-digit', month: 'short', year: 'numeric',
    })
  } catch {
    return iso
  }
}

/* ============================================================
   COMPOSANTS UI
   ============================================================ */
const Alert = ({ kind = 'info', children, onClose }) => {
  const colors = {
    info: { bg: C.blueLight, fg: C.blue, icon: AlertCircle },
    success: { bg: '#ECFDF5', fg: C.success, icon: CheckCircle2 },
    danger: { bg: '#FEF2F2', fg: C.danger, icon: AlertCircle },
  }
  const c = colors[kind] || colors.info
  const Icon = c.icon
  return (
    <div style={{
      display: 'flex', alignItems: 'flex-start', gap: 10,
      padding: '12px 14px', background: c.bg, color: c.fg,
      border: `1px solid ${c.fg}30`, borderRadius: 10,
      fontSize: '0.9rem', marginBottom: 16,
    }}>
      <Icon size={18} style={{ flexShrink: 0, marginTop: 1 }} />
      <div style={{ flex: 1 }}>{children}</div>
      {onClose && (
        <button onClick={onClose} style={{
          background: 'transparent', border: 'none', color: c.fg, cursor: 'pointer',
        }}><X size={16} /></button>
      )}
    </div>
  )
}

const Card = ({ children, style }) => (
  <div style={{
    background: C.white, border: `1px solid ${C.border}`,
    borderRadius: 14, padding: '1.5rem', ...style,
  }}>{children}</div>
)

const Button = ({ children, kind = 'primary', onClick, disabled, icon: Icon, ...rest }) => {
  const kinds = {
    primary: { bg: C.orange, fg: C.white, hover: C.orangeDark },
    secondary: { bg: 'transparent', fg: C.blue, hover: C.blueLight, border: `1.5px solid ${C.blue}` },
    ghost: { bg: 'transparent', fg: C.muted, hover: C.gray100, border: `1.5px solid ${C.border}` },
    danger: { bg: 'transparent', fg: C.danger, hover: '#FEF2F2', border: `1.5px solid ${C.danger}40` },
  }
  const k = kinds[kind]
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      style={{
        display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 8,
        padding: '11px 20px', borderRadius: 9,
        background: k.bg, color: k.fg, border: k.border || 'none',
        fontSize: '0.9rem', fontWeight: 600, cursor: disabled ? 'not-allowed' : 'pointer',
        opacity: disabled ? 0.6 : 1, transition: 'all .2s ease', whiteSpace: 'nowrap',
        ...rest.style,
      }}
      onMouseEnter={(e) => { if (!disabled) e.currentTarget.style.background = k.hover }}
      onMouseLeave={(e) => { if (!disabled) e.currentTarget.style.background = k.bg }}
      {...rest}
    >
      {Icon && <Icon size={16} />}
      {children}
    </button>
  )
}

const Field = ({ label, children, required }) => (
  <div style={{ marginBottom: 16 }}>
    <label style={{
      display: 'block', fontSize: '0.85rem', fontWeight: 600,
      color: C.navy, marginBottom: 6,
    }}>
      {label} {required && <span style={{ color: C.orange }}>*</span>}
    </label>
    {children}
  </div>
)

const inputStyle = {
  width: '100%', padding: '11px 14px',
  border: `1.5px solid ${C.border}`, borderRadius: 8,
  fontSize: '0.92rem', color: C.text, background: C.white,
  outline: 'none', transition: 'border-color .2s ease',
}

/* ============================================================
   ÉTAPE 1 — FORMULAIRE DE CRÉATION
   ============================================================ */
const CreationForm = ({ themes, onCreated, loading, setLoading, error, setError }) => {
  const [form, setForm] = useState({
    themeId: '',
    societe: '',
    nbParticipants: 12,
    nbJours: 3,
    niveau: 'intermediaire',
    lieu: '',
    contexte: '',
  })

  useEffect(() => {
    if (themes.length > 0 && !form.themeId) {
      setForm((f) => ({ ...f, themeId: themes[0].id }))
    }
  }, [themes, form.themeId])

  const update = (k, v) => setForm((f) => ({ ...f, [k]: v }))

  const submit = async (e) => {
    e.preventDefault()
    setError(null)
    if (!form.themeId || !form.societe) {
      setError('Veuillez sélectionner un thème et renseigner la société.')
      return
    }
    setLoading(true)
    try {
      const payload = {
        themeId: form.themeId,
        societe: form.societe,
        nbParticipants: parseInt(form.nbParticipants) || 12,
        nbJours: parseInt(form.nbJours) || 3,
        niveau: form.niveau,
        lieu: form.lieu,
        contexte: form.contexte,
      }
      const data = await apiCall('/requests', {
        method: 'POST',
        body: JSON.stringify(payload),
      })
      onCreated(data.request)
    } catch (err) {
      setError(err.message || 'Erreur lors de la création')
    } finally {
      setLoading(false)
    }
  }

  const selectedTheme = themes.find((t) => t.id === form.themeId)

  return (
    <form onSubmit={submit} style={{ display: 'grid', gap: 20 }}>
      {error && <Alert kind="danger" onClose={() => setError(null)}>{error}</Alert>}

      <Card>
        <h3 style={{ fontSize: '1.05rem', fontWeight: 700, color: C.navy, marginBottom: 4 }}>
          1. Thème et contexte
        </h3>
        <p style={{ fontSize: '0.85rem', color: C.muted, marginBottom: 18 }}>
          Sélectionnez le thème principal et le contexte de la formation.
        </p>

        <Field label="Thème de formation" required>
          <select
            value={form.themeId}
            onChange={(e) => update('themeId', e.target.value)}
            style={inputStyle}
            required
          >
            <option value="">— Choisir un thème —</option>
            {themes.map((t) => (
              <option key={t.id} value={t.id}>{t.titre}</option>
            ))}
          </select>
        </Field>

        {selectedTheme && (
          <div style={{
            padding: '12px 14px', background: C.gray50, borderRadius: 10,
            fontSize: '0.85rem', color: C.muted, marginBottom: 16,
          }}>
            <strong style={{ color: C.navy }}>Objectifs du thème :</strong>
            <ul style={{ margin: '6px 0 0 18px', padding: 0 }}>
              {selectedTheme.objectifs?.slice(0, 3).map((o, i) => (
                <li key={i} style={{ marginBottom: 3 }}>{o}</li>
              ))}
            </ul>
          </div>
        )}

        <Field label="Société / entreprise" required>
          <input
            type="text"
            value={form.societe}
            onChange={(e) => update('societe', e.target.value)}
            placeholder="Ex : BIAT — Direction Régionale Tunis"
            style={inputStyle}
            required
          />
        </Field>

        <Field label="Contexte (optionnel)">
          <textarea
            value={form.contexte}
            onChange={(e) => update('contexte', e.target.value)}
            placeholder="Décrivez brièvement le besoin de formation…"
            rows={3}
            style={{ ...inputStyle, resize: 'vertical', fontFamily: 'inherit' }}
          />
        </Field>
      </Card>

      <Card>
        <h3 style={{ fontSize: '1.05rem', fontWeight: 700, color: C.navy, marginBottom: 4 }}>
          2. Paramètres de la session
        </h3>
        <p style={{ fontSize: '0.85rem', color: C.muted, marginBottom: 18 }}>
          Précisez le format, la durée et le niveau de la formation.
        </p>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 14 }}>
          <Field label="Nombre de participants" required>
            <input
              type="number" min="1" max="200"
              value={form.nbParticipants}
              onChange={(e) => update('nbParticipants', e.target.value)}
              style={inputStyle}
            />
          </Field>
          <Field label="Nombre de jours" required>
            <input
              type="number" min="1" max="10"
              value={form.nbJours}
              onChange={(e) => update('nbJours', e.target.value)}
              style={inputStyle}
            />
          </Field>
          <Field label="Niveau">
            <select value={form.niveau} onChange={(e) => update('niveau', e.target.value)} style={inputStyle}>
              <option value="debutant">Débutant</option>
              <option value="intermediaire">Intermédiaire</option>
              <option value="avance">Avancé</option>
            </select>
          </Field>
          <Field label="Lieu">
            <input
              type="text"
              value={form.lieu}
              onChange={(e) => update('lieu', e.target.value)}
              placeholder="Ex : Tunis, Centre BIAT"
              style={inputStyle}
            />
          </Field>
        </div>
      </Card>

      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
        <Button
          type="submit"
          kind="primary"
          icon={loading ? Loader2 : Wand2}
          disabled={loading}
        >
          {loading ? 'Génération en cours…' : 'Générer le programme'}
        </Button>
      </div>
    </form>
  )
}

/* ============================================================
   ÉTAPE 2 — AFFICHAGE D'UN PROGRAMME
   ============================================================ */
const ProgrammeView = ({ request, onDelete, onBack }) => {
  const [downloading, setDownloading] = useState(null)
  const [error, setError] = useState(null)

  const modules = request.modules || {}
  const programme = modules.programme
  const formateur = modules.formateur
  const agenda = modules.agenda
  const devis = modules.devis
  const facture = modules.facture
  const evaluation = modules.evaluation
  const kpi = modules.kpi

  const downloadPdf = async (key) => {
    setError(null)
    setDownloading(key)
    try {
      const res = await fetch(`${API}/requests/${request.id}/modules/${key}/download`, {
        headers: { Authorization: `Bearer ${getToken()}` },
      })
      if (!res.ok) throw new Error(`Téléchargement impossible (${res.status})`)
      const blob = await res.blob()
      const url = window.URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `${key}-${request.id}.pdf`
      document.body.appendChild(a)
      a.click()
      a.remove()
      window.URL.revokeObjectURL(url)
    } catch (err) {
      setError(err.message || 'Erreur de téléchargement')
    } finally {
      setDownloading(null)
    }
  }

  return (
    <div style={{ display: 'grid', gap: 20 }}>
      {error && <Alert kind="danger" onClose={() => setError(null)}>{error}</Alert>}

      <Card style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <div style={{ fontSize: '0.75rem', fontWeight: 700, letterSpacing: '0.12em', textTransform: 'uppercase', color: C.orange, marginBottom: 4 }}>
            Programme généré · #{request.id}
          </div>
          <h2 style={{ fontSize: '1.3rem', fontWeight: 800, color: C.navy, margin: 0 }}>
            {programme?.titre || request.societe}
          </h2>
          <p style={{ fontSize: '0.88rem', color: C.muted, marginTop: 4 }}>
            {request.societe} · {request.nbParticipants} participants · {request.nbJours} jour(s)
          </p>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <Button kind="ghost" icon={ArrowRight} onClick={onBack}>Retour</Button>
          <Button kind="danger" icon={Trash2} onClick={onDelete}>Supprimer</Button>
        </div>
      </Card>

      {programme && (
        <Card>
          <SectionHeader icon={FileText} title="Programme détaillé" onDownload={() => downloadPdf('programme')} downloading={downloading === 'programme'} />
          <div style={{ display: 'grid', gap: 14 }}>
            <InfoGrid items={[
              ['Thème', programme.theme],
              ['Niveau', programme.niveau],
              ['Durée', `${programme.nbJours} jour(s)`],
              ['Participants', programme.nbParticipants],
            ]} />
            <div>
              <h4 style={{ fontSize: '0.9rem', fontWeight: 700, color: C.navy, marginBottom: 8 }}>Objectifs</h4>
              <ul style={{ margin: 0, paddingLeft: 18, fontSize: '0.9rem', color: C.text, lineHeight: 1.7 }}>
                {programme.objectifs?.map((o, i) => <li key={i}>{o}</li>)}
              </ul>
            </div>
            <div>
              <h4 style={{ fontSize: '0.9rem', fontWeight: 700, color: C.navy, marginBottom: 8 }}>Modules</h4>
              <div style={{ display: 'grid', gap: 10 }}>
                {programme.modules?.map((m, i) => (
                  <div key={i} style={{
                    padding: '12px 14px', background: C.gray50, borderRadius: 10,
                    borderLeft: `3px solid ${C.orange}`,
                  }}>
                    <div style={{ fontWeight: 700, color: C.navy, fontSize: '0.92rem', marginBottom: 4 }}>
                      {m.titre}
                    </div>
                    <div style={{ fontSize: '0.85rem', color: C.muted }}>
                      {m.duree} · {m.methodes?.join(' · ')}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </Card>
      )}

      {formateur && (
        <Card>
          <SectionHeader icon={UserCheck} title="Formateur recommandé" onDownload={() => downloadPdf('formateur')} downloading={downloading === 'formateur'} />
          <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
            <div style={{
              width: 64, height: 64, borderRadius: '50%',
              background: `linear-gradient(135deg, ${C.blue}, ${C.navy})`,
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              color: C.white, fontSize: '1.4rem', fontWeight: 800,
            }}>
              {formateur.nom?.split(' ').map((p) => p[0]).slice(0, 2).join('')}
            </div>
            <div>
              <div style={{ fontWeight: 700, color: C.navy, fontSize: '1rem' }}>{formateur.nom}</div>
              <div style={{ fontSize: '0.88rem', color: C.muted }}>{formateur.specialite} · {formateur.experienceAnnees} ans d'expérience</div>
            </div>
          </div>
        </Card>
      )}

      {agenda && (
        <Card>
          <SectionHeader icon={Calendar} title="Agenda des séances" onDownload={() => downloadPdf('agenda')} downloading={downloading === 'agenda'} />
          <div style={{ display: 'grid', gap: 8 }}>
            {agenda.seances?.map((s, i) => (
              <div key={i} style={{
                display: 'grid', gridTemplateColumns: 'auto 1fr auto',
                alignItems: 'center', gap: 14,
                padding: '10px 14px', background: C.gray50, borderRadius: 10,
              }}>
                <div style={{
                  width: 32, height: 32, borderRadius: 8, background: C.blueLight,
                  color: C.blue, display: 'flex', alignItems: 'center', justifyContent: 'center',
                  fontSize: '0.85rem', fontWeight: 700,
                }}>J{s.jour}</div>
                <div>
                  <div style={{ fontSize: '0.9rem', fontWeight: 600, color: C.navy }}>{formatDate(s.date)}</div>
                  <div style={{ fontSize: '0.82rem', color: C.muted }}>{s.heureDebut} – {s.heureFin} · {s.lieu}</div>
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}

      {devis && (
        <Card>
          <SectionHeader icon={Receipt} title="Devis" onDownload={() => downloadPdf('devis')} downloading={downloading === 'devis'} />
          <InfoGrid items={[
            ['Référence', devis.reference],
            ['Destinataire', devis.destinataire],
            ['Total HT', `${devis.totalHT?.toLocaleString('fr-FR')} TND`],
            ['TVA (19%)', `${devis.tva?.toLocaleString('fr-FR')} TND`],
            ['Total TTC', `${devis.totalTTC?.toLocaleString('fr-FR')} TND`],
          ]} />
        </Card>
      )}

      {facture && (
        <Card>
          <SectionHeader icon={CreditCard} title="Facture" onDownload={() => downloadPdf('facture')} downloading={downloading === 'facture'} />
          <InfoGrid items={[
            ['Numéro', facture.numero],
            ['Montant TTC', `${facture.totalTTC?.toLocaleString('fr-FR')} TND`],
            ['Échéance', formatDate(facture.echeance)],
          ]} />
        </Card>
      )}

      {evaluation && (
        <Card>
          <SectionHeader icon={CheckCircle2} title="Plan d'évaluation" onDownload={() => downloadPdf('evaluation')} downloading={downloading === 'evaluation'} />
          <ul style={{ margin: 0, paddingLeft: 18, fontSize: '0.9rem', color: C.text, lineHeight: 1.8 }}>
            {evaluation.items?.map((it, i) => <li key={i}>{it}</li>)}
          </ul>
        </Card>
      )}

      {kpi && (
        <Card>
          <SectionHeader icon={BarChart3} title="KPIs de suivi" onDownload={() => downloadPdf('kpi')} downloading={downloading === 'kpi'} />
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 12 }}>
            {kpi.indicateurs?.map((k, i) => (
              <div key={i} style={{
                padding: 14, background: C.gray50, borderRadius: 10,
                borderTop: `3px solid ${C.orange}`,
              }}>
                <div style={{ fontSize: '0.78rem', color: C.muted, marginBottom: 4 }}>{k.label}</div>
                <div style={{ fontSize: '1.2rem', fontWeight: 800, color: C.navy }}>{k.cible}</div>
              </div>
            ))}
          </div>
        </Card>
      )}
    </div>
  )
}

const SectionHeader = ({ icon: Icon, title, onDownload, downloading }) => (
  <div style={{
    display: 'flex', alignItems: 'center', justifyContent: 'space-between',
    marginBottom: 16, paddingBottom: 12, borderBottom: `1px solid ${C.border}`,
  }}>
    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
      <div style={{
        width: 34, height: 34, borderRadius: 9,
        background: C.blueLight, color: C.blue,
        display: 'flex', alignItems: 'center', justifyContent: 'center',
      }}>
        <Icon size={18} />
      </div>
      <h3 style={{ fontSize: '1rem', fontWeight: 700, color: C.navy, margin: 0 }}>{title}</h3>
    </div>
    {onDownload && (
      <Button kind="ghost" icon={downloading ? Loader2 : Download} onClick={onDownload} disabled={downloading}>
        {downloading ? 'PDF…' : 'PDF'}
      </Button>
    )}
  </div>
)

const InfoGrid = ({ items }) => (
  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 12 }}>
    {items.map(([label, value], i) => (
      <div key={i}>
        <div style={{ fontSize: '0.75rem', color: C.muted, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.06em' }}>
          {label}
        </div>
        <div style={{ fontSize: '0.95rem', color: C.navy, fontWeight: 600, marginTop: 2 }}>{value ?? '—'}</div>
      </div>
    ))}
  </div>
)

/* ============================================================
   PAGE PRINCIPALE
   ============================================================ */
const GenerationProgramme = () => {
  const { user, isAuthenticated } = useAuth()

  const [themes, setThemes] = useState([])
  const [requests, setRequests] = useState([])
  const [selected, setSelected] = useState(null)
  const [showForm, setShowForm] = useState(false)
  const [loading, setLoading] = useState(false)
  const [loadingList, setLoadingList] = useState(true)
  const [error, setError] = useState(null)

  const loadThemes = useCallback(async () => {
    try {
      const data = await apiCall('/themes')
      setThemes(data.themes || [])
    } catch (err) {
      setError(err.message)
    }
  }, [])

  const loadRequests = useCallback(async () => {
    if (!isAuthenticated) { setLoadingList(false); return }
    setLoadingList(true)
    try {
      const data = await apiCall('/requests')
      setRequests(data.requests || [])
    } catch (err) {
      setError(err.message)
    } finally {
      setLoadingList(false)
    }
  }, [isAuthenticated])

  useEffect(() => {
    loadThemes()
    loadRequests()
  }, [loadThemes, loadRequests])

  const onCreated = (request) => {
    setRequests((r) => [request, ...r])
    setSelected(request)
    setShowForm(false)
  }

  const onDelete = async () => {
    if (!selected) return
    if (!window.confirm(`Supprimer définitivement le programme #${selected.id} ?`)) return
    try {
      await apiCall(`/requests/${selected.id}`, { method: 'DELETE' })
      setRequests((r) => r.filter((x) => x.id !== selected.id))
      setSelected(null)
    } catch (err) {
      setError(err.message)
    }
  }

  return (
    <div style={{ background: C.gray50, minHeight: '100vh' }}>
      {/* HERO */}
      <section style={{
        background: `linear-gradient(135deg, ${C.navy} 0%, ${C.blue} 60%, ${C.blueMid} 100%)`,
        color: C.white, padding: '5rem 24px 4rem',
        position: 'relative', overflow: 'hidden',
      }}>
        <div style={{
          position: 'absolute', top: -160, right: -160, width: 480, height: 480,
          borderRadius: '50%', background: 'radial-gradient(circle, rgba(232,93,37,0.18) 0%, transparent 70%)',
          pointerEvents: 'none',
        }} />
        <div style={{ maxWidth: 1100, margin: '0 auto', position: 'relative', zIndex: 1 }}>
          <div style={{
            display: 'inline-flex', alignItems: 'center', gap: 8,
            padding: '6px 14px', borderRadius: 999,
            background: 'rgba(255,255,255,0.1)',
            border: '1px solid rgba(255,255,255,0.2)',
            fontSize: '0.75rem', fontWeight: 700,
            letterSpacing: '0.16em', textTransform: 'uppercase',
            color: '#F6C68A', marginBottom: '1.25rem',
          }}>
            <BrainCircuit size={14} /> Ingénierie pédagogique assistée
          </div>
          <h1 style={{
            fontSize: 'clamp(1.9rem, 4.5vw, 2.8rem)',
            fontWeight: 800, lineHeight: 1.15, letterSpacing: '-0.02em',
            marginBottom: '1rem', maxWidth: 700,
          }}>
            Concevez votre programme de formation <span style={{ color: '#F6C68A' }}>à partir de nos modèles.</span>
          </h1>
          <p style={{
            fontSize: '1.05rem', color: 'rgba(255,255,255,0.78)',
            maxWidth: 620, lineHeight: 1.7, marginBottom: '2rem',
          }}>
            Transformez vos besoins en programmes structurés, personnalisés et adaptés
            à vos objectifs professionnels.
          </p>
          {!selected && !showForm && (
            <Button kind="primary" icon={Wand2} onClick={() => setShowForm(true)} disabled={!isAuthenticated}>
              {isAuthenticated ? 'Démarrer la conception' : 'Connectez-vous pour générer'}
            </Button>
          )}
        </div>
      </section>

      <div style={{ maxWidth: 1100, margin: '0 auto', padding: '3rem 24px' }}>
        {error && <Alert kind="danger" onClose={() => setError(null)}>{error}</Alert>}

        {!isAuthenticated && (
          <Alert kind="info">
            Vous devez être connecté pour générer un programme.
            <Link to="/login" style={{ color: C.blue, fontWeight: 600, marginLeft: 6 }}>
              Se connecter →
            </Link>
          </Alert>
        )}

        {isAuthenticated && selected && (
          <ProgrammeView
            request={selected}
            onDelete={onDelete}
            onBack={() => setSelected(null)}
          />
        )}

        {isAuthenticated && !selected && showForm && (
          <>
            <div style={{ marginBottom: 20 }}>
              <Button kind="ghost" onClick={() => setShowForm(false)} icon={ArrowRight}>
                Retour à la liste
              </Button>
            </div>
            <CreationForm
              themes={themes}
              onCreated={onCreated}
              loading={loading}
              setLoading={setLoading}
              error={error}
              setError={setError}
            />
          </>
        )}

        {isAuthenticated && !selected && !showForm && (
          <>
            <div style={{
              display: 'flex', justifyContent: 'space-between',
              alignItems: 'center', marginBottom: 20, flexWrap: 'wrap', gap: 12,
            }}>
              <h2 style={{ fontSize: '1.3rem', fontWeight: 800, color: C.navy, margin: 0 }}>
                Mes programmes ({requests.length})
              </h2>
              <div style={{ display: 'flex', gap: 10 }}>
                <Button kind="ghost" icon={RefreshCw} onClick={loadRequests} disabled={loadingList}>
                  Rafraîchir
                </Button>
                <Button kind="primary" icon={Plus} onClick={() => setShowForm(true)}>
                  Nouveau programme
                </Button>
              </div>
            </div>

            {loadingList ? (
              <Card style={{ textAlign: 'center', padding: '3rem' }}>
                <Loader2 size={32} style={{ animation: 'spin 1s linear infinite', color: C.blue, margin: '0 auto 12px' }} />
                <p style={{ color: C.muted }}>Chargement…</p>
              </Card>
            ) : requests.length === 0 ? (
              <Card style={{ textAlign: 'center', padding: '3rem' }}>
                <Sparkles size={40} style={{ color: C.orange, margin: '0 auto 12px' }} />
                <h3 style={{ fontSize: '1.1rem', fontWeight: 700, color: C.navy, marginBottom: 6 }}>
                  Aucun programme pour l'instant
                </h3>
                <p style={{ color: C.muted, fontSize: '0.9rem', marginBottom: 20 }}>
                  Créez votre premier programme en quelques clics.
                </p>
                <Button kind="primary" icon={Wand2} onClick={() => setShowForm(true)}>
                  Démarrer
                </Button>
              </Card>
            ) : (
              <div style={{ display: 'grid', gap: 12 }}>
                {requests.map((r) => (
                  <div key={r.id}
                    onClick={() => setSelected(r)}
                    style={{
                      background: C.white, border: `1px solid ${C.border}`,
                      borderRadius: 12, padding: '1.25rem 1.5rem',
                      display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                      cursor: 'pointer', transition: 'all .2s ease', flexWrap: 'wrap', gap: 12,
                    }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.borderColor = C.orange
                      e.currentTarget.style.boxShadow = '0 8px 20px rgba(10,31,68,0.08)'
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.borderColor = C.border
                      e.currentTarget.style.boxShadow = 'none'
                    }}
                  >
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 4 }}>
                        <span style={{
                          fontSize: '0.7rem', fontWeight: 700, letterSpacing: '0.1em',
                          textTransform: 'uppercase', color: C.orange,
                          padding: '3px 9px', background: `${C.orange}15`, borderRadius: 6,
                        }}>
                          #{r.id}
                        </span>
                        <span style={{ fontSize: '0.8rem', color: C.muted }}>{formatDate(r.createdAt)}</span>
                      </div>
                      <h3 style={{ fontSize: '1rem', fontWeight: 700, color: C.navy, marginBottom: 4 }}>
                        {r.societe} — {r.themeTitre || 'Programme'}
                      </h3>
                      <p style={{ fontSize: '0.85rem', color: C.muted, margin: 0 }}>
                        {r.nbParticipants} participants · {r.nbJours} jour(s) · {r.niveau}
                      </p>
                    </div>
                    <ChevronRight size={20} style={{ color: C.muted }} />
                  </div>
                ))}
              </div>
            )}
          </>
        )}
      </div>

      <style>{`
        @keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
      `}</style>
    </div>
  )
}

export default GenerationProgramme