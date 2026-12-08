// Accueil des espaces Collaborateur et Formateur.
// « Mes formations » lit les formations publiées, en cours ou terminées auxquelles
// le compte est affecté (GET /api/formations/mes-formations). La progression et
// les évaluations viendront des modules Collaborateur (6), Formateur (7) et
// Évaluations (8) : aucune donnée n'est simulée ici.
import React, { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { BookOpen, UserCircle, CalendarDays, MapPin, Video } from 'lucide-react'
import { useAuth } from '../../AuthContext.jsx'
import { ROLES } from '../../config/roles.js'
import { get } from '../../services/apiClient.js'
import { C, Carte, Alerte, Chargement, Pastille } from '../../components/ui/kit.jsx'
import { TableauFormateur, TableauCollaborateur } from './TableauEspace.jsx'
import { BlocNotifications, BlocDocuments, DernieresEvaluations } from './PagesCollaborateur.jsx'
import { DernieresActivites } from './PagesFormateur.jsx'

const STATUT = {
  publiee: ['À venir', C.blue, C.blueLight],
  en_cours: ['En cours', '#7C3AED', '#F3E8FF'],
  terminee: ['Terminée', C.success, '#F0FDF4'],
}

const ligne = { display: 'inline-flex', alignItems: 'center', gap: 5 }

function MesFormations({ role }) {
  const [etat, setEtat] = useState({ chargement: true, formations: [], erreur: '' })
  useEffect(() => {
    get('/api/formations/mes-formations')
      .then((r) => setEtat({ chargement: false, formations: r.formations, erreur: '' }))
      .catch((e) => setEtat({ chargement: false, formations: [], erreur: e.message }))
  }, [])
  const auj = new Date().toISOString().slice(0, 10)
  return (
    <Carte titre={role === 'formateur' ? 'Mes interventions' : 'Mes formations'} style={{ gridColumn: '1 / -1' }}>
      <Alerte>{etat.erreur}</Alerte>
      {etat.chargement ? <Chargement /> : !etat.formations.length ? (
        <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start', color: C.muted, lineHeight: 1.6 }}>
          <BookOpen size={22} color={C.blue} style={{ flexShrink: 0 }} />
          <p style={{ margin: 0 }}>
            {role === 'formateur'
              ? 'Aucune formation publiée ne vous est affectée pour le moment.'
              : 'Vous n\'êtes inscrit(e) à aucune formation publiée pour le moment.'}
          </p>
        </div>
      ) : (
        <div style={{ display: 'grid', gap: 12 }}>
          {etat.formations.map((f) => {
            const s = f.sessions.find((x) => x.date >= auj) || f.sessions[f.sessions.length - 1]
            const [libelle, couleur, fond] = STATUT[f.statut] || [f.statut, C.muted, C.gray50]
            return (
              <div key={f.id} style={{ border: `1px solid ${C.border}`, borderRadius: 10, padding: 14, display: 'grid', gap: 6 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
                  <strong style={{ color: C.navy }}>{f.titre}</strong>
                  <Pastille couleur={couleur} fond={fond}>{libelle}</Pastille>
                </div>
                {s && (
                  <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap', color: C.muted, fontSize: '0.84rem' }}>
                    <span style={ligne}><CalendarDays size={14} /> {new Date(s.date).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })}, {s.heureDebut}–{s.heureFin}</span>
                    {(s.lieu || s.salle) && <span style={ligne}><MapPin size={14} /> {[s.lieu, s.salle].filter(Boolean).join(', ')}</span>}
                    {s.lienVisio && <a href={s.lienVisio} target="_blank" rel="noopener noreferrer" style={{ ...ligne, color: C.blue }}><Video size={14} /> Rejoindre</a>}
                  </div>
                )}
                <div style={{ fontSize: '0.82rem', color: C.muted }}>
                  {f.sessions.length} session(s){f.dureeHeures ? ` · ${f.dureeHeures} h` : ''}
                  {role === 'formateur' ? ` · ${(f.participants || []).length} participant(s)` : f.formateurs.length ? ` · avec ${f.formateurs.map((x) => x.nom).join(', ')}` : ''}
                </div>
              </div>
            )
          })}
        </div>
      )}
    </Carte>
  )
}

const Info = ({ label, valeur }) => (
  <div>
    <div style={{ fontSize: '0.74rem', color: C.muted, textTransform: 'uppercase', letterSpacing: '0.06em' }}>{label}</div>
    <div style={{ color: C.text, fontWeight: 600, marginTop: 2 }}>{valeur || '—'}</div>
  </div>
)

export default function AccueilEspace() {
  const { user } = useAuth()
  const p = user.profil || {}
  const base = `/${user.role}`
  const liste = (v) => (Array.isArray(v) ? v.join(', ') : v)

  return (
    <div style={{ display: 'grid', gap: 20, maxWidth: 1200 }}>
      <div>
        <h1 style={{ fontSize: '1.5rem', fontWeight: 800, color: C.navy, margin: 0 }}>Bonjour {user.prenom || (user.name || '').split(' ')[0]}</h1>
        <p style={{ color: C.muted, marginTop: 6 }}>Tableau de bord — espace {ROLES[user.role].libelle.toLowerCase()}, BIAT Skills Academy</p>
      </div>

      {user.role === 'formateur' && <TableauFormateur />}
      {user.role === 'collaborateur' && <TableauCollaborateur />}

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 20 }}>
        <BlocNotifications />
        {user.role === 'collaborateur' ? <DernieresEvaluations /> : <DernieresActivites />}
        <BlocDocuments base={base} />
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 20 }}>
        <Carte titre="Mon profil" action={<Link to={`${base}/profil`} style={{ color: C.blue, fontWeight: 600, fontSize: '0.85rem', textDecoration: 'none' }}>Modifier</Link>}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
            <Info label="Nom" valeur={user.name} />
            <Info label="E-mail" valeur={user.email} />
            {user.role === 'collaborateur' && <>
              <Info label="Département" valeur={p.departement} />
              <Info label="Fonction" valeur={p.fonction} />
            </>}
            {user.role === 'formateur' && <>
              <Info label="Spécialité" valeur={p.specialite} />
              <Info label="Domaines" valeur={liste(p.domainesExpertise)} />
            </>}
          </div>
        </Carte>

        <MesFormations role={user.role} />
      </div>

      <p style={{ fontSize: '0.8rem', color: C.muted, display: 'flex', gap: 6, alignItems: 'center' }}>
        <UserCircle size={14} /> Dernière connexion : {user.lastLogin ? new Date(user.lastLogin).toLocaleString('fr-FR') : '—'}
      </p>
    </div>
  )
}
