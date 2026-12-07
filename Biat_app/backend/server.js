const express = require('express');
const cors = require('cors');
const path = require('path');
const fs = require('fs');
const jwt = require('jsonwebtoken');

const app = express();
const PORT = process.env.PORT || 5000;

// ==================== CONFIG ====================
app.use(cors({
    origin: (origin, callback) => {
        if (!origin) return callback(null, true);
        if (/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(origin)) return callback(null, true);
        return callback(null, true);
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
}));
app.use(express.json({ limit: '50mb' }));
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

const JWT_SECRET = 'neuro_science_secret_key_2024';

// ==================== DOSSIERS ====================
const dataDir = path.join(__dirname, 'data');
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
const authenticateToken = (req, res, next) => {
    try {
        const authHeader = req.headers.authorization;
        if (!authHeader || !authHeader.startsWith('Bearer ')) {
            return res.status(401).json({ success: false, message: 'Token non fourni' });
        }
        const token = authHeader.split(' ')[1];
        req.user = jwt.verify(token, JWT_SECRET);
        next();
    } catch (error) {
        return res.status(401).json({ success: false, message: 'Token invalide' });
    }
};

// ==================== AUTH ROUTES ====================

app.post('/api/auth/login', (req, res) => {
    const { email, password } = req.body;
    if (!email || !password) {
        return res.status(400).json({ success: false, message: 'Email et mot de passe requis' });
    }
    const users = readJSON('users.json');
    const emailNorm = String(email).trim().toLowerCase();
    const user = users.find(u => String(u.email).trim().toLowerCase() === emailNorm);

    if (!user || user.password !== password) {
        return res.status(401).json({ success: false, message: 'Identifiants incorrects' });
    }

    user.lastLogin = new Date().toISOString();
    user.loginCount = (user.loginCount || 0) + 1;

    const userIndex = users.findIndex(u => u.id === user.id);
    if (userIndex !== -1) {
        users[userIndex] = user;
        writeJSON('users.json', users);
    }

    logActivity(user.id, 'login', { email: user.email });
    const { password: _, ...safeUser } = user;
    const token = jwt.sign(
        { id: user.id, email: user.email, role: user.role, name: user.name },
        JWT_SECRET,
        { expiresIn: '24h' }
    );

    res.json({ success: true, token, user: safeUser, message: 'Connexion réussie' });
});

app.post('/api/auth/register', (req, res) => {
    const { name, email, password, phone, company, matriculeFiscale } = req.body;
    if (!name || !email || !password) {
        return res.status(400).json({ success: false, message: 'Champs requis manquants' });
    }

    const users = readJSON('users.json');
    const emailNorm = String(email).trim().toLowerCase();
    if (users.some(u => String(u.email).trim().toLowerCase() === emailNorm)) {
        return res.status(400).json({ success: false, message: 'Email déjà utilisé' });
    }

    const newUser = {
        id: Date.now(),
        name, email: emailNorm, password,
        phone: phone || '',
        company: company || '',
        matriculeFiscale: matriculeFiscale || '',
        role: 'client',
        brainPoints: 100,
        avatar: `https://ui-avatars.com/api/?name=${encodeURIComponent(name)}&background=1B3A6B&color=fff`,
        createdAt: new Date().toISOString(),
        lastLogin: new Date().toISOString(),
        loginCount: 1,
        status: 'active',
    };

    users.push(newUser);
    writeJSON('users.json', users);
    logActivity(newUser.id, 'register', {
        name: newUser.name,
        email: newUser.email,
        company: newUser.company,
    });

    const { password: _, ...safeUser } = newUser;
    const token = jwt.sign(
        { id: newUser.id, email: newUser.email, role: newUser.role, name: newUser.name },
        JWT_SECRET,
        { expiresIn: '24h' }
    );

    res.status(201).json({ success: true, token, user: safeUser, message: 'Inscription réussie' });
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

app.get('/api/users/me', authenticateToken, (req, res) => {
    try {
        const users = readJSON('users.json');
        const user = users.find(u => u.id === req.user.id);
        if (!user) return res.status(404).json({ success: false, message: 'Utilisateur non trouvé' });
        const { password, ...safeUser } = user;
        res.json({ success: true, user: safeUser });
    } catch {
        res.status(500).json({ success: false, message: 'Erreur serveur' });
    }
});

app.put('/api/users/me', authenticateToken, (req, res) => {
    try {
        const { name, phone, company, matriculeFiscale } = req.body;
        const users = readJSON('users.json');
        const userIndex = users.findIndex(u => u.id === req.user.id);
        if (userIndex === -1) return res.status(404).json({ success: false, message: 'Utilisateur non trouvé' });

        if (name) users[userIndex].name = name;
        if (phone) users[userIndex].phone = phone;
        if (company) users[userIndex].company = company;
        if (matriculeFiscale) users[userIndex].matriculeFiscale = matriculeFiscale;
        if (name) {
            users[userIndex].avatar = `https://ui-avatars.com/api/?name=${encodeURIComponent(name)}&background=1B3A6B&color=fff`;
        }

        writeJSON('users.json', users);
        const { password, ...updatedUser } = users[userIndex];
        logActivity(req.user.id, 'profile_update', { updatedFields: { name, phone, company } });
        res.json({ success: true, message: 'Profil mis à jour', user: updatedUser });
    } catch {
        res.status(500).json({ success: false, message: 'Erreur serveur' });
    }
});

app.put('/api/users/me/password', authenticateToken, (req, res) => {
    try {
        const { currentPassword, newPassword } = req.body;
        if (!currentPassword || !newPassword) {
            return res.status(400).json({ success: false, message: 'Mots de passe requis' });
        }
        const users = readJSON('users.json');
        const userIndex = users.findIndex(u => u.id === req.user.id);
        if (userIndex === -1) return res.status(404).json({ success: false, message: 'Introuvable' });
        if (users[userIndex].password !== currentPassword) {
            return res.status(401).json({ success: false, message: 'Mot de passe actuel incorrect' });
        }
        users[userIndex].password = newPassword;
        writeJSON('users.json', users);
        logActivity(req.user.id, 'password_change', {});
        res.json({ success: true, message: 'Mot de passe changé' });
    } catch {
        res.status(500).json({ success: false, message: 'Erreur serveur' });
    }
});

app.post('/api/users/check-email', (req, res) => {
    try {
        const { email } = req.body;
        if (!email) return res.status(400).json({ success: false, message: 'Email requis' });
        const users = readJSON('users.json');
        const exists = users.some(u => u.email === email);
        res.json({ success: true, exists, message: exists ? 'Email déjà utilisé' : 'Email disponible' });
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
            totalDocuments: documents.length,
            totalParticipants: participants.length,
            totalProgrammes: programmes.length,
            totalFormations: formations.length,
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
    const documentsRoutes = require('./routes/documentsRoutes');
    app.use('/api/documents', documentsRoutes);
    console.log('✅ Module Documents chargé');
} catch (e) {
    console.error('⚠ Module Documents NON chargé:', e.message);
}

// Participants
try {
    const participantsRoutes = require('./routes/participantsRoutes');
    app.use('/api/participants', participantsRoutes);
    console.log('✅ Module Participants chargé');
} catch (e) {
    console.error('⚠ Module Participants NON chargé:', e.message);
}

// Programmes
try {
    const programmesRoutes = require('./routes/programmesRoutes');
    app.use('/api/programmes', programmesRoutes);
    console.log('✅ Module Programmes chargé');
} catch (e) {
    console.error('⚠ Module Programmes NON chargé:', e.message);
}

// Formations
try {
    const formationsRoutes = require('./routes/formationsRoutes');
    app.use('/api/formations', formationsRoutes);
    console.log('✅ Module Formations chargé');
} catch (e) {
    console.error('⚠ Module Formations NON chargé:', e.message);
}

// ==================== GÉNÉRATION DE PROGRAMME (IA simulation) ====================
try {
    const generationRoutes = require('./routes/generationRoutes');
    app.use('/api/generation', generationRoutes);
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
    const groupesRoutes = require('./routes/groupesRoutes');
    app.use('/api/groupes', groupesRoutes);
    console.log('✅ Module Groupes chargé');
} catch (e) { console.error('⚠ Groupes NON chargé:', e.message); }

// Agenda
try {
    const agendaRoutes = require('./routes/agendaRoutes');
    app.use('/api/agenda', agendaRoutes);
    console.log('✅ Module Agenda chargé');
} catch (e) { console.error('⚠ Agenda NON chargé:', e.message); }

// Emails (SMTP)
try {
    const emailsRoutes = require('./routes/emailsRoutes');
    app.use('/api/emails', emailsRoutes);
    console.log('✅ Module Emails chargé');
} catch (e) { console.error('⚠ Emails NON chargé:', e.message); }

// Notifications
try {
    const notificationsRoutes = require('./routes/notificationsRoutes');
    app.use('/api/notifications', notificationsRoutes);
    console.log('✅ Module Notifications chargé');
} catch (e) { console.error('⚠ Notifications NON chargé:', e.message); }
// ==================== 404 ====================
app.use((req, res) => {
    res.status(404).json({ success: false, message: 'Route non trouvée' });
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