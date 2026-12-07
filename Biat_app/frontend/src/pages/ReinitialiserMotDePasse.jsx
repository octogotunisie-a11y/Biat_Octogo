import React, { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { post } from '../services/apiClient.js'
import { controlerMotDePasse } from '../config/roles.js'
import { C, champ, etiquette, Bouton, Alerte } from '../components/ui/kit.jsx'

export default function ReinitialiserMotDePasse() {
  const [params] = useSearchParams()
  const token = params.get('token') || ''
  const [mdp, setMdp] = useState('')
  const [confirmation, setConfirmation] = useState('')
  const [chargement, setChargement] = useState(false)
  const [message, setMessage] = useState('')
  const [erreur, setErreur] = useState(token ? '' : 'Lien incomplet : ouvrez le lien reçu par e-mail.')

  const valider = async (e) => {
    e.preventDefault()
    setErreur('')
    if (mdp !== confirmation) return setErreur('Les mots de passe ne correspondent pas.')
    const err = controlerMotDePasse(mdp)
    if (err) return setErreur(err)
    setChargement(true)
    try {
      const r = await post('/api/auth/reset-password', { token, password: mdp })
      setMessage(r.message)
    } catch (e2) {
      setErreur(e2.message)
    } finally {
      setChargement(false)
    }
  }

  return (
    <div style={{ minHeight: 'calc(100vh - 72px)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '3rem 1rem' }}>
      <form onSubmit={valider} style={{ background: C.white, border: `1px solid ${C.border}`, borderRadius: 14, padding: 28, width: '100%', maxWidth: 420 }}>
        <h1 style={{ fontSize: '1.4rem', fontWeight: 800, color: C.navy, marginTop: 0 }}>Nouveau mot de passe</h1>
        <Alerte>{erreur}</Alerte>
        <Alerte type="succes">{message}</Alerte>
        {!message && token && (
          <>
            <label style={etiquette} htmlFor="mdp1">Nouveau mot de passe</label>
            <input id="mdp1" type="password" required value={mdp} onChange={(e) => setMdp(e.target.value)} style={champ} autoComplete="new-password" />
            <label style={{ ...etiquette, marginTop: 12 }} htmlFor="mdp2">Confirmation</label>
            <input id="mdp2" type="password" required value={confirmation} onChange={(e) => setConfirmation(e.target.value)} style={champ} autoComplete="new-password" />
            <p style={{ fontSize: '0.76rem', color: C.muted }}>10 caractères minimum, avec une majuscule, une minuscule et un chiffre.</p>
            <Bouton type="submit" chargement={chargement} style={{ width: '100%' }}>Enregistrer</Bouton>
          </>
        )}
        <p style={{ textAlign: 'center', marginTop: 16, fontSize: '0.85rem' }}>
          <Link to="/login" style={{ color: C.blue, fontWeight: 600, textDecoration: 'none' }}>Aller à la connexion</Link>
        </p>
      </form>
    </div>
  )
}
