const express = require('express');
const cors = require('cors');
const path = require('path');
const fs = require('fs');
const helmet = require('helmet');
const { executerMigrations } = require('./store/migrate');

const app = express();
const { PORT } = require('./config');

// ==================== CONFIG ====================
// Origines autorisées : CORS_ORIGINS (liste séparée par des virgules, ex.
// https://biatoctogo.vercel.app). Vide : toutes les origines (comportement
// historique). Le développement local (localhost, 127.0.0.1) est toujours admis.
const ORIGINES = String(process.env.CORS_ORIGINS || '').split(',').map((o) => o.trim().replace(/\/+$/, '')).filter(Boolean);
app.use(cors({
    origin: (origin, callback) => {
        if (!origin) return callback(null, true);
        if (/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(origin)) return callback(null, true);
        if (!ORIGINES.length || ORIGINES.includes(origin)) return callback(null, true);
        return callback(null, false);
    },
    credentials: true,
    // PATCH est utilisé par l'administration des comptes (changement de statut).
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
}));
app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
app.use(express.json({ limit: '50mb' }));

// Migrations des données JSON (une seule fois chacune, voir store/migrations/).
executerMigrations();
// /uploads n'est plus servi en statique : les fichiers déposés se téléchargent
// uniquement par les routes authentifiées (documents, Knowledge Bank).


// ==================== DOSSIERS ====================
const dataDir = require('./store').DATA_DIR;
if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });

const uploadsDir = path.join(__dirname, 'uploads');
if (!fs.existsSync(uploadsDir)) fs.mkdirSync(uploadsDir, { recursive: true });

const docsUploadsDir = path.join(uploadsDir, 'documents');
if (!fs.existsSync(docsUploadsDir)) fs.mkdirSync(docsUploadsDir, { recursive: true });

// ==================== FICHIERS DATA ====================
const activityFile = path.join(dataDir, 'activity.json');

// ==================== HELPERS ====================
const readJSON = (filename) => {
    const filePath = path.join(dataDir, filename);
    const lire = (p) => {
        const data = fs.readFileSync(p, 'utf8');
        return data && data.trim() ? JSON.parse(data) : [];
    };
    try {
        if (!fs.existsSync(filePath)) {
            fs.writeFileSync(filePath, JSON.stringify([]));
            return [];
        }
        return lire(filePath);
    } catch (e) {
        console.error(`❌ Lecture ${filename} corrompue:`, e.message);
        try {
            const bak = filePath + '.bak';
            if (fs.existsSync(bak)) {
                const recovered = lire(bak);
                fs.writeFileSync(filePath, JSON.stringify(recovered, null, 2));
                console.warn(`↩ ${filename} restauré (${recovered.length} entrées)`);
                return recovered;
            }
        } catch (e2) {
            console.error(`❌ Échec récupération ${filename}:`, e2.message);
        }
        return [];
    }
};

const writeJSON = (filename, data) => {
    try {
        const filePath = path.join(dataDir, filename);
        const tmpPath = filePath + '.tmp';
        fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2));
        if (fs.existsSync(filePath)) {
            try { fs.copyFileSync(filePath, filePath + '.bak'); } catch (e) {}
        }
        fs.renameSync(tmpPath, filePath);
        return true;
    } catch (e) {
        console.error(`❌ Erreur écriture ${filename}:`, e.message);
        return false;
    }
};

const readActivity = () => {
    try {
        if (!fs.existsSync(activityFile)) {
            fs.writeFileSync(activityFile, JSON.stringify([]));
            return [];
        }
        const data = fs.readFileSync(activityFile, 'utf8');
        return data ? JSON.parse(data) : [];
    } catch { return []; }
};

const writeActivity = (activity) => {
    try {
        fs.writeFileSync(activityFile, JSON.stringify(activity, null, 2));
        return true;
    } catch { return false; }
};

const MAX_ACTIVITES = 500;

const logActivity = (userId, type, details = {}) => {
    setImmediate(() => {
        try {
            const activities = readActivity();
            activities.push({
                id: Date.now(),
                userId,
                type,
                timestamp: new Date().toISOString(),
                details,
                ip: '127.0.0.1',
            });
            if (activities.length > MAX_ACTIVITES) {
                activities.splice(0, activities.length - MAX_ACTIVITES);
            }
            writeActivity(activities);
        } catch (error) {
            console.error('❌ Erreur log activity:', error.message);
        }
    });
    return true;
};

