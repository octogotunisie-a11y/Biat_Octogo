// Administration — journal d'audit des actions importantes (connexions,
// comptes, rôles, statuts, mots de passe). API : GET /api/admin/audit.
import React, { useEffect, useState, useCallback } from 'react'
import { RefreshCw } from 'lucide-react'
import { get } from '../../services/apiClient.js'
import { C, champ, Bouton, Alerte, Carte, Chargement, Pastille } from '../../components/ui/kit.jsx'
import Pagination, { paginer } from '../../components/ui/Pagination.jsx'

const FAMILLES = [
  ['', 'Toutes les actions'], ['connexion', 'Connexions'], ['compte', 'Comptes et rôles'],
  ['motdepasse', 'Mots de passe'], ['profil', 'Profils'], ['deconnexion', 'Déconnexions'],
]

export default function AdminJournal() {
  const [action, setAction] = useState('')
  const [module, setModule] = useState('')
  const [resultat, setResultat] = useState('')
  const [page, setPage] = useState(1)
  const [donnees, setDonnees] = useState(null)
  const [erreur, setErreur] = useState('')

  const charger = useCallback(async () => {
    setErreur(''); setDonnees(null)
    try {
      const p = new URLSearchParams({ limit: 1000 })
      if (action) p.set('action', action)
      if (module) p.set('module', module)
      if (resultat) p.set('resultat', resultat)
      setDonnees(await get(`/api/admin/audit?${p}`)); setPage(1)
    } catch (e) {
      setErreur(e.message); setDonnees({ entrees: [], total: 0 })
    }
  }, [action, module, resultat])

  useEffect(() => { charger() }, [charger])

  const td = { padding: '9px 12px', borderBottom: `1px solid ${C.border}`, fontSize: '0.84rem', color: C.text }
  return (
    <div style={{ padding: 24, display: 'grid', gap: 18 }}>
      <div>
        <h1 style={{ fontSize: '1.5rem', fontWeight: 800, color: C.navy, margin: 0 }}>Journal d'activité</h1>
        <p style={{ color: C.muted, margin: '4px 0 0' }}>Traçabilité des actions sensibles. Aucun mot de passe ni jeton n'y figure.</p>
      </div>
      <Alerte>{erreur}</Alerte>
      <Carte titre={donnees ? `${donnees.total} entrée(s)` : 'Journal'} action={
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <select aria-label="Type d'action" value={action} onChange={(e) => setAction(e.target.value)} style={{ ...champ, width: 220 }}>
            {FAMILLES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
          <select aria-label="Module" value={module} onChange={(e) => setModule(e.target.value)} style={{ ...champ, width: 170 }}>
            <option value="">Tous les modules</option>{(donnees?.modules || []).map((m) => <option key={m} value={m}>{m}</option>)}
          </select>
          <select aria-label="Résultat" value={resultat} onChange={(e) => setResultat(e.target.value)} style={{ ...champ, width: 150 }}>
            <option value="">Tous les résultats</option><option value="succes">Succès</option><option value="echec">Échec</option>
          </select>
          <Bouton variante="secondaire" onClick={charger}><RefreshCw size={15} /> Actualiser</Bouton>
        </div>
      }>
        {!donnees ? <Chargement /> : donnees.entrees.length === 0 ? <p style={{ color: C.muted }}>Aucune entrée.</p> : (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: 720 }}>
              <thead><tr>{['Date', 'Utilisateur', 'Action', 'Module', 'Résultat', 'Compte concerné', 'Détails', 'Adresse IP'].map((h) => (
                <th key={h} style={{ ...td, textAlign: 'left', color: C.muted, fontSize: '0.74rem', textTransform: 'uppercase' }}>{h}</th>
              ))}</tr></thead>
              <tbody>
                {paginer(donnees.entrees, page, 25).lignes.map((a) => (
                  <tr key={a.id}>
                    <td style={td}>{new Date(a.date).toLocaleString('fr-FR')}</td>
                    <td style={td}>{a.acteurNom || (a.acteurRole === 'script' ? 'Script d\'initialisation' : '—')}</td>
                    <td style={{ ...td, fontWeight: 600, color: C.navy }}>{a.action}</td>
                    <td style={td}>{a.module}</td>
                    <td style={td}>{a.resultat === 'echec' ? <Pastille couleur={C.danger} fond="#FEE2E2">Échec</Pastille> : <Pastille couleur={C.success} fond="#DCFCE7">Succès</Pastille>}</td>
                    <td style={td}>{a.cibleNom || '—'}</td>
                    <td style={{ ...td, color: C.muted }}>{a.details && Object.keys(a.details).length ? JSON.stringify(a.details) : ''}</td>
                    <td style={{ ...td, color: C.muted }}>{a.ip || ''}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <Pagination {...paginer(donnees.entrees, page, 25)} onPage={setPage} libelle="entrée(s)" />
          </div>
        )}
      </Carte>
    </div>
  )
}
