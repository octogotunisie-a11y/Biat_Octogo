// backend/security/roles.js — rôles, statuts et permissions de la plateforme.
const ROLES = Object.freeze({
    ADMIN: 'admin',
    COLLABORATEUR: 'collaborateur',
    FORMATEUR: 'formateur',
    CLIENT: 'client', // compte du site vitrine Octogo, sans accès aux espaces BIAT
});

const STATUTS = Object.freeze({
    ACTIF: 'actif',
    EN_ATTENTE: 'en_attente',
    SUSPENDU: 'suspendu',
    ARCHIVE: 'archive',
});

const ROLES_INSCRIPTION = [ROLES.COLLABORATEUR, ROLES.FORMATEUR];
const ROLES_VALIDES = Object.values(ROLES);
const STATUTS_VALIDES = Object.values(STATUTS);

// Tableau de bord d'arrivée après connexion, par rôle.
const ACCUEIL_PAR_ROLE = {
    admin: '/admin',
    collaborateur: '/collaborateur',
    formateur: '/formateur',
    client: '/dashboard-client',
};

const MESSAGES_STATUT = {
    en_attente: 'Votre compte est en attente de validation par un administrateur.',
    suspendu: 'Votre compte est suspendu. Contactez un administrateur.',
    archive: 'Ce compte n\'est plus actif.',
};

module.exports = { ROLES, STATUTS, ROLES_INSCRIPTION, ROLES_VALIDES, STATUTS_VALIDES, ACCUEIL_PAR_ROLE, MESSAGES_STATUT };
