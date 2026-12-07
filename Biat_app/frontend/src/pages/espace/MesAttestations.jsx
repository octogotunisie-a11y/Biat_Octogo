// Collaborateur › Mes attestations : attestation de suivi (PDF) délivrée quand la
// formation est terminée et que l'assiduité atteint le seuil fixé par l'académie.
import React, { useEffect, useState } from 'react'
import { Award, Download } from 'lucide-react'
import { get } from '../../services/apiClient.js'
import { C, Bouton, Alerte, Carte, Chargement } from '../../components/ui/kit.jsx'
import { Vide, StatutFormation, telechargerFichier } from '../../components/pedagogie/Indicateurs.jsx'

export default function MesAttestations() {
  const [d, setD] = useState(null)
  const [erreur, setErreur] = useState('')
  useEffect(() => { get('/api/pedagogie/mes-attestations').then(setD).catch((e) => setErreur(e.message)) }, [])
  if (!d) return erreur ? <Alerte>{erreur}</Alerte> : <Chargement />
  return (
    <div style={{ display: 'grid', gap: 16, maxWidth: 900 }}>
      <div>
        <h1 style={{ margin: 0, fontSize: '1.5rem', fontWeight: 800, color: C.navy }}>Mes attestations</h1>
        <p style={{ margin: '4px 0 0', color: C.muted, fontSize: '0.88rem' }}>Une attestation de suivi est disponible pour chaque formation terminée avec au moins {d.seuil} % d'assiduité.</p>
      </div>
      <Alerte>{erreur}</Alerte>
      <Carte>
        {!d.attestations.length ? <Vide texte="Aucune formation pour l'instant." /> : d.attestations.map((a) => (
          <div key={a.formationId} style={{ display: 'flex', gap: 12, alignItems: 'center', padding: '10px 0', borderBottom: `1px solid ${C.gray50}`, flexWrap: 'wrap' }}>
            <Award size={22} color={a.eligible ? C.orange : C.border} />
            <div style={{ flex: '1 1 240px' }}>
              <div style={{ fontWeight: 700, color: C.navy }}>{a.titre}</div>
              <div style={{ fontSize: '0.78rem', color: C.muted }}>{a.eligible ? `Assiduité ${a.taux} %` : a.raison}</div>
            </div>
            <StatutFormation s={a.statut} />
            {a.eligible && <Bouton onClick={() => telechargerFichier(`/api/pedagogie/attestations/${a.formationId}.pdf`, `attestation-${a.formationId}.pdf`).catch((e) => setErreur(e.message))}><Download size={14} /> Télécharger (PDF)</Bouton>}
          </div>
        ))}
      </Carte>
    </div>
  )
}
