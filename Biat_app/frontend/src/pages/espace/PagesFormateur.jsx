// Pages de l'espace Formateur : Mes formations, Mes groupes, Gestion des
// participants, Exercices et activités, Évaluations. Le serveur ne renvoie que
// les formations affectées au formateur connecté (publiées, en cours, terminées).
//   GET /api/pedagogie/formations, /api/pedagogie/formations/:id
//   GET|POST|PUT|DELETE /api/pedagogie/activites…
import React, { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Plus, Pencil, Trash2, Send, FileEdit } from 'lucide-react'
import { get, post, put, del } from '../../services/apiClient.js'
import { C, champ, etiquette, Bouton, Alerte, Modale, Confirmation, Carte, Chargement, Pastille } from '../../components/ui/kit.jsx'
import { Tableau, StatutFormation, BarreProgression, Vide, fmt, dateFr } from '../../components/pedagogie/Indicateurs.jsx'
import { ListeSuivi } from '../admin/AdminSuiviPedagogique.jsx'

const Titre = ({ titre, sousTitre, action }) => (
  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
    <div>
      <h1 style={{ fontSize: '1.5rem', fontWeight: 800, color: C.navy, margin: 0 }}>{titre}</h1>
      {sousTitre && <p style={{ color: C.muted, margin: '4px 0 0', fontSize: '0.9rem' }}>{sousTitre}</p>}
    </div>
    {action}
  </div>
)

// Détail de toutes les formations du formateur (une requête par formation).
function useMesFormationsDetaillees() {
  const [etat, setEtat] = useState({ liste: null, erreur: '' })
  useEffect(() => {
    let actif = true
    get('/api/pedagogie/formations')
      .then((r) => Promise.all(r.formations.map((f) => get(`/api/pedagogie/formations/${f.id}`))))
      .then((liste) => actif && setEtat({ liste, erreur: '' }))
      .catch((e) => actif && setEtat({ liste: [], erreur: e.message }))
    return () => { actif = false }
  }, [])
  return etat
}

export function MesFormationsFormateur() {
  return (
    <div style={{ display: 'grid', gap: 14, maxWidth: 1200 }}>
      <Titre titre="Mes formations" sousTitre="Formations qui vous sont affectées : participants, présences, évaluations, observations, compétences et groupes." />
      <ListeSuivi titreVide="Aucune formation publiée ne vous est affectée." />
    </div>
  )
}

export function EvaluationsFormateur() {
  return (
    <div style={{ display: 'grid', gap: 14, maxWidth: 1200 }}>
      <Titre titre="Évaluations" sousTitre="Créez les évaluations, saisissez les notes, niveaux de compétence et commentaires. L'historique est conservé par formation." />
      <ListeSuivi titreVide="Aucune formation publiée ne vous est affectée." ongletInitial="evaluations" libelleOuvrir="Évaluations" />
    </div>
  )
}

export function MesGroupes() {
  const { liste, erreur } = useMesFormationsDetaillees()
  const groupes = (liste || []).flatMap((d) => d.groupes.map((g) => ({
    ...g,
    formation: d.formation.titre,
    membres: (g.collaborateurIds || []).map((id) => (d.participants.find((p) => p.id === id) || {}).nom).filter(Boolean),
    referent: (d.formateurs.find((x) => x.id === g.formateurId) || {}).nom || '—',
  })))
  return (
    <div style={{ display: 'grid', gap: 14, maxWidth: 1200 }}>
      <Titre titre="Mes groupes" sousTitre="Groupes constitués par l'administrateur sur vos formations." />
      <Alerte>{erreur}</Alerte>
      {!liste ? <Chargement /> : (
        <Carte>
          <Tableau lignes={groupes} minWidth={720} vide="Aucun groupe sur vos formations (les groupes sont créés par l'administrateur)." colonnes={[
            ['nom', 'Groupe', (v) => <strong style={{ color: C.navy }}>{v}</strong>], ['formation', 'Formation'],
            ['membres', 'Membres', (v) => (v.length ? `${v.length} : ${v.join(', ')}` : '—')], ['referent', 'Référent'],
          ]} />
        </Carte>
      )}
    </div>
  )
}

