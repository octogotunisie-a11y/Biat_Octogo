// Administration — formations : catalogue, cycle de vie avec validation,
// sessions, affectation des formateurs et des collaborateurs.
// API : /api/formations (voir backend/Routes/formationsRoutes.js).
import React, { useCallback, useEffect, useMemo, useState } from 'react'
import { Plus, Search, GraduationCap, Send, CheckCircle2, Undo2, Play, Flag, Ban, Trash2, CalendarPlus, X, AlertTriangle, Users } from 'lucide-react'
import { get, post, put, del } from '../../services/apiClient.js'
import { C, champ, etiquette, Bouton, Alerte, Modale, Confirmation, Pastille, Carte, Chargement } from '../../components/ui/kit.jsx'

export const STATUTS_FORMATION = {
  brouillon: { libelle: 'Brouillon', couleur: C.muted, fond: '#EEF1F5' },
  en_validation: { libelle: 'En validation', couleur: '#B45309', fond: '#FEF3C7' },
  publiee: { libelle: 'Publiée', couleur: C.blue, fond: C.blueLight },
  en_cours: { libelle: 'En cours', couleur: '#7C3AED', fond: '#F3E8FF' },
  terminee: { libelle: 'Terminée', couleur: C.success, fond: '#F0FDF4' },
  annulee: { libelle: 'Annulée', couleur: C.danger, fond: '#FEF2F2' },
}
const MODALITES = { presentiel: 'Présentiel', distanciel: 'Distanciel', hybride: 'Hybride' }

// Actions possibles selon le statut (miroir de backend/services/formations.js).
const ACTIONS = {
  soumettre: { libelle: 'Soumettre à validation', icone: Send, depuis: ['brouillon'] },
  valider: { libelle: 'Valider et publier', icone: CheckCircle2, depuis: ['en_validation'] },
  rejeter: { libelle: 'Rejeter', icone: Undo2, depuis: ['en_validation'], commentaire: true, variante: 'secondaire' },
  retirer: { libelle: 'Retirer du catalogue', icone: Undo2, depuis: ['publiee'], commentaire: true, variante: 'secondaire' },
  demarrer: { libelle: 'Démarrer', icone: Play, depuis: ['publiee'] },
  cloturer: { libelle: 'Clôturer', icone: Flag, depuis: ['en_cours'] },
  annuler: { libelle: 'Annuler la formation', icone: Ban, depuis: ['brouillon', 'en_validation', 'publiee', 'en_cours'], commentaire: true, variante: 'danger' },
}

const VIDE = {
  titre: '', code: '', description: '', objectifs: '', publicCible: '', prerequis: '', domaine: '',
  modalite: 'presentiel', dureeHeures: '', programmeId: '', capacite: '', observations: '',
  sessions: [], formateurIds: [], participantIds: [],
}
const dateFr = (d, heure) => (d ? new Date(d).toLocaleString('fr-FR', heure ? { dateStyle: 'short', timeStyle: 'short' } : { dateStyle: 'medium' }) : '—')
const versFormulaire = (f) => ({
  ...VIDE, ...f,
  objectifs: (f.objectifs || []).join('\n'),
  dureeHeures: f.dureeHeures ?? '', capacite: f.capacite ?? '', programmeId: f.programmeId ?? '',
  sessions: f.sessions || [], formateurIds: f.formateurIds || [], participantIds: f.participantIds || [],
})
const CONTENU = ['titre', 'code', 'description', 'objectifs', 'publicCible', 'prerequis', 'domaine', 'modalite', 'dureeHeures', 'programmeId']
const LOGISTIQUE = ['sessions', 'formateurIds', 'participantIds', 'capacite', 'observations']
const champsModifiables = (statut) => statut === 'brouillon' ? [...CONTENU, ...LOGISTIQUE]
  : ['publiee', 'en_cours'].includes(statut) ? LOGISTIQUE
    : ['terminee', 'annulee'].includes(statut) ? ['observations'] : []

function StatutFormation({ statut }) {
  const s = STATUTS_FORMATION[statut] || { libelle: statut, couleur: C.muted, fond: '#EEF1F5' }
  return <Pastille couleur={s.couleur} fond={s.fond}>{s.libelle}</Pastille>
}

