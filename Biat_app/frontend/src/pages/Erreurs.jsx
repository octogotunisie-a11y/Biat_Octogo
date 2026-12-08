// Pages d'erreur de navigation : 404 (page introuvable) et accès refusé (rôle).
import React from 'react'
import { Link, useLocation } from 'react-router-dom'
import { Compass, ShieldAlert } from 'lucide-react'
import { useAuth } from '../AuthContext.jsx'
import { accueilPour, ROLES } from '../config/roles.js'
import { C } from '../components/ui/kit.jsx'

function Cadre({ icone: Icone, code, titre, texte, children, pleinEcran }) {
  return (
    <div style={{ minHeight: pleinEcran ? '100vh' : '60vh', display: 'grid', placeItems: 'center', padding: 24, background: pleinEcran ? C.gray50 : 'transparent' }}>
      <div style={{ maxWidth: 520, textAlign: 'center', background: C.white, border: `1px solid ${C.border}`, borderRadius: 16, padding: '2.2rem 2rem' }}>
        <Icone size={40} color={C.orange} />
        <div style={{ fontSize: '0.8rem', fontWeight: 700, letterSpacing: '0.14em', color: C.muted, marginTop: 10 }}>{code}</div>
        <h1 style={{ fontSize: '1.5rem', fontWeight: 800, color: C.navy, margin: '6px 0 10px' }}>{titre}</h1>
        <p style={{ color: C.muted, lineHeight: 1.6, margin: '0 0 20px' }}>{texte}</p>
        <div style={{ display: 'flex', gap: 10, justifyContent: 'center', flexWrap: 'wrap' }}>{children}</div>
      </div>
    </div>
  )
}

const bouton = (primaire) => ({
  padding: '10px 18px', borderRadius: 9, fontWeight: 700, fontSize: '0.88rem', textDecoration: 'none',
  background: primaire ? C.orange : C.white, color: primaire ? C.white : C.blue, border: primaire ? 'none' : `1.5px solid ${C.border}`,
})

export function PageIntrouvable({ pleinEcran = false }) {
  const { user } = useAuth()
  const { pathname } = useLocation()
  return (
    <Cadre icone={Compass} code="ERREUR 404" titre="Page introuvable" pleinEcran={pleinEcran}
      texte={`L'adresse « ${pathname} » ne correspond à aucune page de la plateforme.`}>
      {user
        ? <Link to={accueilPour(user.role)} style={bouton(true)}>Retour à mon tableau de bord</Link>
        : <Link to="/login" style={bouton(true)}>Se connecter</Link>}
      <Link to="/" style={bouton(false)}>Accueil du site</Link>
    </Cadre>
  )
}

export function AccesRefuse() {
  const { user } = useAuth()
  const { pathname } = useLocation()
  return (
    <Cadre icone={ShieldAlert} code="ERREUR 403" titre="Accès refusé" pleinEcran
      texte={`Votre profil (${ROLES[user?.role]?.libelle || 'inconnu'}) ne donne pas accès à « ${pathname} ». Si vous pensez qu'il s'agit d'une erreur, contactez un administrateur BIAT.`}>
      {user && <Link to={accueilPour(user.role)} style={bouton(true)}>Retour à mon tableau de bord</Link>}
    </Cadre>
  )
}