export function MesParticipants() {
  const { liste, erreur } = useMesFormationsDetaillees()
  const lignes = (liste || []).flatMap((d) => d.participants.map((p) => ({
    cle: `${d.formation.id}-${p.id}`, ...p, formation: d.formation.titre, statutFormation: d.formation.statut,
    progression: p.synthese ? p.synthese.progression : null,
    assiduite: p.synthese && p.synthese.presence && p.synthese.presence.saisies ? p.synthese.presence.taux : null,
    moyenne: p.synthese ? p.synthese.moyenne : null,
  })))
  return (
    <div style={{ display: 'grid', gap: 14, maxWidth: 1200 }}>
      <Titre titre="Gestion des participants" sousTitre="Participants de vos formations : avancement, assiduité et résultats. Les inscriptions sont gérées par l'administrateur." />
      <Alerte>{erreur}</Alerte>
      {!liste ? <Chargement /> : (
        <Carte>
          <Tableau cle="cle" lignes={lignes} minWidth={900} vide="Aucun participant inscrit à vos formations." colonnes={[
            ['nom', 'Participant', (v, p) => <div><strong style={{ color: C.navy }}>{v}</strong><div style={{ fontSize: '0.74rem', color: C.muted }}>{[p.fonction, p.departement].filter(Boolean).join(' · ')}</div></div>],
            ['formation', 'Formation', (v, p) => <div>{v}<div><StatutFormation s={p.statutFormation} /></div></div>],
            ['progression', 'Avancement', (v, p) => <div style={{ minWidth: 120 }}><BarreProgression valeur={v} libelle={`Avancement de ${p.nom}`} /></div>],
            ['assiduite', 'Assiduité', (v) => fmt(v, ' %')],
            ['moyenne', 'Moyenne', (v) => fmt(v, ' %')],
          ]} />
        </Carte>
      )}
    </div>
  )
}

// ── Exercices et activités ─────────────────────────────────────────────────────
const VIDE = { titre: '', type: 'exercice', formationId: '', consigne: '', echeance: '', dureeMinutes: '', statut: 'brouillon' }