// ==================== MIDDLEWARE AUTH ====================
// Vérifie le jeton ET relit le compte (statut, rôle, révocation) à chaque requête.
const { authenticate, requireRole } = require('./middleware/auth');
const authenticateToken = authenticate; // nom historique conservé

// ==================== COMPTES, RÔLES, AUTHENTIFICATION ====================
// Inscription (Collaborateur / Formateur), connexion, mot de passe, profil :
// voir Routes/comptesRoutes.js. Gestion des comptes par l'admin :
// voir Routes/adminUsersRoutes.js. L'ancienne route publique
// POST /api/users/check-email a été retirée (elle permettait de tester
// l'existence d'un compte et n'était plus utilisée par le frontend).
app.use('/api', require('./Routes/comptesRoutes'));
app.use('/api/admin', authenticate, requireRole('admin'), require('./Routes/adminUsersRoutes'));

// ==================== MOTEUR IA CENTRAL — PARAMÈTRES IA ====================
// Fournisseurs, modèles, affectation par fonctionnalité, quotas, consommation.
// Voir backend/ai/ (moteur) et Routes/adminIARoutes.js.
app.use('/api/admin/ai', authenticate, requireRole('admin'), require('./Routes/adminIARoutes'));
// État de l'OCTOGO AI ENGINE (six modules) pour tous les rôles connectés :
// les écrans affichent « IA non activée — intégration prévue » tant que
// IA_ACTIVEE n'est pas à true.
app.get('/api/ai/etat', authenticate, (req, res) => {
    const { etatModules } = require('./ai/modules');
    const { iaActivee, MESSAGE_NON_ACTIVEE } = require('./ai/service');
    res.json({
        success: true,
        iaActivee: iaActivee(),
        message: iaActivee() ? null : MESSAGE_NON_ACTIVEE,
        modules: etatModules().map(({ code, nom, libelle, etat, sansIA }) => ({ code, nom, libelle, etat, sansIA })),
    });
});

// ==================== USER ROUTES ====================

app.get('/api/users', authenticateToken, (req, res) => {
    try {
        if (req.user.role !== 'admin') {
            return res.status(403).json({ success: false, message: 'Accès non autorisé' });
        }
        const users = readJSON('users.json');
        const safeUsers = users.map(user => {
            const { password, ...safeUser } = user;
            return safeUser;
        });
        res.json({ success: true, users: safeUsers, total: safeUsers.length });
    } catch {
        res.status(500).json({ success: false, message: 'Erreur serveur' });
    }
});

// ==================== ADMIN STATS ====================

app.get('/api/admin/stats', authenticateToken, (req, res) => {
    try {
        if (req.user.role !== 'admin') {
            return res.status(403).json({ success: false, message: 'Accès non autorisé' });
        }

        const users = readJSON('users.json');
        const documents = readJSON('documents.json');
        const participants = readJSON('participants.json');
        const programmes = readJSON('programmes.json');
        const formations = readJSON('formations.json');

        const now = new Date();
        const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
        const last7Days = new Date(today); last7Days.setDate(last7Days.getDate() - 7);
        const last30Days = new Date(today); last30Days.setDate(last30Days.getDate() - 30);

        const stats = {
            totalUsers: users.length,
            totalClients: users.filter(u => u.role === 'client').length,
            totalAdmins: users.filter(u => u.role === 'admin').length,
            totalCollaborateurs: users.filter(u => u.role === 'collaborateur').length,
            totalFormateurs: users.filter(u => u.role === 'formateur').length,
            comptesEnAttente: users.filter(u => u.status === 'en_attente').length,
            totalDocuments: documents.length,
            totalParticipants: participants.length,
            totalProgrammes: programmes.length,
            totalFormations: formations.length,
            formationsParStatut: formations.reduce((acc, f) => { acc[f.statut || 'brouillon'] = (acc[f.statut || 'brouillon'] || 0) + 1; return acc; }, {}),
            formationsEnValidation: formations.filter(f => f.statut === 'en_validation').length,
            today: {
                logins: users.filter(u => u.lastLogin && new Date(u.lastLogin) >= today).length,
                registrations: users.filter(u => new Date(u.createdAt) >= today).length,
            },
            last7Days: {
                logins: users.filter(u => u.lastLogin && new Date(u.lastLogin) >= last7Days).length,
                registrations: users.filter(u => new Date(u.createdAt) >= last7Days).length,
            },
            recentActiveUsers: users.filter(u => u.lastLogin && new Date(u.lastLogin) >= last30Days).length,
        };

        res.json({ success: true, stats });
    } catch (error) {
        console.error('Erreur stats:', error);
        res.status(500).json({ success: false, message: 'Erreur serveur' });
    }
});

