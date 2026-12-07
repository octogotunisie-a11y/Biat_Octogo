import React, { useState } from 'react'
import { Link } from 'react-router-dom'
import { post } from '../services/apiClient.js'
import { C, champ, etiquette, Bouton, Alerte } from '../components/ui/kit.jsx'

export default function MotDePasseOublie() {
  const [email, setEmail] = useState('')
  const [chargement, setChargement] = useState(false)
  const [message, setMessage] = useState('')
  const [erreur, setErreur] = useState('')

  const envoyer = async (e) => {
    e.preventDefault()
    setErreur(''); setMessage(''); setChargement(true)
    try {
      const r = await post('/api/auth/forgot-password', { email: email.trim() })
      setMessage(r.message)
    } catch (err) {
      setErreur(err.message)
    } finally {
      setChargement(false)
    }
  }

  return (
    <div style={{ minHeight: 'calc(100vh - 72px)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '3rem 1rem' }}>
      <form onSubmit={envoyer} style={{ background: C.white, border: `1px solid ${C.border}`, borderRadius: 14, padding: 28, width: '100%', maxWidth: 420 }}>
        <h1 style={{ fontSize: '1.4rem', fontWeight: 800, color: C.navy, marginTop: 0 }}>Mot de passe oublié</h1>
        <p style={{ color: C.muted, fontSize: '0.9rem', lineHeight: 1.6 }}>
          Indiquez votre adresse e-mail. Si un compte actif y correspond, vous recevrez un lien valable une heure.
        </p>
        <Alerte>{erreur}</Alerte>
        <Alerte type="succes">{message}</Alerte>
        <label style={etiquette} htmlFor="email-oubli">Adresse e-mail</label>
        <input id="email-oubli" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} style={champ} autoComplete="email" />
        <Bouton type="submit" chargement={chargement} style={{ width: '100%', marginTop: 16 }}>Envoyer le lien</Bouton>
        <p style={{ textAlign: 'center', marginTop: 16, fontSize: '0.85rem' }}>
          <Link to="/login" style={{ color: C.blue, fontWeight: 600, textDecoration: 'none' }}>Retour à la connexion</Link>
        </p>
      </form>
    </div>
  )
}
