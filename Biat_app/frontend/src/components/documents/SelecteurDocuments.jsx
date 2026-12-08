// Sélecteur de documents existants (réutilisation sans nouveau téléversement).
// API : GET /api/fichiers/selecteur?q= — seuls les documents que l'utilisateur
// a le droit de lire sont proposés.
import React, { useEffect, useState } from 'react'
import { Search, FileText, Check } from 'lucide-react'
import { get } from '../../services/apiClient.js'
import { C, champ, Bouton, Alerte, Modale, Chargement } from '../ui/kit.jsx'
import { tailleLisible } from './format.js'

export default function SelecteurDocuments({ ouvert, onFermer, onValider, multiple = true, dejaChoisis = [], titre = 'Choisir des documents existants', filtreExtensions = null }) {
  const [q, setQ] = useState('')
  const [liste, setListe] = useState(null)
  const [erreur, setErreur] = useState('')
  const [choix, setChoix] = useState(dejaChoisis.map(String))

  useEffect(() => { if (ouvert) setChoix(dejaChoisis.map(String)) }, [ouvert]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!ouvert) return undefined
    const t = setTimeout(() => {
      get(`/api/fichiers/selecteur?q=${encodeURIComponent(q)}`).then((r) => setListe(r.documents)).catch((e) => setErreur(e.message))
    }, 250)
    return () => clearTimeout(t)
  }, [ouvert, q])

  const visibles = (liste || []).filter((d) => !filtreExtensions || filtreExtensions.includes(d.extension))
  const basculer = (id) => setChoix((c) => {
    const s = String(id)
    if (!multiple) return [s]
    return c.includes(s) ? c.filter((x) => x !== s) : [...c, s]
  })

  return (
    <Modale titre={titre} ouverte={ouvert} onFermer={onFermer} largeur={640}>
      <Alerte>{erreur}</Alerte>
      <div style={{ position: 'relative', marginBottom: 12 }}>
        <Search size={16} style={{ position: 'absolute', left: 10, top: 12, color: C.muted }} />
        <input aria-label="Rechercher un document" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Rechercher par nom ou catégorie…" style={{ ...champ, paddingLeft: 32 }} />
      </div>
      {!liste ? <Chargement /> : !visibles.length ? (
        <p style={{ color: C.muted, fontSize: '0.86rem' }}>Aucun document disponible. Importez-en depuis « Mes documents ».</p>
      ) : (
        <ul style={{ listStyle: 'none', margin: 0, padding: 0, maxHeight: 360, overflowY: 'auto', display: 'grid', gap: 6 }}>
          {visibles.map((d) => {
            const actif = choix.includes(String(d.id))
            return (
              <li key={d.id}>
                <button type="button" onClick={() => basculer(d.id)} aria-pressed={actif} style={{
                  width: '100%', display: 'flex', alignItems: 'center', gap: 10, padding: '9px 10px', borderRadius: 8, textAlign: 'left', cursor: 'pointer',
                  border: `1.5px solid ${actif ? C.orange : C.border}`, background: actif ? '#FFF4EE' : C.white, fontFamily: 'inherit',
                }}>
                  <FileText size={18} color={C.blue} style={{ flexShrink: 0 }} />
                  <span style={{ flex: 1, minWidth: 0 }}>
                    <span style={{ display: 'block', fontWeight: 600, color: C.text, fontSize: '0.86rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{d.nom}</span>
                    <span style={{ fontSize: '0.75rem', color: C.muted }}>{d.type} · {tailleLisible(d.taille)} · {d.categorie} · {d.proprietaire}</span>
                  </span>
                  {actif && <Check size={16} color={C.orange} />}
                </button>
              </li>
            )
          })}
        </ul>
      )}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 16 }}>
        <span style={{ fontSize: '0.8rem', color: C.muted }}>{choix.length} document(s) choisi(s)</span>
        <span style={{ display: 'flex', gap: 8 }}>
          <Bouton variante="secondaire" onClick={onFermer}>Annuler</Bouton>
          <Bouton onClick={() => onValider(choix, (liste || []).filter((d) => choix.includes(String(d.id))))}>Valider</Bouton>
        </span>
      </div>
    </Modale>
  )
}