function Onglets({ valeur, onChange, onglets }) {
  return (
    <div role="tablist" style={{ display: 'flex', gap: 4, borderBottom: `1px solid ${C.border}`, marginBottom: 16, overflowX: 'auto' }}>
      {onglets.map(([k, l]) => (
        <button key={k} role="tab" aria-selected={valeur === k} onClick={() => onChange(k)} style={{
          padding: '8px 14px', background: 'none', border: 'none', cursor: 'pointer', whiteSpace: 'nowrap', fontFamily: 'inherit',
          fontWeight: 600, fontSize: '0.86rem', color: valeur === k ? C.orange : C.muted,
          borderBottom: `2px solid ${valeur === k ? C.orange : 'transparent'}`,
        }}>{l}</button>
      ))}
    </div>
  )
}

// Sélection multiple de comptes, avec recherche.
function ChoixComptes({ comptes, choisis, onChange, desactive, detail }) {
  const [q, setQ] = useState('')
  const visibles = comptes.filter((c) => !q || `${c.nom} ${c.email} ${c[detail] || ''}`.toLowerCase().includes(q.toLowerCase()))
  const basculer = (id) => onChange(choisis.includes(id) ? choisis.filter((x) => x !== id) : [...choisis, id])
  if (!comptes.length) return <p style={{ color: C.muted, fontSize: '0.85rem' }}>Aucun compte actif de ce rôle.</p>
  return (
    <div>
      <input placeholder="Filtrer par nom, e-mail…" value={q} onChange={(e) => setQ(e.target.value)} style={{ ...champ, marginBottom: 8 }} />
      <div style={{ maxHeight: 220, overflowY: 'auto', border: `1px solid ${C.border}`, borderRadius: 8 }}>
        {visibles.map((c) => (
          <label key={c.id} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '8px 12px', borderBottom: `1px solid ${C.gray50}`, cursor: desactive ? 'default' : 'pointer', fontSize: '0.86rem' }}>
            <input type="checkbox" checked={choisis.includes(c.id)} disabled={desactive} onChange={() => basculer(c.id)} />
            <span style={{ flex: 1 }}><strong style={{ color: C.navy }}>{c.nom}</strong> <span style={{ color: C.muted }}>· {c.email}</span></span>
            {c[detail] && <span style={{ color: C.muted, fontSize: '0.78rem' }}>{c[detail]}</span>}
          </label>
        ))}
      </div>
      <p style={{ fontSize: '0.78rem', color: C.muted, margin: '6px 0 0' }}>{choisis.length} sélectionné(s)</p>
    </div>
  )
}

