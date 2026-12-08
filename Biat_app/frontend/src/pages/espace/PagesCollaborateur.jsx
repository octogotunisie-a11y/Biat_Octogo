// Pages de l'espace Collaborateur : Mes formations, Mon parcours, Mes compétences,
// et les blocs « Notifications », « Documents » et « Dernières évaluations » du
// tableau de bord. Données lues sur le serveur, limitées au compte connecté :
//   GET /api/formations/mes-formations, /api/pedagogie/tableau-de-bord,
//   /api/pedagogie/mes-activites, /api/pedagogie/mes-evaluations,
//   /api/notifications, /api/kb/documents
import React, { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { CalendarDays, MapPin, Video, UserCircle, FileText, Bell, ClipboardList, CheckCircle2, Target } from 'lucide-react'
import { get, put, downloadBlobUrl } from '../../services/apiClient.js'
import { telechargerFichier } from '../../components/pedagogie/Indicateurs.jsx'
import { tailleLisible } from '../../components/documents/format.js'
import { C, Carte, Alerte, Chargement, Pastille } from '../../components/ui/kit.jsx'
import { AvantApres, Tableau, StatutFormation, BarreProgression, Vide, fmt, dateFr } from '../../components/pedagogie/Indicateurs.jsx'

const lien = { fontSize: '0.8rem', color: C.blue, fontWeight: 600, textDecoration: 'none' }
const ligne = { display: 'inline-flex', alignItems: 'center', gap: 5 }
const NIVEAUX = { 1: 'Notions', 2: 'Application guidée', 3: 'Autonome', 4: 'Expert' }

function useDonnees(chemin) {
  const [etat, setEtat] = useState({ d: null, erreur: '' })
  useEffect(() => {
    let actif = true
    get(chemin).then((d) => actif && setEtat({ d, erreur: '' })).catch((e) => actif && setEtat({ d: null, erreur: e.message }))
    return () => { actif = false }
  }, [chemin])
  return etat
}

const Titre = ({ titre, sousTitre }) => (
  <div>
    <h1 style={{ fontSize: '1.5rem', fontWeight: 800, color: C.navy, margin: 0 }}>{titre}</h1>
    {sousTitre && <p style={{ color: C.muted, margin: '4px 0 0', fontSize: '0.9rem' }}>{sousTitre}</p>}
  </div>
)

// ── Mes formations ─────────────────────────────────────────────────────────────
export function MesFormationsCollaborateur() {
  const { d, erreur } = useDonnees('/api/formations/mes-formations')
  const act = useDonnees('/api/pedagogie/mes-activites')
  const auj = new Date().toISOString().slice(0, 10)
  return (
    <div style={{ display: 'grid', gap: 18, maxWidth: 1200 }}>
      <Titre titre="Mes formations" sousTitre="Formations auxquelles vous êtes inscrit(e) : dates, formateurs et activités publiées." />
      <Alerte>{erreur}</Alerte>
      {!d ? (!erreur && <Chargement />) : !d.formations.length ? (
        <Carte><Vide texte="Vous n'êtes inscrit(e) à aucune formation publiée pour le moment." /></Carte>
      ) : d.formations.map((f) => {
        const activites = (act.d?.activites || []).filter((a) => Number(a.formationId) === Number(f.id))
        return (
          <Carte key={f.id} titre={f.titre} action={<StatutFormation s={f.statut} />}>
            <div style={{ display: 'grid', gap: 12 }}>
              {f.description && <p style={{ margin: 0, color: C.text, fontSize: '0.88rem' }}>{f.description}</p>}
              <div style={{ display: 'flex', gap: 18, flexWrap: 'wrap', fontSize: '0.84rem', color: C.muted }}>
                {f.domaine && <span>Domaine : <strong style={{ color: C.navy }}>{f.domaine}</strong></span>}
                {f.dureeHeures ? <span>Durée : <strong style={{ color: C.navy }}>{f.dureeHeures} h</strong></span> : null}
                {f.modalite && <span>Modalité : <strong style={{ color: C.navy }}>{f.modalite}</strong></span>}
              </div>
              <div>
                <div style={{ fontWeight: 700, color: C.navy, fontSize: '0.85rem', marginBottom: 6 }}>Formateur(s)</div>
                {!f.formateurs.length ? <span style={{ color: C.muted, fontSize: '0.84rem' }}>Non encore affecté.</span> : f.formateurs.map((x) => (
                  <div key={x.id} style={{ ...ligne, marginRight: 16, fontSize: '0.84rem' }}><UserCircle size={15} color={C.blue} /> {x.nom}{x.specialite ? ` · ${x.specialite}` : ''}</div>
                ))}
              </div>
              <div>
                <div style={{ fontWeight: 700, color: C.navy, fontSize: '0.85rem', marginBottom: 6 }}>Sessions</div>
                {!f.sessions.length ? <span style={{ color: C.muted, fontSize: '0.84rem' }}>Aucune session planifiée.</span> : (
                  <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gap: 6 }}>
                    {f.sessions.map((s) => (
                      <li key={s.id || s.date + s.heureDebut} style={{ display: 'flex', gap: 14, flexWrap: 'wrap', fontSize: '0.84rem', color: s.date < auj ? C.muted : C.text }}>
                        <span style={ligne}><CalendarDays size={14} /> {dateFr(s.date)}, {s.heureDebut}–{s.heureFin}</span>
                        {(s.lieu || s.salle) && <span style={ligne}><MapPin size={14} /> {[s.lieu, s.salle].filter(Boolean).join(', ')}</span>}
                        {s.lienVisio && s.date >= auj && <a href={s.lienVisio} target="_blank" rel="noopener noreferrer" style={{ ...ligne, color: C.blue }}><Video size={14} /> Rejoindre</a>}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
              <div>
                <div style={{ fontWeight: 700, color: C.navy, fontSize: '0.85rem', marginBottom: 6 }}>Exercices et activités</div>
                {!activites.length ? <span style={{ color: C.muted, fontSize: '0.84rem' }}>Aucune activité publiée par le formateur.</span> : activites.map((a) => (
                  <div key={a.id} style={{ border: `1px solid ${C.border}`, borderRadius: 8, padding: '8px 10px', marginBottom: 6 }}>
                    <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                      <strong style={{ color: C.navy, fontSize: '0.86rem' }}>{a.titre}</strong>
                      <Pastille couleur={C.blue} fond={C.blueLight}>{a.typeLibelle}</Pastille>
                      {a.echeance && <span style={{ fontSize: '0.78rem', color: C.muted }}>À rendre le {dateFr(a.echeance)}</span>}
                    </div>
                    {a.consigne && <p style={{ margin: '6px 0 0', fontSize: '0.84rem', color: C.text, whiteSpace: 'pre-wrap' }}>{a.consigne}</p>}
                  </div>
                ))}
              </div>
              {(f.objectifs?.length > 0 || f.prerequis || f.publicCible) && (
                <div>
                  <div style={{ fontWeight: 700, color: C.navy, fontSize: '0.85rem', marginBottom: 6 }}>Programme</div>
                  {f.objectifs?.length > 0 && <ul style={{ margin: 0, paddingLeft: 18, fontSize: '0.84rem' }}>{f.objectifs.map((o, i) => <li key={i}>{o}</li>)}</ul>}
                  {f.publicCible && <div style={{ fontSize: '0.82rem', color: C.muted, marginTop: 4 }}>Public : {f.publicCible}</div>}
                  {f.prerequis && <div style={{ fontSize: '0.82rem', color: C.muted }}>Prérequis : {f.prerequis}</div>}
                </div>
              )}
              <SupportsFormation formationId={f.id} />
              <div style={{ fontSize: '0.8rem', color: C.muted }}>
                Autres ressources : <Link to="/collaborateur/bibliotheque" style={lien}>Bibliothèque pédagogique</Link> · <Link to="/collaborateur/documents?espace=partages" style={lien}>Documents partagés avec moi</Link>
              </div>
            </div>
          </Carte>
        )
      })}
    </div>
  )
}

// ── Mon parcours ───────────────────────────────────────────────────────────────
export function MonParcours() {
  const { d, erreur } = useDonnees('/api/pedagogie/tableau-de-bord')
  return (
    <div style={{ display: 'grid', gap: 18, maxWidth: 1200 }}>
      <Titre titre="Mon parcours" sousTitre="Historique de vos formations, avancement, assiduité et résultats." />
      <Alerte>{erreur}</Alerte>
      {!d ? (!erreur && <Chargement />) : (
        <Carte>
          <Tableau minWidth={820} lignes={d.parcours} vide="Vous n'êtes inscrit(e) à aucune formation pour l'instant." colonnes={[
            ['titre', 'Formation', (v, p) => <div><strong style={{ color: C.navy }}>{v}</strong><div style={{ fontSize: '0.74rem', color: C.muted }}>{p.domaine}</div></div>],
            ['statut', 'Statut', (v) => <StatutFormation s={v} />],
            ['progression', 'Avancement', (v, p) => <div style={{ minWidth: 140 }}><BarreProgression valeur={v} libelle={`Avancement de ${p.titre}`} /><div style={{ fontSize: '0.72rem', color: C.muted }}>{p.sessionsPassees}/{p.sessionsTotal} session(s)</div></div>],
            ['presence', 'Assiduité', (v) => (v && v.saisies ? fmt(v.taux, ' %') : '—')],
            ['moyenne', 'Moyenne', (v) => fmt(v, ' %')],
            ['attestation', 'Attestation', (v) => (v.eligible ? <Pastille couleur={C.success} fond="#F0FDF4">Disponible</Pastille> : <span style={{ fontSize: '0.78rem', color: C.muted }}>{v.raison}</span>)],
          ]} />
        </Carte>
      )}
    </div>
  )
}

// ── Mes compétences ────────────────────────────────────────────────────────────
// « Acquise » : niveau mesuré après formation ≥ 3 (Autonome). Sinon, à développer.
export function MesCompetences() {
  const { d, erreur } = useDonnees('/api/pedagogie/tableau-de-bord')
  const comp = d?.competences || []
  const niveau = (c) => (c.apres ?? c.avant)
  const acquises = comp.filter((c) => c.apres !== null && c.apres >= 3)
  const aDevelopper = comp.filter((c) => !(c.apres !== null && c.apres >= 3))
  const Liste = ({ items, vide, icone: Icone, couleur }) => (!items.length ? <Vide texte={vide} /> : (
    <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gap: 8 }}>
      {items.map((c) => (
        <li key={c.competenceId} style={{ display: 'flex', gap: 10, alignItems: 'center', border: `1px solid ${C.border}`, borderRadius: 8, padding: '8px 10px' }}>
          <Icone size={16} color={couleur} />
          <div style={{ flex: 1 }}>
            <div style={{ fontWeight: 600, color: C.navy, fontSize: '0.86rem' }}>{c.nom}</div>
            <div style={{ fontSize: '0.74rem', color: C.muted }}>{c.domaine}</div>
          </div>
          <div style={{ textAlign: 'right', fontSize: '0.78rem', color: C.text }}>
            {niveau(c) !== null && niveau(c) !== undefined ? `${NIVEAUX[Math.round(niveau(c))] || ''} (${fmt(niveau(c))}/4)` : 'Non évaluée'}
            {c.progression !== null && <div style={{ color: C.success }}>{c.progression > 0 ? '+' : ''}{fmt(c.progression)} niv.</div>}
          </div>
        </li>
      ))}
    </ul>
  ))
  return (
    <div style={{ display: 'grid', gap: 18, maxWidth: 1200 }}>
      <Titre titre="Mes compétences" sousTitre="Niveaux mesurés par vos formateurs avant et après formation (échelle 1 à 4)." />
      <Alerte>{erreur}</Alerte>
      {!d ? (!erreur && <Chargement />) : (
        <>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 16 }}>
            <Carte titre={`Compétences acquises (${acquises.length})`}><Liste items={acquises} icone={CheckCircle2} couleur={C.success} vide="Aucune compétence encore validée au niveau Autonome." /></Carte>
            <Carte titre={`Compétences à développer (${aDevelopper.length})`}><Liste items={aDevelopper} icone={Target} couleur={C.orange} vide="Aucune compétence évaluée pour l'instant." /></Carte>
          </div>
          <Carte titre="Avant / après formation"><AvantApres competences={comp} /></Carte>
        </>
      )}
    </div>
  )
}

