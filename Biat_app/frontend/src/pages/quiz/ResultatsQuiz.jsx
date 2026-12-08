// Réponses et résultats des quiz (Administrateur : tous ; Formateur : ses
// participants). Indicateurs, répartition des scores, réponses par question,
// non-répondants, correction manuelle, publication, exports Excel et PDF.
// API : GET /api/quiz/:id/resultats, PUT /api/quiz/:id/affectations/:aid/correction,
//       POST /api/quiz/:id/publier-resultats, /relancer, GET /export.xlsx|pdf
import React, { useCallback, useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Users, Inbox, Hourglass, Percent, Target, PenLine, FileSpreadsheet, FileDown, BellRing, Megaphone, Search } from 'lucide-react'
import { get, post, put } from '../../services/apiClient.js'
import { C, champ, etiquette, Bouton, Alerte, Modale, Pastille, Carte, Chargement } from '../../components/ui/kit.jsx'
import { Tuile, GrilleTuiles, Barres, Tableau, fmt, telechargerFichier } from '../../components/pedagogie/Indicateurs.jsx'
import Pagination, { paginer } from '../../components/ui/Pagination.jsx'
import { dateHeure } from '../../components/documents/format.js'
import { StatutQuiz } from './GestionQuiz.jsx'

export const COULEURS_AFFECTATION = {
  non_commence: ['#475569', '#E2E8F0'], en_cours: ['#1D4ED8', '#DBEAFE'], soumis: ['#B45309', '#FEF3C7'],
  corrige: ['#7C3AED', '#EDE9FE'], publie: ['#15803D', '#DCFCE7'], expire: ['#B91C1C', '#FEE2E2'],
}
export const StatutAffectation = ({ s, libelle }) => { const [c, f] = COULEURS_AFFECTATION[s] || COULEURS_AFFECTATION.non_commence; return <Pastille couleur={c} fond={f}>{libelle}</Pastille> }

const valeurReponse = (q, v) => {
  if (v === undefined || v === null || v === '' || (Array.isArray(v) && !v.length)) return <em style={{ color: C.muted }}>Sans réponse</em>
  if (q.type === 'vrai_faux') return v ? 'Vrai' : 'Faux'
  if (q.options) return [].concat(v).map((id) => (q.options.find((o) => o.id === id) || {}).texte || '?').join(' ; ')
  return <span style={{ whiteSpace: 'pre-wrap' }}>{String(v)}</span>
}

