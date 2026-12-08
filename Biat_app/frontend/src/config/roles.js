// src/config/roles.js — rôles de la plateforme et espace d'arrivée de chacun.
// Le backend applique les mêmes règles : ce fichier ne sert qu'à l'affichage
// et à la navigation, jamais de contrôle de sécurité à lui seul.
export const ROLES = {
  admin: { libelle: 'Administrateur', accueil: '/admin/dashboard' },
  collaborateur: { libelle: 'Collaborateur', accueil: '/collaborateur/dashboard' },
  formateur: { libelle: 'Formateur', accueil: '/formateur/dashboard' },
  client: { libelle: 'Client (site vitrine)', accueil: '/dashboard-client' },
}

export const STATUTS = {
  actif: { libelle: 'Actif', couleur: '#15803D', fond: '#DCFCE7' },
  en_attente: { libelle: 'En attente', couleur: '#B45309', fond: '#FEF3C7' },
  suspendu: { libelle: 'Désactivé', couleur: '#B91C1C', fond: '#FEE2E2' },
  refuse: { libelle: 'Refusé', couleur: '#9F1239', fond: '#FFE4E6' },
  archive: { libelle: 'Archivé', couleur: '#475569', fond: '#E2E8F0' },
}

export const accueilPour = (role) => (ROLES[role] ? ROLES[role].accueil : '/')

// Même politique que le backend (security/password.js).
export function controlerMotDePasse(mdp = '') {
  if (mdp.length < 10) return 'Le mot de passe doit contenir au moins 10 caractères.'
  if (!/[a-z]/.test(mdp) || !/[A-Z]/.test(mdp) || !/\d/.test(mdp)) {
    return 'Le mot de passe doit contenir une minuscule, une majuscule et un chiffre.'
  }
  return null
}
