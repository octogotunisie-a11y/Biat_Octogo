// État de l'OCTOGO AI ENGINE côté interface (API : GET /api/ai/etat).
// Phase 1 : l'IA n'est pas activée. Les écrans IA sont prêts mais affichent
// clairement « IA non activée — intégration prévue » ; aucune réponse,
// génération ou analyse n'est simulée.
import React, { useEffect, useState } from 'react'
import { Cpu, Lock, CheckCircle2 } from 'lucide-react'
import { get } from '../../services/apiClient.js'
import { C, Carte, Pastille } from '../ui/kit.jsx'

export const MESSAGE_IA_NON_ACTIVEE = 'IA non activée — intégration prévue'

let cache = null
export function useEtatIA() {
  const [etat, setEtat] = useState(cache)
  useEffect(() => {
    if (cache) return
    let vivant = true
    get('/api/ai/etat')
      .then((r) => { cache = r; if (vivant) setEtat(r) })
      // En cas d'erreur, on considère l'IA comme non activée (jamais l'inverse).
      .catch(() => { if (vivant) setEtat({ iaActivee: false, modules: [] }) })
    return () => { vivant = false }
  }, [])
  return etat
}

export const ETATS_MODULE = {
  non_activee: { libelle: 'IA non activée — intégration prévue', couleur: '#92400E', fond: '#FEF3C7' },
  a_configurer: { libelle: 'À configurer', couleur: C.blue, fond: C.blueLight },
  operationnel: { libelle: 'Opérationnel', couleur: C.success, fond: '#F0FDF4' },
}

// Bandeau à placer en tête de chaque écran IA.
export function BandeauIA({ etat, children }) {
  if (etat && etat.iaActivee) return null
  return (
    <div role="status" style={{
      display: 'flex', gap: 12, alignItems: 'flex-start', padding: '14px 16px', borderRadius: 12, marginBottom: 16,
      background: 'linear-gradient(135deg, #FFFBEB 0%, #FEF3C7 100%)', border: '1px solid #FCD34D', color: '#78350F',
    }}>
      <Lock size={20} style={{ flexShrink: 0, marginTop: 1 }} />
      <div style={{ fontSize: '0.88rem', lineHeight: 1.5 }}>
        <strong style={{ display: 'block', fontSize: '0.95rem' }}>{MESSAGE_IA_NON_ACTIVEE}</strong>
        {children || "Cet écran est prêt, mais aucun modèle d'intelligence artificielle n'est connecté pendant cette phase. Aucun résultat n'est généré ni simulé."}
      </div>
    </div>
  )
}

// Page complète d'un module IA en attente : description, ce qui sera possible,
// ce qui fonctionne déjà sans IA, et un aperçu désactivé de l'interface.
export function PageModuleIA({ titre, sousTitre, icone: Icone = Cpu, prevu = [], disponible = [], apercu }) {
  const etat = useEtatIA()
  return (
    <div style={{ maxWidth: 1000 }}>
      <div style={{ display: 'flex', gap: 14, alignItems: 'center', marginBottom: 18 }}>
        <div style={{ width: 48, height: 48, borderRadius: 12, background: C.navy, color: '#F6C68A', display: 'grid', placeItems: 'center' }}>
          <Icone size={24} />
        </div>
        <div>
          <div style={{ fontSize: '0.72rem', letterSpacing: 1.2, fontWeight: 700, color: C.orange }}>OCTOGO AI</div>
          <h1 style={{ margin: 0, fontSize: '1.45rem', color: C.navy }}>{titre}</h1>
          {sousTitre && <p style={{ margin: '2px 0 0', color: C.muted, fontSize: '0.9rem' }}>{sousTitre}</p>}
        </div>
      </div>
      <BandeauIA etat={etat} />
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 16 }}>
        <Carte titre="Prévu en phase 2 (avec IA)">
          <ul style={{ margin: 0, paddingLeft: 18, color: C.text, fontSize: '0.88rem', lineHeight: 1.7 }}>
            {prevu.map((p) => <li key={p}>{p}</li>)}
          </ul>
        </Carte>
        {disponible.length > 0 && (
          <Carte titre="Disponible dès maintenant, sans IA">
            <ul style={{ margin: 0, padding: 0, listStyle: 'none', fontSize: '0.88rem', lineHeight: 1.7 }}>
              {disponible.map(([libelle, lien]) => (
                <li key={libelle} style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                  <CheckCircle2 size={15} color={C.success} />
                  {lien ? <a href={lien} style={{ color: C.blue, fontWeight: 600 }}>{libelle}</a> : libelle}
                </li>
              ))}
            </ul>
          </Carte>
        )}
      </div>
      {apercu && (
        <div style={{ marginTop: 16 }}>
          <Carte titre="Aperçu de l'interface (désactivée)">
            <fieldset disabled={!etat || !etat.iaActivee} style={{ border: 'none', margin: 0, padding: 0, opacity: 0.6 }}>
              {apercu}
            </fieldset>
          </Carte>
        </div>
      )}
    </div>
  )
}

// Vue d'ensemble des six modules du moteur.
export function TableauModulesIA() {
  const etat = useEtatIA()
  if (!etat) return null
  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 12 }}>
      {etat.modules.map((m) => {
        const e = ETATS_MODULE[m.etat] || ETATS_MODULE.non_activee
        return (
          <div key={m.code} style={{ background: C.white, border: `1px solid ${C.border}`, borderRadius: 12, padding: 14 }}>
            <div style={{ fontWeight: 700, color: C.navy }}>{m.nom}</div>
            <div style={{ fontSize: '0.82rem', color: C.muted, margin: '2px 0 8px' }}>{m.libelle}</div>
            <Pastille couleur={e.couleur} fond={e.fond}>{e.libelle}</Pastille>
            <div style={{ fontSize: '0.78rem', color: C.text, marginTop: 8 }}><strong>Sans IA :</strong> {m.sansIA}</div>
          </div>
        )
      })}
    </div>
  )
}
