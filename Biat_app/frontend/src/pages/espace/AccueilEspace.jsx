// Accueil des espaces Collaborateur et Formateur.
// Les blocs « formations », « progression » et « groupes » seront alimentés par
// les modules Formations (3), Collaborateur (6) et Formateur (7) : aucune donnée
// n'est simulée ici.
import React from 'react'
import { Link } from 'react-router-dom'
import { BookOpen, UserCircle } from 'lucide-react'
import { useAuth } from '../../AuthContext.jsx'
import { ROLES } from '../../config/roles.js'
import { C, Carte } from '../../components/ui/kit.jsx'

const Info = ({ label, valeur }) => (
  <div>
    <div style={{ fontSize: '0.74rem', color: C.muted, textTransform: 'uppercase', letterSpacing: '0.06em' }}>{label}</div>
    <div style={{ color: C.text, fontWeight: 600, marginTop: 2 }}>{valeur || '—'}</div>
  </div>
)

export default function AccueilEspace() {
  const { user } = useAuth()
  const p = user.profil || {}
  const base = ROLES[user.role].accueil
  const liste = (v) => (Array.isArray(v) ? v.join(', ') : v)

  return (
    <div style={{ display: 'grid', gap: 20, maxWidth: 1100 }}>
      <div>
        <h1 style={{ fontSize: '1.5rem', fontWeight: 800, color: C.navy, margin: 0 }}>Tableau de bord</h1>
        <p style={{ color: C.muted, marginTop: 6 }}>Espace {ROLES[user.role].libelle.toLowerCase()} — Octogo AI, BIAT Skills Academy</p>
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

        <Carte titre={user.role === 'formateur' ? 'Mes interventions' : 'Mes formations'}>
          <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start', color: C.muted, lineHeight: 1.6 }}>
            <BookOpen size={22} color={C.blue} style={{ flexShrink: 0 }} />
            <p style={{ margin: 0 }}>
              {user.role === 'formateur'
                ? 'Les formations et groupes qui vous sont affectés par un administrateur s\'afficheront ici.'
                : 'Les formations qui vous sont affectées par un administrateur s\'afficheront ici, avec votre progression.'}
            </p>
          </div>
        </Carte>
      </div>

      <p style={{ fontSize: '0.8rem', color: C.muted, display: 'flex', gap: 6, alignItems: 'center' }}>
        <UserCircle size={14} /> Dernière connexion : {user.lastLogin ? new Date(user.lastLogin).toLocaleString('fr-FR') : '—'}
      </p>
    </div>
  )
}
