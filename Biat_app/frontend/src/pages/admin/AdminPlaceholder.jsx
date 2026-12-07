import React from 'react'
import { useLocation } from 'react-router-dom'
import { Hammer } from 'lucide-react'

const TITLES = {
  '/admin/documents': { title: 'Documents', desc: 'Bibliothèque documentaire — import, catégorisation et recherche.' },
  '/admin/participants': { title: 'Participants', desc: 'Gestion complète des participants — ajout, import CSV/Excel, fiches.' },
  '/admin/groupes': { title: 'Groupes', desc: 'Organisation des participants en groupes par formation.' },
  '/admin/programmes': { title: 'Programmes', desc: 'Création, édition, duplication et archivage des programmes.' },
  '/admin/generation': { title: 'Génération de programmes', desc: 'Génération assistée à partir des documents sources.' },
  '/admin/formations': { title: 'Formations & sessions', desc: 'Gestion des formations réellement organisées, sessions et participants.' },
  '/admin/agenda': { title: 'Agenda', desc: 'Calendrier mensuel, hebdomadaire et journalier des événements.' },
  '/admin/emails': { title: 'Emails', desc: 'Composition, envoi SMTP et historique des envois.' },
  '/admin/documents-admin': { title: 'Documents administratifs', desc: 'Convocations, attestations, certificats, devis et factures.' },
  '/admin/rapports': { title: 'Rapports & statistiques', desc: 'Reporting complet avec filtres et exports PDF/Excel.' },
  '/admin/notifications': { title: 'Notifications', desc: 'Notifications internes et alertes de la plateforme.' },
  '/admin/activity': { title: "Journal d'activité", desc: 'Historique complet des actions effectuées sur la plateforme.' },
  '/admin/users': { title: 'Utilisateurs & permissions', desc: 'Gestion des comptes et des rôles (admin, responsable, collaborateur, observateur).' },
  '/admin/settings': { title: 'Paramètres', desc: 'Configuration de l\'application, profil et préférences.' },
}

const AdminPlaceholder = () => {
  const location = useLocation()
  const info = TITLES[location.pathname] || { title: 'Module', desc: 'Section en cours de développement.' }

  return (
    <div style={{
      background: '#FFFFFF', border: '1px solid #DCE3EC',
      borderRadius: 14, padding: '3rem 2rem', textAlign: 'center',
      minHeight: 400,
      display: 'flex', flexDirection: 'column',
      alignItems: 'center', justifyContent: 'center',
    }}>
      <div style={{
        width: 72, height: 72, borderRadius: 18,
        background: '#F7F9FC', color: '#5A6779',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        marginBottom: 18,
      }}>
        <Hammer size={32} />
      </div>
      <h2 style={{ fontSize: '1.3rem', fontWeight: 800, color: '#0A1F44', marginBottom: 8 }}>
        {info.title}
      </h2>
      <p style={{ fontSize: '0.9rem', color: '#5A6779', maxWidth: 480, lineHeight: 1.6, marginBottom: 20 }}>
        {info.desc}
      </p>
      <p style={{ fontSize: '0.8rem', color: '#5A6779', fontStyle: 'italic' }}>
        Module en cours de développement — voir spécifications détaillées dans le cahier des charges.
      </p>
    </div>
  )
}

export default AdminPlaceholder