function Sessions({ sessions, formateurs, formateurIds, onChange, desactive }) {
  const maj = (i, k, v) => onChange(sessions.map((s, j) => (j === i ? { ...s, [k]: v } : s)))
  const ajouter = () => onChange([...sessions, { id: Date.now(), date: '', heureDebut: '09:00', heureFin: '12:30', lieu: '', salle: '', lienVisio: '', formateurId: null, theme: '' }])
  const equipe = formateurs.filter((f) => formateurIds.includes(f.id))
  return (
    <div style={{ display: 'grid', gap: 10 }}>
      {!sessions.length && <p style={{ color: C.muted, fontSize: '0.85rem', margin: 0 }}>Aucune session planifiée.</p>}
      {sessions.map((s, i) => (
        <div key={s.id || i} style={{ border: `1px solid ${C.border}`, borderRadius: 10, padding: 12, display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: 8, alignItems: 'end' }}>
          <div><label style={etiquette} htmlFor={`s-${i}-date`}>Date *</label><input id={`s-${i}-date`} type="date" value={s.date} disabled={desactive} onChange={(e) => maj(i, 'date', e.target.value)} style={champ} /></div>
          <div><label style={etiquette} htmlFor={`s-${i}-heureDebut`}>Début *</label><input id={`s-${i}-heureDebut`} type="time" value={s.heureDebut} disabled={desactive} onChange={(e) => maj(i, 'heureDebut', e.target.value)} style={champ} /></div>
          <div><label style={etiquette} htmlFor={`s-${i}-heureFin`}>Fin *</label><input id={`s-${i}-heureFin`} type="time" value={s.heureFin} disabled={desactive} onChange={(e) => maj(i, 'heureFin', e.target.value)} style={champ} /></div>
          <div><label style={etiquette} htmlFor={`s-${i}-lieu`}>Lieu</label><input id={`s-${i}-lieu`} value={s.lieu} disabled={desactive} onChange={(e) => maj(i, 'lieu', e.target.value)} style={champ} /></div>
          <div><label style={etiquette} htmlFor={`s-${i}-salle`}>Salle</label><input id={`s-${i}-salle`} value={s.salle} disabled={desactive} onChange={(e) => maj(i, 'salle', e.target.value)} style={champ} /></div>
          <div><label style={etiquette} htmlFor={`s-${i}-lienVisio`}>Lien visio (https)</label><input id={`s-${i}-lienVisio`} value={s.lienVisio} disabled={desactive} onChange={(e) => maj(i, 'lienVisio', e.target.value)} style={champ} /></div>
          <div>
            <label style={etiquette} htmlFor={`s-${i}-formateurId`}>Formateur</label><select id={`s-${i}-formateurId`} value={s.formateurId || ''} disabled={desactive} onChange={(e) => maj(i, 'formateurId', e.target.value ? Number(e.target.value) : null)} style={champ}>
              <option value="">—</option>
              {equipe.map((f) => <option key={f.id} value={f.id}>{f.nom}</option>)}
            </select>
          </div>
          <div style={{ gridColumn: 'span 2' }}><label style={etiquette} htmlFor={`s-${i}-theme`}>Thème de la session</label><input id={`s-${i}-theme`} value={s.theme} disabled={desactive} onChange={(e) => maj(i, 'theme', e.target.value)} style={champ} /></div>
          {!desactive && <Bouton variante="lien" aria-label="Retirer la session" onClick={() => onChange(sessions.filter((_, j) => j !== i))} style={{ color: C.danger }}><X size={15} /> Retirer</Bouton>}
        </div>
      ))}
      {!desactive && <div><Bouton variante="secondaire" onClick={ajouter}><CalendarPlus size={15} /> Ajouter une session</Bouton></div>}
    </div>
  )
}

