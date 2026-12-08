// Gestion des quiz (Administrateur : « Gestion des Quiz » ; Formateur : « Quiz et
// questionnaires »). Liste, création et modification, aperçu, envoi ciblé.
// API : /api/quiz (voir backend/Routes/quizRoutes.js). Le serveur contrôle le
// périmètre : un formateur ne voit et n'envoie qu'à ses participants.
import React, { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Plus, Pencil, Eye, Send, Copy, Trash2, BarChart3, Lock, Unlock, Search, ArrowUp, ArrowDown, X, Paperclip, Users, Layers, GraduationCap, Globe2, CheckSquare, Square } from 'lucide-react'
import { get, post, put, del } from '../../services/apiClient.js'
import { C, champ, etiquette, Bouton, Alerte, Modale, Confirmation, Pastille, Carte, Chargement } from '../../components/ui/kit.jsx'
import Pagination, { paginer } from '../../components/ui/Pagination.jsx'
import SelecteurDocuments from '../../components/documents/SelecteurDocuments.jsx'
import { dateHeure, versChampDate, depuisChampDate } from '../../components/documents/format.js'

export const COULEURS_QUIZ = {
  brouillon: ['#475569', '#E2E8F0'], publie: ['#15803D', '#DCFCE7'], ferme: ['#B45309', '#FEF3C7'], archive: ['#64748B', '#F1F5F9'],
}
export const StatutQuiz = ({ s, libelle }) => { const [c, f] = COULEURS_QUIZ[s] || COULEURS_QUIZ.brouillon; return <Pastille couleur={c} fond={f}>{libelle || s}</Pastille> }

const TYPES = {
  choix_unique: 'QCM — choix unique', choix_multiple: 'QCM — choix multiples', vrai_faux: 'Vrai / Faux',
  reponse_courte: 'Réponse courte', ouverte: 'Question ouverte',
}
let compteur = 0
const nouvelId = (p) => `${p}${Date.now().toString(36)}${(compteur++).toString(36)}`
const nouvelleQuestion = (type) => {
  const base = { id: nouvelId('q'), type, enonce: '', points: type === 'ouverte' ? 4 : 1 }
  if (type === 'choix_unique' || type === 'choix_multiple') return { ...base, options: [{ id: nouvelId('o'), texte: '', correcte: false }, { id: nouvelId('o'), texte: '', correcte: false }] }
  if (type === 'vrai_faux') return { ...base, bonneReponse: null }
  if (type === 'reponse_courte') return { ...base, reponsesAcceptees: [] }
  return base
}

