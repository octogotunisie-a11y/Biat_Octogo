// Administration — Paramètres et permissions.
// API : GET /api/admin/permissions (lecture seule). Les droits sont appliqués par
// le serveur dans chaque route ; cette page les expose, elle ne les modifie pas.
import React, { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ShieldCheck } from 'lucide-react'
import { get } from '../../services/apiClient.js'
import { STATUTS } from '../../config/roles.js'
import { C, Alerte, Carte, Chargement, Pastille } from '../../components/ui/kit.jsx'
import { Tableau } from '../../components/pedagogie/Indicateurs.jsx'

export default function AdminParametres() {
  const [d, setD] = useState(null)
  const [erreur, setErreur] = useState('')
  useEffect(() => { get('/api/admin/permissions').then(setD).catch((e) => setErreur(e.message)) }, [])

  if (erreur) return <Alerte>{erreur}</Alerte>
  if (!d) return <Chargement />

  return (
    <div style={{ display: 'grid', gap: 18 }}>
      <div>
        <h1 style={{ fontSize: '1.5rem', fontWeight: 800, color: C.navy, margin: 0 }}>Paramètres et permissions</h1>
        <p style={{ color: C.muted, margin: '4px 0 0' }}>Rôles, accès aux modules et état des comptes. Les droits sont contrôlés par le serveur à chaque requête.</p>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 12 }}>
        {d.statuts.map((s) => (
          <Link key={s.code} to={s.code === 'en_attente' ? '/admin/demandes' : `/admin/comptes`} style={{ textDecoration: 'none', background: C.white, border: `1px solid ${C.border}`, borderRadius: 10, padding: '12px 14px' }}>
            <div style={{ fontSize: '0.74rem', color: C.muted }}>Comptes « {s.libelle.toLowerCase()} »</div>
            <div style={{ fontSize: '1.5rem', fontWeight: 800, color: C.navy }}>{d.parStatut[s.code] || 0}</div>
          </Link>
        ))}
      </div>

      <Carte titre="Rôles">
        <Tableau cle="code" lignes={d.roles.map((r) => ({ ...r, comptes: d.parRole[r.code] || 0 }))} colonnes={[
          ['libelle', 'Rôle'], ['comptes', 'Comptes'], ['attribution', 'Attribution'],
        ]} />
      </Carte>

      <Carte titre="Accès aux modules par rôle">
        <Tableau cle="module" minWidth={760} lignes={d.matrice} colonnes={[
          ['module', 'Module'], ['admin', 'Administrateur'], ['formateur', 'Formateur'], ['collaborateur', 'Collaborateur'],
        ]} />
        <p style={{ display: 'flex', gap: 8, alignItems: 'center', color: C.muted, fontSize: '0.8rem', margin: '12px 0 0' }}>
          <ShieldCheck size={15} /> Modifier un droit demande une évolution du serveur (contrôle des routes) : il n'est pas modifiable depuis l'interface, pour éviter toute élévation de privilèges.
        </p>
      </Carte>

      <Carte titre="Statuts de compte et message affiché à la connexion">
        <Tableau cle="code" lignes={d.statuts} colonnes={[
          ['libelle', 'Statut', (v, l) => <Pastille couleur={STATUTS[l.code]?.couleur} fond={STATUTS[l.code]?.fond}>{v}</Pastille>],
          ['message', 'Message à la connexion', (v) => v || 'Accès autorisé'],
        ]} />
      </Carte>
    </div>
  )
}
