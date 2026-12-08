// Administration — gestion des utilisateurs (comptes, rôles, statuts, historique).
// API : /api/admin/users (voir backend/Routes/adminUsersRoutes.js).
import React, { useCallback, useEffect, useMemo, useState } from 'react'
import { Search, UserPlus, Pencil, KeyRound, Archive, History, CheckCircle2, Ban, RotateCcw, XCircle } from 'lucide-react'
import { get, post, put, patch, del } from '../../services/apiClient.js'
import { useAuth } from '../../AuthContext.jsx'
import { ROLES, STATUTS, controlerMotDePasse } from '../../config/roles.js'
import { C, champ, etiquette, Bouton, Alerte, Modale, Confirmation, Pastille, Carte, Chargement } from '../../components/ui/kit.jsx'

const VIDE = {
  role: 'collaborateur', status: 'actif', prenom: '', nom: '', email: '', password: '',
  societe: '', departement: '', fonction: '', matricule: '', specialite: '', domainesExpertise: '', experience: '', presentation: '', competences: '',
}
const enTexte = (v) => (Array.isArray(v) ? v.join(', ') : v || '')
const dateFr = (d) => (d ? new Date(d).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' }) : '—')

function FormulaireCompte({ initial, creation, onEnregistre, onAnnuler }) {
  const [f, setF] = useState(initial)
  const [erreur, setErreur] = useState('')
  const [chargement, setChargement] = useState(false)
  const maj = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }))

  const soumettre = async (e) => {
    e.preventDefault()
    setErreur('')
    if (f.password) {
      const err = controlerMotDePasse(f.password)
      if (err) return setErreur(err)
    }
    setChargement(true)
    try {
      const corps = { ...f }
      if (!corps.password) delete corps.password
      const r = creation ? await post('/api/admin/users', corps) : await put(`/api/admin/users/${initial.id}`, corps)
      onEnregistre(r)
    } catch (err) {
      setErreur(err.message)
    } finally {
      setChargement(false)
    }
  }

  const g = { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }
  const input = (label, k, props = {}) => (
    <div>
      <label style={etiquette} htmlFor={`u-${k}`}>{label}{props.required ? ' *' : ''}</label>
      <input id={`u-${k}`} value={f[k]} onChange={maj(k)} style={champ} {...props} />
    </div>
  )
  return (
    <form onSubmit={soumettre} style={{ display: 'grid', gap: 12 }}>
      <Alerte>{erreur}</Alerte>
      <div style={g}>
        <div>
          <label style={etiquette} htmlFor="u-role">Rôle *</label>
          <select id="u-role" value={f.role} onChange={maj('role')} style={champ}>
            {Object.entries(ROLES).map(([k, v]) => <option key={k} value={k}>{v.libelle}</option>)}
          </select>
        </div>
        {creation && (
          <div>
            <label style={etiquette} htmlFor="u-status">Statut initial</label>
            <select id="u-status" value={f.status} onChange={maj('status')} style={champ}>
              {['actif', 'en_attente', 'suspendu'].map((s) => <option key={s} value={s}>{STATUTS[s].libelle}</option>)}
            </select>
          </div>
        )}
      </div>
      <div style={g}>{input('Prénom', 'prenom', { required: true })}{input('Nom', 'nom', { required: true })}</div>
      {input('Adresse e-mail', 'email', { required: true, type: 'email' })}
      {f.role === 'collaborateur' && (
        <>
          <div style={g}>{input('Société / entité (facultatif)', 'societe')}{input('Département ou service', 'departement', { required: true })}</div>
          <div style={g}>{input('Fonction', 'fonction', { required: true })}</div>
          {input('Identifiant professionnel', 'matricule')}
        </>
      )}
      {f.role === 'formateur' && (
        <>
          <div style={g}>{input('Spécialité', 'specialite', { required: true })}{input("Domaines d'expertise", 'domainesExpertise', { required: true, placeholder: 'Séparés par des virgules' })}</div>
          {input('Compétences', 'competences', { placeholder: 'Séparées par des virgules' })}
          <div>
            <label style={etiquette} htmlFor="u-exp">Expérience professionnelle</label>
            <textarea id="u-exp" rows={2} value={f.experience} onChange={maj('experience')} style={{ ...champ, resize: 'vertical' }} />
          </div>
        </>
      )}
      {creation && (
        <div>
          {input('Mot de passe initial', 'password', { type: 'password', autoComplete: 'new-password' })}
          <p style={{ fontSize: '0.75rem', color: C.muted, margin: '4px 0 0' }}>
            Laissez vide pour envoyer une invitation par e-mail (SMTP requis).
          </p>
        </div>
      )}
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 4 }}>
        <Bouton type="button" variante="secondaire" onClick={onAnnuler}>Annuler</Bouton>
        <Bouton type="submit" chargement={chargement}>{creation ? 'Créer le compte' : 'Enregistrer'}</Bouton>
      </div>
    </form>
  )
}

