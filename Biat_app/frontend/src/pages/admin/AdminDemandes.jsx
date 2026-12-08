// Administration — demandes d'accès (inscriptions publiques).
// API : GET /api/admin/demandes, POST /api/admin/demandes/:id/approuver|refuser,
// PATCH /api/admin/users/:id/status (désactiver). Le rôle attribué est contrôlé
// par le serveur : collaborateur ou formateur uniquement.
import React, { useCallback, useEffect, useState } from 'react'
import { CheckCircle2, XCircle, Eye, Ban, RefreshCw, RotateCcw } from 'lucide-react'
import { get, post, patch } from '../../services/apiClient.js'
import { ROLES, STATUTS } from '../../config/roles.js'
import { C, champ, etiquette, Bouton, Alerte, Modale, Pastille, Carte, Chargement } from '../../components/ui/kit.jsx'

const ONGLETS = [
  ['en_attente', 'En attente'],
  ['actif', 'Approuvées'],
  ['refuse', 'Refusées'],
  ['suspendu', 'Comptes désactivés'],
  ['toutes', 'Toutes'],
]
const dateFr = (d) => (d ? new Date(d).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' }) : '—')
const enTexte = (v) => (Array.isArray(v) ? v.join(', ') : v || '')

export default function AdminDemandes() {
  const [onglet, setOnglet] = useState('en_attente')
  const [donnees, setDonnees] = useState(null)
  const [erreur, setErreur] = useState('')
  const [succes, setSucces] = useState('')
  const [fiche, setFiche] = useState(null)
  const [action, setAction] = useState(null) // { type: 'approuver'|'refuser'|'desactiver', u, role, motif }
  const [enCours, setEnCours] = useState(false)

  const charger = useCallback(async () => {
    setErreur('')
    setDonnees(null)
    try {
      setDonnees(await get(`/api/admin/demandes?status=${onglet}`))
    } catch (e) {
      setErreur(e.message)
      setDonnees({ demandes: [] })
    }
  }, [onglet])
  useEffect(() => { charger() }, [charger])

  const valider = async () => {
    setEnCours(true)
    setErreur('')
    try {
      const { type, u } = action
      const r = type === 'approuver'
        ? await post(`/api/admin/demandes/${u.id}/approuver`, { role: action.role })
        : type === 'refuser'
          ? await post(`/api/admin/demandes/${u.id}/refuser`, { motif: action.motif })
          : type === 'reactiver'
            ? await patch(`/api/admin/users/${u.id}/status`, { status: 'actif' })
            : await patch(`/api/admin/users/${u.id}/status`, { status: 'suspendu' })
      setSucces(r.message || 'Action effectuée.')
      setTimeout(() => setSucces(''), 4000)
      setAction(null)
      setFiche(null)
      charger()
    } catch (e) {
      setErreur(e.message)
      setAction(null)
    } finally {
      setEnCours(false)
    }
  }

  const th = { textAlign: 'left', padding: '10px 12px', fontSize: '0.74rem', color: C.muted, textTransform: 'uppercase', letterSpacing: '0.05em', borderBottom: `1px solid ${C.border}` }
  const td = { padding: '10px 12px', borderBottom: `1px solid ${C.border}`, fontSize: '0.86rem', color: C.text, verticalAlign: 'middle' }
  const icone = { background: 'none', border: 'none', cursor: 'pointer', color: C.blue, padding: 5 }

  return (
    <div style={{ display: 'grid', gap: 18 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h1 style={{ fontSize: '1.5rem', fontWeight: 800, color: C.navy, margin: 0 }}>Demandes d'inscription</h1>
          <p style={{ color: C.muted, margin: '4px 0 0' }}>Demandes d'accès Collaborateur et Formateur. Aucun compte n'est actif sans votre approbation.</p>
        </div>
        <Bouton variante="secondaire" onClick={charger}><RefreshCw size={14} /> Actualiser</Bouton>
      </div>

      <Alerte>{erreur}</Alerte>
      <Alerte type="succes">{succes}</Alerte>

      <div role="tablist" style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
        {ONGLETS.map(([k, l]) => (
          <button key={k} role="tab" aria-selected={onglet === k} onClick={() => setOnglet(k)} style={{
            padding: '8px 14px', borderRadius: 999, border: `1.5px solid ${onglet === k ? C.orange : C.border}`, cursor: 'pointer',
            background: onglet === k ? C.orange : C.white, color: onglet === k ? C.white : C.navy, fontWeight: 600, fontSize: '0.84rem', fontFamily: 'inherit',
          }}>{l}</button>
        ))}
      </div>

      <Carte>
        {!donnees ? <Chargement /> : donnees.demandes.length === 0 ? (
          <p style={{ color: C.muted, textAlign: 'center', padding: 24, margin: 0 }}>Aucune demande dans cette catégorie.</p>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: 760 }}>
              <thead>
                <tr><th style={th}>Nom et prénom</th><th style={th}>E-mail</th><th style={th}>Type demandé</th><th style={th}>Date</th><th style={th}>Statut</th><th style={{ ...th, textAlign: 'right' }}>Actions</th></tr>
              </thead>
              <tbody>
                {donnees.demandes.map((u) => {
                  const st = STATUTS[u.status] || STATUTS.actif
                  return (
                    <tr key={u.id}>
                      <td style={{ ...td, fontWeight: 700, color: C.navy }}>{[u.nom, u.prenom].filter(Boolean).join(' ') || u.name}</td>
                      <td style={td}>{u.email}</td>
                      <td style={td}>{ROLES[u.roleDemande]?.libelle || u.roleDemande}</td>
                      <td style={{ ...td, color: C.muted }}>{dateFr(u.createdAt)}</td>
                      <td style={td}><Pastille couleur={st.couleur} fond={st.fond}>{st.libelle}</Pastille></td>
                      <td style={{ ...td, textAlign: 'right', whiteSpace: 'nowrap' }}>
                        <button title="Consulter" aria-label={`Consulter la demande de ${u.name}`} style={icone} onClick={() => setFiche(u)}><Eye size={17} /></button>
                        {(u.status === 'en_attente' || u.status === 'refuse') && (
                          <button title="Approuver" aria-label={`Approuver la demande de ${u.name}`} style={{ ...icone, color: C.success }}
                            onClick={() => setAction({ type: 'approuver', u, role: u.roleDemande || 'collaborateur' })}><CheckCircle2 size={17} /></button>
                        )}
                        {u.status === 'en_attente' && (
                          <button title="Refuser" aria-label={`Refuser la demande de ${u.name}`} style={{ ...icone, color: C.danger }}
                            onClick={() => setAction({ type: 'refuser', u, motif: '' })}><XCircle size={17} /></button>
                        )}
                        {u.status === 'suspendu' && (
                          <button title="Réactiver" aria-label={`Réactiver le compte de ${u.name}`} style={{ ...icone, color: C.success }}
                            onClick={() => setAction({ type: 'reactiver', u })}><RotateCcw size={17} /></button>
                        )}
                        {u.status === 'actif' && (
                          <button title="Désactiver" aria-label={`Désactiver le compte de ${u.name}`} style={{ ...icone, color: C.danger }}
                            onClick={() => setAction({ type: 'desactiver', u })}><Ban size={17} /></button>
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </Carte>

      <Modale titre={`Demande — ${fiche?.name || ''}`} ouverte={!!fiche} onFermer={() => setFiche(null)} largeur={540}>
        {fiche && (
          <dl style={{ display: 'grid', gridTemplateColumns: '160px 1fr', gap: '8px 12px', margin: 0, fontSize: '0.88rem' }}>
            {[
              ['Nom', fiche.nom], ['Prénom', fiche.prenom], ['E-mail', fiche.email], ['Téléphone', fiche.profil?.telephone],
              ['Type demandé', ROLES[fiche.roleDemande]?.libelle], ['Rôle actuel', ROLES[fiche.role]?.libelle],
              ['Statut', STATUTS[fiche.status]?.libelle], ['Demande reçue le', dateFr(fiche.createdAt)],
              ['Département', fiche.profil?.departement], ['Fonction', fiche.profil?.fonction],
              ['Spécialité', fiche.profil?.specialite], ['Domaines', enTexte(fiche.profil?.domainesExpertise)],
              ['Approuvée le', fiche.valideLe && dateFr(fiche.valideLe)], ['Refusée le', fiche.refuseLe && dateFr(fiche.refuseLe)],
              ['Motif du refus', fiche.motifRefus],
            ].filter(([, v]) => v).map(([k, v]) => (
              <React.Fragment key={k}><dt style={{ color: C.muted }}>{k}</dt><dd style={{ margin: 0, color: C.navy, fontWeight: 600 }}>{v}</dd></React.Fragment>
            ))}
          </dl>
        )}
      </Modale>

      <Modale titre={action?.type === 'approuver' ? 'Approuver la demande' : action?.type === 'refuser' ? 'Refuser la demande' : action?.type === 'reactiver' ? 'Réactiver le compte' : 'Désactiver le compte'}
        ouverte={!!action} onFermer={() => setAction(null)} largeur={480}>
        {action && (
          <div style={{ display: 'grid', gap: 14 }}>
            <p style={{ margin: 0, color: C.text }}>{action.u.name} ({action.u.email})</p>
            {action.type === 'approuver' && (
              <div>
                <label style={etiquette} htmlFor="role-attribue">Rôle attribué</label>
                <select id="role-attribue" value={action.role} onChange={(e) => setAction((a) => ({ ...a, role: e.target.value }))} style={champ}>
                  <option value="collaborateur">Collaborateur</option>
                  <option value="formateur">Formateur</option>
                </select>
                <p style={{ fontSize: '0.78rem', color: C.muted, margin: '6px 0 0' }}>Le rôle Administrateur ne peut pas être attribué depuis une demande d'inscription.</p>
              </div>
            )}
            {action.type === 'refuser' && (
              <div>
                <label style={etiquette} htmlFor="motif-refus">Motif (facultatif, communiqué à la personne)</label>
                <textarea id="motif-refus" rows={3} value={action.motif} onChange={(e) => setAction((a) => ({ ...a, motif: e.target.value }))} style={{ ...champ, resize: 'vertical' }} />
              </div>
            )}
            {action.type === 'reactiver' && <p style={{ margin: 0, color: C.muted }}>La personne pourra de nouveau se connecter avec son mot de passe actuel. Elle en est informée par notification.</p>}
            {action.type === 'desactiver' && <p style={{ margin: 0, color: C.muted }}>La personne ne pourra plus se connecter et ses sessions ouvertes seront fermées. Ses données sont conservées.</p>}
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
              <Bouton variante="secondaire" onClick={() => setAction(null)}>Annuler</Bouton>
              <Bouton variante={['approuver', 'reactiver'].includes(action.type) ? 'primaire' : 'danger'} chargement={enCours} onClick={valider}>
                {action.type === 'approuver' ? 'Approuver' : action.type === 'refuser' ? 'Refuser' : action.type === 'reactiver' ? 'Réactiver' : 'Désactiver'}
              </Bouton>
            </div>
          </div>
        )}
      </Modale>
    </div>
  )
}