function EditeurFormation({ formation, options, onFermer, onChange }) {
  const creation = !formation.id
  const [f, setF] = useState(versFormulaire(formation))
  const [onglet, setOnglet] = useState('fiche')
  const [erreur, setErreur] = useState('')
  const [succes, setSucces] = useState('')
  const [conflits, setConflits] = useState([])
  const [chargement, setChargement] = useState(false)
  const [action, setAction] = useState(null)
  const [commentaire, setCommentaire] = useState('')
  const [suppression, setSuppression] = useState(false)

  const statut = formation.statut || 'brouillon'
  const modifiables = champsModifiables(statut)
  const peut = (k) => creation || modifiables.includes(k)
  const maj = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }))

  useEffect(() => {
    if (!creation) get(`/api/formations/${formation.id}`).then((r) => setConflits(r.conflits || [])).catch(() => {})
  }, [creation, formation.id])

  const enregistrer = async () => {
    setErreur(''); setSucces(''); setChargement(true)
    try {
      const corps = {}
      for (const k of creation ? [...CONTENU, ...LOGISTIQUE] : modifiables) corps[k] = f[k]
      corps.objectifs = String(f.objectifs || '').split('\n').map((x) => x.trim()).filter(Boolean)
      if (!creation && !modifiables.includes('objectifs')) delete corps.objectifs
      const r = creation ? await post('/api/formations', corps) : await put(`/api/formations/${formation.id}`, corps)
      setConflits(r.conflits || [])
      setSucces(creation ? 'Brouillon créé. Complétez les sessions et l\'équipe, puis soumettez-le à validation.' : 'Modifications enregistrées.')
      onChange(r.formation)
    } catch (e) {
      setErreur(e.message)
    } finally { setChargement(false) }
  }

  const executer = async () => {
    setErreur(''); setSucces(''); setChargement(true)
    try {
      const r = await post(`/api/formations/${formation.id}/transition`, { action, commentaire })
      setSucces(`Statut : ${STATUTS_FORMATION[r.formation.statut].libelle}.`)
      setAction(null); setCommentaire('')
      onChange(r.formation)
    } catch (e) {
      setErreur(e.payload && e.payload.manques ? `Fiche incomplète : ${e.payload.manques.join(', ')}.` : e.message)
      setAction(null)
    } finally { setChargement(false) }
  }

  const supprimer = async () => {
    setChargement(true)
    try { await del(`/api/formations/${formation.id}`); onChange(null); onFermer() } catch (e) { setErreur(e.message); setSuppression(false) } finally { setChargement(false) }
  }

  const nomCompte = (liste, id) => (liste.find((x) => x.id === id) || {}).nom || `Compte ${id}`
  const g2 = { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 12 }
  const input = (label, k, props = {}) => (
    <div>
      <label style={etiquette} htmlFor={`f-${k}`}>{label}</label>
      <input id={`f-${k}`} value={f[k]} onChange={maj(k)} disabled={!peut(k)} style={champ} {...props} />
    </div>
  )
  const actionEnCours = action ? ACTIONS[action] : null
  const onglets = creation ? [['fiche', 'Fiche']] : [['fiche', 'Fiche'], ['sessions', `Sessions (${f.sessions.length})`], ['equipe', `Formateurs et participants (${f.participantIds.length})`], ['historique', 'Historique']]

  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', marginBottom: 12 }}>
        <StatutFormation statut={statut} />
        {!creation && <span style={{ color: C.muted, fontSize: '0.82rem' }}>{formation.code}</span>}
        {statut === 'en_validation' && <span style={{ color: '#B45309', fontSize: '0.82rem' }}>Fiche figée pendant la validation.</span>}
        {['publiee', 'en_cours'].includes(statut) && <span style={{ color: C.muted, fontSize: '0.82rem' }}>Contenu verrouillé : seules la logistique et l'équipe restent modifiables.</span>}
      </div>
      <Alerte>{erreur}</Alerte>
      <Alerte type="succes">{succes}</Alerte>
      {conflits.length > 0 && (
        <div role="status" style={{ display: 'flex', gap: 8, padding: '10px 12px', borderRadius: 8, background: '#FFFBEB', border: '1px solid #FDE68A', color: '#92400E', fontSize: '0.84rem', marginBottom: 12 }}>
          <AlertTriangle size={16} style={{ flexShrink: 0 }} />
          <div>Conflits d'agenda :{conflits.map((c, i) => (
            <div key={i}>{c.date} {c.heureDebut}-{c.heureFin} avec « {c.formation} » ({[...c.formateurIds.map((id) => nomCompte(options.formateurs, id)), ...c.participantIds.map((id) => nomCompte(options.collaborateurs, id))].join(', ')})</div>
          ))}</div>
        </div>
      )}

      <Onglets valeur={onglet} onChange={setOnglet} onglets={onglets} />

      {onglet === 'fiche' && (
        <div style={{ display: 'grid', gap: 12 }}>
          <div style={g2}>{input('Titre *', 'titre', { required: true })}{input('Code (généré si vide)', 'code')}</div>
          <div>
            <label style={etiquette} htmlFor="f-description">Description</label>
            <textarea id="f-description" rows={3} value={f.description} onChange={maj('description')} disabled={!peut('description')} style={champ} />
          </div>
          <div>
            <label style={etiquette} htmlFor="f-objectifs">Objectifs pédagogiques (un par ligne)</label>
            <textarea id="f-objectifs" rows={3} value={f.objectifs} onChange={maj('objectifs')} disabled={!peut('objectifs')} style={champ} />
          </div>
          <div style={g2}>
            {input('Domaine', 'domaine', { placeholder: 'Conformité, Crédit, Digital…' })}
            <div>
              <label style={etiquette} htmlFor="f-modalite">Modalité</label>
              <select id="f-modalite" value={f.modalite} onChange={maj('modalite')} disabled={!peut('modalite')} style={champ}>
                {Object.entries(MODALITES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
            </div>
            {input('Durée (heures)', 'dureeHeures', { type: 'number', min: 1, step: 0.5 })}
            {input('Capacité (places)', 'capacite', { type: 'number', min: 1 })}
          </div>
          <div style={g2}>
            {input('Public cible', 'publicCible')}
            {input('Prérequis', 'prerequis')}
          </div>
          {options.programmes.length > 0 && (
            <div>
              <label style={etiquette} htmlFor="f-programme">Programme associé</label>
              <select id="f-programme" value={f.programmeId || ''} onChange={maj('programmeId')} disabled={!peut('programmeId')} style={champ}>
                <option value="">— Aucun —</option>
                {options.programmes.map((p) => <option key={p.id} value={p.id}>{p.titre}</option>)}
              </select>
            </div>
          )}
          <div>
            <label style={etiquette} htmlFor="f-observations">Observations internes</label>
            <textarea id="f-observations" rows={2} value={f.observations} onChange={maj('observations')} disabled={!peut('observations')} style={champ} />
          </div>
        </div>
      )}

      {onglet === 'sessions' && (
        <Sessions sessions={f.sessions} formateurs={options.formateurs} formateurIds={f.formateurIds} desactive={!peut('sessions')}
          onChange={(sessions) => setF((x) => ({ ...x, sessions }))} />
      )}

      {onglet === 'equipe' && (
        <div style={{ display: 'grid', gap: 18 }}>
          <div>
            <h4 style={{ margin: '0 0 8px', color: C.navy }}>Formateurs</h4>
            <ChoixComptes comptes={options.formateurs} choisis={f.formateurIds} desactive={!peut('formateurIds')} detail="specialite"
              onChange={(formateurIds) => setF((x) => ({ ...x, formateurIds }))} />
          </div>
          <div>
            <h4 style={{ margin: '0 0 8px', color: C.navy }}>Collaborateurs inscrits {f.capacite ? `(${f.participantIds.length} / ${f.capacite} places)` : ''}</h4>
            <ChoixComptes comptes={options.collaborateurs} choisis={f.participantIds} desactive={!peut('participantIds')} detail="departement"
              onChange={(participantIds) => setF((x) => ({ ...x, participantIds }))} />
          </div>
        </div>
      )}

      {onglet === 'historique' && (
        <ol style={{ listStyle: 'none', padding: 0, margin: 0, display: 'grid', gap: 10 }}>
          {[...(formation.historique || [])].reverse().map((h, i) => (
            <li key={i} style={{ borderLeft: `3px solid ${(STATUTS_FORMATION[h.statut] || {}).couleur || C.border}`, paddingLeft: 12 }}>
              <div style={{ fontSize: '0.86rem', color: C.navy }}><strong>{(ACTIONS[h.action] || {}).libelle || (h.action === 'creation' ? 'Création' : h.action === 'migration' ? 'Reprise des données' : h.action)}</strong> → <StatutFormation statut={h.statut} /></div>
              <div style={{ fontSize: '0.78rem', color: C.muted }}>{dateFr(h.le, true)} · {h.parNom || '—'}</div>
              {h.commentaire && <div style={{ fontSize: '0.84rem', color: C.text, marginTop: 4 }}>« {h.commentaire} »</div>}
            </li>
          ))}
        </ol>
      )}

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, justifyContent: 'space-between', marginTop: 20, paddingTop: 14, borderTop: `1px solid ${C.border}` }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          {!creation && Object.entries(ACTIONS).filter(([, a]) => a.depuis.includes(statut)).map(([k, a]) => {
            const Icone = a.icone
            return <Bouton key={k} variante={a.variante || 'primaire'} onClick={() => { setAction(k); setCommentaire('') }}><Icone size={15} /> {a.libelle}</Bouton>
          })}
          {!creation && statut === 'brouillon' && <Bouton variante="lien" style={{ color: C.danger }} onClick={() => setSuppression(true)}><Trash2 size={15} /> Supprimer</Bouton>}
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <Bouton variante="secondaire" onClick={onFermer}>Fermer</Bouton>
          {(creation || modifiables.length > 0) && onglet !== 'historique' && <Bouton chargement={chargement} onClick={enregistrer}>{creation ? 'Créer le brouillon' : 'Enregistrer'}</Bouton>}
        </div>
      </div>

      <Modale titre={actionEnCours ? actionEnCours.libelle : ''} ouverte={!!actionEnCours} onFermer={() => setAction(null)} largeur={460}>
        {actionEnCours && (
          <div style={{ display: 'grid', gap: 12 }}>
            <p style={{ margin: 0, color: C.text, lineHeight: 1.5 }}>
              {action === 'valider' ? 'La formation sera publiée et les formateurs et participants inscrits seront notifiés.'
                : action === 'soumettre' ? 'La fiche sera figée jusqu\'à la décision de validation. Enregistrez vos dernières modifications avant.'
                  : action === 'annuler' ? 'Les personnes inscrites seront notifiées. Cette action est définitive.'
                    : `Confirmer : ${actionEnCours.libelle.toLowerCase()} « ${formation.titre} » ?`}
            </p>
            {actionEnCours.commentaire && (
              <div>
                <label style={etiquette} htmlFor="f-commentaire">Motif (obligatoire)</label>
                <textarea id="f-commentaire" rows={3} value={commentaire} onChange={(e) => setCommentaire(e.target.value)} style={champ} />
              </div>
            )}
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
              <Bouton variante="secondaire" onClick={() => setAction(null)}>Retour</Bouton>
              <Bouton variante={actionEnCours.variante === 'danger' ? 'danger' : 'primaire'} chargement={chargement}
                disabled={actionEnCours.commentaire && !commentaire.trim()} onClick={executer}>Confirmer</Bouton>
            </div>
          </div>
        )}
      </Modale>
      <Confirmation ouverte={suppression} titre="Supprimer le brouillon" danger libelle="Supprimer" chargement={chargement}
        message={`Le brouillon « ${formation.titre} » sera supprimé définitivement.`} onConfirmer={supprimer} onAnnuler={() => setSuppression(false)} />
    </div>
  )
}

