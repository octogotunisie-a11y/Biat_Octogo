// backend/routes/generationRoutes.js
const express = require('express');
const path = require('path');
const fs = require('fs');
const jwt = require('jsonwebtoken');

const router = express.Router();
const { JWT_SECRET } = require('../config');
const { DATA_DIR } = require('../store'); // DATA_DIR configurable (tests, déploiement)
const FILE = path.join(DATA_DIR, 'generation_requests.json');

if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
if (!fs.existsSync(FILE)) fs.writeFileSync(FILE, JSON.stringify([]));

const readJSON = () => {
    try {
        if (!fs.existsSync(FILE)) return [];
        const d = fs.readFileSync(FILE, 'utf8');
        return d.trim() ? JSON.parse(d) : [];
    } catch { return []; }
};
const writeJSON = (data) => fs.writeFileSync(FILE, JSON.stringify(data, null, 2));

const auth = (req, res, next) => {
    try {
        const h = req.headers.authorization;
        if (!h || !h.startsWith('Bearer ')) return res.status(401).json({ success: false, message: 'Token manquant' });
        req.user = jwt.verify(h.split(' ')[1], JWT_SECRET);
        next();
    } catch { return res.status(401).json({ success: false, message: 'Token invalide' }); }
};

// ==================== THÈMES DE RÉFÉRENCE ====================
const THEMES = [
    {
        id: 'banque',
        titre: 'Banque & finance',
        objectifs: ['Maîtriser les produits bancaires', 'Comprendre la réglementation', 'Analyser les risques financiers'],
        modules: [
            { titre: 'Produits bancaires', objectif: 'Identifier les produits et conditions', activite: 'Étude de cas' },
            { titre: 'Réglementation', objectif: 'Appliquer la réglementation en vigueur', activite: 'Analyse de textes' },
            { titre: 'Gestion des risques', objectif: 'Évaluer les risques', activite: 'Simulation' },
        ],
        formateurs: [
            { nom: 'Dr. Ahmed Ben Salah', specialite: 'Banque & finance', experience: 18 },
            { nom: 'Mme Salma Khelifi', specialite: 'Finance', experience: 14 },
        ],
    },
    {
        id: 'management',
        titre: 'Management & leadership',
        objectifs: ['Développer une posture managériale', 'Piloter la performance', 'Conduire le changement'],
        modules: [
            { titre: 'Posture managériale', objectif: 'Adopter la bonne posture', activite: 'Jeux de rôle' },
            { titre: 'Pilotage', objectif: 'Mesurer la performance', activite: 'Tableaux de bord' },
            { titre: 'Conduite du changement', objectif: 'Accompagner les équipes', activite: 'Atelier' },
        ],
        formateurs: [
            { nom: 'Mme Leila Trabelsi', specialite: 'Management', experience: 12 },
            { nom: 'M. Karim Bouazizi', specialite: 'Leadership', experience: 20 },
        ],
    },
    {
        id: 'relation-client',
        titre: 'Relation client',
        objectifs: ['Écouter activement', 'Découvrir les besoins', 'Traiter les objections'],
        modules: [
            { titre: 'Écoute active', objectif: 'Pratiquer l\'écoute', activite: 'Mises en situation' },
            { titre: 'Découverte', objectif: 'Identifier les besoins', activite: 'Entretien filmé' },
            { titre: 'Objections', objectif: 'Répondre aux objections', activite: 'Cas pratiques' },
        ],
        formateurs: [
            { nom: 'Mme Ines Mansour', specialite: 'Relation client', experience: 10 },
        ],
    },
    {
        id: 'conformite',
        titre: 'Conformité & risques',
        objectifs: ['Appliquer la réglementation', 'Détecter les risques', 'Assurer la traçabilité'],
        modules: [
            { titre: 'KYC & vigilance', objectif: 'Connaître son client', activite: 'Étude de cas' },
            { titre: 'Protection des données', objectif: 'Respecter le RGPD', activite: 'Quiz' },
            { titre: 'Déontologie', objectif: 'Appliquer les règles', activite: 'Débat' },
        ],
        formateurs: [
            { nom: 'M. Slim Gharbi', specialite: 'Conformité', experience: 16 },
        ],
    },
    {
        id: 'digital',
        titre: 'Digitalisation',
        objectifs: ['Utiliser les outils collaboratifs', 'Comprendre la cybersécurité', 'Accompagner le changement'],
        modules: [
            { titre: 'Outils collaboratifs', objectif: 'Maîtriser les outils', activite: 'Atelier pratique' },
            { titre: 'Cybersécurité', objectif: 'Adopter les bons réflexes', activite: 'Simulation' },
            { titre: 'Conduite du changement', objectif: 'Accompagner la transition', activite: 'Discussion' },
        ],
        formateurs: [
            { nom: 'Mme Rim Jebali', specialite: 'Digital', experience: 9 },
        ],
    },
];

