// Suivi pédagogique d'une formation, partagé par l'admin et le formateur :
// participants, présences, évaluations (dont QCM), résultats, observations,
// compétences avant / après et groupes. API : /api/pedagogie/formations/:id.
import React, { useCallback, useEffect, useState } from 'react'
import { Users, CalendarCheck, ClipboardCheck, MessageSquare, TrendingUp, Layers, Plus, Trash2, Save, Lock, Unlock, PenLine } from 'lucide-react'
import { get, post, put, del } from '../../services/apiClient.js'
import { C, champ, etiquette, Bouton, Alerte, Modale, Confirmation, Pastille, Carte, Chargement } from '../ui/kit.jsx'
import { Tableau, BarreProgression, AvantApres, StatutFormation, Vide, fmt, dateFr, Tuile, GrilleTuiles } from './Indicateurs.jsx'

const ONGLETS = [
  ['participants', 'Participants', Users], ['presences', 'Présences', CalendarCheck], ['evaluations', 'Évaluations', ClipboardCheck],
  ['observations', 'Observations', MessageSquare], ['competences', 'Compétences', TrendingUp], ['groupes', 'Groupes', Layers],
]
const COULEURS_PRESENCE = { present: [C.success, '#F0FDF4'], retard: ['#B45309', '#FEF3C7'], absent: [C.danger, '#FEF2F2'], excuse: [C.muted, '#EEF1F5'] }
const STATUT_EVAL = { brouillon: [C.muted, '#EEF1F5'], ouverte: [C.success, '#F0FDF4'], fermee: [C.blue, C.blueLight] }

export function useReferentiels() {
  const [r, setR] = useState(null)
  useEffect(() => { get('/api/pedagogie/referentiels').then(setR).catch(() => {}) }, [])
  return r
}

export default function SuiviFormation({ formationId, ongletInitial = 'participants' }) {
  const [d, setD] = useState(null)
  const [erreur, setErreur] = useState('')
  const [succes, setSucces] = useState('')
  const [onglet, setOnglet] = useState(ongletInitial)
  const rf = useReferentiels()
  const charger = useCallback(() => get(`/api/pedagogie/formations/${formationId}`).then(setD).catch((e) => setErreur(e.message)), [formationId])
  useEffect(() => { charger() }, [charger])
  const ok = (m) => { setErreur(''); setSucces(m); setTimeout(() => setSucces(''), 3500); charger() }

  if (!d || !rf) return erreur ? <Alerte>{erreur}</Alerte> : <Chargement />
  const f = d.formation
  const props = { d, rf, ok, setErreur, charger }
  return (
    <div style={{ display: 'grid', gap: 14 }}>
      <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
        <h2 style={{ margin: 0, fontSize: '1.2rem', color: C.navy }}>{f.titre}</h2>
        <StatutFormation s={f.statut} />
        <span style={{ fontSize: '0.82rem', color: C.muted }}>Formateur(s) : {d.formateurs.map((x) => x.nom).join(', ') || '—'}</span>
      </div>
      <GrilleTuiles min={160}>
        <Tuile libelle="Participants" valeur={d.participants.length} />
        <Tuile libelle="Sessions" valeur={(f.sessions || []).length} detail={d.sessionsASaisir.length ? `${d.sessionsASaisir.length} à saisir` : 'présences à jour'} />
        <Tuile libelle="Taux de présence" valeur={fmt(d.presence.taux, ' %')} />
        <Tuile libelle="Évaluations" valeur={d.evaluations.length} />
      </GrilleTuiles>
      <div role="tablist" style={{ display: 'flex', gap: 4, flexWrap: 'wrap', borderBottom: `1px solid ${C.border}` }}>
        {ONGLETS.map(([k, l, I]) => (
          <button key={k} role="tab" aria-selected={onglet === k} onClick={() => setOnglet(k)} style={{
            display: 'flex', alignItems: 'center', gap: 6, padding: '9px 12px', background: 'none', border: 'none', cursor: 'pointer', fontFamily: 'inherit',
            fontWeight: 600, fontSize: '0.85rem', color: onglet === k ? C.orange : C.muted, borderBottom: `2px solid ${onglet === k ? C.orange : 'transparent'}`, marginBottom: -1,
          }}><I size={15} /> {l}</button>
        ))}
      </div>
      <Alerte>{erreur}</Alerte>
      <Alerte type="succes">{succes}</Alerte>
      {onglet === 'participants' && <Participants {...props} />}
      {onglet === 'presences' && <Presences {...props} />}
      {onglet === 'evaluations' && <Evaluations {...props} />}
      {onglet === 'observations' && <Observations {...props} />}
      {onglet === 'competences' && <Carte titre="Compétences avant / après"><AvantApres competences={d.competences} /></Carte>}
      {onglet === 'groupes' && (
        <Carte titre="Groupes">
          <Tableau lignes={d.groupes} vide="Aucun groupe pour cette formation (les groupes sont créés par l'administrateur)." colonnes={[
            ['nom', 'Groupe'], ['collaborateurIds', 'Membres', (v) => (v || []).map((id) => (d.participants.find((p) => p.id === id) || {}).nom).filter(Boolean).join(', ') || '—'],
            ['formateurId', 'Référent', (v) => (d.formateurs.find((x) => x.id === v) || {}).nom || '—'],
          ]} />
        </Carte>
      )}
    </div>
  )
}

