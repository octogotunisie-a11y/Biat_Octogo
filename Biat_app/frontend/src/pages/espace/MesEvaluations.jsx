// Collaborateur › Mes évaluations : QCM à passer, résultats, points forts,
// axes d'amélioration, observations partagées par les formateurs, historique.
import React, { useCallback, useEffect, useState } from 'react'
import { ClipboardCheck, Send } from 'lucide-react'
import { get, post } from '../../services/apiClient.js'
import { C, Bouton, Alerte, Modale, Carte, Chargement, Pastille } from '../../components/ui/kit.jsx'
import { Vide, fmt } from '../../components/pedagogie/Indicateurs.jsx'

export default function MesEvaluations() {
  const [evals, setEvals] = useState(null)
  const [obs, setObs] = useState([])
  const [erreur, setErreur] = useState('')
  const [qcm, setQcm] = useState(null)
  const [succes, setSucces] = useState('')
  const charger = useCallback(() => Promise.all([get('/api/pedagogie/mes-evaluations'), get('/api/pedagogie/mes-observations')])
    .then(([e, o]) => { setEvals(e.evaluations); setObs(o.observations) }).catch((e) => setErreur(e.message)), [])
  useEffect(() => { charger() }, [charger])
  if (erreur) return <Alerte>{erreur}</Alerte>
  if (!evals) return <Chargement />
  const aPasser = evals.filter((e) => e.aPasser)
  const resultats = evals.filter((e) => e.resultat)
  return (
    <div style={{ display: 'grid', gap: 16, maxWidth: 1000 }}>
      <div>
        <h1 style={{ margin: 0, fontSize: '1.5rem', fontWeight: 800, color: C.navy }}>Mes évaluations</h1>
        <p style={{ margin: '4px 0 0', color: C.muted, fontSize: '0.88rem' }}>Vos QCM, vos résultats et les retours de vos formateurs.</p>
      </div>
      <Alerte type="succes">{succes}</Alerte>
      <Carte titre={`À passer (${aPasser.length})`}>
        {!aPasser.length ? <Vide texte="Aucun QCM en attente." /> : aPasser.map((e) => (
          <div key={e.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, padding: '8px 0', borderBottom: `1px solid ${C.gray50}` }}>
            <div><strong style={{ color: C.navy }}>{e.titre}</strong><div style={{ fontSize: '0.76rem', color: C.muted }}>{e.formation} · {e.nbQuestions} question(s)</div></div>
            <Bouton onClick={() => setQcm(e)}><ClipboardCheck size={14} /> Commencer</Bouton>
          </div>
        ))}
      </Carte>
      <Carte titre="Mes résultats">
        {!resultats.length ? <Vide texte="Aucun résultat pour l'instant." /> : (
          <div style={{ display: 'grid', gap: 10 }}>
            {resultats.map((e) => {
              const r = e.resultat
              return (
                <article key={e.id} style={{ border: `1px solid ${C.border}`, borderRadius: 10, padding: '12px 14px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
                    <div><strong style={{ color: C.navy }}>{e.titre}</strong><div style={{ fontSize: '0.76rem', color: C.muted }}>{e.formation} · {e.libelleType} · {new Date(r.le).toLocaleDateString('fr-FR')}</div></div>
                    {r.note !== null && <div style={{ fontSize: '1.2rem', fontWeight: 800, color: C.navy }}>{fmt(r.note)} <span style={{ fontSize: '0.8rem', color: C.muted }}>/ {r.noteMax} ({fmt(r.pourcentage, ' %')})</span></div>}
                  </div>
                  {r.detail && <div style={{ fontSize: '0.8rem', color: C.text, marginTop: 4 }}>{r.detail.justes} bonne(s) réponse(s) sur {r.detail.total}</div>}
                  {r.niveaux.length > 0 && <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 8 }}>{r.niveaux.map((n) => <Pastille key={n.competence} couleur={C.blue} fond={C.blueLight}>{n.competence} : {n.niveau} · {n.libelle}</Pastille>)}</div>}
                  {(r.pointsForts || r.axesAmelioration) && (
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 10, marginTop: 10 }}>
                      {r.pointsForts && <div style={{ background: '#F0FDF4', borderRadius: 8, padding: '8px 10px', fontSize: '0.84rem' }}><strong style={{ color: C.success }}>Points forts</strong><div>{r.pointsForts}</div></div>}
                      {r.axesAmelioration && <div style={{ background: '#FFF7ED', borderRadius: 8, padding: '8px 10px', fontSize: '0.84rem' }}><strong style={{ color: '#C2410C' }}>Axes d'amélioration</strong><div>{r.axesAmelioration}</div></div>}
                    </div>
                  )}
                  {r.commentaire && <p style={{ margin: '8px 0 0', fontSize: '0.84rem', color: C.text }}>{r.commentaire}</p>}
                </article>
              )
            })}
          </div>
        )}
      </Carte>
      <Carte titre="Retours de mes formateurs">
        {!obs.length ? <Vide texte="Aucune observation partagée." /> : obs.map((o) => (
          <div key={o.id} style={{ borderLeft: `3px solid ${C.orange}`, padding: '4px 10px', marginBottom: 8 }}>
            <div style={{ fontSize: '0.76rem', color: C.muted }}>{new Date(o.le).toLocaleDateString('fr-FR')} · {o.auteur} · {o.formation}</div>
            <div style={{ fontSize: '0.86rem', whiteSpace: 'pre-wrap' }}>{o.texte}</div>
          </div>
        ))}
      </Carte>
      <Modale titre={qcm ? qcm.titre : ''} ouverte={!!qcm} onFermer={() => setQcm(null)} largeur={720}>
        {qcm && <PasserQCM e={qcm} onFini={(r) => { setQcm(null); if (r) { setSucces(`QCM envoyé : ${r.justes}/${r.total} bonne(s) réponse(s), note ${fmt(r.note)}/${r.noteMax}.`); charger() } }} />}
      </Modale>
    </div>
  )
}

