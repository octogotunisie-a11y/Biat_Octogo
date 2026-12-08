// Administration — Budget et ROI.
// API : GET /api/pedagogie/budget, PUT /api/pedagogie/formations/:id/budget.
// Montants saisis par l'administrateur, indicateurs calculés par le serveur.
// Aucun ROI financier n'est affiché tant que les données de gains n'existent pas.
import React, { useCallback, useEffect, useState } from 'react'
import { Wallet, Receipt, Scale, Info, Pencil } from 'lucide-react'
import { get, put } from '../../services/apiClient.js'
import { C, champ, etiquette, Bouton, Alerte, Modale, Carte, Chargement } from '../../components/ui/kit.jsx'
import { Tuile, GrilleTuiles, Tableau, StatutFormation, fmt } from '../../components/pedagogie/Indicateurs.jsx'

export default function AdminBudget() {
  const [d, setD] = useState(null)
  const [erreur, setErreur] = useState('')
  const [succes, setSucces] = useState('')
  const [edition, setEdition] = useState(null)
  const [enCours, setEnCours] = useState(false)

  const charger = useCallback(() => { setErreur(''); get('/api/pedagogie/budget').then(setD).catch((e) => setErreur(e.message)) }, [])
  useEffect(() => { charger() }, [charger])

  const montant = (v) => (v === null || v === undefined ? '—' : `${Number(v).toLocaleString('fr-FR', { maximumFractionDigits: 2 })} ${d?.devise || ''}`)

  const enregistrer = async () => {
    setEnCours(true)
    try {
      await put(`/api/pedagogie/formations/${edition.formationId}/budget`, {
        budgetPrevu: edition.budgetPrevu, coutReel: edition.coutReel, commentaire: edition.commentaire,
      })
      setEdition(null)
      setSucces('Budget enregistré.')
      setTimeout(() => setSucces(''), 3000)
      charger()
    } catch (e) {
      setEdition((x) => ({ ...x, erreur: e.message }))
    } finally {
      setEnCours(false)
    }
  }

  if (erreur && !d) return <Alerte>{erreur}</Alerte>
  if (!d) return <Chargement />
  const t = d.totaux

  return (
    <div style={{ display: 'grid', gap: 18 }}>
      <div>
        <h1 style={{ fontSize: '1.5rem', fontWeight: 800, color: C.navy, margin: 0 }}>Budget et ROI</h1>
        <p style={{ color: C.muted, margin: '4px 0 0' }}>Budget prévu et coût réel par formation, rapprochés des indicateurs pédagogiques mesurés.</p>
      </div>
      <Alerte>{erreur}</Alerte>
      <Alerte type="succes">{succes}</Alerte>

      <GrilleTuiles min={200}>
        <Tuile icone={Wallet} libelle="Budget prévu (total)" valeur={montant(t.budgetPrevu)} detail={`${t.renseignees} formation(s) renseignée(s) sur ${t.formations}`} />
        <Tuile icone={Receipt} libelle="Coût réel (total)" valeur={montant(t.coutReel)} accent={C.orange} />
        <Tuile icone={Scale} libelle="Écart" valeur={montant(Math.round((t.coutReel - t.budgetPrevu) * 100) / 100)} detail="coût réel – budget prévu" />
      </GrilleTuiles>

      <div style={{ display: 'flex', gap: 10, alignItems: 'flex-start', background: C.blueLight, borderRadius: 10, padding: '12px 14px', color: C.navy, fontSize: '0.85rem' }}>
        <Info size={17} style={{ flexShrink: 0, marginTop: 1 }} />
        <span><strong>ROI financier non calculé.</strong> {d.roiFinancier.raison} Les indicateurs ci-dessous (présence, progression des compétences, attestations) sont mesurés sur les données saisies.</span>
      </div>

      <Carte titre="Par formation">
        <Tableau cle="formationId" minWidth={980} lignes={d.lignes} vide="Aucune formation." colonnes={[
          ['titre', 'Formation'], ['statut', 'Statut', (v) => <StatutFormation s={v} />],
          ['budgetPrevu', 'Budget prévu', montant], ['coutReel', 'Coût réel', montant], ['ecart', 'Écart', montant],
          ['participants', 'Participants'], ['coutParParticipant', 'Coût / participant', montant],
          ['tauxPresence', 'Présence', (v) => fmt(v, ' %')],
          ['progressionCompetences', 'Progression', (v) => (v === null ? '—' : `${v > 0 ? '+' : ''}${fmt(v)} niv.`)],
          ['attestations', 'Attestations'],
          ['formationId', '', (v, l) => (
            <Bouton variante="lien" aria-label={`Saisir le budget de ${l.titre}`} onClick={() => setEdition({
              formationId: v, titre: l.titre, budgetPrevu: l.budgetPrevu ?? '', coutReel: l.coutReel ?? '', commentaire: l.commentaire || '', erreur: '',
            })}><Pencil size={14} /> Saisir</Bouton>
          )],
        ]} />
      </Carte>

      <Modale titre={`Budget — ${edition?.titre || ''}`} ouverte={!!edition} onFermer={() => setEdition(null)} largeur={460}>
        {edition && (
          <div style={{ display: 'grid', gap: 12 }}>
            <Alerte>{edition.erreur}</Alerte>
            {[['budgetPrevu', 'Budget prévu'], ['coutReel', 'Coût réel']].map(([k, l]) => (
              <div key={k}>
                <label style={etiquette} htmlFor={`b-${k}`}>{l} ({d.devise})</label>
                <input id={`b-${k}`} type="number" min="0" step="0.01" value={edition[k]} onChange={(e) => setEdition((x) => ({ ...x, [k]: e.target.value }))} style={champ} />
              </div>
            ))}
            <div>
              <label style={etiquette} htmlFor="b-com">Commentaire</label>
              <textarea id="b-com" rows={3} value={edition.commentaire} onChange={(e) => setEdition((x) => ({ ...x, commentaire: e.target.value }))} style={{ ...champ, resize: 'vertical' }} />
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
              <Bouton variante="secondaire" onClick={() => setEdition(null)}>Annuler</Bouton>
              <Bouton chargement={enCours} onClick={enregistrer}>Enregistrer</Bouton>
            </div>
          </div>
        )}
      </Modale>
    </div>
  )
}
