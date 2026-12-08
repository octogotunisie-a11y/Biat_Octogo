// Collaborateur — Mes Quiz : quiz reçus, passage, résultats publiés.
// Les réponses sont enregistrées sur le serveur au fil de la saisie : elles
// sont retrouvées après une actualisation, une déconnexion ou un redémarrage.
// API : GET /api/quiz/mes-quiz, /mes-quiz/:id, POST /commencer, PUT /reponses, POST /soumettre
import React, { useCallback, useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Play, Send, Clock, CheckCircle2, ArrowLeft, Save, Paperclip } from 'lucide-react'
import { get, post, put } from '../../services/apiClient.js'
import { C, champ, Bouton, Alerte, Confirmation, Carte, Chargement } from '../../components/ui/kit.jsx'
import { fmt, telechargerFichier } from '../../components/pedagogie/Indicateurs.jsx'
import Pagination, { paginer } from '../../components/ui/Pagination.jsx'
import { dateHeure } from '../../components/documents/format.js'
import { StatutAffectation } from './ResultatsQuiz.jsx'

const ONGLETS = [['a_faire', 'À faire'], ['en_correction', 'En correction'], ['resultats', 'Résultats'], ['tous', 'Tous']]
const DANS = {
  a_faire: ['non_commence', 'en_cours'], en_correction: ['soumis', 'corrige'], resultats: ['publie'],
  tous: ['non_commence', 'en_cours', 'soumis', 'corrige', 'publie', 'expire'],
}

export default function MesQuiz() {
  const [params, setParams] = useSearchParams()
  const [liste, setListe] = useState(null)
  const [onglet, setOnglet] = useState('a_faire')
  const [page, setPage] = useState(1)
  const [erreur, setErreur] = useState('')
  const ouvert = params.get('id')

  const charger = useCallback(() => { get('/api/quiz/mes-quiz').then((r) => setListe(r.quiz)).catch((e) => setErreur(e.message)) }, [])
  useEffect(() => { if (!ouvert) charger() }, [charger, ouvert])

  if (ouvert) return <PassageQuiz id={ouvert} onRetour={() => setParams({})} />

  const visibles = (liste || []).filter((q) => DANS[onglet].includes(q.statut))
  const pg = paginer(visibles, page)
  return (
    <div style={{ display: 'grid', gap: 18 }}>
      <div>
        <h1 style={{ fontSize: '1.5rem', fontWeight: 800, color: C.navy, margin: 0 }}>Mes Quiz</h1>
        <p style={{ color: C.muted, margin: '4px 0 0' }}>Quiz qui vous ont été envoyés. Vos réponses sont enregistrées au fur et à mesure ; votre résultat apparaît dès sa publication.</p>
      </div>
      <Alerte>{erreur}</Alerte>
      <div role="tablist" style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
        {ONGLETS.map(([k, l]) => {
          const n = (liste || []).filter((q) => DANS[k].includes(q.statut)).length
          return <button key={k} role="tab" aria-selected={onglet === k} onClick={() => { setOnglet(k); setPage(1) }} style={{
            padding: '8px 14px', borderRadius: 999, border: `1.5px solid ${onglet === k ? C.orange : C.border}`, background: onglet === k ? C.orange : C.white,
            color: onglet === k ? C.white : C.blue, fontWeight: 700, fontSize: '0.82rem', cursor: 'pointer', fontFamily: 'inherit',
          }}>{l} ({n})</button>
        })}
      </div>
      {!liste ? <Chargement /> : !visibles.length ? (
        <Carte><p style={{ color: C.muted, margin: 0, textAlign: 'center' }}>{onglet === 'a_faire' ? 'Aucun quiz à compléter pour le moment.' : 'Rien à afficher ici.'}</p></Carte>
      ) : (
        <div style={{ display: 'grid', gap: 10 }}>
          {pg.lignes.map((q) => (
            <Carte key={q.id} style={{ padding: 16 }}>
              <div style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
                <div style={{ flex: 1, minWidth: 220 }}>
                  <div style={{ fontWeight: 700, color: C.navy }}>{q.titre}</div>
                  <div style={{ fontSize: '0.8rem', color: C.muted }}>
                    {[q.formation, `${q.nbQuestions} question(s)`, q.dureeMinutes ? `${q.dureeMinutes} min` : null, q.dateLimite ? `avant le ${dateHeure(q.dateLimite)}` : null].filter(Boolean).join(' · ')}
                  </div>
                </div>
                <StatutAffectation s={q.statut} libelle={q.libelleStatut} />
                {q.resultat && <strong style={{ color: C.navy }}>{String(q.resultat.score).replace('.', ',')} / {q.resultat.scoreMax} ({fmt(q.resultat.pourcentage, ' %')})</strong>}
                <Bouton variante={['non_commence', 'en_cours'].includes(q.statut) ? 'primaire' : 'secondaire'} onClick={() => setParams({ id: q.id })}>
                  {q.statut === 'non_commence' ? 'Ouvrir' : q.statut === 'en_cours' ? 'Reprendre' : 'Consulter'}
                </Bouton>
              </div>
            </Carte>
          ))}
          <Pagination page={pg.page} pages={pg.pages} total={pg.total} onPage={setPage} libelle="quiz" />
        </div>
      )}
    </div>
  )
}