export default function GestionQuiz({ role }) {
  const [params, setParams] = useSearchParams()
  const [liste, setListe] = useState(null)
  const [meta, setMeta] = useState(null)
  const [erreur, setErreur] = useState('')
  const [succes, setSucces] = useState('')
  const [filtre, setFiltre] = useState({ q: '', statut: '', formationId: '' })
  const [page, setPage] = useState(1)
  const [edition, setEdition] = useState(null) // quiz complet en cours d'édition
  const [apercu, setApercu] = useState(null)
  const [envoi, setEnvoi] = useState(null)
  const [aSupprimer, setASupprimer] = useState(null)
  const base = role === 'admin' ? '/admin' : '/formateur'
  const lienResultats = role === 'admin' ? `${base}/quiz-resultats` : `${base}/resultats`

  const charger = useCallback(() => {
    setErreur('')
    get('/api/quiz').then((r) => setListe(r.quiz)).catch((e) => setErreur(e.message))
  }, [])
  useEffect(() => { charger(); get('/api/quiz/meta').then(setMeta).catch((e) => setErreur(e.message)) }, [charger])

  // Ouverture directe : ?nouveau=1, ?modifier=<id>, ?envoyer=<id>
  useEffect(() => {
    if (params.get('nouveau')) { setEdition({ titre: '', description: '', objectif: '', formationId: '', questions: [], documentIds: [], afficherCorrection: true }); setParams({}, { replace: true }) }
    const id = params.get('modifier') || params.get('envoyer')
    if (id) {
      get(`/api/quiz/${id}`).then((r) => (params.get('modifier') ? setEdition(r.quiz) : setEnvoi(r.quiz))).catch((e) => setErreur(e.message))
      setParams({}, { replace: true })
    }
  }, [params, setParams])

  const notifier = (m) => { setSucces(m); setTimeout(() => setSucces(''), 6000) }
  const ouvrir = async (id, mode) => {
    try {
      const r = await get(`/api/quiz/${id}`)
      if (mode === 'edition') setEdition(r.quiz)
      else if (mode === 'apercu') setApercu(r.quiz)
      else setEnvoi(r.quiz)
    } catch (e) { setErreur(e.message) }
  }
  const action = async (fn, message) => {
    try { const r = await fn(); notifier(r.message || message); charger() } catch (e) { setErreur(e.message) }
  }

  const filtres = useMemo(() => (liste || []).filter((q) =>
    (!filtre.q || `${q.titre} ${q.description}`.toLowerCase().includes(filtre.q.toLowerCase()))
    && (!filtre.statut || q.statut === filtre.statut)
    && (!filtre.formationId || String(q.formationId) === String(filtre.formationId))), [liste, filtre])
  const pg = paginer(filtres, page)

  if (edition) {
    return <EditeurQuiz quiz={edition} meta={meta} role={role} onFermer={() => { setEdition(null); charger() }}
      onEnregistre={(q, m) => { setEdition(q); notifier(m) }} onEnvoyer={(q) => { setEdition(null); setEnvoi(q); charger() }} />
  }

  return (
    <div style={{ display: 'grid', gap: 18 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', gap: 12, flexWrap: 'wrap' }}>
        <div>
          <h1 style={{ fontSize: '1.5rem', fontWeight: 800, color: C.navy, margin: 0 }}>{role === 'admin' ? 'Gestion des Quiz' : 'Quiz et questionnaires'}</h1>
          <p style={{ color: C.muted, margin: '4px 0 0' }}>
            {role === 'admin' ? 'Créez un quiz, prévisualisez-le, puis envoyez-le aux collaborateurs choisis : un ou plusieurs, un groupe ou une formation.' : 'Quiz de vos formations, envoyés à vos participants uniquement.'}
          </p>
        </div>
        <Bouton onClick={() => setEdition({ titre: '', description: '', objectif: '', formationId: '', questions: [], documentIds: [], afficherCorrection: true })}><Plus size={16} /> Nouveau quiz</Bouton>
      </div>
      <Alerte>{erreur}</Alerte>
      <Alerte type="succes">{succes}</Alerte>

      <Carte>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 10, marginBottom: 14 }}>
          <div style={{ position: 'relative' }}>
            <Search size={16} style={{ position: 'absolute', left: 10, top: 12, color: C.muted }} />
            <input aria-label="Rechercher un quiz" placeholder="Rechercher un quiz…" value={filtre.q} onChange={(e) => { setFiltre({ ...filtre, q: e.target.value }); setPage(1) }} style={{ ...champ, paddingLeft: 32 }} />
          </div>
          <select aria-label="Filtrer par statut" value={filtre.statut} onChange={(e) => { setFiltre({ ...filtre, statut: e.target.value }); setPage(1) }} style={champ}>
            <option value="">Tous les statuts</option>
            {Object.entries(meta?.statuts || {}).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
          <select aria-label="Filtrer par formation" value={filtre.formationId} onChange={(e) => { setFiltre({ ...filtre, formationId: e.target.value }); setPage(1) }} style={champ}>
            <option value="">Toutes les formations</option>
            {(meta?.formations || []).map((f) => <option key={f.id} value={f.id}>{f.titre}</option>)}
          </select>
        </div>
        {!liste ? <Chargement /> : !filtres.length ? (
          <p style={{ color: C.muted, textAlign: 'center', padding: 20 }}>{liste.length ? 'Aucun quiz ne correspond à ces filtres.' : 'Aucun quiz pour le moment. Créez le premier avec « Nouveau quiz ».'}</p>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.85rem', minWidth: 820 }}>
              <thead><tr>{['Quiz', 'Formation', 'Statut', 'Questions', 'Destinataires', 'Réponses', 'Date limite', 'Actions'].map((h) => (
                <th key={h} style={{ textAlign: 'left', padding: '8px 10px', fontSize: '0.7rem', textTransform: 'uppercase', color: C.muted, borderBottom: `1px solid ${C.border}` }}>{h}</th>))}</tr></thead>
              <tbody>
                {pg.lignes.map((q) => (
                  <tr key={q.id} style={{ borderBottom: `1px solid ${C.gray50}` }}>
                    <td style={{ padding: '9px 10px' }}><div style={{ fontWeight: 700, color: C.navy }}>{q.titre}</div><div style={{ fontSize: '0.74rem', color: C.muted }}>par {q.auteur}</div></td>
                    <td style={{ padding: '9px 10px' }}>{q.formation || '—'}</td>
                    <td style={{ padding: '9px 10px' }}><StatutQuiz s={q.statut} libelle={q.libelleStatut} /></td>
                    <td style={{ padding: '9px 10px' }}>{q.nbQuestions} · {q.pointsMax} pt</td>
                    <td style={{ padding: '9px 10px' }}>{q.destinataires}</td>
                    <td style={{ padding: '9px 10px' }}>{q.reponsesRecues}{q.aCorriger ? <span style={{ color: C.orange, fontWeight: 700 }}> · {q.aCorriger} à corriger</span> : ''}</td>
                    <td style={{ padding: '9px 10px', whiteSpace: 'nowrap' }}>{q.dateLimite ? dateHeure(q.dateLimite) : '—'}</td>
                    <td style={{ padding: '6px 10px' }}>
                      <div style={{ display: 'flex', gap: 2, flexWrap: 'wrap' }}>
                        <Bouton variante="lien" title="Modifier" aria-label={`Modifier ${q.titre}`} onClick={() => ouvrir(q.id, 'edition')}><Pencil size={15} /></Bouton>
                        <Bouton variante="lien" title="Aperçu" aria-label={`Aperçu de ${q.titre}`} onClick={() => ouvrir(q.id, 'apercu')}><Eye size={15} /></Bouton>
                        {['brouillon', 'publie'].includes(q.statut) && <Bouton variante="lien" title="Envoyer" aria-label={`Envoyer ${q.titre}`} onClick={() => ouvrir(q.id, 'envoi')}><Send size={15} /></Bouton>}
                        {q.destinataires > 0 && <Link to={`${lienResultats}?quiz=${q.id}`} title="Résultats" aria-label={`Résultats de ${q.titre}`} style={{ color: C.blue, padding: '4px 6px', display: 'inline-flex' }}><BarChart3 size={15} /></Link>}
                        <Bouton variante="lien" title="Dupliquer" aria-label={`Dupliquer ${q.titre}`} onClick={() => action(() => post(`/api/quiz/${q.id}/dupliquer`), 'Quiz dupliqué (brouillon).')}><Copy size={15} /></Bouton>
                        {q.statut === 'publie' && <Bouton variante="lien" title="Fermer aux réponses" aria-label={`Fermer ${q.titre}`} onClick={() => action(() => post(`/api/quiz/${q.id}/fermer`), 'Quiz fermé aux réponses.')}><Lock size={15} /></Bouton>}
                        {['ferme', 'archive'].includes(q.statut) && <Bouton variante="lien" title="Rouvrir" aria-label={`Rouvrir ${q.titre}`} onClick={() => action(() => post(`/api/quiz/${q.id}/rouvrir`), 'Quiz rouvert.')}><Unlock size={15} /></Bouton>}
                        {q.statut !== 'archive' && <Bouton variante="lien" title="Supprimer" aria-label={`Supprimer ${q.titre}`} onClick={() => setASupprimer(q)} style={{ color: C.danger }}><Trash2 size={15} /></Bouton>}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <Pagination page={pg.page} pages={pg.pages} total={pg.total} onPage={setPage} libelle="quiz" />
      </Carte>

      {apercu && <ApercuQuiz quiz={apercu} onFermer={() => setApercu(null)} />}
      {envoi && <EnvoiQuiz quiz={envoi} meta={meta} role={role} onFermer={() => setEnvoi(null)} onEnvoye={(m) => { setEnvoi(null); notifier(m); charger() }} />}
      <Confirmation ouverte={!!aSupprimer} titre="Supprimer ce quiz ?" danger libelle="Supprimer"
        message={aSupprimer?.destinataires ? 'Ce quiz a déjà été envoyé : il sera archivé et toutes les réponses seront conservées.' : 'Ce brouillon n\'a jamais été envoyé : il sera supprimé définitivement.'}
        onAnnuler={() => setASupprimer(null)}
        onConfirmer={() => { const q = aSupprimer; setASupprimer(null); action(() => del(`/api/quiz/${q.id}`), 'Quiz supprimé.') }} />
    </div>
  )
}

// ── Éditeur ──────────────────────────────────────────────────────────────────
function EditeurQuiz({ quiz, meta, role, onFermer, onEnregistre, onEnvoyer }) {
  const [q, setQ] = useState(() => ({ ...quiz, formationId: quiz.formationId || '', questions: quiz.questions || [], documentIds: quiz.documentIds || [] }))
  const [erreur, setErreur] = useState('')
  const [manques, setManques] = useState(quiz.manques || [])
  const [enCours, setEnCours] = useState(false)
  const [selecteur, setSelecteur] = useState(false)
  const [documents, setDocuments] = useState([])
  const fige = (quiz.destinataires || 0) > 0
  useEffect(() => {
    if (!q.documentIds.length) { setDocuments([]); return }
    get('/api/fichiers/selecteur').then((r) => setDocuments(r.documents.filter((d) => q.documentIds.map(String).includes(String(d.id))))).catch(() => {})
  }, [q.documentIds])

  const maj = (champs) => setQ((x) => ({ ...x, ...champs }))
  const majQuestion = (i, champs) => setQ((x) => ({ ...x, questions: x.questions.map((qq, j) => (j === i ? { ...qq, ...champs } : qq)) }))
  const deplacer = (i, d) => setQ((x) => { const l = [...x.questions]; const [e] = l.splice(i, 1); l.splice(i + d, 0, e); return { ...x, questions: l } })

  const enregistrer = async (puisEnvoyer = false) => {
    setErreur(''); setEnCours(true)
    const corps = {
      titre: q.titre, description: q.description, objectif: q.objectif, formationId: q.formationId || null,
      dureeMinutes: q.dureeMinutes || null, dateOuverture: q.dateOuverture || null, dateLimite: q.dateLimite || null,
      afficherCorrection: q.afficherCorrection !== false, documentIds: q.documentIds,
      ...(fige ? {} : { questions: q.questions }),
    }
    try {
      const r = q.id ? await put(`/api/quiz/${q.id}`, corps) : await post('/api/quiz', corps)
      setQ({ ...r.quiz, formationId: r.quiz.formationId || '' })
      setManques(r.quiz.manques || [])
      if (puisEnvoyer) {
        if ((r.quiz.manques || []).length) setErreur('Complétez le quiz avant de l\'envoyer.')
        else onEnvoyer(r.quiz)
      } else onEnregistre(r.quiz, 'Brouillon enregistré.')
    } catch (e) { setErreur(e.message); if (e.payload?.manques) setManques(e.payload.manques) } finally { setEnCours(false) }
  }

  const totalPoints = q.questions.reduce((s, x) => s + (Number(x.points) || 0), 0)

  return (
    <div style={{ display: 'grid', gap: 16 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
        <h1 style={{ fontSize: '1.4rem', fontWeight: 800, color: C.navy, margin: 0 }}>{q.id ? `Modifier « ${quiz.titre} »` : 'Nouveau quiz'}</h1>
        <div style={{ display: 'flex', gap: 8 }}>
          <Bouton variante="secondaire" onClick={onFermer}>Retour à la liste</Bouton>
          <Bouton variante="secondaire" chargement={enCours} onClick={() => enregistrer(false)}>Enregistrer le brouillon</Bouton>
          <Bouton chargement={enCours} onClick={() => enregistrer(true)}><Send size={15} /> Enregistrer et envoyer…</Bouton>
        </div>
      </div>
      <Alerte>{erreur}</Alerte>
      {manques.length > 0 && q.id && <Alerte type="info">À compléter avant l'envoi : {manques.join(' ')}</Alerte>}

      <Carte titre="Informations">
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 12 }}>
          <div style={{ gridColumn: '1 / -1' }}>
            <label style={etiquette} htmlFor="qz-titre">Titre *</label>
            <input id="qz-titre" value={q.titre} onChange={(e) => maj({ titre: e.target.value })} style={champ} maxLength={200} />
          </div>
          <div style={{ gridColumn: '1 / -1' }}>
            <label style={etiquette} htmlFor="qz-desc">Description</label>
            <textarea id="qz-desc" rows={2} value={q.description || ''} onChange={(e) => maj({ description: e.target.value })} style={{ ...champ, resize: 'vertical' }} />
          </div>
          <div>
            <label style={etiquette} htmlFor="qz-formation">Formation {role === 'formateur' ? '*' : '(facultatif)'}</label>
            <select id="qz-formation" value={q.formationId} onChange={(e) => maj({ formationId: e.target.value })} style={champ}>
              <option value="">{role === 'formateur' ? 'Choisir une de mes formations' : 'Aucune (quiz transversal)'}</option>
              {(meta?.formations || []).map((f) => <option key={f.id} value={f.id}>{f.titre}</option>)}
            </select>
          </div>
          <div>
            <label style={etiquette} htmlFor="qz-objectif">Objectif pédagogique</label>
            <input id="qz-objectif" value={q.objectif || ''} onChange={(e) => maj({ objectif: e.target.value })} style={champ} />
          </div>
          <div>
            <label style={etiquette} htmlFor="qz-duree">Durée (minutes, facultatif)</label>
            <input id="qz-duree" type="number" min={1} max={600} value={q.dureeMinutes || ''} onChange={(e) => maj({ dureeMinutes: e.target.value ? Number(e.target.value) : null })} style={champ} />
          </div>
          <div>
            <label style={etiquette} htmlFor="qz-ouverture">Date d'ouverture</label>
            <input id="qz-ouverture" type="datetime-local" value={versChampDate(q.dateOuverture)} onChange={(e) => maj({ dateOuverture: depuisChampDate(e.target.value) })} style={champ} />
          </div>
          <div>
            <label style={etiquette} htmlFor="qz-limite">Date limite</label>
            <input id="qz-limite" type="datetime-local" value={versChampDate(q.dateLimite)} onChange={(e) => maj({ dateLimite: depuisChampDate(e.target.value) })} style={champ} />
          </div>
          <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.86rem', color: C.text, alignSelf: 'end', paddingBottom: 10 }}>
            <input type="checkbox" checked={q.afficherCorrection !== false} onChange={(e) => maj({ afficherCorrection: e.target.checked })} />
            Montrer la correction détaillée avec le résultat publié
          </label>
        </div>
        <div style={{ marginTop: 14, display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <Bouton variante="secondaire" onClick={() => setSelecteur(true)}><Paperclip size={15} /> Joindre des documents existants</Bouton>
          {documents.map((d) => (
            <Pastille key={d.id} couleur={C.blue} fond={C.blueLight}>{d.nom} <button type="button" aria-label={`Retirer ${d.nom}`} onClick={() => maj({ documentIds: q.documentIds.filter((x) => String(x) !== String(d.id)) })} style={{ border: 'none', background: 'none', cursor: 'pointer', color: C.blue, padding: 0, marginLeft: 4 }}><X size={12} /></button></Pastille>
          ))}
        </div>
      </Carte>

      <Carte titre={`Questions (${q.questions.length}) · ${totalPoints} point(s)`}>
        {fige && <Alerte type="info">Ce quiz a déjà été envoyé : ses questions sont figées pour garder les réponses cohérentes. Dupliquez-le pour créer une nouvelle version.</Alerte>}
        <div style={{ display: 'grid', gap: 12 }}>
          {q.questions.map((qq, i) => (
            <EditeurQuestion key={qq.id} q={qq} i={i} total={q.questions.length} fige={fige}
              onChange={(c) => majQuestion(i, c)} onSupprimer={() => maj({ questions: q.questions.filter((_, j) => j !== i) })} onDeplacer={(d) => deplacer(i, d)} />
          ))}
        </div>
        {!fige && (
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 14 }}>
            {Object.entries(TYPES).map(([t, l]) => <Bouton key={t} variante="secondaire" onClick={() => maj({ questions: [...q.questions, nouvelleQuestion(t)] })}><Plus size={14} /> {l}</Bouton>)}
          </div>
        )}
      </Carte>
      <SelecteurDocuments ouvert={selecteur} dejaChoisis={q.documentIds} onFermer={() => setSelecteur(false)} onValider={(ids) => { maj({ documentIds: ids }); setSelecteur(false) }} />
    </div>
  )
}

function EditeurQuestion({ q, i, total, fige, onChange, onSupprimer, onDeplacer }) {
  const majOption = (k, c) => onChange({ options: q.options.map((o, j) => (j === k ? { ...o, ...c } : (q.type === 'choix_unique' && c.correcte ? { ...o, correcte: false } : o))) })
  return (
    <fieldset disabled={fige} style={{ border: `1px solid ${C.border}`, borderRadius: 10, padding: 14, margin: 0, background: C.gray50 }}>
      <legend style={{ fontWeight: 700, color: C.navy, fontSize: '0.85rem', padding: '0 6px' }}>Question {i + 1} · {TYPES[q.type]}</legend>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 110px', gap: 10 }}>
        <div>
          <label style={etiquette} htmlFor={`enonce-${q.id}`}>Énoncé</label>
          <textarea id={`enonce-${q.id}`} rows={2} value={q.enonce} onChange={(e) => onChange({ enonce: e.target.value })} style={{ ...champ, resize: 'vertical' }} />
        </div>
        <div>
          <label style={etiquette} htmlFor={`points-${q.id}`}>Points</label>
          <input id={`points-${q.id}`} type="number" min={0} step={0.5} value={q.points} onChange={(e) => onChange({ points: Number(e.target.value) })} style={champ} />
        </div>
      </div>
      {(q.type === 'choix_unique' || q.type === 'choix_multiple') && (
        <div style={{ marginTop: 10, display: 'grid', gap: 6 }}>
          <span style={{ fontSize: '0.76rem', color: C.muted }}>{q.type === 'choix_unique' ? 'Cochez la bonne réponse (une seule).' : 'Cochez toutes les bonnes réponses.'}</span>
          {q.options.map((o, k) => (
            <div key={o.id} style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
              <input type={q.type === 'choix_unique' ? 'radio' : 'checkbox'} name={`bonne-${q.id}`} aria-label={`Choix ${k + 1} correct`} checked={!!o.correcte} onChange={(e) => majOption(k, { correcte: e.target.checked })} />
              <input aria-label={`Texte du choix ${k + 1}`} value={o.texte} onChange={(e) => majOption(k, { texte: e.target.value })} placeholder={`Choix ${k + 1}`} style={champ} />
              {q.options.length > 2 && <Bouton variante="lien" aria-label={`Retirer le choix ${k + 1}`} onClick={() => onChange({ options: q.options.filter((_, j) => j !== k) })}><X size={14} /></Bouton>}
            </div>
          ))}
          {q.options.length < 12 && <Bouton variante="lien" style={{ justifySelf: 'start' }} onClick={() => onChange({ options: [...q.options, { id: nouvelId('o'), texte: '', correcte: false }] })}><Plus size={14} /> Ajouter un choix</Bouton>}
        </div>
      )}
      {q.type === 'vrai_faux' && (
        <div style={{ marginTop: 10, display: 'flex', gap: 16, fontSize: '0.86rem' }}>
          <span style={{ color: C.muted }}>Bonne réponse :</span>
          {[[true, 'Vrai'], [false, 'Faux']].map(([v, l]) => (
            <label key={l} style={{ display: 'flex', gap: 6, alignItems: 'center' }}><input type="radio" name={`vf-${q.id}`} checked={q.bonneReponse === v} onChange={() => onChange({ bonneReponse: v })} /> {l}</label>
          ))}
        </div>
      )}
      {q.type === 'reponse_courte' && (
        <div style={{ marginTop: 10 }}>
          <label style={etiquette} htmlFor={`acc-${q.id}`}>Réponses acceptées (une par ligne, facultatif)</label>
          <textarea id={`acc-${q.id}`} rows={2} value={(q.reponsesAcceptees || []).join('\n')} onChange={(e) => onChange({ reponsesAcceptees: e.target.value.split('\n') })} style={{ ...champ, resize: 'vertical' }} />
          <span style={{ fontSize: '0.75rem', color: C.muted }}>Avec des réponses acceptées, la correction est automatique (sans tenir compte des majuscules ni des accents). Sans réponse acceptée, la question est corrigée à la main.</span>
        </div>
      )}
      {q.type === 'ouverte' && <p style={{ fontSize: '0.78rem', color: C.muted, margin: '8px 0 0' }}>Question ouverte : toujours corrigée manuellement par le formateur ou l'administrateur.</p>}
      {!fige && (
        <div style={{ display: 'flex', gap: 4, justifyContent: 'flex-end', marginTop: 8 }}>
          <Bouton variante="lien" aria-label="Monter la question" disabled={i === 0} onClick={() => onDeplacer(-1)}><ArrowUp size={15} /></Bouton>
          <Bouton variante="lien" aria-label="Descendre la question" disabled={i === total - 1} onClick={() => onDeplacer(1)}><ArrowDown size={15} /></Bouton>
          <Bouton variante="lien" aria-label="Supprimer la question" onClick={onSupprimer} style={{ color: C.danger }}><Trash2 size={15} /> Supprimer</Bouton>
        </div>
      )}
    </fieldset>
  )
}

// ── Aperçu (vue du collaborateur, bonnes réponses signalées) ──────────────────
export function ApercuQuiz({ quiz, onFermer }) {
  return (
    <Modale titre={`Aperçu — ${quiz.titre}`} ouverte onFermer={onFermer} largeur={720}>
      <p style={{ marginTop: 0, color: C.muted, fontSize: '0.85rem' }}>
        {quiz.description || 'Sans description.'} {quiz.dureeMinutes ? `· Durée : ${quiz.dureeMinutes} min` : ''} {quiz.dateLimite ? `· À rendre avant le ${dateHeure(quiz.dateLimite)}` : ''} · {quiz.pointsMax} point(s)
      </p>
      {!quiz.questions?.length && <p style={{ color: C.muted }}>Aucune question.</p>}
      <ol style={{ paddingLeft: 18, display: 'grid', gap: 14 }}>
        {(quiz.questions || []).map((q) => (
          <li key={q.id}>
            <div style={{ fontWeight: 600, color: C.navy }}>{q.enonce || <em style={{ color: C.muted }}>Énoncé vide</em>} <span style={{ fontWeight: 400, color: C.muted, fontSize: '0.78rem' }}>({q.points} pt · {TYPES[q.type]})</span></div>
            {q.options && <ul style={{ listStyle: 'none', padding: 0, margin: '6px 0 0', display: 'grid', gap: 4 }}>
              {q.options.map((o) => <li key={o.id} style={{ fontSize: '0.86rem', color: o.correcte ? C.success : C.text }}>{q.type === 'choix_unique' ? '○' : '☐'} {o.texte}{o.correcte ? ' — bonne réponse' : ''}</li>)}
            </ul>}
            {q.type === 'vrai_faux' && <div style={{ fontSize: '0.86rem', marginTop: 4 }}>○ Vrai ○ Faux <span style={{ color: C.success }}>— bonne réponse : {q.bonneReponse === null || q.bonneReponse === undefined ? 'non indiquée' : q.bonneReponse ? 'Vrai' : 'Faux'}</span></div>}
            {q.type === 'reponse_courte' && <div style={{ fontSize: '0.82rem', color: C.muted, marginTop: 4 }}>Zone de réponse courte. {q.reponsesAcceptees?.length ? `Acceptées : ${q.reponsesAcceptees.join(', ')}` : 'Correction manuelle.'}</div>}
            {q.type === 'ouverte' && <div style={{ fontSize: '0.82rem', color: C.muted, marginTop: 4 }}>Zone de réponse libre. Correction manuelle.</div>}
          </li>
        ))}
      </ol>
    </Modale>
  )
}

// ── Envoi ciblé ──────────────────────────────────────────────────────────────
const MODES = [
  ['utilisateurs', 'Collaborateurs choisis', Users], ['groupe', 'Un ou plusieurs groupes', Layers],
  ['formation', 'Une ou plusieurs formations', GraduationCap], ['tous', 'Tous les collaborateurs autorisés', Globe2],
]

function EnvoiQuiz({ quiz, meta, role, onFermer, onEnvoye }) {
  const [mode, setMode] = useState('utilisateurs')
  const [filtres, setFiltres] = useState({ q: '', groupeId: '', formationId: '', societe: '' })
  const [candidats, setCandidats] = useState(null)
  const [choisis, setChoisis] = useState([])
  const [groupeIds, setGroupeIds] = useState([])
  const [formationIds, setFormationIds] = useState([])
  const [confirmerTous, setConfirmerTous] = useState(false)
  const [recap, setRecap] = useState(null)
  const [email, setEmail] = useState(false)
  const [erreur, setErreur] = useState('')
  const [enCours, setEnCours] = useState(false)

  useEffect(() => {
    if (mode !== 'utilisateurs') return undefined
    const t = setTimeout(() => {
      const p = new URLSearchParams(Object.entries(filtres).filter(([, v]) => v))
      get(`/api/quiz/destinataires?${p}`).then((r) => setCandidats(r.destinataires)).catch((e) => setErreur(e.message))
    }, 250)
    return () => clearTimeout(t)
  }, [mode, filtres])

  const corps = () => ({ mode, utilisateurIds: choisis, groupeIds, formationIds, confirmerTous })
  const basculer = (liste, setListe, id) => setListe(liste.includes(id) ? liste.filter((x) => x !== id) : [...liste, id])
  const tousVisibles = candidats && candidats.length > 0 && candidats.every((c) => choisis.includes(c.id))

  const voirRecap = async () => {
    setErreur('')
    try { setRecap((await post(`/api/quiz/${quiz.id}/apercu-envoi`, corps())).recapitulatif) } catch (e) { setErreur(e.message) }
  }
  const envoyer = async () => {
    setEnCours(true); setErreur('')
    try { const r = await post(`/api/quiz/${quiz.id}/publier`, { ...corps(), envoyerEmail: email }); onEnvoye(r.message) } catch (e) { setErreur(e.message) } finally { setEnCours(false) }
  }

  return (
    <Modale titre={`Envoyer « ${quiz.titre} »`} ouverte onFermer={onFermer} largeur={760}>
      <Alerte>{erreur}</Alerte>
      {quiz.manques?.length > 0 && <Alerte>Ce quiz n'est pas prêt : {quiz.manques.join(' ')}</Alerte>}
      {!recap ? (
        <>
          <div role="radiogroup" aria-label="Destinataires" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 8, marginBottom: 14 }}>
            {MODES.map(([k, l, I]) => (
              <button key={k} type="button" role="radio" aria-checked={mode === k} onClick={() => { setMode(k); setErreur('') }} style={{
                display: 'flex', alignItems: 'center', gap: 8, padding: '10px 12px', borderRadius: 10, cursor: 'pointer', fontFamily: 'inherit', fontSize: '0.84rem', fontWeight: 600, textAlign: 'left',
                border: `1.5px solid ${mode === k ? C.orange : C.border}`, background: mode === k ? '#FFF4EE' : C.white, color: C.navy,
              }}><I size={16} /> {k === 'tous' && role === 'formateur' ? 'Tous mes participants' : l}</button>
            ))}
          </div>

          {mode === 'utilisateurs' && (
            <>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 8, marginBottom: 10 }}>
                <input aria-label="Rechercher un collaborateur" placeholder="Nom, prénom, e-mail…" value={filtres.q} onChange={(e) => setFiltres({ ...filtres, q: e.target.value })} style={champ} />
                <select aria-label="Filtrer par groupe" value={filtres.groupeId} onChange={(e) => setFiltres({ ...filtres, groupeId: e.target.value })} style={champ}>
                  <option value="">Tous les groupes</option>{(meta?.groupes || []).map((g) => <option key={g.id} value={g.id}>{g.nom}</option>)}
                </select>
                <select aria-label="Filtrer par formation" value={filtres.formationId} onChange={(e) => setFiltres({ ...filtres, formationId: e.target.value })} style={champ}>
                  <option value="">Toutes les formations</option>{(meta?.formations || []).map((f) => <option key={f.id} value={f.id}>{f.titre}</option>)}
                </select>
                <select aria-label="Filtrer par société" value={filtres.societe} onChange={(e) => setFiltres({ ...filtres, societe: e.target.value })} style={champ}>
                  <option value="">Toutes les sociétés / services</option>{(meta?.societes || []).map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
              </div>
              {!candidats ? <Chargement /> : !candidats.length ? <p style={{ color: C.muted, fontSize: '0.86rem' }}>Aucun collaborateur actif ne correspond.</p> : (
                <div style={{ border: `1px solid ${C.border}`, borderRadius: 10, maxHeight: 300, overflowY: 'auto' }}>
                  <button type="button" onClick={() => setChoisis(tousVisibles ? choisis.filter((id) => !candidats.some((c) => c.id === id)) : [...new Set([...choisis, ...candidats.map((c) => c.id)])])}
                    style={{ display: 'flex', alignItems: 'center', gap: 8, width: '100%', padding: '8px 12px', border: 'none', borderBottom: `1px solid ${C.border}`, background: C.gray50, cursor: 'pointer', fontFamily: 'inherit', fontSize: '0.8rem', fontWeight: 700, color: C.blue }}>
                    {tousVisibles ? <CheckSquare size={15} /> : <Square size={15} />} {tousVisibles ? 'Tout désélectionner' : `Sélectionner les ${candidats.length} affichés`}
                  </button>
                  {candidats.map((c) => (
                    <label key={c.id} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '8px 12px', borderBottom: `1px solid ${C.gray50}`, cursor: 'pointer', fontSize: '0.85rem' }}>
                      <input type="checkbox" checked={choisis.includes(c.id)} onChange={() => basculer(choisis, setChoisis, c.id)} />
                      <span style={{ flex: 1 }}><strong style={{ color: C.navy }}>{c.prenom} {c.nom}</strong> <span style={{ color: C.muted }}>· {c.email}</span>
                        <span style={{ display: 'block', fontSize: '0.75rem', color: C.muted }}>{[c.societe || c.departement, c.groupes.map((g) => g.nom).join(', '), c.formations.map((f) => f.titre).join(', ')].filter(Boolean).join(' · ') || '—'}</span></span>
                    </label>
                  ))}
                </div>
              )}
              <p style={{ fontSize: '0.8rem', color: C.muted }}>{choisis.length} collaborateur(s) sélectionné(s).</p>
            </>
          )}
          {mode === 'groupe' && <ListeCases elements={(meta?.groupes || []).map((g) => [g.id, `${g.nom} (${g.membres} membre(s))`])} choisis={groupeIds} onBasculer={(id) => basculer(groupeIds, setGroupeIds, id)} vide="Aucun groupe dans votre périmètre." />}
          {mode === 'formation' && <ListeCases elements={(meta?.formations || []).map((f) => [f.id, f.titre])} choisis={formationIds} onBasculer={(id) => basculer(formationIds, setFormationIds, id)} vide="Aucune formation dans votre périmètre." />}
          {mode === 'tous' && (
            <div style={{ background: '#FFF7ED', border: '1px solid #FED7AA', borderRadius: 10, padding: 12, fontSize: '0.86rem', color: C.text }}>
              <p style={{ marginTop: 0 }}>Le quiz sera envoyé à <strong>{role === 'admin' ? `tous les collaborateurs actifs (${meta?.collaborateurs ?? '…'})` : `tous vos participants (${meta?.collaborateurs ?? '…'})`}</strong>. Ce choix n'est jamais appliqué par défaut.</p>
              <label style={{ display: 'flex', gap: 8, alignItems: 'center', fontWeight: 600 }}><input type="checkbox" checked={confirmerTous} onChange={(e) => setConfirmerTous(e.target.checked)} /> Je confirme vouloir envoyer ce quiz à tous.</label>
            </div>
          )}
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 16 }}>
            <Bouton variante="secondaire" onClick={onFermer}>Annuler</Bouton>
            <Bouton onClick={voirRecap}>Voir le récapitulatif</Bouton>
          </div>
        </>
      ) : (
        <>
          <Carte titre="Récapitulatif avant envoi" style={{ padding: 14 }}>
            <p style={{ marginTop: 0, fontSize: '0.86rem' }}><strong>{recap.libelle}</strong> — {recap.nouveaux.length} nouveau(x) destinataire(s){recap.dejaDestinataires.length ? `, ${recap.dejaDestinataires.length} l'ont déjà reçu (ignorés)` : ''}.</p>
            <ul style={{ margin: 0, paddingLeft: 18, maxHeight: 220, overflowY: 'auto', fontSize: '0.84rem' }}>
              {recap.nouveaux.map((d) => <li key={d.id}>{d.prenom} {d.nom} — {d.email}</li>)}
            </ul>
          </Carte>
          <label style={{ display: 'flex', gap: 8, alignItems: 'flex-start', fontSize: '0.86rem', marginTop: 12 }}>
            <input type="checkbox" checked={email} onChange={(e) => setEmail(e.target.checked)} style={{ marginTop: 3 }} />
            <span>Prévenir aussi par e-mail. {meta?.smtp ? 'Le serveur d\'envoi est configuré ; le compte rendu indiquera les e-mails réellement acceptés.' : <strong>Aucun serveur d'envoi (SMTP) n'est configuré : aucun e-mail ne partira. Les destinataires seront prévenus dans la plateforme.</strong>}</span>
          </label>
          <p style={{ fontSize: '0.8rem', color: C.muted }}>Chaque destinataire reçoit une affectation individuelle, une notification et voit le quiz sur son tableau de bord.</p>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 12 }}>
            <Bouton variante="secondaire" onClick={() => setRecap(null)}>Modifier la sélection</Bouton>
            <Bouton chargement={enCours} disabled={!recap.nouveaux.length} onClick={envoyer}><Send size={15} /> Confirmer l'envoi à {recap.nouveaux.length} collaborateur(s)</Bouton>
          </div>
        </>
      )}
    </Modale>
  )
}

function ListeCases({ elements, choisis, onBasculer, vide }) {
  if (!elements.length) return <p style={{ color: C.muted, fontSize: '0.86rem' }}>{vide}</p>
  return (
    <div style={{ display: 'grid', gap: 6, maxHeight: 300, overflowY: 'auto' }}>
      {elements.map(([id, l]) => (
        <label key={id} style={{ display: 'flex', gap: 8, alignItems: 'center', padding: '8px 10px', border: `1px solid ${C.border}`, borderRadius: 8, fontSize: '0.86rem', cursor: 'pointer' }}>
          <input type="checkbox" checked={choisis.includes(id)} onChange={() => onBasculer(id)} /> {l}
        </label>
      ))}
    </div>
  )
}