export default function ResultatsQuiz({ role }) {
  const [params, setParams] = useSearchParams()
  const [liste, setListe] = useState(null)
  const [d, setD] = useState(null)
  const [erreur, setErreur] = useState('')
  const [succes, setSucces] = useState('')
  const [filtre, setFiltre] = useState({ q: '', statut: '' })
  const [page, setPage] = useState(1)
  const [copie, setCopie] = useState(null)
  const quizId = params.get('quiz') || ''

  useEffect(() => { get('/api/quiz').then((r) => setListe(r.quiz.filter((q) => q.destinataires > 0))).catch((e) => setErreur(e.message)) }, [])
  const charger = useCallback(() => {
    if (!quizId) { setD(null); return }
    setErreur('')
    get(`/api/quiz/${quizId}/resultats`).then(setD).catch((e) => setErreur(e.message))
  }, [quizId])
  useEffect(() => { charger() }, [charger])
  useEffect(() => { if (!quizId && liste && liste.length) setParams({ quiz: liste[0].id }, { replace: true }) }, [quizId, liste, setParams])

  const notifier = (m) => { setSucces(m); setTimeout(() => setSucces(''), 6000) }
  const action = async (fn) => { try { const r = await fn(); notifier(r.message); charger() } catch (e) { setErreur(e.message) } }
  const exporter = async (format) => {
    try { await telechargerFichier(`/api/quiz/${quizId}/export.${format}`, `resultats-quiz-${quizId}.${format}`) } catch (e) { setErreur(e.message) }
  }
  const ouvrirCopie = async (aid) => { try { setCopie(await get(`/api/quiz/${quizId}/affectations/${aid}`)) } catch (e) { setErreur(e.message) } }

  const r = d?.resultats
  const lignes = useMemo(() => (r?.lignes || []).filter((l) =>
    (!filtre.statut || l.statut === filtre.statut) && (!filtre.q || `${l.nom} ${l.email} ${l.societe}`.toLowerCase().includes(filtre.q.toLowerCase()))), [r, filtre])
  const pg = paginer(lignes, page)

  return (
    <div style={{ display: 'grid', gap: 18 }}>
      <div>
        <h1 style={{ fontSize: '1.5rem', fontWeight: 800, color: C.navy, margin: 0 }}>{role === 'admin' ? 'Réponses et résultats' : 'Résultats des participants'}</h1>
        <p style={{ color: C.muted, margin: '4px 0 0' }}>Les questions fermées sont corrigées automatiquement ; les questions ouvertes attendent votre correction. Un collaborateur ne voit son résultat qu'après publication.</p>
      </div>
      <Alerte>{erreur}</Alerte>
      <Alerte type="succes">{succes}</Alerte>

      <Carte>
        <label style={etiquette} htmlFor="choix-quiz">Quiz</label>
        {!liste ? <Chargement /> : !liste.length ? <p style={{ color: C.muted, margin: 0 }}>Aucun quiz n'a encore été envoyé.</p> : (
          <select id="choix-quiz" value={quizId} onChange={(e) => { setParams({ quiz: e.target.value }); setPage(1) }} style={{ ...champ, maxWidth: 520 }}>
            {liste.map((q) => <option key={q.id} value={q.id}>{q.titre}{q.formation ? ` — ${q.formation}` : ''} ({q.reponsesRecues}/{q.destinataires})</option>)}
          </select>
        )}
      </Carte>

      {quizId && !d && !erreur && <Chargement />}
      {d && r && (
        <>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <StatutQuiz s={d.quiz.statut} libelle={d.quiz.libelleStatut} />
            <span style={{ color: C.muted, fontSize: '0.85rem' }}>{d.quiz.nbQuestions} question(s) · {d.quiz.pointsMax} point(s){d.quiz.dateLimite ? ` · date limite ${dateHeure(d.quiz.dateLimite)}` : ''}</span>
            <span style={{ flex: 1 }} />
            <Bouton variante="secondaire" onClick={() => exporter('xlsx')}><FileSpreadsheet size={15} /> Export Excel</Bouton>
            <Bouton variante="secondaire" onClick={() => exporter('pdf')}><FileDown size={15} /> Export PDF</Bouton>
            {d.quiz.statut === 'publie' && r.enAttente > 0 && <Bouton variante="secondaire" onClick={() => action(() => post(`/api/quiz/${quizId}/relancer`))}><BellRing size={15} /> Relancer les non-répondants</Bouton>}
            <Bouton onClick={() => action(() => post(`/api/quiz/${quizId}/publier-resultats`, {}))} disabled={!r.lignes.some((l) => l.statut === 'corrige')}><Megaphone size={15} /> Publier les résultats corrigés</Bouton>
          </div>

          <GrilleTuiles min={170}>
            <Tuile icone={Users} libelle="Destinataires" valeur={r.destinataires} detail={`${r.participants} ont commencé`} />
            <Tuile icone={Inbox} libelle="Réponses reçues" valeur={r.reponsesRecues} accent={C.orange} />
            <Tuile icone={Hourglass} libelle="En attente" valeur={r.enAttente} detail={r.expires ? `${r.expires} expiré(s)` : undefined} />
            <Tuile icone={Percent} libelle="Taux de participation" valeur={fmt(r.tauxParticipation, ' %')} />
            <Tuile icone={Target} libelle="Score moyen" valeur={fmt(r.scoreMoyen, ' %')} detail="copies entièrement corrigées" />
            <Tuile icone={PenLine} libelle="À corriger" valeur={r.aCorriger} accent={r.aCorriger ? C.orange : C.blue} />
          </GrilleTuiles>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 16 }}>
            <Carte titre="Répartition des scores">
              {r.repartition.every((t) => !t.effectif) ? <p style={{ color: C.muted, fontSize: '0.85rem' }}>Aucune copie corrigée pour l'instant.</p>
                : <Barres donnees={r.repartition} x="tranche" y="effectif" libelleY="Collaborateurs" />}
            </Carte>
            <Carte titre="Non-répondants">
              {!r.nonRepondants.length ? <p style={{ color: C.muted, fontSize: '0.85rem' }}>Tous les destinataires ont répondu.</p> : (
                <ul style={{ margin: 0, paddingLeft: 18, fontSize: '0.85rem', maxHeight: 240, overflowY: 'auto' }}>
                  {r.nonRepondants.map((l) => <li key={l.affectationId}>{l.nom} <span style={{ color: C.muted }}>· {l.email}</span> — <StatutAffectation s={l.statut} libelle={l.libelleStatut} /></li>)}
                </ul>
              )}
            </Carte>
          </div>

          <Carte titre="Réponses par question">
            <Tableau cle="id" minWidth={700} lignes={r.parQuestion} colonnes={[
              ['numero', 'N°'],
              ['enonce', 'Question', (v, l) => <span><strong style={{ color: C.navy }}>{v}</strong><span style={{ display: 'block', fontSize: '0.75rem', color: C.muted }}>{l.libelleType} · {l.points} pt</span>
                {l.options && <span style={{ display: 'block', fontSize: '0.76rem', marginTop: 4 }}>{l.options.map((o) => `${o.correcte ? '✔ ' : ''}${o.texte} : ${o.choisie}`).join(' · ')}</span>}
                {l.repartition && <span style={{ display: 'block', fontSize: '0.76rem', marginTop: 4 }}>Vrai : {l.repartition.vrai} · Faux : {l.repartition.faux}</span>}</span>],
              ['reponses', 'Réponses'], ['corrigees', 'Corrigées'], ['tauxReussite', 'Réussite', (v) => fmt(v, ' %')],
            ]} />
          </Carte>

          <Carte titre="Résultats individuels">
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 10 }}>
              <div style={{ position: 'relative', flex: '1 1 220px' }}>
                <Search size={16} style={{ position: 'absolute', left: 10, top: 12, color: C.muted }} />
                <input aria-label="Rechercher un participant" placeholder="Nom, e-mail, société…" value={filtre.q} onChange={(e) => { setFiltre({ ...filtre, q: e.target.value }); setPage(1) }} style={{ ...champ, paddingLeft: 32 }} />
              </div>
              <select aria-label="Filtrer par statut" value={filtre.statut} onChange={(e) => { setFiltre({ ...filtre, statut: e.target.value }); setPage(1) }} style={{ ...champ, flex: '0 1 220px' }}>
                <option value="">Tous les statuts</option>
                {Object.entries({ non_commence: 'Non commencé', en_cours: 'En cours', soumis: 'Soumis', corrige: 'Corrigé', publie: 'Publié', expire: 'Expiré' }).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
            </div>
            <Tableau cle="affectationId" minWidth={760} lignes={pg.lignes} vide="Aucun résultat pour ces filtres." colonnes={[
              ['nom', 'Collaborateur', (v, l) => <span><strong style={{ color: C.navy }}>{v}</strong><span style={{ display: 'block', fontSize: '0.75rem', color: C.muted }}>{l.email}{l.societe ? ` · ${l.societe}` : ''}</span></span>],
              ['statut', 'Statut', (v, l) => <StatutAffectation s={v} libelle={l.libelleStatut} />],
              ['soumisLe', 'Soumis le', (v) => (v ? dateHeure(v) : '—')],
              ['score', 'Score', (v, l) => (v === null || v === undefined ? '—' : `${String(v).replace('.', ',')} / ${l.scoreMax} (${fmt(l.pourcentage, ' %')})`)],
              ['affectationId', '', (v, l) => (['soumis', 'corrige', 'publie'].includes(l.statut) ? <Bouton variante="lien" onClick={() => ouvrirCopie(v)}>{l.statut === 'soumis' ? 'Corriger' : 'Voir la copie'}</Bouton> : null)],
            ]} />
            <Pagination page={pg.page} pages={pg.pages} total={pg.total} onPage={setPage} libelle="destinataire(s)" />
          </Carte>
        </>
      )}
      {copie && <CorrectionCopie donnees={copie} quizId={quizId} onFermer={() => setCopie(null)} onEnregistre={(m) => { setCopie(null); notifier(m); charger() }} />}
    </div>
  )
}