// ── Blocs du tableau de bord ───────────────────────────────────────────────────
export function BlocNotifications() {
  const [liste, setListe] = useState(null)
  const [erreur, setErreur] = useState('')
  const charger = () => get('/api/notifications').then((r) => setListe(r.notifications)).catch((e) => setErreur(e.message))
  useEffect(() => { charger() }, [])
  const lue = (n) => put(`/api/notifications/${n.id}/read`, {}).then(charger).catch((e) => setErreur(e.message))
  return (
    <Carte titre="Notifications">
      <Alerte>{erreur}</Alerte>
      {!liste ? (!erreur && <Chargement />) : !liste.length ? <Vide texte="Aucune notification." /> : (
        <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gap: 8 }}>
          {liste.slice(0, 5).map((n) => (
            <li key={n.id} style={{ display: 'flex', gap: 10, alignItems: 'flex-start', opacity: n.read ? 0.6 : 1 }}>
              <Bell size={15} color={n.read ? C.muted : C.orange} style={{ marginTop: 2, flexShrink: 0 }} />
              <div style={{ flex: 1, fontSize: '0.84rem' }}>
                <strong style={{ color: C.navy }}>{n.titre}</strong>
                <div style={{ color: C.text }}>{n.message}</div>
                <div style={{ fontSize: '0.72rem', color: C.muted }}>{new Date(n.createdAt).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' })}</div>
              </div>
              {!n.read && <button onClick={() => lue(n)} style={{ background: 'none', border: 'none', color: C.blue, cursor: 'pointer', fontSize: '0.76rem', fontWeight: 600, fontFamily: 'inherit' }}>Marquer lue</button>}
            </li>
          ))}
        </ul>
      )}
    </Carte>
  )
}