// Générateur déterministe (PRNG)
const seed = (str) => {
    let h = 0;
    for (let i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) | 0;
    return Math.abs(h);
};
const rand = (s) => {
    let t = s + 0x6D2B79F5;
    return () => {
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
};
const pick = (arr, r) => arr[Math.floor(r() * arr.length)];

// ==================== GÉNÉRATEURS ====================
function generateProgramme(theme, opts, id) {
    const r = rand(seed(String(id) + theme.id));
    const modules = [];
    for (let i = 0; i < opts.nbJours; i++) {
        const dayModules = theme.modules.slice(0, 2 + Math.floor(r() * 2));
        modules.push({
            jour: i + 1,
            titre: `Jour ${i + 1} — ${theme.titre}`,
            objectifs: dayModules.map(m => m.objectif),
            activites: dayModules.map(m => m.activite),
            duree: '7h',
            methodes: ['Exposé interactif', 'Cas pratique', 'Atelier en sous-groupes'],
        });
    }
    return {
        titre: `Programme de formation — ${theme.titre}`,
        theme: theme.titre,
        niveau: opts.niveau || 'intermediaire',
        nbJours: opts.nbJours,
        nbParticipants: opts.nbParticipants,
        objectifs: theme.objectifs,
        modules,
        evaluation: ['Quiz de fin de module', 'Mise en situation', 'Évaluation à froid'],
        genereLe: new Date().toISOString(),
    };
}

function generateFormateur(theme, id) {
    const r = rand(seed(String(id) + 'form'));
    const profils = theme.formateurs || [];
    if (profils.length === 0) {
        return { nom: 'Formateur Senior BIAT', specialite: 'Banque', experience: 15 };
    }
    const p = pick(profils, r);
    return {
        nom: p.nom,
        specialite: p.specialite,
        experienceAnnees: p.experience,
        certifications: ['Certification BIAT', 'Formation de formateurs'],
        disponibilites: ['Lundi', 'Mardi', 'Jeudi'],
    };
}

function generateAgenda(nbJours, lieu, id) {
    const r = rand(seed(String(id) + 'agenda'));
    const debut = new Date();
    debut.setDate(debut.getDate() + 14 + Math.floor(r() * 15));
    debut.setHours(9, 0, 0, 0);
    const seances = [];
    for (let i = 0; i < nbJours; i++) {
        const d = new Date(debut);
        d.setDate(d.getDate() + i);
        seances.push({
            jour: i + 1,
            date: d.toISOString().slice(0, 10),
            heureDebut: '09:00',
            heureFin: '17:00',
            pause: '12:30 – 13:30',
            lieu: lieu || 'Centre BIAT Tunis',
        });
    }
    return { debut: debut.toISOString(), seances };
}

function generateEvaluation() {
    return {
        items: [
            'Quiz de fin de module',
            'Mise en situation professionnelle',
            'Évaluation à chaud (satisfaction)',
            'Évaluation à froid (impact à 3 mois)',
        ],
    };
}

function generateKpi() {
    return {
        indicateurs: [
            { label: 'Satisfaction', cible: '≥ 85%' },
            { label: 'Taux de complétion', cible: '≥ 90%' },
            { label: 'Acquisition', cible: '≥ 75%' },
        ],
    };
}

// ==================== ROUTES ====================

// GET thèmes
router.get('/themes', auth, (req, res) => {
    res.json({ success: true, themes: THEMES.map(t => ({ id: t.id, titre: t.titre, objectifs: t.objectifs })) });
});

// POST création + génération complète
router.post('/requests', auth, (req, res) => {
    try {
        const { themeId, societe, nbParticipants, nbJours, niveau, lieu, contexte } = req.body;
        if (!themeId || !societe) {
            return res.status(400).json({ success: false, message: 'Thème et société requis' });
        }
        const theme = THEMES.find(t => t.id === themeId);
        if (!theme) return res.status(400).json({ success: false, message: 'Thème invalide' });

        const list = readJSON();
        const id = list.length > 0 ? Math.max(...list.map(r => r.id)) + 1 : 1;
        const opts = {
            nbJours: Math.max(1, parseInt(nbJours) || 3),
            nbParticipants: Math.max(1, parseInt(nbParticipants) || 12),
            niveau: niveau || 'intermediaire',
        };

        const request = {
            id,
            userId: req.user.id,
            userName: req.user.name,
            themeId,
            themeTitre: theme.titre,
            societe,
            nbParticipants: opts.nbParticipants,
            nbJours: opts.nbJours,
            niveau: opts.niveau,
            lieu: lieu || '',
            contexte: contexte || '',
            modules: {
                programme: generateProgramme(theme, opts, id),
                formateur: generateFormateur(theme, id),
                agenda: generateAgenda(opts.nbJours, lieu, id),
                evaluation: generateEvaluation(),
                kpi: generateKpi(),
            },
            statut: 'brouillon',
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
        };

        list.push(request);
        writeJSON(list);
        res.status(201).json({ success: true, request });
    } catch (e) {
        console.error('❌ Génération:', e);
        res.status(500).json({ success: false, message: e.message });
    }
});

// GET toutes les demandes
router.get('/requests', auth, (req, res) => {
    const list = readJSON();
    const mine = req.user.role === 'admin' ? list : list.filter(r => r.userId === req.user.id);
    mine.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    res.json({ success: true, requests: mine });
});

// GET une demande
router.get('/requests/:id', auth, (req, res) => {
    const list = readJSON();
    const item = list.find(r => r.id === parseInt(req.params.id));
    if (!item) return res.status(404).json({ success: false, message: 'Introuvable' });
    if (req.user.role !== 'admin' && item.userId !== req.user.id) {
        return res.status(403).json({ success: false, message: 'Non autorisé' });
    }
    res.json({ success: true, request: item });
});

// PUT mise à jour (ex: valider)
router.put('/requests/:id', auth, (req, res) => {
    const list = readJSON();
    const idx = list.findIndex(r => r.id === parseInt(req.params.id));
    if (idx === -1) return res.status(404).json({ success: false, message: 'Introuvable' });
    if (req.user.role !== 'admin' && list[idx].userId !== req.user.id) {
        return res.status(403).json({ success: false, message: 'Non autorisé' });
    }
    if (req.body.statut) list[idx].statut = req.body.statut;
    list[idx].updatedAt = new Date().toISOString();
    writeJSON(list);
    res.json({ success: true, request: list[idx] });
});

// DELETE
router.delete('/requests/:id', auth, (req, res) => {
    const list = readJSON();
    const idx = list.findIndex(r => r.id === parseInt(req.params.id));
    if (idx === -1) return res.status(404).json({ success: false, message: 'Introuvable' });
    if (req.user.role !== 'admin' && list[idx].userId !== req.user.id) {
        return res.status(403).json({ success: false, message: 'Non autorisé' });
    }
    list.splice(idx, 1);
    writeJSON(list);
    res.json({ success: true });
});

module.exports = router;