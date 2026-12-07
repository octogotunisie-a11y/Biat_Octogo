// Briques partagées des tableaux de bord (admin, formateur, collaborateur).
// Toutes les valeurs viennent de /api/pedagogie : un indicateur sans donnée
// s'affiche « — », jamais une valeur inventée.
import React, { useState } from 'react'
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, Legend } from 'recharts'
import { API_BASE } from '../../services/apiClient.js'
import { C, Carte, Pastille } from '../ui/kit.jsx'

// Palette validée (contraste, daltonisme) : avant = bleu, après = orange.
export const SERIE = { avant: '#3B6FB6', apres: '#E85D25', unique: '#3B6FB6' }
const GRILLE = '#E8EDF3'

export const fmt = (v, suffixe = '') => (v === null || v === undefined || Number.isNaN(v) ? '—' : `${String(v).replace('.', ',')}${suffixe}`)
export const dateFr = (d) => (d ? new Date(`${d}T00:00:00`).toLocaleDateString('fr-FR', { weekday: 'short', day: '2-digit', month: 'short' }) : '—')
export const moisFr = (m) => new Date(`${m}-01T00:00:00`).toLocaleDateString('fr-FR', { month: 'short' }).replace('.', '')
export const moisAnFr = (m) => new Date(`${m}-01T00:00:00`).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' })

export const STATUTS_FORMATION = {
  brouillon: { libelle: 'Brouillon', couleur: C.muted, fond: '#EEF1F5' },
  en_validation: { libelle: 'En validation', couleur: '#B45309', fond: '#FEF3C7' },
  publiee: { libelle: 'À venir', couleur: C.blue, fond: C.blueLight },
  en_cours: { libelle: 'En cours', couleur: '#C2410C', fond: '#FFEDD5' },
  terminee: { libelle: 'Terminée', couleur: C.success, fond: '#F0FDF4' },
  annulee: { libelle: 'Annulée', couleur: C.danger, fond: '#FEF2F2' },
}
export const StatutFormation = ({ s }) => {
  const x = STATUTS_FORMATION[s] || STATUTS_FORMATION.brouillon
  return <Pastille couleur={x.couleur} fond={x.fond}>{x.libelle}</Pastille>
}

// Tuile chiffre clé.
export function Tuile({ libelle, valeur, detail, icone: Icone, accent = C.blue }) {
  return (
    <div style={{ background: C.white, border: `1px solid ${C.border}`, borderRadius: 12, padding: '14px 16px', display: 'flex', gap: 12, alignItems: 'flex-start', minWidth: 0 }}>
      {Icone && <div style={{ width: 36, height: 36, borderRadius: 10, background: `${accent}14`, color: accent, display: 'grid', placeItems: 'center', flexShrink: 0 }}><Icone size={18} /></div>}
      <div style={{ minWidth: 0 }}>
        <div style={{ fontSize: '0.76rem', color: C.muted, fontWeight: 600 }}>{libelle}</div>
        <div style={{ fontSize: '1.55rem', fontWeight: 800, color: C.navy, lineHeight: 1.2, fontVariantNumeric: 'tabular-nums' }}>{valeur}</div>
        {detail && <div style={{ fontSize: '0.74rem', color: C.muted, marginTop: 2 }}>{detail}</div>}
      </div>
    </div>
  )
}
export const GrilleTuiles = ({ children, min = 190 }) => (
  <div style={{ display: 'grid', gridTemplateColumns: `repeat(auto-fit, minmax(${min}px, 1fr))`, gap: 12 }}>{children}</div>
)