export function BlocDocuments({ base }) {
  const { d, erreur } = useDonnees('/api/kb/documents')
  return (
    <Carte titre="Documents accessibles" action={<Link to={`${base}/${base === '/formateur' ? 'knowledge-bank' : 'bibliotheque'}`} style={lien}>Tout voir</Link>}>
      <Alerte>{erreur}</Alerte>
      {!d ? (!erreur && <Chargement />) : !d.documents.length ? <Vide texte="Aucun document publié pour votre profil." /> : (
        <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gap: 8 }}>
          {d.documents.slice(0, 5).map((doc) => (
            <li key={doc.id} style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: '0.84rem' }}>
              <FileText size={15} color={C.blue} /> <span style={{ color: C.navy, fontWeight: 600 }}>{doc.titre}</span>
              {doc.categorie && <span style={{ color: C.muted }}>· {doc.categorie}</span>}
            </li>
          ))}
        </ul>
      )}
    </Carte>
  )
}

export function DernieresEvaluations() {
  const { d, erreur } = useDonnees('/api/pedagogie/mes-evaluations')
  const liste = (d?.evaluations || []).filter((e) => e.resultat).slice(0, 5)
  return (
    <Carte titre="Dernières évaluations" action={<Link to="/collaborateur/evaluations" style={lien}>Mes évaluations</Link>}>
      <Alerte>{erreur}</Alerte>
      {!d ? (!erreur && <Chargement />) : !liste.length ? <Vide texte="Aucun résultat publié pour l'instant." /> : (
        <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gap: 8 }}>
          {liste.map((e) => (
            <li key={e.id} style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: '0.84rem' }}>
              <ClipboardList size={15} color={C.blue} />
              <span style={{ flex: 1 }}><strong style={{ color: C.navy }}>{e.titre}</strong> <span style={{ color: C.muted }}>· {e.formation}</span></span>
              <strong style={{ color: C.navy }}>{fmt(e.resultat.pourcentage, ' %')}</strong>
            </li>
          ))}
        </ul>
      )}
    </Carte>
  )
}