app.get('/api/admin/activities', authenticateToken, (req, res) => {
    try {
        if (req.user.role !== 'admin') {
            return res.status(403).json({ success: false, message: 'Accès non autorisé' });
        }
        const activities = readActivity();
        const users = readJSON('users.json');

        const enriched = activities.map(activity => {
            const user = users.find(u => u.id === activity.userId);
            return {
                ...activity,
                user: user ? {
                    id: user.id, name: user.name, email: user.email, role: user.role, company: user.company,
                } : null,
            };
        });

        enriched.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
        res.json({ success: true, activities: enriched, total: enriched.length });
    } catch {
        res.status(500).json({ success: false, message: 'Erreur serveur' });
    }
});

// ==================== MODULES ADMIN ====================

// Documents
try {
    const documentsRoutes = require('./Routes/documentsRoutes');
    app.use('/api/documents', authenticate, documentsRoutes);
    console.log('✅ Module Documents chargé');
} catch (e) {
    console.error('⚠ Module Documents NON chargé:', e.message);
}

// Participants
try {
    const participantsRoutes = require('./Routes/participantsRoutes');
    app.use('/api/participants', authenticate, requireRole('admin'), participantsRoutes);
    console.log('✅ Module Participants chargé');
} catch (e) {
    console.error('⚠ Module Participants NON chargé:', e.message);
}

// Programmes
try {
    const programmesRoutes = require('./Routes/programmeRoutes');
    app.use('/api/programmes', authenticate, requireRole('admin'), programmesRoutes);
    console.log('✅ Module Programmes chargé');
} catch (e) {
    console.error('⚠ Module Programmes NON chargé:', e.message);
}

// Formations
try {
    const generationIARoutes = require('./Routes/generationIARoutes');
    app.use('/api/generation-ia', authenticate, requireRole('admin'), generationIARoutes);

    const kbRoutes = require('./Routes/kbRoutes');
    app.use('/api/kb', authenticate, kbRoutes); // droits par rôle dans le routeur

    const formationsRoutes = require('./Routes/formationsRoutes');
    app.use('/api/formations', authenticate, formationsRoutes); // droits par rôle dans le routeur
    // Suivi pédagogique et tableaux de bord (présences, évaluations, compétences, rapports).
    app.use('/api/pedagogie', authenticate, require('./Routes/pedagogieRoutes')); // droits par rôle dans le routeur
    console.log('✅ Module Formations chargé');
} catch (e) {
    console.error('⚠ Module Formations NON chargé:', e.message);
}

// ==================== GÉNÉRATION DE PROGRAMME (modèles prédéfinis, sans IA) ====================
// Assemblage à partir de thèmes de référence codés en dur : ce n'est PAS de l'IA
// et l'interface ne doit pas le présenter comme tel. Hors périmètre phase 1 (Devis).
try {
    const generationRoutes = require('./Routes/generationRoutes');
    app.use('/api/generation', authenticate, requireRole('admin', 'client'), generationRoutes);
    console.log('✅ Module Génération de Programme chargé');
} catch (e) {
    console.error('⚠ Module Génération NON chargé:', e.message);
}

// ==================== TEST ====================
app.get('/api/test', (req, res) => {
    res.json({ success: true, message: 'Backend OK', timestamp: new Date().toISOString() });
});
// ==================== MODULES ADMIN ÉTENDUS ====================

// Groupes
try {
    const groupesRoutes = require('./Routes/groupesRoutes');
    app.use('/api/groupes', authenticate, requireRole('admin'), groupesRoutes);
    console.log('✅ Module Groupes chargé');
} catch (e) { console.error('⚠ Groupes NON chargé:', e.message); }