export function BarreProgression({ valeur, libelle }) {
  const v = valeur === null || valeur === undefined ? null : Math.max(0, Math.min(100, valeur))
  return (
    <div title={libelle} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
      <div role="progressbar" aria-label={libelle} aria-valuenow={v ?? undefined} aria-valuemin={0} aria-valuemax={100}
        style={{ flex: 1, height: 8, background: GRILLE, borderRadius: 999, overflow: 'hidden' }}>
        <div style={{ width: `${v ?? 0}%`, height: '100%', background: SERIE.unique, borderRadius: 999 }} />
      </div>
      <span style={{ fontSize: '0.78rem', color: C.text, width: 42, textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>{fmt(v, ' %')}</span>
    </div>
  )
}

const infobulle = { contentStyle: { borderRadius: 8, border: `1px solid ${C.border}`, fontSize: '0.8rem' }, cursor: { fill: '#F1F4F9' } }
const axe = { tick: { fontSize: 11, fill: C.muted }, axisLine: false, tickLine: false }

// Barres verticales, une seule série (le titre de la carte la nomme).
export function Barres({ donnees, x, y, libelleY, hauteur = 220, formatX = (v) => v, formatInfobulle }) {
  if (!donnees.length) return <Vide />
  return (
    <ResponsiveContainer width="100%" height={hauteur}>
      <BarChart data={donnees} margin={{ top: 8, right: 8, left: -16, bottom: 0 }} barCategoryGap="28%">
        <CartesianGrid vertical={false} stroke={GRILLE} />
        <XAxis dataKey={x} {...axe} tickFormatter={formatX} interval={0} />
        <YAxis {...axe} allowDecimals={false} />
        <Tooltip {...infobulle} labelFormatter={formatInfobulle || formatX} formatter={(v) => [v, libelleY]} />
        <Bar dataKey={y} name={libelleY} fill={SERIE.unique} radius={[4, 4, 0, 0]} maxBarSize={36} />
      </BarChart>
    </ResponsiveContainer>
  )
}

// Compétences : niveau moyen avant / après (1 à 4), avec vue tableau.
export function AvantApres({ competences, hauteur = 240 }) {
  const [tableau, setTableau] = useState(false)
  const mesurees = competences.filter((c) => c.avant !== null || c.apres !== null)
  if (!mesurees.length) return <Vide texte="Aucun niveau de compétence saisi pour l'instant (évaluations de positionnement et finales)." />
  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 4 }}>
        <button type="button" onClick={() => setTableau(!tableau)} style={{ background: 'none', border: 'none', color: C.blue, fontWeight: 600, fontSize: '0.78rem', cursor: 'pointer', fontFamily: 'inherit' }}>
          {tableau ? 'Voir le graphique' : 'Voir le tableau'}
        </button>
      </div>
      {tableau ? (
        <Tableau colonnes={[['nom', 'Compétence'], ['avant', 'Avant', (v) => fmt(v)], ['apres', 'Après', (v) => fmt(v)], ['progression', 'Progression', (v) => (v === null ? '—' : `${v > 0 ? '+' : ''}${fmt(v)}`)], ['mesures', 'Mesures']]} lignes={mesurees} cle="competenceId" />
      ) : (
        <ResponsiveContainer width="100%" height={hauteur}>
          <BarChart data={mesurees} margin={{ top: 8, right: 8, left: -20, bottom: 0 }} barGap={2} barCategoryGap="30%">
            <CartesianGrid vertical={false} stroke={GRILLE} />
            <XAxis dataKey="nom" {...axe} interval={0} tickFormatter={(v) => (v.length > 22 ? `${v.slice(0, 21)}…` : v)} />
            <YAxis {...axe} domain={[0, 4]} ticks={[0, 1, 2, 3, 4]} />
            <Tooltip {...infobulle} formatter={(v, n) => [fmt(v), n]} />
            <Legend content={() => (
              <div style={{ display: 'flex', justifyContent: 'center', gap: 16, fontSize: 12, color: C.text, marginTop: 4 }}>
                {[['avant', 'Avant la formation'], ['apres', 'Après la formation']].map(([k, l]) => (
                  <span key={k} style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}><span style={{ width: 10, height: 10, borderRadius: 3, background: SERIE[k] }} />{l}</span>
                ))}
              </div>
            )} />
            <Bar dataKey="avant" name="Avant la formation" fill={SERIE.avant} radius={[4, 4, 0, 0]} maxBarSize={28} />
            <Bar dataKey="apres" name="Après la formation" fill={SERIE.apres} radius={[4, 4, 0, 0]} maxBarSize={28} />
          </BarChart>
        </ResponsiveContainer>
      )}
      <p style={{ margin: '6px 0 0', fontSize: '0.74rem', color: C.muted }}>Niveaux : 1 Notions · 2 Application guidée · 3 Autonome · 4 Expert. Moyenne des niveaux saisis par les formateurs.</p>
    </div>
  )
}

export const Vide = ({ texte = 'Pas encore de données.' }) => (
  <div style={{ padding: '22px 12px', textAlign: 'center', color: C.muted, fontSize: '0.85rem' }}>{texte}</div>
)

// Tableau simple : colonnes = [cle, libelle, format?]
export function Tableau({ colonnes, lignes, cle = 'id', vide = 'Aucune donnée.', minWidth = 560 }) {
  if (!lignes.length) return <Vide texte={vide} />
  return (
    <div style={{ overflowX: 'auto' }}>
      <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.84rem', minWidth }}>
        <thead><tr>
          {colonnes.map(([k, l]) => <th key={k} style={{ textAlign: 'left', padding: '8px 10px', fontSize: '0.7rem', textTransform: 'uppercase', letterSpacing: '0.04em', color: C.muted, borderBottom: `1px solid ${C.border}`, whiteSpace: 'nowrap' }}>{l}</th>)}
        </tr></thead>
        <tbody>
          {lignes.map((l, i) => (
            <tr key={l[cle] ?? i} style={{ borderBottom: `1px solid ${C.gray50}` }}>
              {colonnes.map(([k, , f]) => <td key={k} style={{ padding: '8px 10px', color: C.text, fontVariantNumeric: 'tabular-nums' }}>{f ? f(l[k], l) : (l[k] ?? '—')}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export function ProchainesSessions({ sessions, lien }) {
  return (
    <Carte titre="Prochaines sessions">
      {!sessions.length ? <Vide texte="Aucune session programmée." /> : (
        <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gap: 8 }}>
          {sessions.map((s) => (
            <li key={`${s.formationId}-${s.id}`} style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
              <div style={{ width: 92, flexShrink: 0, fontSize: '0.78rem', fontWeight: 700, color: C.navy }}>{dateFr(s.date)}</div>
              <div style={{ minWidth: 0 }}>
                <div style={{ fontSize: '0.85rem', fontWeight: 600, color: C.text, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {lien ? <a href={lien(s)} style={{ color: C.text, textDecoration: 'none' }}>{s.formation}</a> : s.formation}
                </div>
                <div style={{ fontSize: '0.76rem', color: C.muted }}>{s.heureDebut}–{s.heureFin}{s.lieu ? ` · ${s.lieu}` : ''}{s.lienVisio ? ' · visio' : ''}</div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </Carte>
  )
}

// Téléchargement authentifié (CSV, PDF).
export async function telechargerFichier(chemin, nom) {
  const token = localStorage.getItem('token')
  const r = await fetch(`${API_BASE}${chemin}`, { headers: token ? { Authorization: `Bearer ${token}` } : {} })
  if (!r.ok) {
    const j = await r.json().catch(() => ({}))
    throw new Error(j.message || 'Téléchargement impossible')
  }
  const url = URL.createObjectURL(await r.blob())
  const a = document.createElement('a')
  a.href = url; a.download = nom
  document.body.appendChild(a); a.click(); a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 10000)
}