function Participants({ d }) {
  return (
    <Carte titre="Participants">
      <Tableau lignes={d.participants} vide="Aucun participant inscrit." colonnes={[
        ['nom', 'Collaborateur', (v, p) => <div><strong style={{ color: C.navy }}>{v}</strong><div style={{ fontSize: '0.74rem', color: C.muted }}>{[p.fonction, p.departement].filter(Boolean).join(' · ')}</div></div>],
        ['synthese', 'Avancement', (s) => <div style={{ minWidth: 140 }}><BarreProgression valeur={s.progression} libelle="Sessions passées" /></div>],
        ['synthese', 'Présence', (s) => (s.presence.saisies ? `${fmt(s.presence.taux, ' %')} (${s.presence.presents}/${s.presence.saisies})` : '—')],
        ['synthese', 'Moyenne', (s) => fmt(s.moyenne, ' %')],
        ['synthese', 'Attestation', (s) => (s.attestation.eligible ? <Pastille couleur={C.success} fond="#F0FDF4">Éligible</Pastille> : <span style={{ fontSize: '0.76rem', color: C.muted }}>{s.attestation.raison}</span>)],
      ].map((c, i) => (i > 0 ? [`${c[0]}${i}`, c[1], (_, p) => c[2](p.synthese, p)] : c))} />
    </Carte>
  )
}