// roleFixe : limite la page à un rôle (Gestion des collaborateurs / des formateurs).
export default function AdminUtilisateurs({ roleFixe = '', titre = 'Gestion des comptes', sousTitre = 'Comptes, rôles, statuts et historique d\'activité.' }) {
  const { user: moi } = useAuth()
  const [donnees, setDonnees] = useState(null)
  const [erreur, setErreur] = useState('')
  const [succes, setSucces] = useState('')
  const [filtres, setFiltres] = useState(() => ({ q: new URLSearchParams(window.location.search).get('q') || '', role: roleFixe, status: new URLSearchParams(window.location.search).get('status') || '', departement: '' }))
  const [edition, setEdition] = useState(null) // { creation, initial }
  const [confirm, setConfirm] = useState(null) // { titre, message, libelle, danger, action }
  const [enCours, setEnCours] = useState(false)
  const [historique, setHistorique] = useState(null)
  const [mdpProvisoire, setMdpProvisoire] = useState(null) // { user, valeur, erreur }

  const charger = useCallback(async () => {
    setErreur('')
    try {
      const qs = new URLSearchParams(Object.entries(filtres).filter(([, v]) => v)).toString()
      setDonnees(await get(`/api/admin/users${qs ? `?${qs}` : ''}`))
    } catch (e) {
      setErreur(e.message)
    }
  }, [filtres])

  useEffect(() => {
    const t = setTimeout(charger, 250)
    return () => clearTimeout(t)
  }, [charger])

  const notifier = (msg) => { setSucces(msg); setTimeout(() => setSucces(''), 4000) }

  const executer = async () => {
    setEnCours(true)
    try {
      const r = await confirm.action()
      notifier(r.message || 'Action effectuée.')
      setConfirm(null)
      charger()
    } catch (e) {
      setErreur(e.message)
      setConfirm(null)
    } finally {
      setEnCours(false)
    }
  }

  const changerStatut = (u, status, libelle, danger) => setConfirm({
    titre: libelle, libelle, danger,
    message: `${libelle} le compte de ${u.name} (${u.email}) ?${status !== 'actif' ? ' Ses sessions ouvertes seront fermées.' : ''}`,
    action: () => patch(`/api/admin/users/${u.id}/status`, { status }),
  })

  const ouvrirHistorique = async (u) => {
    setHistorique({ user: u, entrees: null })
    try {
      const r = await get(`/api/admin/users/${u.id}`)
      setHistorique({ user: r.user, entrees: r.historique })
    } catch (e) {
      setHistorique({ user: u, entrees: [], erreur: e.message })
    }
  }

  const enregistrerMdp = async () => {
    const err = controlerMotDePasse(mdpProvisoire.valeur)
    if (err) return setMdpProvisoire((m) => ({ ...m, erreur: err }))
    try {
      const r = await post(`/api/admin/users/${mdpProvisoire.user.id}/reset-password`, { password: mdpProvisoire.valeur })
      setMdpProvisoire(null)
      notifier(r.message)
    } catch (e) {
      setMdpProvisoire((m) => ({ ...m, erreur: e.message }))
    }
  }

  const envoyerLien = async () => {
    try {
      const r = await post(`/api/admin/users/${mdpProvisoire.user.id}/reset-password`, {})
      setMdpProvisoire(null)
      notifier(r.message)
    } catch (e) {
      setMdpProvisoire((m) => ({ ...m, erreur: e.message }))
    }
  }

  const compteurs = donnees?.compteurs
  const cartes = useMemo(() => compteurs ? [
    ['Comptes', compteurs.total], ['Collaborateurs', compteurs.parRole.collaborateur], ['Formateurs', compteurs.parRole.formateur],
    ['Administrateurs', compteurs.parRole.admin], ['Actifs', compteurs.actifs], ['En attente', compteurs.enAttente],
    ['Désactivés', compteurs.suspendus], ['Refusés', compteurs.refuses],
  ].filter(([, v]) => v !== undefined) : [], [compteurs])

  const th = { textAlign: 'left', padding: '10px 12px', fontSize: '0.74rem', color: C.muted, textTransform: 'uppercase', letterSpacing: '0.05em', borderBottom: `1px solid ${C.border}` }
  const td = { padding: '10px 12px', borderBottom: `1px solid ${C.border}`, fontSize: '0.86rem', color: C.text, verticalAlign: 'middle' }
  const icone = { background: 'none', border: 'none', cursor: 'pointer', color: C.blue, padding: 5 }

  return (
    <div style={{ padding: 24, display: 'grid', gap: 18 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h1 style={{ fontSize: '1.5rem', fontWeight: 800, color: C.navy, margin: 0 }}>{titre}</h1>
          <p style={{ color: C.muted, margin: '4px 0 0' }}>{sousTitre}</p>
        </div>
        <Bouton onClick={() => setEdition({ creation: true, initial: { ...VIDE, role: roleFixe || VIDE.role } })}><UserPlus size={16} /> Ajouter un compte</Bouton>
      </div>

      <Alerte>{erreur}</Alerte>
      <Alerte type="succes">{succes}</Alerte>

      {cartes.length > 0 && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: 12 }}>
          {cartes.map(([l, v]) => (
            <div key={l} style={{ background: C.white, border: `1px solid ${C.border}`, borderRadius: 10, padding: '12px 14px' }}>
              <div style={{ fontSize: '0.74rem', color: C.muted }}>{l}</div>
              <div style={{ fontSize: '1.5rem', fontWeight: 800, color: C.navy }}>{v}</div>
            </div>
          ))}
        </div>
      )}

      <Carte>
        <div style={{ display: 'grid', gridTemplateColumns: 'minmax(200px, 2fr) repeat(3, minmax(140px, 1fr))', gap: 10, marginBottom: 14 }} className="filtres-utilisateurs">
          <div style={{ position: 'relative' }}>
            <Search size={16} style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: C.muted }} />
            <input aria-label="Rechercher" placeholder="Nom, e-mail, département, fonction…" value={filtres.q}
              onChange={(e) => setFiltres((f) => ({ ...f, q: e.target.value }))} style={{ ...champ, paddingLeft: 32 }} />
          </div>
          <select aria-label="Filtrer par rôle" value={filtres.role} disabled={!!roleFixe} onChange={(e) => setFiltres((f) => ({ ...f, role: e.target.value }))} style={champ}>
            <option value="">Tous les rôles</option>
            {Object.entries(ROLES).map(([k, v]) => <option key={k} value={k}>{v.libelle}</option>)}
          </select>
          <select aria-label="Filtrer par statut" value={filtres.status} onChange={(e) => setFiltres((f) => ({ ...f, status: e.target.value }))} style={champ}>
            <option value="">Tous les statuts</option>
            {Object.entries(STATUTS).map(([k, v]) => <option key={k} value={k}>{v.libelle}</option>)}
          </select>
          <select aria-label="Filtrer par département" value={filtres.departement} onChange={(e) => setFiltres((f) => ({ ...f, departement: e.target.value }))} style={champ}>
            <option value="">Tous les départements</option>
            {(donnees?.departements || []).map((d) => <option key={d} value={d}>{d}</option>)}
          </select>
        </div>

        {!donnees ? <Chargement /> : donnees.users.length === 0 ? (
          <p style={{ color: C.muted, textAlign: 'center', padding: 24 }}>Aucun compte ne correspond à ces critères.</p>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: 820 }}>
              <thead>
                <tr><th style={th}>Utilisateur</th><th style={th}>Rôle</th><th style={th}>Informations professionnelles</th><th style={th}>Statut</th><th style={th}>Dernière connexion</th><th style={{ ...th, textAlign: 'right' }}>Actions</th></tr>
              </thead>
              <tbody>
                {donnees.users.map((u) => {
                  const st = STATUTS[u.status] || STATUTS.actif
                  const p = u.profil || {}
                  const soiMeme = String(u.id) === String(moi.id)
                  return (
                    <tr key={u.id}>
                      <td style={td}>
                        <div style={{ fontWeight: 700, color: C.navy }}>{u.name}</div>
                        <div style={{ color: C.muted, fontSize: '0.8rem' }}>{u.email}</div>
                      </td>
                      <td style={td}>{ROLES[u.role]?.libelle || u.role}</td>
                      <td style={{ ...td, color: C.muted }}>
                        {u.role === 'collaborateur' && [p.societe, p.departement, p.fonction, p.matricule].filter(Boolean).join(' · ')}
                        {u.role === 'formateur' && [p.specialite, enTexte(p.domainesExpertise)].filter(Boolean).join(' · ')}
                        {u.role === 'client' && (u.company || '')}
                      </td>
                      <td style={td}><Pastille couleur={st.couleur} fond={st.fond}>{st.libelle}</Pastille></td>
                      <td style={{ ...td, color: C.muted }}>{dateFr(u.lastLogin)}</td>
                      <td style={{ ...td, textAlign: 'right', whiteSpace: 'nowrap' }}>
                        {u.status === 'en_attente' && (
                          <>
                            <button title="Approuver la demande" aria-label="Approuver la demande" style={{ ...icone, color: C.success }} onClick={() => setConfirm({
                              titre: 'Approuver la demande', libelle: 'Approuver',
                              message: `Activer le compte de ${u.name} (${u.email}) avec le rôle ${ROLES[u.roleDemande || u.role]?.libelle || u.role} ?`,
                              action: () => post(`/api/admin/demandes/${u.id}/approuver`, {}),
                            })}><CheckCircle2 size={17} /></button>
                            <button title="Refuser la demande" aria-label="Refuser la demande" style={{ ...icone, color: C.danger }} onClick={() => setConfirm({
                              titre: 'Refuser la demande', libelle: 'Refuser', danger: true,
                              message: `Refuser la demande d'accès de ${u.name} (${u.email}) ? La personne en sera informée à sa prochaine tentative de connexion.`,
                              action: () => post(`/api/admin/demandes/${u.id}/refuser`, {}),
                            })}><XCircle size={17} /></button>
                          </>
                        )}
                        {u.status === 'actif' && !soiMeme && (
                          <button title="Désactiver" aria-label="Désactiver" style={{ ...icone, color: C.danger }} onClick={() => changerStatut(u, 'suspendu', 'Désactiver', true)}><Ban size={17} /></button>
                        )}
                        {(u.status === 'suspendu' || u.status === 'archive' || u.status === 'refuse') && (
                          <button title="Réactiver" aria-label="Réactiver" style={icone} onClick={() => changerStatut(u, 'actif', 'Réactiver', false)}><RotateCcw size={17} /></button>
                        )}
                        <button title="Modifier" aria-label="Modifier" style={icone} onClick={() => setEdition({
                          creation: false,
                          initial: { ...VIDE, ...u.profil, id: u.id, role: u.role, prenom: u.prenom || u.name || '', nom: u.nom || '', email: u.email,
                            domainesExpertise: enTexte(p.domainesExpertise), competences: enTexte(p.competences) },
                        })}><Pencil size={16} /></button>
                        <button title="Mot de passe" aria-label="Mot de passe" style={icone} onClick={() => setMdpProvisoire({ user: u, valeur: '', erreur: '' })}><KeyRound size={16} /></button>
                        <button title="Historique" aria-label="Historique" style={icone} onClick={() => ouvrirHistorique(u)}><History size={16} /></button>
                        {u.status !== 'archive' && !soiMeme && (
                          <button title="Archiver" aria-label="Archiver" style={{ ...icone, color: C.danger }} onClick={() => setConfirm({
                            titre: 'Archiver le compte', libelle: 'Archiver', danger: true,
                            message: `Archiver le compte de ${u.name} ? Il ne pourra plus se connecter. Ses données et son historique sont conservés.`,
                            action: () => del(`/api/admin/users/${u.id}`),
                          })}><Archive size={16} /></button>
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

      <Modale titre={edition?.creation ? 'Ajouter un compte' : 'Modifier le compte'} ouverte={!!edition} onFermer={() => setEdition(null)}>
        {edition && (
          <FormulaireCompte
            key={edition.initial.id || 'nouveau'} initial={edition.initial} creation={edition.creation}
            onAnnuler={() => setEdition(null)}
            onEnregistre={(r) => { setEdition(null); notifier(r.invitation ? 'Compte créé, invitation envoyée par e-mail.' : r.message); charger() }}
          />
        )}
      </Modale>

      <Modale titre={`Mot de passe — ${mdpProvisoire?.user.name || ''}`} ouverte={!!mdpProvisoire} onFermer={() => setMdpProvisoire(null)} largeur={460}>
        {mdpProvisoire && (
          <div style={{ display: 'grid', gap: 12 }}>
            <Alerte>{mdpProvisoire.erreur}</Alerte>
            <Bouton variante="secondaire" onClick={envoyerLien}>Envoyer un lien de réinitialisation par e-mail</Bouton>
            <div style={{ textAlign: 'center', color: C.muted, fontSize: '0.8rem' }}>ou</div>
            <label style={etiquette} htmlFor="mdp-prov">Fixer un mot de passe provisoire</label>
            <input id="mdp-prov" type="password" autoComplete="new-password" value={mdpProvisoire.valeur}
              onChange={(e) => setMdpProvisoire((m) => ({ ...m, valeur: e.target.value, erreur: '' }))} style={champ} />
            <Bouton onClick={enregistrerMdp} disabled={!mdpProvisoire.valeur}>Enregistrer le mot de passe provisoire</Bouton>
          </div>
        )}
      </Modale>

      <Modale titre={`Historique — ${historique?.user.name || ''}`} ouverte={!!historique} onFermer={() => setHistorique(null)} largeur={640}>
        {historique && (historique.entrees === null ? <Chargement /> : (
          <>
            <Alerte>{historique.erreur}</Alerte>
            {historique.entrees.length === 0 ? <p style={{ color: C.muted }}>Aucune action enregistrée.</p> : (
              <ul style={{ listStyle: 'none', padding: 0, margin: 0 }}>
                {historique.entrees.map((a) => (
                  <li key={a.id} style={{ padding: '8px 0', borderBottom: `1px solid ${C.border}`, fontSize: '0.85rem' }}>
                    <span style={{ color: C.muted }}>{dateFr(a.date)}</span> — <strong style={{ color: C.navy }}>{a.action}</strong>
                    {a.details && Object.keys(a.details).length > 0 && <span style={{ color: C.muted }}> {JSON.stringify(a.details)}</span>}
                  </li>
                ))}
              </ul>
            )}
          </>
        ))}
      </Modale>

      <Confirmation
        ouverte={!!confirm} titre={confirm?.titre} message={confirm?.message} libelle={confirm?.libelle} danger={confirm?.danger}
        chargement={enCours} onConfirmer={executer} onAnnuler={() => setConfirm(null)}
      />
      <style>{'@media (max-width: 900px) { .filtres-utilisateurs { grid-template-columns: 1fr !important; } }'}</style>
    </div>
  )
}
