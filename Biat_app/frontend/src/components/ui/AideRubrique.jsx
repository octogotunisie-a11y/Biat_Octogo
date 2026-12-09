// src/components/ui/AideRubrique.jsx — icône « i » d'une rubrique de menu et
// fenêtre d'aide associée (à quoi sert la rubrique, ce qu'on peut y faire,
// comment l'utiliser, qui y a accès), avec un bouton pour l'ouvrir.
import React, { useState } from 'react'
import { Info, ArrowRight } from 'lucide-react'
import { useLocation, useNavigate } from 'react-router-dom'
import { Modale, C } from './kit.jsx'

const titre = { fontSize: '0.78rem', fontWeight: 700, color: C.navy, textTransform: 'none', margin: '14px 0 4px' }
const texte = { fontSize: '0.9rem', color: C.text, margin: 0, lineHeight: 1.5 }

export function ContenuAide({ aide }) {
  return (
    <div>
      <p style={titre}>À quoi sert cette rubrique</p>
      <p style={texte}>{aide.sert}</p>
      {aide.faire && aide.faire.length > 0 && (<>
        <p style={titre}>Ce que vous pouvez y faire</p>
        <ul style={{ ...texte, paddingLeft: 18 }}>{aide.faire.map((f) => <li key={f}>{f}</li>)}</ul>
      </>)}
      <p style={titre}>Ce que vous y trouvez</p>
      <p style={texte}>{aide.contenu}</p>
      <p style={titre}>Comment l'utiliser</p>
      <p style={texte}>{aide.usage}</p>
      <p style={titre}>Accès et permissions</p>
      <p style={texte}>{aide.acces}</p>
    </div>
  )
}

// Fenêtre d'aide seule (contrôlée par le parent).
export function FenetreAide({ libelle, aide, ouverte, onFermer, cible, onOuvrir }) {
  const { pathname } = useLocation()
  const navigate = useNavigate()
  if (!aide) return null
  const surPlace = cible ? pathname === cible : false
  return (
    <Modale titre={`Aide : ${libelle}`} ouverte={ouverte} onFermer={onFermer} largeur={520}>
      <ContenuAide aide={aide} />
      {(cible || onOuvrir) && !surPlace && (
        <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 18 }}>
          <button type="button" onClick={() => { onFermer(); if (onOuvrir) onOuvrir(); else navigate(cible) }} style={{
            display: 'inline-flex', alignItems: 'center', gap: 6, padding: '10px 16px', minHeight: 44, borderRadius: 8,
            background: C.orange, color: C.white, border: 'none', cursor: 'pointer', fontWeight: 600, fontFamily: 'inherit',
          }}>Ouvrir « {libelle} » <ArrowRight size={15} /></button>
        </div>
      )}
    </Modale>
  )
}

// Bouton « i » + fenêtre. `sombre` : sur fond marine (menus latéraux).
export default function AideRubrique({ libelle, aide, cible, onOuvrir, sombre = true, className = 'aide-i', taille = 15 }) {
  const [ouverte, setOuverte] = useState(false)
  if (!aide) return null
  return (
    <>
      <button type="button" className={className} aria-label={`Aide sur la rubrique ${libelle}`} title={`Aide : ${libelle}`}
        onClick={(e) => { e.preventDefault(); e.stopPropagation(); setOuverte(true) }}
        style={{
          flexShrink: 0, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: 26, height: 26,
          borderRadius: '50%', border: 'none', cursor: 'pointer', padding: 0, background: 'transparent',
          color: sombre ? 'rgba(255,255,255,0.75)' : C.muted,
        }}>
        <Info size={taille} />
      </button>
      <FenetreAide libelle={libelle} aide={aide} ouverte={ouverte} onFermer={() => setOuverte(false)} cible={cible} onOuvrir={onOuvrir} />
    </>
  )
}

// Styles partagés : l'icône « i » est discrète et se révèle au survol ou au
// focus de la rubrique ; sur écran tactile (pas de survol), elle reste visible.
export const STYLE_AIDE = `
.rubrique-ligne { position: relative; display: flex; align-items: center; }
.rubrique-ligne > a { flex: 1; min-width: 0; }
.rubrique-ligne .aide-i { opacity: .45; transition: opacity .15s, background .15s; margin-right: 6px; }
.rubrique-ligne:hover .aide-i, .rubrique-ligne:focus-within .aide-i { opacity: 1; }
.aide-i:hover, .aide-i:focus-visible { background: rgba(255,255,255,0.14) !important; opacity: 1 !important; }
.aide-i:focus-visible { outline: 2px solid #F6C68A; outline-offset: 1px; }
@media (hover: none) { .rubrique-ligne .aide-i { opacity: .8; width: 32px !important; height: 32px !important; } }
.groupe-entete { width: 100%; display: flex; align-items: center; justify-content: space-between; background: none; border: none; cursor: pointer; font-family: inherit; text-align: left; }
.groupe-entete:hover { color: rgba(255,255,255,0.75) !important; }
.groupe-entete:focus-visible { outline: 2px solid #F6C68A; outline-offset: -2px; border-radius: 6px; }
`