// Agenda
try {
    const agendaRoutes = require('./Routes/agendaRoutes');
    app.use('/api/agenda', authenticate, requireRole('admin'), agendaRoutes);
    console.log('✅ Module Agenda chargé');
} catch (e) { console.error('⚠ Agenda NON chargé:', e.message); }

// Emails (SMTP)
try {
    const emailsRoutes = require('./Routes/emailsRoutes');
    app.use('/api/emails', authenticate, requireRole('admin'), emailsRoutes);
    console.log('✅ Module Emails chargé');
} catch (e) { console.error('⚠ Emails NON chargé:', e.message); }

// Notifications
try {
    const notificationsRoutes = require('./Routes/notificationsRoutes');
    app.use('/api/notifications', authenticate, notificationsRoutes);
    console.log('✅ Module Notifications chargé');
} catch (e) { console.error('⚠ Notifications NON chargé:', e.message); }

// Documents centralisés (espaces personnels et partagés)
try {
    app.use('/api/fichiers', authenticate, require('./Routes/fichiersRoutes')); // droits contrôlés par document
    console.log('✅ Module Documents centralisés chargé');
} catch (e) { console.error('⚠ Documents centralisés NON chargé:', e.message); }

// Quiz et questionnaires
try {
    app.use('/api/quiz', authenticate, require('./Routes/quizRoutes')); // droits par rôle dans le routeur
    console.log('✅ Module Quiz chargé');
} catch (e) { console.error('⚠ Quiz NON chargé:', e.message); }
// ==================== 404 ====================
app.use((req, res) => {
    res.status(404).json({ success: false, message: 'Route non trouvée' });
});

// ==================== ERREURS ====================
// Toujours une réponse JSON, jamais la page HTML d'Express avec la pile d'appels
// (elle exposait les chemins du serveur). JSON mal formé : 400 ; fichier trop
// volumineux (multer) : 413 ; type refusé : 400 ; le reste : 500 journalisé.
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
    if (err && err.type === 'entity.parse.failed') {
        return res.status(400).json({ success: false, code: 'JSON_INVALIDE', message: 'Requête mal formée (JSON invalide).' });
    }
    if (err && err.type === 'entity.too.large') {
        return res.status(413).json({ success: false, code: 'REQUETE_TROP_VOLUMINEUSE', message: 'Requête trop volumineuse.' });
    }
    if (err && err.code === 'LIMIT_FILE_SIZE') {
        return res.status(413).json({ success: false, code: 'FICHIER_TROP_VOLUMINEUX', message: 'Fichier trop volumineux.' });
    }
    if (err && (err.name === 'MulterError' || /type de fichier/i.test(err.message || ''))) {
        return res.status(400).json({ success: false, code: 'FICHIER_REFUSE', message: err.message || 'Fichier refusé.' });
    }
    console.error('❌ Erreur non gérée :', req.method, req.originalUrl, err && err.stack ? err.stack : err);
    res.status(err && err.status && err.status < 500 ? err.status : 500).json({ success: false, message: 'Erreur serveur.' });
});

// ==================== START ====================
app.listen(PORT, () => {
    console.log(`\n🚀 Serveur démarré sur http://localhost:${PORT}`);
    console.log('\n📡 Routes disponibles :');
    console.log('├── POST   /api/auth/login');
    console.log('├── POST   /api/auth/register');
    console.log('├── GET    /api/users');
    console.log('├── GET    /api/users/me');
    console.log('├── PUT    /api/users/me');
    console.log('├── GET    /api/admin/stats');
    console.log('├── GET    /api/admin/activities');
    console.log('├── GET    /api/documents');
    console.log('├── POST   /api/documents/upload');
    console.log('├── GET    /api/documents/:id/download');
    console.log('├── DELETE /api/documents/:id');
    console.log('├── GET    /api/participants');
    console.log('├── POST   /api/participants');
    console.log('├── POST   /api/participants/import');
    console.log('├── GET    /api/programmes');
    console.log('├── POST   /api/programmes');
    console.log('├── GET    /api/formations');
    console.log('├── POST   /api/formations');
    console.log('├── GET    /api/generation/themes');
    console.log('├── POST   /api/generation/requests');
    console.log('└── GET    /api/test');
});