function PasserQCM({ e, onFini }) {
  const [rep, setRep] = useState(() => e.questions.map(() => []))
  const [erreur, setErreur] = useState('')
  const [charge, setCharge] = useState(false)
  const complet = rep.every((r) => r.length)
  const envoyer = async (ev) => {
    ev.preventDefault(); setCharge(true); setErreur('')
    try { const r = await post(`/api/pedagogie/evaluations/${e.id}/reponses`, { reponses: rep }); onFini(r.resultat) } catch (x) { setErreur(x.message) } finally { setCharge(false) }
  }
  return (
    <form onSubmit={envoyer} style={{ display: 'grid', gap: 14 }}>
      {e.consignes && <Alerte type="info">{e.consignes}</Alerte>}
      <Alerte>{erreur}</Alerte>
      {e.questions.map((q, i) => (
        <fieldset key={i} style={{ border: `1px solid ${C.border}`, borderRadius: 10, padding: 12 }}>
          <legend style={{ fontWeight: 700, color: C.navy, padding: '0 4px', fontSize: '0.9rem' }}>{i + 1}. {q.enonce}</legend>
          {q.choix.map((c, k) => (
            <label key={k} style={{ display: 'flex', gap: 8, alignItems: 'center', padding: '4px 0', fontSize: '0.86rem', cursor: 'pointer' }}>
              <input type="checkbox" checked={rep[i].includes(k)} onChange={(x) => setRep(rep.map((r, j) => (j === i ? (x.target.checked ? [...r, k] : r.filter((y) => y !== k)) : r)))} /> {c}
            </label>
          ))}
        </fieldset>
      ))}
      <p style={{ margin: 0, fontSize: '0.78rem', color: C.muted }}>Une question peut avoir plusieurs bonnes réponses. Une seule tentative : vérifiez avant d'envoyer.</p>
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
        <Bouton variante="secondaire" type="button" onClick={() => onFini(null)}>Plus tard</Bouton>
        <Bouton type="submit" chargement={charge} disabled={!complet}><Send size={14} /> Envoyer mes réponses</Bouton>
      </div>
    </form>
  )
}
