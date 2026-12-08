// src/components/ui/kit.jsx — petits composants partagés par les espaces
// Administrateur, Collaborateur et Formateur (charte Octogo / BIAT).
import React, { useEffect } from 'react'
import { X, AlertCircle, CheckCircle2, Loader2, Info } from 'lucide-react'

export const C = {
  navy: '#0A1F44', blue: '#1B3A6B', blueLight: '#E8EEF7', orange: '#E85D25', orangeDark: '#C94A18',
  white: '#FFFFFF', gray50: '#F7F9FC', text: '#2A3441', muted: '#5A6779', border: '#DCE3EC',
  danger: '#C0392B', success: '#15803D',
}

export const champ = {
  width: '100%', padding: '10px 12px', border: `1.5px solid ${C.border}`, borderRadius: 8,
  fontSize: '0.9rem', color: C.text, background: C.white, outline: 'none', fontFamily: 'inherit',
}
export const etiquette = { display: 'block', fontSize: '0.78rem', fontWeight: 600, color: C.navy, marginBottom: 5 }

export function Bouton({ variante = 'primaire', chargement, children, style, ...props }) {
  const v = {
    primaire: { background: C.orange, color: C.white, border: 'none' },
    secondaire: { background: C.white, color: C.blue, border: `1.5px solid ${C.border}` },
    danger: { background: C.danger, color: C.white, border: 'none' },
    lien: { background: 'none', color: C.blue, border: 'none', padding: '4px 6px' },
  }[variante]
  return (
    <button
      {...props}
      disabled={props.disabled || chargement}
      style={{
        display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 6,
        padding: '9px 16px', borderRadius: 8, fontWeight: 600, fontSize: '0.86rem', fontFamily: 'inherit',
        cursor: props.disabled || chargement ? 'not-allowed' : 'pointer', opacity: props.disabled ? 0.55 : 1,
        ...v, ...style,
      }}
    >
      {chargement && <Loader2 size={15} style={{ animation: 'spin 1s linear infinite' }} />}
      {children}
    </button>
  )
}

export function Alerte({ type = 'erreur', children }) {
  if (!children) return null
  const styles = {
    erreur: { fond: '#FEF2F2', couleur: C.danger, bord: '#FECACA', Icone: AlertCircle },
    succes: { fond: '#F0FDF4', couleur: C.success, bord: '#BBF7D0', Icone: CheckCircle2 },
    info: { fond: C.blueLight, couleur: C.blue, bord: '#C7D5EA', Icone: Info },
  }
  const s = styles[type] || styles.erreur
  return (
    <div role={type === 'erreur' ? 'alert' : 'status'} style={{
      display: 'flex', alignItems: 'flex-start', gap: 8, padding: '10px 12px', borderRadius: 8, fontSize: '0.85rem',
      background: s.fond, color: s.couleur, border: `1px solid ${s.bord}`, marginBottom: 12,
    }}>
      <s.Icone size={16} style={{ flexShrink: 0, marginTop: 1 }} /> <span>{children}</span>
    </div>
  )
}

export function Modale({ titre, ouverte, onFermer, children, largeur = 560 }) {
  useEffect(() => {
    if (!ouverte) return
    const esc = (e) => e.key === 'Escape' && onFermer()
    window.addEventListener('keydown', esc)
    return () => window.removeEventListener('keydown', esc)
  }, [ouverte, onFermer])
  if (!ouverte) return null
  return (
    <div onClick={onFermer} style={{
      position: 'fixed', inset: 0, background: 'rgba(10,31,68,0.45)', zIndex: 1000,
      display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16,
    }}>
      <div role="dialog" aria-modal="true" aria-label={titre} onClick={(e) => e.stopPropagation()} style={{
        background: C.white, borderRadius: 14, width: '100%', maxWidth: largeur, maxHeight: '90vh', overflowY: 'auto',
        boxShadow: '0 20px 50px rgba(10,31,68,0.25)',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '16px 20px', borderBottom: `1px solid ${C.border}` }}>
          <h3 style={{ fontSize: '1.05rem', fontWeight: 700, color: C.navy, margin: 0 }}>{titre}</h3>
          <button onClick={onFermer} aria-label="Fermer" style={{ background: 'none', border: 'none', cursor: 'pointer', color: C.muted }}><X size={18} /></button>
        </div>
        <div style={{ padding: 20 }}>{children}</div>
      </div>
    </div>
  )
}

// Fenêtre de confirmation avant une action sensible.
export function Confirmation({ ouverte, titre, message, libelle = 'Confirmer', danger, chargement, onConfirmer, onAnnuler }) {
  return (
    <Modale titre={titre} ouverte={ouverte} onFermer={onAnnuler} largeur={440}>
      <p style={{ color: C.text, lineHeight: 1.6, marginTop: 0 }}>{message}</p>
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 16 }}>
        <Bouton variante="secondaire" onClick={onAnnuler}>Annuler</Bouton>
        <Bouton variante={danger ? 'danger' : 'primaire'} chargement={chargement} onClick={onConfirmer}>{libelle}</Bouton>
      </div>
    </Modale>
  )
}

export function Pastille({ couleur, fond, children }) {
  return (
    <span style={{ display: 'inline-block', whiteSpace: 'nowrap', padding: '3px 9px', borderRadius: 999, fontSize: '0.74rem', fontWeight: 700, color: couleur, background: fond }}>
      {children}
    </span>
  )
}

export function Carte({ titre, action, children, style }) {
  return (
    <section style={{ background: C.white, border: `1px solid ${C.border}`, borderRadius: 12, padding: 20, ...style }}>
      {(titre || action) && (
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
          {titre && <h2 style={{ fontSize: '1rem', fontWeight: 700, color: C.navy, margin: 0 }}>{titre}</h2>}
          {action}
        </div>
      )}
      {children}
    </section>
  )
}

export const Chargement = ({ texte = 'Chargement…' }) => (
  <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: C.muted, padding: 20 }}>
    <Loader2 size={18} style={{ animation: 'spin 1s linear infinite' }} /> {texte}
    <style>{'@keyframes spin { to { transform: rotate(360deg); } }'}</style>
  </div>
)
