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
    SUSPENDU: 'suspendu', // « désactivé » dans l'interface
    ARCHIVE: 'archive',
    REFUSE: 'refuse', // demande d'accès refusée par un administrateur
});

const LIBELLES_STATUT = {
    actif: 'Actif', en_attente: 'En attente de validation', suspendu: 'Désactivé', archive: 'Archivé', refuse: 'Refusé',
};

const ROLES_INSCRIPTION = [ROLES.COLLABORATEUR, ROLES.FORMATEUR];
const ROLES_VALIDES = Object.values(ROLES);
const STATUTS_VALIDES = Object.values(STATUTS);

// Tableau de bord d'arrivée après connexion, par rôle.
const ACCUEIL_PAR_ROLE = {
    admin: '/admin/dashboard',
    collaborateur: '/collaborateur/dashboard',
    formateur: '/formateur/dashboard',
    client: '/dashboard-client',
};

const MESSAGES_STATUT = {
    en_attente: 'Votre compte est en attente de validation par un administrateur BIAT. Vous recevrez l\'accès dès son approbation.',
    suspendu: 'Votre compte est désactivé. Contactez un administrateur BIAT.',
    archive: 'Ce compte n\'est plus actif.',
    refuse: 'Votre demande d\'accès n\'a pas été approuvée par l\'administrateur BIAT.',
};

// Matrice des accès par rôle, telle qu'appliquée par les routes du serveur
// (requireRole et contrôles dans chaque routeur). Exposée en lecture seule à
// l'administrateur (Paramètres et permissions). Toute évolution des droits se
// fait dans le code des routes ET ici.
const MATRICE_ACCES = [
    { module: 'Tableau de bord', admin: 'Toute la plateforme', formateur: 'Ses formations', collaborateur: 'Ses données' },
    { module: 'Comptes et demandes d\'accès', admin: 'Gestion complète', formateur: 'Son profil', collaborateur: 'Son profil' },
    { module: 'Formations et sessions', admin: 'Gestion complète', formateur: 'Formations affectées (lecture)', collaborateur: 'Formations suivies (lecture)' },
    { module: 'Groupes', admin: 'Gestion complète', formateur: 'Groupes de ses formations (lecture)', collaborateur: '—' },
    { module: 'Présences', admin: 'Toutes', formateur: 'Saisie sur ses formations', collaborateur: 'Son assiduité' },
    { module: 'Exercices et activités', admin: 'Toutes', formateur: 'Création sur ses formations', collaborateur: 'Activités publiées de ses formations' },
    { module: 'Évaluations et résultats', admin: 'Tous', formateur: 'Ses formations', collaborateur: 'Ses résultats, QCM ouverts' },
    { module: 'Compétences', admin: 'Référentiel et analyses', formateur: 'Évaluation de ses participants', collaborateur: 'Ses compétences' },
    { module: 'Knowledge Bank', admin: 'Validation et gestion', formateur: 'Contribution et lecture', collaborateur: 'Lecture des documents autorisés' },
    { module: 'Budget et ROI, Analytics', admin: 'Complet', formateur: '—', collaborateur: '—' },
    { module: 'Notifications', admin: 'Envoi et consultation', formateur: 'Les siennes', collaborateur: 'Les siennes' },
    { module: 'Journal d\'activité', admin: 'Consultation', formateur: '—', collaborateur: '—' },
    { module: 'OCTOGO AI', admin: 'Interfaces préparées (IA non activée)', formateur: 'Interface préparée', collaborateur: 'Interface préparée' },
];

module.exports = { ROLES, STATUTS, LIBELLES_STATUT, ROLES_INSCRIPTION, ROLES_VALIDES, STATUTS_VALIDES, ACCUEIL_PAR_ROLE, MESSAGES_STATUT, MATRICE_ACCES };
