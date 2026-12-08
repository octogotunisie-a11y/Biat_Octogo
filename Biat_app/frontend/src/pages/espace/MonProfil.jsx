// Mon profil — identité, informations professionnelles et mot de passe.
// Utilisé par les espaces Collaborateur et Formateur.
import React, { useState } from 'react'
import { useAuth } from '../../AuthContext.jsx'
import { put } from '../../services/apiClient.js'
import { controlerMotDePasse } from '../../config/roles.js'
import { C, champ, etiquette, Bouton, Alerte, Carte } from '../../components/ui/kit.jsx'

const enTexte = (v) => (Array.isArray(v) ? v.join(', ') : v || '')

export default function MonProfil() {
  const { user, updateUser } = useAuth()
  const p = user.profil || {}
  const [f, setF] = useState({
    prenom: user.prenom || '', nom: user.nom || '',
    departement: p.departement || '', fonction: p.fonction || '', matricule: p.matricule || '',
    specialite: p.specialite || '', domainesExpertise: enTexte(p.domainesExpertise), experience: p.experience || '',
    presentation: p.presentation || '', competences: enTexte(p.competences),
  })
  const [etat, setEtat] = useState({ chargement: false, ok: '', erreur: '' })
  const [mdp, setMdp] = useState({ currentPassword: '', newPassword: '', confirm: '' })
  const [etatMdp, setEtatMdp] = useState({ chargement: false, ok: '', erreur: '' })
  const maj = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }))

  const enregistrer = async (e) => {
    e.preventDefault()
    setEtat({ chargement: true, ok: '', erreur: '' })
    try {
      const r = await put('/api/users/me', f)
      updateUser(r.user)
      localStorage.setItem('user', JSON.stringify(r.user))
      setEtat({ chargement: false, ok: 'Profil enregistré.', erreur: '' })
    } catch (err) {
      setEtat({ chargement: false, ok: '', erreur: err.message })
    }
  }

  const changerMdp = async (e) => {
    e.preventDefault()
    if (mdp.newPassword !== mdp.confirm) return setEtatMdp({ chargement: false, ok: '', erreur: 'Les mots de passe ne correspondent pas.' })
    const err = controlerMotDePasse(mdp.newPassword)
    if (err) return setEtatMdp({ chargement: false, ok: '', erreur: err })
    setEtatMdp({ chargement: true, ok: '', erreur: '' })
    try {
      const r = await put('/api/users/me/password', { currentPassword: mdp.currentPassword, newPassword: mdp.newPassword })
      if (r.token) localStorage.setItem('token', r.token)
      setMdp({ currentPassword: '', newPassword: '', confirm: '' })
      setEtatMdp({ chargement: false, ok: 'Mot de passe modifié. Vos autres sessions ont été fermées.', erreur: '' })
    } catch (e2) {
      setEtatMdp({ chargement: false, ok: '', erreur: e2.message })
    }
  }

  const grille = { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 14 }
  const ligne = (label, k, props = {}) => (
    <div>
      <label style={etiquette} htmlFor={`p-${k}`}>{label}</label>
      {props.multiligne
        ? <textarea id={`p-${k}`} rows={3} value={f[k]} onChange={maj(k)} style={{ ...champ, resize: 'vertical' }} />
        : <input id={`p-${k}`} value={f[k]} onChange={maj(k)} required={props.requis} placeholder={props.placeholder} style={champ} />}
    </div>
  )

  return (
    <div style={{ display: 'grid', gap: 20, maxWidth: 900 }}>
      <Carte titre="Mon profil">
        <form onSubmit={enregistrer}>
          <Alerte>{etat.erreur}</Alerte>
          <Alerte type="succes">{etat.ok}</Alerte>
          <div style={grille}>
            {ligne('Prénom', 'prenom', { requis: true })}
            {ligne('Nom', 'nom', { requis: true })}
            <div>
              <label style={etiquette}>Adresse e-mail</label>
              <input value={user.email} disabled style={{ ...champ, background: C.gray50 }} />
            </div>
            {user.role === 'collaborateur' && (
              <>
                {ligne('Société / entité', 'societe')}
                {ligne('Département ou service', 'departement', { requis: true })}
                {ligne('Fonction', 'fonction', { requis: true })}
                {ligne('Identifiant professionnel', 'matricule')}
              </>
            )}
            {user.role === 'formateur' && (
              <>
                {ligne('Spécialité', 'specialite', { requis: true })}
                {ligne("Domaines d'expertise", 'domainesExpertise', { requis: true, placeholder: 'Séparés par des virgules' })}
                {ligne('Compétences', 'competences', { placeholder: 'Séparées par des virgules' })}
              </>
            )}
          </div>
          {user.role === 'formateur' && (
            <div style={{ ...grille, marginTop: 14 }}>
              {ligne('Expérience professionnelle', 'experience', { multiligne: true })}
              {ligne('Présentation', 'presentation', { multiligne: true })}
            </div>
          )}
          <div style={{ marginTop: 16 }}><Bouton type="submit" chargement={etat.chargement}>Enregistrer</Bouton></div>
        </form>
      </Carte>

      <Carte titre="Mot de passe">
        <form onSubmit={changerMdp}>
          <Alerte>{etatMdp.erreur}</Alerte>
          <Alerte type="succes">{etatMdp.ok}</Alerte>
          <div style={grille}>
            {[['currentPassword', 'Mot de passe actuel', 'current-password'], ['newPassword', 'Nouveau mot de passe', 'new-password'], ['confirm', 'Confirmation', 'new-password']].map(([k, l, ac]) => (
              <div key={k}>
                <label style={etiquette} htmlFor={`m-${k}`}>{l}</label>
                <input id={`m-${k}`} type="password" required autoComplete={ac} value={mdp[k]} onChange={(e) => setMdp((x) => ({ ...x, [k]: e.target.value }))} style={champ} />
              </div>
            ))}
          </div>
          <div style={{ marginTop: 16 }}><Bouton type="submit" chargement={etatMdp.chargement}>Changer le mot de passe</Bouton></div>
        </form>
      </Carte>
    </div>
  )
}