function Presences({ d, rf: ref, ok, setErreur }) {
  const jour = new Date().toISOString().slice(0, 10)
  const sessions = (d.formation.sessions || []).filter((s) => s.date <= jour)
  const [sid, setSid] = useState(d.sessionsASaisir[0] || (sessions[sessions.length - 1] || {}).id || '')
  const [lignes, setLignes] = useState({})
  const [charge, setCharge] = useState(false)
  useEffect(() => {
    const l = {}
    for (const p of d.participants) {
      const ex = d.presences.find((x) => String(x.sessionId) === String(sid) && x.participantId === p.id)
      l[p.id] = { statut: ex ? ex.statut : '', commentaire: ex ? ex.commentaire || '' : '' }
    }
    setLignes(l)
  }, [sid, d])
  if (!sessions.length) return <Carte><Vide texte="Aucune session passée : les présences se saisissent le jour de la session ou après." /></Carte>
  const enregistrer = async () => {
    setCharge(true)
    try {
      const presences = Object.entries(lignes).filter(([, v]) => v.statut).map(([participantId, v]) => ({ participantId: Number(participantId), ...v }))
      await put(`/api/pedagogie/formations/${d.formation.id}/sessions/${sid}/presences`, { presences })
      ok('Présences enregistrées.')
    } catch (e) { setErreur(e.message) } finally { setCharge(false) }
  }
  const tous = (statut) => setLignes(Object.fromEntries(Object.entries(lignes).map(([k, v]) => [k, { ...v, statut }])))
  return (
    <Carte titre="Feuille de présence" action={<Bouton onClick={enregistrer} chargement={charge}><Save size={14} /> Enregistrer</Bouton>}>
      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'flex-end', marginBottom: 12 }}>
        <div style={{ minWidth: 260 }}>
          <label style={etiquette} htmlFor="sel-session">Session</label>
          <select id="sel-session" value={sid} onChange={(e) => setSid(e.target.value)} style={champ}>
            {sessions.map((s) => <option key={s.id} value={s.id}>{dateFr(s.date)} · {s.heureDebut}–{s.heureFin}{d.sessionsASaisir.includes(s.id) ? ' · à saisir' : ''}</option>)}
          </select>
        </div>
        <Bouton variante="secondaire" type="button" onClick={() => tous('present')}>Tous présents</Bouton>
      </div>
      {!d.participants.length ? <Vide texte="Aucun participant inscrit." /> : (
        <div style={{ display: 'grid', gap: 6 }}>
          {d.participants.map((p) => {
            const l = lignes[p.id] || { statut: '', commentaire: '' }
            return (
              <div key={p.id} style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap', padding: '8px 10px', border: `1px solid ${C.border}`, borderRadius: 10 }}>
                <div style={{ flex: '1 1 180px', fontWeight: 600, color: C.navy, fontSize: '0.86rem' }}>{p.nom}</div>
                <div role="radiogroup" aria-label={`Présence de ${p.nom}`} style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                  {Object.entries(ref.statutsPresence).map(([k, lib]) => {
                    const actif = l.statut === k
                    const [coul, fond] = COULEURS_PRESENCE[k]
                    return <button key={k} type="button" role="radio" aria-checked={actif} onClick={() => setLignes({ ...lignes, [p.id]: { ...l, statut: k } })} style={{
                      padding: '5px 10px', borderRadius: 999, fontSize: '0.76rem', fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit',
                      border: `1.5px solid ${actif ? coul : C.border}`, background: actif ? fond : C.white, color: actif ? coul : C.muted,
                    }}>{lib}</button>
                  })}
                </div>
                <input aria-label={`Commentaire pour ${p.nom}`} placeholder="Commentaire (facultatif)" value={l.commentaire} onChange={(e) => setLignes({ ...lignes, [p.id]: { ...l, commentaire: e.target.value } })} style={{ ...champ, flex: '1 1 200px', padding: '6px 10px' }} />
              </div>
            )
          })}
        </div>
      )}
    </Carte>
  )
}