export default function AdminFormations() {
  const [donnees, setDonnees] = useState({ formations: [], compteurs: {} })
  const [options, setOptions] = useState(null)
  const [chargement, setChargement] = useState(true)
  const [erreur, setErreur] = useState('')
  const [filtre, setFiltre] = useState('')
  const [q, setQ] = useState('')
  const [ouverte, setOuverte] = useState(null)
  const [cle, setCle] = useState(0) // nouvelle instance d'éditeur à chaque ouverture
  const ouvrir = (f) => { setCle((n) => n + 1); setOuverte(f) }

  const charger = useCallback(async () => {
    try {
      const [l, o] = await Promise.all([get('/api/formations'), options ? Promise.resolve(options) : get('/api/formations/options')])
      setDonnees({ formations: l.formations, compteurs: l.compteurs || {} })
      setOptions(o)
      setErreur('')
    } catch (e) { setErreur(e.message) } finally { setChargement(false) }
  }, [options])

  useEffect(() => { charger() }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const liste = useMemo(() => donnees.formations
    .filter((f) => !filtre || f.statut === filtre)
    .filter((f) => !q.trim() || `${f.titre} ${f.code} ${f.domaine || ''}`.toLowerCase().includes(q.trim().toLowerCase())), [donnees, filtre, q])
  const total = donnees.formations.length

  const prochaineSession = (f) => {
    const auj = new Date().toISOString().slice(0, 10)
    const s = (f.sessions || []).find((x) => x.date >= auj) || (f.sessions || [])[f.sessions.length - 1]
    return s ? `${dateFr(s.date)} · ${s.heureDebut}` : '—'
  }

  const apresChangement = (f) => {
    if (f) setOuverte(f)
    charger()
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h1 style={{ fontSize: '1.5rem', fontWeight: 800, color: C.navy, margin: 0 }}>Formations</h1>
          <p style={{ fontSize: '0.88rem', color: C.muted, margin: '4px 0 0' }}>
            {total} formation(s){donnees.compteurs.en_validation ? ` · ${donnees.compteurs.en_validation} en attente de validation` : ''}
            {options && options.quatreYeux ? ' · validation à quatre yeux active' : ''}
          </p>
        </div>
        <Bouton onClick={() => ouvrir({ ...VIDE })} disabled={!options}><Plus size={15} /> Nouvelle formation</Bouton>
      </div>

      <Alerte>{erreur}</Alerte>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
        {[['', 'Toutes', total], ...Object.entries(STATUTS_FORMATION).map(([k, v]) => [k, v.libelle, donnees.compteurs[k] || 0])].map(([k, l, n]) => (
          <button key={k || 'toutes'} onClick={() => setFiltre(k)} aria-pressed={filtre === k} style={{
            padding: '6px 12px', borderRadius: 999, cursor: 'pointer', fontFamily: 'inherit', fontSize: '0.8rem', fontWeight: 600,
            border: `1.5px solid ${filtre === k ? C.navy : C.border}`, background: filtre === k ? C.navy : C.white, color: filtre === k ? C.white : C.text,
          }}>{l} · {n}</button>
        ))}
        <div style={{ position: 'relative', marginLeft: 'auto', minWidth: 220, flex: '0 1 320px' }}>
          <Search size={16} style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: C.muted }} />
          <input aria-label="Rechercher une formation" placeholder="Titre, code, domaine…" value={q} onChange={(e) => setQ(e.target.value)} style={{ ...champ, paddingLeft: 36 }} />
        </div>
      </div>

      {chargement ? <Chargement /> : !liste.length ? (
        <Carte style={{ textAlign: 'center', padding: 40 }}>
          <GraduationCap size={44} color={C.border} />
          <p style={{ color: C.muted }}>{total ? 'Aucune formation ne correspond à ces critères.' : 'Aucune formation pour le moment. Créez la première avec « Nouvelle formation ».'}</p>
        </Carte>
      ) : (
        <div style={{ background: C.white, border: `1px solid ${C.border}`, borderRadius: 12, overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.87rem', minWidth: 760 }}>
            <thead>
              <tr style={{ background: C.gray50 }}>
                {['Formation', 'Prochaine session', 'Formateurs', 'Inscrits', 'Statut'].map((h) => (
                  <th key={h} style={{ padding: '11px 14px', textAlign: 'left', fontSize: '0.7rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em', color: C.muted, borderBottom: `1px solid ${C.border}` }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {liste.map((f) => (
                <tr key={f.id} onClick={() => ouvrir(f)} style={{ cursor: 'pointer', borderBottom: `1px solid ${C.gray50}` }}>
                  <td style={{ padding: '11px 14px' }}>
                    <button onClick={(e) => { e.stopPropagation(); ouvrir(f) }} style={{ background: 'none', border: 'none', padding: 0, cursor: 'pointer', fontFamily: 'inherit', textAlign: 'left' }}>
                      <strong style={{ color: C.navy }}>{f.titre}</strong>
                    </button>
                    <div style={{ color: C.muted, fontSize: '0.78rem' }}>{f.code}{f.domaine ? ` · ${f.domaine}` : ''}{f.modalite ? ` · ${MODALITES[f.modalite] || f.modalite}` : ''}</div>
                  </td>
                  <td style={{ padding: '11px 14px', whiteSpace: 'nowrap' }}>{prochaineSession(f)}</td>
                  <td style={{ padding: '11px 14px' }}>{f.formateurs.map((x) => x.nom).join(', ') || <span style={{ color: C.muted }}>À affecter</span>}</td>
                  <td style={{ padding: '11px 14px', whiteSpace: 'nowrap' }}><Users size={13} style={{ verticalAlign: -2 }} /> {f.nbParticipants}{f.capacite ? ` / ${f.capacite}` : ''}</td>
                  <td style={{ padding: '11px 14px' }}><StatutFormation statut={f.statut} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Modale titre={ouverte && ouverte.id ? ouverte.titre : 'Nouvelle formation'} ouverte={!!ouverte && !!options} onFermer={() => setOuverte(null)} largeur={920}>
        {ouverte && options && <EditeurFormation key={cle} formation={ouverte} options={options} onFermer={() => setOuverte(null)} onChange={apresChangement} />}
      </Modale>
    </div>
  )
}