function CorrectionCopie({ donnees, quizId, onFermer, onEnregistre }) {
  const { quiz, affectation: a } = donnees
  const [saisies, setSaisies] = useState(() => Object.fromEntries(quiz.questions.map((q) => [q.id, { points: a.correction?.[q.id]?.points ?? '', commentaire: a.correction?.[q.id]?.commentaire || '' }])))
  const [erreur, setErreur] = useState('')
  const [enCours, setEnCours] = useState(false)
  const manuelle = (q) => q.type === 'ouverte' || (q.type === 'reponse_courte' && !(q.reponsesAcceptees || []).length)
  const enregistrer = async () => {
    setEnCours(true); setErreur('')
    try {
      const corrections = Object.fromEntries(quiz.questions.map((q) => [q.id, manuelle(q) ? { points: saisies[q.id].points === '' ? null : Number(saisies[q.id].points), commentaire: saisies[q.id].commentaire } : { commentaire: saisies[q.id].commentaire }]))
      const r = await put(`/api/quiz/${quizId}/affectations/${a.affectationId}/correction`, { corrections })
      onEnregistre(r.restantes ? `Correction enregistrée. ${r.restantes} question(s) restent à noter.` : 'Copie corrigée. Publiez le résultat pour que le collaborateur le voie.')
    } catch (e) { setErreur(e.message) } finally { setEnCours(false) }
  }
  return (
    <Modale titre={`Copie de ${a.nom}`} ouverte onFermer={onFermer} largeur={760}>
      <p style={{ marginTop: 0, fontSize: '0.84rem', color: C.muted }}>
        Soumise le {dateHeure(a.soumisLe)}{a.soumisAutomatiquement ? ' (automatiquement à la fin du temps imparti)' : ''} · <StatutAffectation s={a.statut} libelle={a.libelleStatut} /> · Score : {a.score === null ? 'en attente de correction' : `${a.score} / ${a.scoreMax}`}
      </p>
      <Alerte>{erreur}</Alerte>
      <ol style={{ paddingLeft: 18, display: 'grid', gap: 14 }}>
        {quiz.questions.map((q) => {
          const c = a.correction?.[q.id]
          return (
            <li key={q.id}>
              <div style={{ fontWeight: 600, color: C.navy }}>{q.enonce} <span style={{ fontWeight: 400, color: C.muted, fontSize: '0.78rem' }}>({q.points} pt)</span></div>
              <div style={{ background: C.gray50, borderRadius: 8, padding: '8px 10px', margin: '6px 0', fontSize: '0.86rem' }}>{valeurReponse(q, a.reponses?.[q.id])}</div>
              {manuelle(q) ? (
                <div style={{ display: 'grid', gridTemplateColumns: '120px 1fr', gap: 8 }}>
                  <input aria-label={`Note sur ${q.points}`} type="number" min={0} max={q.points} step={0.5} placeholder={`/ ${q.points}`} value={saisies[q.id].points} onChange={(e) => setSaisies({ ...saisies, [q.id]: { ...saisies[q.id], points: e.target.value } })} style={champ} />
                  <input aria-label="Commentaire" placeholder="Commentaire pour le collaborateur (facultatif)" value={saisies[q.id].commentaire} onChange={(e) => setSaisies({ ...saisies, [q.id]: { ...saisies[q.id], commentaire: e.target.value } })} style={champ} />
                </div>
              ) : (
                <div style={{ fontSize: '0.8rem', color: c?.juste ? C.success : C.danger }}>Correction automatique : {c ? `${c.points} / ${q.points}` : '—'}</div>
              )}
            </li>
          )
        })}
      </ol>
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
        <Bouton variante="secondaire" onClick={onFermer}>Fermer</Bouton>
        <Bouton chargement={enCours} onClick={enregistrer}>Enregistrer la correction</Bouton>
      </div>
    </Modale>
  )
}