function Evaluations({ d, rf: ref, ok, setErreur }) {
  const [nouvelle, setNouvelle] = useState(false)
  const [saisie, setSaisie] = useState(null)
  const [suppr, setSuppr] = useState(null)
  const statut = async (e, s) => { try { await post(`/api/pedagogie/evaluations/${e.id}/statut`, { statut: s }); ok(s === 'ouverte' ? 'Évaluation ouverte.' : 'Évaluation fermée.') } catch (x) { setErreur(x.message) } }
  const nomComp = (id) => (ref.competences.find((c) => c.id === id) || {}).nom
  return (
    <Carte titre="Évaluations" action={<Bouton onClick={() => setNouvelle(true)}><Plus size={14} /> Nouvelle évaluation</Bouton>}>
      {!d.evaluations.length ? <Vide texte="Aucune évaluation. Commencez par un positionnement (avant) pour mesurer la progression des compétences." /> : (
        <div style={{ display: 'grid', gap: 8 }}>
          {d.evaluations.map((e) => {
            const [coul, fond] = STATUT_EVAL[e.statut]
            return (
              <div key={e.id} style={{ border: `1px solid ${C.border}`, borderRadius: 10, padding: '10px 12px', display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
                <div style={{ flex: '1 1 260px', minWidth: 0 }}>
                  <div style={{ fontWeight: 700, color: C.navy }}>{e.titre}</div>
                  <div style={{ fontSize: '0.76rem', color: C.muted }}>
                    {e.libelleType} · {e.libelleMoment} · sur {e.noteMax}{e.nbQuestions ? ` · ${e.nbQuestions} question(s)` : ''}
                    {e.competenceIds.length ? ` · ${e.competenceIds.map(nomComp).filter(Boolean).join(', ')}` : ''}
                  </div>
                </div>
                <Pastille couleur={coul} fond={fond}>{ref.statutsEvaluation[e.statut]}</Pastille>
                <span style={{ fontSize: '0.78rem', color: C.muted }}>{e.resultats.length}/{d.participants.length} résultat(s)</span>
                <div style={{ display: 'flex', gap: 4 }}>
                  {e.statut !== 'ouverte' && <Bouton variante="secondaire" onClick={() => statut(e, 'ouverte')} style={{ padding: '6px 10px' }}><Unlock size={13} /> Ouvrir</Bouton>}
                  {e.statut === 'ouverte' && <Bouton variante="secondaire" onClick={() => statut(e, 'fermee')} style={{ padding: '6px 10px' }}><Lock size={13} /> Fermer</Bouton>}
                  {e.statut !== 'brouillon' && <Bouton onClick={() => setSaisie(e)} style={{ padding: '6px 10px' }}><PenLine size={13} /> Résultats</Bouton>}
                  {!e.resultats.length && <Bouton variante="lien" aria-label={`Supprimer ${e.titre}`} onClick={() => setSuppr(e)}><Trash2 size={14} color={C.danger} /></Bouton>}
                </div>
              </div>
            )
          })}
        </div>
      )}
      <Modale titre="Nouvelle évaluation" ouverte={nouvelle} onFermer={() => setNouvelle(false)} largeur={720}>
        {nouvelle && <FormEvaluation d={d} ref_={ref} onFini={(m) => { setNouvelle(false); if (m) ok(m) }} />}
      </Modale>
      <Modale titre={saisie ? `Résultats · ${saisie.titre}` : ''} ouverte={!!saisie} onFermer={() => setSaisie(null)} largeur={860}>
        {saisie && <SaisieResultats e={saisie} d={d} ref_={ref} onFini={(m) => { if (m) ok(m) }} />}
      </Modale>
      <Confirmation ouverte={!!suppr} titre="Supprimer l'évaluation" message={suppr ? `Supprimer « ${suppr.titre} » ?` : ''} danger libelle="Supprimer"
        onAnnuler={() => setSuppr(null)} onConfirmer={async () => { try { await del(`/api/pedagogie/evaluations/${suppr.id}`); setSuppr(null); ok('Évaluation supprimée.') } catch (x) { setErreur(x.message); setSuppr(null) } }} />
    </Carte>
  )
}

function FormEvaluation({ d, ref_: ref, onFini }) {
  const [f, setF] = useState({ titre: '', type: 'positionnement', consignes: '', noteMax: 20, competenceIds: d.formation.competenceIds || [], questions: [] })
  const [erreur, setErreur] = useState('')
  const [charge, setCharge] = useState(false)
  const qcm = f.type === 'qcm'
  const majQ = (i, q) => setF({ ...f, questions: f.questions.map((x, j) => (j === i ? q : x)) })
  const envoyer = async (e) => {
    e.preventDefault(); setErreur(''); setCharge(true)
    try {
      await post(`/api/pedagogie/formations/${d.formation.id}/evaluations`, { ...f, moment: ref.typesEvaluation[f.type].moment })
      onFini('Évaluation créée (brouillon). Ouvrez-la pour saisir les résultats ou la proposer aux participants.')
    } catch (x) { setErreur(x.message) } finally { setCharge(false) }
  }
  return (
    <form onSubmit={envoyer} style={{ display: 'grid', gap: 12 }}>
      <Alerte>{erreur}</Alerte>
      <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr 100px', gap: 10 }}>
        <div><label style={etiquette} htmlFor="ev-titre">Titre *</label><input id="ev-titre" value={f.titre} onChange={(e) => setF({ ...f, titre: e.target.value })} style={champ} /></div>
        <div><label style={etiquette} htmlFor="ev-type">Type</label>
          <select id="ev-type" value={f.type} onChange={(e) => setF({ ...f, type: e.target.value, questions: e.target.value === 'qcm' && !f.questions.length ? [{ enonce: '', choix: ['', ''], bonnes: [] }] : f.questions })} style={champ}>
            {Object.entries(ref.typesEvaluation).map(([k, t]) => <option key={k} value={k}>{t.libelle} ({ref.moments[t.moment].toLowerCase()})</option>)}
          </select></div>
        <div><label style={etiquette} htmlFor="ev-bareme">Barème</label><input id="ev-bareme" type="number" min="1" value={f.noteMax} onChange={(e) => setF({ ...f, noteMax: e.target.value })} style={champ} /></div>
      </div>
      <div><label style={etiquette} htmlFor="ev-consignes">Consignes</label><textarea id="ev-consignes" rows={2} value={f.consignes} onChange={(e) => setF({ ...f, consignes: e.target.value })} style={{ ...champ, resize: 'vertical' }} /></div>
      {!qcm && (
        <fieldset style={{ border: `1px solid ${C.border}`, borderRadius: 10, padding: 10 }}>
          <legend style={{ ...etiquette, padding: '0 4px' }}>Compétences évaluées (niveau 1 à 4)</legend>
          {!ref.competences.length ? <span style={{ fontSize: '0.8rem', color: C.muted }}>Le référentiel est vide : l'administrateur l'alimente dans « Évaluations & compétences ».</span> : (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
              {ref.competences.map((c) => (
                <label key={c.id} style={{ display: 'flex', gap: 5, alignItems: 'center', fontSize: '0.83rem' }}>
                  <input type="checkbox" checked={f.competenceIds.includes(c.id)} onChange={(e) => setF({ ...f, competenceIds: e.target.checked ? [...f.competenceIds, c.id] : f.competenceIds.filter((x) => x !== c.id) })} /> {c.nom}
                </label>
              ))}
            </div>
          )}
        </fieldset>
      )}
      {qcm && (
        <div style={{ display: 'grid', gap: 10 }}>
          {f.questions.map((q, i) => (
            <div key={i} style={{ border: `1px solid ${C.border}`, borderRadius: 10, padding: 10, display: 'grid', gap: 6 }}>
              <div style={{ display: 'flex', gap: 6 }}>
                <input aria-label={`Énoncé de la question ${i + 1}`} placeholder={`Question ${i + 1}`} value={q.enonce} onChange={(e) => majQ(i, { ...q, enonce: e.target.value })} style={champ} />
                <Bouton variante="lien" type="button" aria-label={`Retirer la question ${i + 1}`} onClick={() => setF({ ...f, questions: f.questions.filter((_, j) => j !== i) })}><Trash2 size={14} color={C.danger} /></Bouton>
              </div>
              {q.choix.map((c, k) => (
                <div key={k} style={{ display: 'flex', gap: 6, alignItems: 'center', paddingLeft: 8 }}>
                  <input type="checkbox" aria-label={`Bonne réponse ${k + 1} de la question ${i + 1}`} checked={q.bonnes.includes(k)} onChange={(e) => majQ(i, { ...q, bonnes: e.target.checked ? [...q.bonnes, k] : q.bonnes.filter((x) => x !== k) })} />
                  <input aria-label={`Choix ${k + 1} de la question ${i + 1}`} placeholder={`Choix ${k + 1}`} value={c} onChange={(e) => majQ(i, { ...q, choix: q.choix.map((x, j) => (j === k ? e.target.value : x)) })} style={{ ...champ, padding: '6px 10px' }} />
                </div>
              ))}
              <div style={{ display: 'flex', gap: 8 }}>
                {q.choix.length < 8 && <Bouton variante="lien" type="button" onClick={() => majQ(i, { ...q, choix: [...q.choix, ''] })}>+ choix</Bouton>}
                <span style={{ fontSize: '0.74rem', color: C.muted, alignSelf: 'center' }}>Cochez la ou les bonnes réponses.</span>
              </div>
            </div>
          ))}
          <div><Bouton variante="secondaire" type="button" onClick={() => setF({ ...f, questions: [...f.questions, { enonce: '', choix: ['', ''], bonnes: [] }] })}><Plus size={14} /> Ajouter une question</Bouton></div>
          <p style={{ margin: 0, fontSize: '0.76rem', color: C.muted }}>Correction automatique par comparaison avec les bonnes réponses que vous indiquez (aucune IA). Les participants ne voient jamais les réponses attendues.</p>
        </div>
      )}
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
        <Bouton variante="secondaire" type="button" onClick={() => onFini(null)}>Annuler</Bouton>
        <Bouton type="submit" chargement={charge}>Créer</Bouton>
      </div>
    </form>
  )
}

function SaisieResultats({ e, d, ref_: ref, onFini }) {
  const [pid, setPid] = useState(d.participants[0] ? d.participants[0].id : null)
  const [f, setF] = useState(null)
  const [erreur, setErreur] = useState('')
  const [charge, setCharge] = useState(false)
  const [faits, setFaits] = useState(() => new Set(e.resultats.map((r) => r.participantId)))
  useEffect(() => {
    const r = e.resultats.find((x) => x.participantId === pid)
    setF({ note: r && r.note !== null ? r.note : '', niveaux: r ? r.niveaux || {} : {}, pointsForts: r ? r.pointsForts || '' : '', axesAmelioration: r ? r.axesAmelioration || '' : '', commentaire: r ? r.commentaire || '' : '', origine: r ? r.origine : null, detail: r ? r.detail : null })
    setErreur('')
  }, [pid, e])
  if (!d.participants.length) return <Vide texte="Aucun participant inscrit." />
  const enregistrer = async (ev) => {
    ev.preventDefault(); setCharge(true); setErreur('')
    try {
      const r = await put(`/api/pedagogie/evaluations/${e.id}/resultats/${pid}`, f)
      e.resultats = [...e.resultats.filter((x) => x.participantId !== pid), r.resultat]
      setFaits(new Set([...faits, pid]))
      onFini('Résultat enregistré.')
      const i = d.participants.findIndex((p) => p.id === pid)
      if (d.participants[i + 1]) setPid(d.participants[i + 1].id)
    } catch (x) { setErreur(x.message) } finally { setCharge(false) }
  }
  const nomComp = (id) => (ref.competences.find((c) => c.id === id) || {}).nom || 'Compétence'
  return (
    <div style={{ display: 'grid', gridTemplateColumns: '220px 1fr', gap: 14 }}>
      <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gap: 4, alignContent: 'start' }}>
        {d.participants.map((p) => (
          <li key={p.id}><button type="button" onClick={() => setPid(p.id)} style={{
            width: '100%', textAlign: 'left', padding: '7px 10px', borderRadius: 8, cursor: 'pointer', fontFamily: 'inherit', fontSize: '0.84rem',
            border: `1.5px solid ${pid === p.id ? C.navy : C.border}`, background: pid === p.id ? C.blueLight : C.white, color: C.text, display: 'flex', justifyContent: 'space-between', gap: 6,
          }}>{p.nom}{faits.has(p.id) && <span aria-label="saisi" style={{ color: C.success }}>✓</span>}</button></li>
        ))}
      </ul>
      {f && (
        <form onSubmit={enregistrer} style={{ display: 'grid', gap: 10 }}>
          <Alerte>{erreur}</Alerte>
          {f.origine === 'qcm' && <Alerte type="info">QCM corrigé automatiquement : {f.detail ? `${f.detail.justes}/${f.detail.total} bonnes réponses` : ''}. Vous pouvez compléter l'appréciation.</Alerte>}
          <div style={{ maxWidth: 200 }}>
            <label style={etiquette} htmlFor="res-note">Note (sur {e.noteMax})</label>
            <input id="res-note" type="number" step="0.25" min="0" max={e.noteMax} value={f.note} disabled={f.origine === 'qcm'} onChange={(x) => setF({ ...f, note: x.target.value })} style={champ} />
          </div>
          {e.competenceIds.length > 0 && (
            <fieldset style={{ border: `1px solid ${C.border}`, borderRadius: 10, padding: 10, display: 'grid', gap: 6 }}>
              <legend style={{ ...etiquette, padding: '0 4px' }}>Niveau observé par compétence</legend>
              {e.competenceIds.map((cid) => (
                <div key={cid} style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <span style={{ flex: '1 1 180px', fontSize: '0.84rem' }}>{nomComp(cid)}</span>
                  <select aria-label={`Niveau ${nomComp(cid)}`} value={f.niveaux[cid] || ''} onChange={(x) => setF({ ...f, niveaux: { ...f.niveaux, [cid]: x.target.value ? Number(x.target.value) : '' } })} style={{ ...champ, width: 220, padding: '6px 10px' }}>
                    <option value="">Non évalué</option>
                    {Object.entries(ref.niveaux).map(([n, l]) => <option key={n} value={n}>{n} · {l}</option>)}
                  </select>
                </div>
              ))}
            </fieldset>
          )}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            <div><label style={etiquette} htmlFor="res-forts">Points forts</label><textarea id="res-forts" rows={2} value={f.pointsForts} onChange={(x) => setF({ ...f, pointsForts: x.target.value })} style={{ ...champ, resize: 'vertical' }} /></div>
            <div><label style={etiquette} htmlFor="res-axes">Axes d'amélioration</label><textarea id="res-axes" rows={2} value={f.axesAmelioration} onChange={(x) => setF({ ...f, axesAmelioration: x.target.value })} style={{ ...champ, resize: 'vertical' }} /></div>
          </div>
          <div><label style={etiquette} htmlFor="res-com">Commentaire</label><textarea id="res-com" rows={2} value={f.commentaire} onChange={(x) => setF({ ...f, commentaire: x.target.value })} style={{ ...champ, resize: 'vertical' }} /></div>
          <div style={{ display: 'flex', justifyContent: 'flex-end' }}><Bouton type="submit" chargement={charge}><Save size={14} /> Enregistrer et passer au suivant</Bouton></div>
        </form>
      )}
    </div>
  )
}

function Observations({ d, ok, setErreur }) {
  const [f, setF] = useState({ participantId: '', texte: '', partagee: false })
  const [charge, setCharge] = useState(false)
  const nom = (id) => (d.participants.find((p) => p.id === id) || {}).nom
  const ajouter = async (e) => {
    e.preventDefault(); setCharge(true)
    try { await post(`/api/pedagogie/formations/${d.formation.id}/observations`, f); setF({ participantId: '', texte: '', partagee: false }); ok('Observation ajoutée.') } catch (x) { setErreur(x.message) } finally { setCharge(false) }
  }
  return (
    <div style={{ display: 'grid', gap: 14 }}>
      <Carte titre="Nouvelle observation">
        <form onSubmit={ajouter} style={{ display: 'grid', gap: 10 }}>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <div style={{ minWidth: 240 }}>
              <label style={etiquette} htmlFor="obs-part">Concerne</label>
              <select id="obs-part" value={f.participantId} onChange={(e) => setF({ ...f, participantId: e.target.value, partagee: e.target.value ? f.partagee : false })} style={champ}>
                <option value="">Le groupe / la session</option>
                {d.participants.map((p) => <option key={p.id} value={p.id}>{p.nom}</option>)}
              </select>
            </div>
            <label style={{ display: 'flex', gap: 6, alignItems: 'center', fontSize: '0.84rem', alignSelf: 'flex-end', paddingBottom: 10, opacity: f.participantId ? 1 : 0.5 }}>
              <input type="checkbox" disabled={!f.participantId} checked={f.partagee} onChange={(e) => setF({ ...f, partagee: e.target.checked })} /> Visible par le collaborateur
            </label>
          </div>
          <div><label style={etiquette} htmlFor="obs-texte">Observation</label><textarea id="obs-texte" rows={3} value={f.texte} onChange={(e) => setF({ ...f, texte: e.target.value })} style={{ ...champ, resize: 'vertical' }} /></div>
          <div><Bouton type="submit" chargement={charge} disabled={!f.texte.trim()}><Plus size={14} /> Ajouter</Bouton></div>
        </form>
      </Carte>
      <Carte titre="Historique des observations">
        {!d.observations.length ? <Vide texte="Aucune observation." /> : (
          <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gap: 8 }}>
            {d.observations.map((o) => (
              <li key={o.id} style={{ borderLeft: `3px solid ${o.partagee ? C.orange : C.border}`, padding: '4px 10px' }}>
                <div style={{ fontSize: '0.76rem', color: C.muted }}>
                  {new Date(o.createdAt).toLocaleString('fr-FR')} · {o.auteur} · {o.participantId ? nom(o.participantId) : 'Groupe'}{o.partagee ? ' · partagée' : ' · interne'}
                </div>
                <div style={{ fontSize: '0.86rem', color: C.text, whiteSpace: 'pre-wrap' }}>{o.texte}</div>
              </li>
            ))}
          </ul>
        )}
      </Carte>
    </div>
  )
}