function restant(fin) {
  const ms = new Date(fin).getTime() - Date.now()
  return ms
}
const mmss = (ms) => { const s = Math.max(0, Math.floor(ms / 1000)); return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}` }

function PassageQuiz({ id, onRetour }) {
  const [q, setQ] = useState(null)
  const [reponses, setReponses] = useState({})
  const [erreur, setErreur] = useState('')
  const [etatSauvegarde, setEtat] = useState('')
  const [confirmer, setConfirmer] = useState(false)
  const [envoi, setEnvoi] = useState(false)
  const [maintenant, setMaintenant] = useState(Date.now())
  const enAttente = useRef(null)
  const minuterie = useRef(null)
  const soumisAuto = useRef(false)

  const charger = useCallback(() => get(`/api/quiz/mes-quiz/${id}`).then((r) => { setQ(r.quiz); setReponses(r.quiz.reponses || {}) }).catch((e) => setErreur(e.message)), [id])
  useEffect(() => { charger() }, [charger])
  useEffect(() => { const t = setInterval(() => setMaintenant(Date.now()), 1000); return () => clearInterval(t) }, [])

  // Enregistrement différé (0,8 s après la dernière saisie), et immédiat en quittant la page.
  const sauvegarder = useCallback(async (rep) => {
    enAttente.current = null
    setEtat('Enregistrement…')
    try {
      const r = await put(`/api/quiz/mes-quiz/${id}/reponses`, { reponses: rep })
      setEtat(`Enregistré à ${new Date(r.derniereSauvegarde).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}`)
    } catch (e) { setEtat(''); setErreur(e.message); if (e.payload?.quiz) setQ(e.payload.quiz) }
  }, [id])
  useEffect(() => () => { if (enAttente.current) { clearTimeout(minuterie.current); sauvegarder(enAttente.current) } }, [sauvegarder])
  // Fermeture de l'onglet pendant le délai d'enregistrement : avertissement.
  useEffect(() => {
    const avant = (e) => { if (enAttente.current) { e.preventDefault(); e.returnValue = '' } }
    window.addEventListener('beforeunload', avant)
    return () => window.removeEventListener('beforeunload', avant)
  }, [])

  const repondre = (qid, v) => {
    const rep = { ...reponses, [qid]: v }
    setReponses(rep)
    enAttente.current = rep
    setEtat('Modifications non enregistrées…')
    clearTimeout(minuterie.current)
    minuterie.current = setTimeout(() => sauvegarder(rep), 800)
  }

  const commencer = async () => {
    setErreur('')
    try { const r = await post(`/api/quiz/mes-quiz/${id}/commencer`); setQ(r.quiz); setReponses(r.quiz.reponses || {}) } catch (e) { setErreur(e.message) }
  }
  const soumettre = useCallback(async () => {
    setEnvoi(true); setErreur(''); clearTimeout(minuterie.current); enAttente.current = null
    try { const r = await post(`/api/quiz/mes-quiz/${id}/soumettre`, { reponses }); setQ(r.quiz); setConfirmer(false) } catch (e) { setErreur(e.message); if (e.payload?.quiz) setQ(e.payload.quiz) } finally { setEnvoi(false) }
  }, [id, reponses])

  // Fin du temps imparti : envoi automatique des réponses déjà saisies.
  const reste = q?.finChrono ? restant(q.finChrono) : null
  useEffect(() => {
    if (q?.statut === 'en_cours' && reste !== null && reste <= 0 && !soumisAuto.current) { soumisAuto.current = true; soumettre() }
  }, [q, reste, maintenant, soumettre])

  if (!q) return erreur ? <div><Bouton variante="lien" onClick={onRetour}><ArrowLeft size={15} /> Mes Quiz</Bouton><Alerte>{erreur}</Alerte></div> : <Chargement />
  const ouvert = q.dateOuverture ? new Date(q.dateOuverture).getTime() <= maintenant : true
  const nbRepondues = q.questions.filter((x) => reponses[x.id] !== undefined && reponses[x.id] !== '' && !(Array.isArray(reponses[x.id]) && !reponses[x.id].length)).length
  const lecture = q.statut !== 'en_cours'
  const corr = q.resultat?.correction

  return (
    <div style={{ display: 'grid', gap: 16, maxWidth: 860 }}>
      <Bouton variante="lien" onClick={onRetour} style={{ justifySelf: 'start' }}><ArrowLeft size={15} /> Mes Quiz</Bouton>
      <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start', flexWrap: 'wrap' }}>
        <div style={{ flex: 1 }}>
          <h1 style={{ fontSize: '1.4rem', fontWeight: 800, color: C.navy, margin: 0 }}>{q.titre}</h1>
          <p style={{ color: C.muted, margin: '4px 0 0', fontSize: '0.86rem' }}>{[q.formation, `${q.nbQuestions} question(s)`, `${q.pointsMax} point(s)`, q.dureeMinutes ? `${q.dureeMinutes} min` : null, q.dateLimite ? `à rendre avant le ${dateHeure(q.dateLimite)}` : null].filter(Boolean).join(' · ')}</p>
        </div>
        <StatutAffectation s={q.statut} libelle={q.libelleStatut} />
      </div>
      <Alerte>{erreur}</Alerte>

      {q.statut === 'non_commence' && (
        <Carte>
          {q.description && <p style={{ marginTop: 0 }}>{q.description}</p>}
          {q.objectif && <p style={{ color: C.muted, fontSize: '0.86rem' }}>Objectif : {q.objectif}</p>}
          {q.dureeMinutes && <Alerte type="info">Vous disposerez de {q.dureeMinutes} minutes à partir du moment où vous commencez. À la fin du temps, vos réponses déjà saisies seront envoyées automatiquement.</Alerte>}
          {!ouvert ? <Alerte type="info">Ce quiz ouvre le {dateHeure(q.dateOuverture)}.</Alerte>
            : <Bouton onClick={commencer}><Play size={15} /> Commencer le quiz</Bouton>}
        </Carte>
      )}
      {q.statut === 'expire' && <Alerte>La date limite de ce quiz est dépassée{q.commenceLe ? ' ; vos réponses enregistrées sont conservées' : ''}.</Alerte>}
      {['soumis', 'corrige'].includes(q.statut) && <Alerte type="info">Vos réponses ont été envoyées le {dateHeure(q.soumisLe)}. Votre résultat apparaîtra ici lorsqu'il sera publié.</Alerte>}
      {q.resultat && (
        <Carte>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <CheckCircle2 size={28} color={C.success} />
            <div>
              <div style={{ fontSize: '1.5rem', fontWeight: 800, color: C.navy }}>{String(q.resultat.score).replace('.', ',')} / {q.resultat.scoreMax} <span style={{ fontSize: '1rem', color: C.muted }}>({fmt(q.resultat.pourcentage, ' %')})</span></div>
              <div style={{ fontSize: '0.8rem', color: C.muted }}>Résultat publié le {dateHeure(q.resultat.publieLe)}</div>
            </div>
          </div>
        </Carte>
      )}

      {q.documentIds?.length > 0 && q.statut !== 'non_commence' && <DocumentsJoints ids={q.documentIds} />}

      {q.statut === 'en_cours' && (
        <div style={{ position: 'sticky', top: 0, zIndex: 5, display: 'flex', gap: 12, alignItems: 'center', background: C.white, border: `1px solid ${C.border}`, borderRadius: 10, padding: '10px 14px', flexWrap: 'wrap' }}>
          <span style={{ fontSize: '0.85rem', color: C.text }}>{nbRepondues} / {q.questions.length} répondue(s)</span>
          <span role="status" style={{ fontSize: '0.8rem', color: C.muted, display: 'inline-flex', alignItems: 'center', gap: 4 }}><Save size={13} /> {etatSauvegarde || 'Réponses enregistrées sur le serveur'}</span>
          <span style={{ flex: 1 }} />
          {reste !== null && <span aria-live="polite" style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontWeight: 800, color: reste < 60000 ? C.danger : C.navy }}><Clock size={15} /> {mmss(reste)}</span>}
          <Bouton onClick={() => setConfirmer(true)}><Send size={15} /> Envoyer mes réponses</Bouton>
        </div>
      )}

      {q.questions.length > 0 && (
        <ol style={{ paddingLeft: 0, listStyle: 'none', display: 'grid', gap: 12, margin: 0 }}>
          {q.questions.map((x, i) => {
            const c = corr?.[x.id]
            return (
              <li key={x.id}>
                <Carte style={{ padding: 16 }}>
                  <fieldset disabled={lecture} style={{ border: 'none', padding: 0, margin: 0 }}>
                    <legend style={{ fontWeight: 700, color: C.navy, marginBottom: 8 }}>{i + 1}. {x.enonce} <span style={{ fontWeight: 400, fontSize: '0.78rem', color: C.muted }}>({x.points} pt)</span></legend>
                    <ChampReponse q={x} valeur={reponses[x.id]} onChange={(v) => repondre(x.id, v)} />
                  </fieldset>
                  {c && (
                    <div style={{ marginTop: 8, fontSize: '0.82rem', color: c.points === x.points ? C.success : c.points > 0 ? C.orange : C.danger }}>
                      {c.points} / {x.points}{c.commentaire ? <span style={{ color: C.text }}> — {c.commentaire}</span> : ''}
                    </div>
                  )}
                </Carte>
              </li>
            )
          })}
        </ol>
      )}
      <Confirmation ouverte={confirmer} titre="Envoyer vos réponses ?" libelle="Envoyer" chargement={envoi}
        message={`${nbRepondues} question(s) sur ${q.questions.length} ont une réponse. Une fois envoyées, vos réponses ne pourront plus être modifiées.`}
        onAnnuler={() => setConfirmer(false)} onConfirmer={soumettre} />
    </div>
  )
}

function ChampReponse({ q, valeur, onChange }) {
  const opt = { display: 'flex', gap: 8, alignItems: 'center', padding: '8px 10px', border: `1px solid ${C.border}`, borderRadius: 8, cursor: 'pointer', fontSize: '0.88rem' }
  if (q.type === 'choix_unique') return <div style={{ display: 'grid', gap: 6 }}>{q.options.map((o) => <label key={o.id} style={{ ...opt, borderColor: o.correcte ? C.success : C.border }}><input type="radio" name={q.id} checked={valeur === o.id} onChange={() => onChange(o.id)} /> {o.texte}{o.correcte ? ' ✔' : ''}</label>)}</div>
  if (q.type === 'choix_multiple') {
    const v = Array.isArray(valeur) ? valeur : []
    return <div style={{ display: 'grid', gap: 6 }}>{q.options.map((o) => <label key={o.id} style={{ ...opt, borderColor: o.correcte ? C.success : C.border }}><input type="checkbox" checked={v.includes(o.id)} onChange={(e) => onChange(e.target.checked ? [...v, o.id] : v.filter((x) => x !== o.id))} /> {o.texte}{o.correcte ? ' ✔' : ''}</label>)}</div>
  }
  if (q.type === 'vrai_faux') return <div style={{ display: 'flex', gap: 8 }}>{[[true, 'Vrai'], [false, 'Faux']].map(([b, l]) => <label key={l} style={{ ...opt, borderColor: q.bonneReponse === b ? C.success : C.border }}><input type="radio" name={q.id} checked={valeur === b} onChange={() => onChange(b)} /> {l}</label>)}</div>
  if (q.type === 'reponse_courte') return <input aria-label="Votre réponse" value={valeur || ''} onChange={(e) => onChange(e.target.value)} maxLength={500} style={champ} />
  return <textarea aria-label="Votre réponse" rows={5} value={valeur || ''} onChange={(e) => onChange(e.target.value)} maxLength={10000} style={{ ...champ, resize: 'vertical' }} />
}

function DocumentsJoints({ ids }) {
  const [docs, setDocs] = useState([])
  useEffect(() => { Promise.all(ids.map((i) => get(`/api/fichiers/${i}`).then((r) => r.document).catch(() => null))).then((l) => setDocs(l.filter(Boolean))) }, [ids])
  if (!docs.length) return null
  return (
    <Carte titre="Documents joints">
      <ul style={{ margin: 0, paddingLeft: 0, listStyle: 'none', display: 'grid', gap: 6 }}>
        {docs.map((d) => <li key={d.id}><Bouton variante="lien" onClick={() => telechargerFichier(`/api/fichiers/${d.id}/telecharger`, d.nom)}><Paperclip size={14} /> {d.nom}</Bouton></li>)}
      </ul>
    </Carte>
  )
}