export function Exercices() {
  const [d, setD] = useState(null)
  const [erreur, setErreur] = useState('')
  const [succes, setSucces] = useState('')
  const [edition, setEdition] = useState(null)
  const [suppr, setSuppr] = useState(null)
  const [enCours, setEnCours] = useState(false)

  const charger = useCallback(() => get('/api/pedagogie/activites').then(setD).catch((e) => setErreur(e.message)), [])
  useEffect(() => { charger() }, [charger])
  const ok = (m) => { setSucces(m); setTimeout(() => setSucces(''), 3500); charger() }

  const enregistrer = async () => {
    setEnCours(true)
    try {
      const corps = { ...edition, dureeMinutes: edition.dureeMinutes === '' ? null : Number(edition.dureeMinutes) }
      if (edition.id) await put(`/api/pedagogie/activites/${edition.id}`, corps)
      else await post(`/api/pedagogie/formations/${edition.formationId}/activites`, corps)
      setEdition(null)
      ok(edition.statut === 'publiee' ? 'Activité publiée : visible des participants.' : 'Brouillon enregistré.')
    } catch (e) {
      setEdition((x) => ({ ...x, erreur: e.message }))
    } finally {
      setEnCours(false)
    }
  }

  const basculer = async (a) => {
    try {
      await put(`/api/pedagogie/activites/${a.id}`, { statut: a.statut === 'publiee' ? 'brouillon' : 'publiee' })
      ok(a.statut === 'publiee' ? 'Activité repassée en brouillon.' : 'Activité publiée.')
    } catch (e) { setErreur(e.message) }
  }

  const supprimer = async () => {
    setEnCours(true)
    try { await del(`/api/pedagogie/activites/${suppr.id}`); setSuppr(null); ok('Activité supprimée.') } catch (e) { setErreur(e.message); setSuppr(null) } finally { setEnCours(false) }
  }

  const formations = d?.formations || []
  return (
    <div style={{ display: 'grid', gap: 14, maxWidth: 1200 }}>
      <Titre titre="Exercices et activités" sousTitre="Créez des exercices, études de cas ou ateliers, rattachez-les à une formation, puis publiez-les pour les participants."
        action={<Bouton disabled={!formations.length} onClick={() => setEdition({ ...VIDE, formationId: formations[0]?.id || '' })}><Plus size={15} /> Nouvelle activité</Bouton>} />
      <Alerte>{erreur}</Alerte>
      <Alerte type="succes">{succes}</Alerte>
      {!d ? <Chargement /> : (
        <Carte>
          {!formations.length && <Vide texte="Aucune formation publiée ne vous est affectée : vous pourrez créer des activités dès qu'une formation vous sera attribuée." />}
          {formations.length > 0 && (
            <Tableau lignes={d.activites} minWidth={820} vide="Aucune activité pour l'instant." colonnes={[
              ['titre', 'Activité', (v, a) => <div><strong style={{ color: C.navy }}>{v}</strong><div style={{ fontSize: '0.74rem', color: C.muted }}>{a.typeLibelle}</div></div>],
              ['formation', 'Formation'],
              ['echeance', 'Échéance', (v) => (v ? dateFr(v) : '—')],
              ['statut', 'État', (v) => (v === 'publiee' ? <Pastille couleur={C.success} fond="#F0FDF4">Publiée</Pastille> : <Pastille couleur={C.muted} fond={C.gray50}>Brouillon</Pastille>)],
              ['id', '', (_, a) => (
                <div style={{ display: 'flex', gap: 2, justifyContent: 'flex-end' }}>
                  <Bouton variante="lien" onClick={() => basculer(a)} aria-label={a.statut === 'publiee' ? `Dépublier ${a.titre}` : `Publier ${a.titre}`}>
                    {a.statut === 'publiee' ? <><FileEdit size={14} /> Brouillon</> : <><Send size={14} /> Publier</>}
                  </Bouton>
                  <Bouton variante="lien" aria-label={`Modifier ${a.titre}`} onClick={() => setEdition({ ...VIDE, ...a, echeance: a.echeance || '', dureeMinutes: a.dureeMinutes ?? '' })}><Pencil size={14} /></Bouton>
                  <Bouton variante="lien" aria-label={`Supprimer ${a.titre}`} onClick={() => setSuppr(a)} style={{ color: C.danger }}><Trash2 size={14} /></Bouton>
                </div>
              )],
            ]} />
          )}
        </Carte>
      )}

      <Modale titre={edition?.id ? 'Modifier l\'activité' : 'Nouvelle activité'} ouverte={!!edition} onFermer={() => setEdition(null)} largeur={600}>
        {edition && (
          <div style={{ display: 'grid', gap: 12 }}>
            <Alerte>{edition.erreur}</Alerte>
            <div>
              <label style={etiquette} htmlFor="a-titre">Titre *</label>
              <input id="a-titre" value={edition.titre} onChange={(e) => setEdition((x) => ({ ...x, titre: e.target.value }))} style={champ} />
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
              <div>
                <label style={etiquette} htmlFor="a-formation">Formation *</label>
                <select id="a-formation" value={edition.formationId} onChange={(e) => setEdition((x) => ({ ...x, formationId: e.target.value }))} style={champ}>
                  {formations.map((f) => <option key={f.id} value={f.id}>{f.titre}</option>)}
                </select>
              </div>
              <div>
                <label style={etiquette} htmlFor="a-type">Type</label>
                <select id="a-type" value={edition.type} onChange={(e) => setEdition((x) => ({ ...x, type: e.target.value }))} style={champ}>
                  {Object.entries(d.types).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                </select>
              </div>
              <div>
                <label style={etiquette} htmlFor="a-echeance">Échéance</label>
                <input id="a-echeance" type="date" value={edition.echeance} onChange={(e) => setEdition((x) => ({ ...x, echeance: e.target.value }))} style={champ} />
              </div>
              <div>
                <label style={etiquette} htmlFor="a-duree">Durée estimée (minutes)</label>
                <input id="a-duree" type="number" min="0" value={edition.dureeMinutes} onChange={(e) => setEdition((x) => ({ ...x, dureeMinutes: e.target.value }))} style={champ} />
              </div>
            </div>
            <div>
              <label style={etiquette} htmlFor="a-consigne">Consigne</label>
              <textarea id="a-consigne" rows={6} value={edition.consigne} onChange={(e) => setEdition((x) => ({ ...x, consigne: e.target.value }))} style={{ ...champ, resize: 'vertical' }} />
            </div>
            <div>
              <label style={etiquette} htmlFor="a-statut">État</label>
              <select id="a-statut" value={edition.statut} onChange={(e) => setEdition((x) => ({ ...x, statut: e.target.value }))} style={champ}>
                <option value="brouillon">Brouillon (visible de vous seul)</option>
                <option value="publiee">Publiée (visible des participants)</option>
              </select>
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
              <Bouton variante="secondaire" onClick={() => setEdition(null)}>Annuler</Bouton>
              <Bouton chargement={enCours} onClick={enregistrer}>Enregistrer</Bouton>
            </div>
          </div>
        )}
      </Modale>
      <Confirmation ouverte={!!suppr} titre="Supprimer l'activité" message={`Supprimer « ${suppr?.titre || ''} » ?`} libelle="Supprimer" danger
        chargement={enCours} onConfirmer={supprimer} onAnnuler={() => setSuppr(null)} />
    </div>
  )
}

// Bloc du tableau de bord : dernières activités créées ou modifiées.
export function DernieresActivites() {
  const [d, setD] = useState(null)
  const [erreur, setErreur] = useState('')
  useEffect(() => { get('/api/pedagogie/activites').then(setD).catch((e) => setErreur(e.message)) }, [])
  return (
    <Carte titre="Dernières activités" action={<Link to="/formateur/exercices" style={{ fontSize: '0.8rem', color: C.blue, fontWeight: 600, textDecoration: 'none' }}>Exercices</Link>}>
      <Alerte>{erreur}</Alerte>
      {!d ? (!erreur && <Chargement />) : !d.activites.length ? <Vide texte="Aucune activité créée pour l'instant." /> : (
        <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gap: 8 }}>
          {d.activites.slice(0, 5).map((a) => (
            <li key={a.id} style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: '0.84rem' }}>
              <span style={{ flex: 1 }}><strong style={{ color: C.navy }}>{a.titre}</strong> <span style={{ color: C.muted }}>· {a.formation}</span></span>
              {a.statut === 'publiee' ? <Pastille couleur={C.success} fond="#F0FDF4">Publiée</Pastille> : <Pastille couleur={C.muted} fond={C.gray50}>Brouillon</Pastille>}
            </li>
          ))}
        </ul>
      )}
    </Carte>
  )
}