// Supports autorisés d'une formation (documents joints par le formateur ou l'administrateur).
function SupportsFormation({ formationId }) {
  const { d, erreur } = useDonnees(`/api/fichiers/formation/${formationId}`)
  const [err, setErr] = useState('')
  const voir = async (doc) => {
    try { const url = await downloadBlobUrl(`/api/fichiers/${doc.id}/apercu`); window.open(url, '_blank', 'noopener'); setTimeout(() => URL.revokeObjectURL(url), 60000) } catch (e) { setErr(e.message) }
  }
  return (
    <div>
      <div style={{ fontWeight: 700, color: C.navy, fontSize: '0.85rem', marginBottom: 6 }}>Supports de formation</div>
      <Alerte>{erreur || err}</Alerte>
      {!d ? (!erreur && <Chargement />) : !d.documents.length ? <span style={{ color: C.muted, fontSize: '0.84rem' }}>Aucun support mis à disposition pour l'instant.</span> : (
        <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gap: 6 }}>
          {d.documents.map((doc) => (
            <li key={doc.id} style={{ ...ligne, fontSize: '0.84rem', gap: 8 }}>
              <FileText size={15} color={C.blue} /> <strong style={{ color: C.navy }}>{doc.nom}</strong> <span style={{ color: C.muted }}>· {doc.type} · {tailleLisible(doc.taille)}</span>
              {doc.apercu && <button type="button" onClick={() => voir(doc)} style={{ border: 'none', background: 'none', color: C.blue, cursor: 'pointer', fontWeight: 600, fontFamily: 'inherit' }}>Ouvrir</button>}
              <button type="button" onClick={() => telechargerFichier(`/api/fichiers/${doc.id}/telecharger`, doc.nom).catch((e) => setErr(e.message))} style={{ border: 'none', background: 'none', color: C.blue, cursor: 'pointer', fontWeight: 600, fontFamily: 'inherit' }}>Télécharger</button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
