// backend/ai/service.js — MOTEUR IA CENTRAL.
// Toutes les fonctionnalités IA de la plateforme passent par ce module :
//   const ia = require('../ai/service');
//   const r = await ia.executer({ tache: 'programme', system, messages, user: req.user });
// Il choisit le modèle configuré pour la tâche (ou le modèle par défaut), bascule
// sur le modèle de secours en cas d'indisponibilité, applique les quotas et
// enregistre la consommation. Il ne simule jamais de réponse : si aucun
// fournisseur n'est configuré ou joignable, il lève une erreur explicite.
const { TYPES } = require('./providers');
const { fournisseurs, modeles, lireReglages } = require('./config');
const { dechiffrer } = require('./cles');
const conso = require('./consommation');
const { AIError } = require('./erreurs');
const { estTache } = require('./taches');
const { IA_ACTIVEE } = require('../config');

// Interrupteur général (phase 1 : coupé). Aucun appel externe tant qu'il est coupé.
const MESSAGE_NON_ACTIVEE = 'IA non activée — intégration prévue.';
function verifierActivation() {
    if (!IA_ACTIVEE) throw new AIError('IA_NON_ACTIVEE', MESSAGE_NON_ACTIVEE, { status: 503 });
}

// Modèles à essayer pour une tâche, dans l'ordre (principal puis secours).
function candidats(tache, modeleIdForce) {
    if (modeleIdForce) return [modeleIdForce];
    const r = lireReglages();
    const route = r.routes[tache] || {};
    if (tache === 'embeddings') return [route.principalId, route.secoursId].filter(Boolean);
    const principal = route.principalId || r.modeleDefautId;
    return [...new Set([principal, route.secoursId].filter(Boolean))];
}

// Résout modèle + fournisseur + clé déchiffrée. Lève une erreur claire sinon.
function resoudre(modeleId) {
    const m = modeles.findById(modeleId);
    if (!m || m.actif === false) throw new AIError('MODELE_INACTIF', 'Le modèle configuré est introuvable ou désactivé.', { status: 503, reessayable: true });
    const f = fournisseurs.findById(m.providerId);
    if (!f || f.actif === false) throw new AIError('FOURNISSEUR_INACTIF', 'Le fournisseur du modèle est introuvable ou désactivé.', { status: 503, reessayable: true });
    const type = TYPES[f.type];
    if (!type) throw new AIError('TYPE_INCONNU', `Type de fournisseur inconnu : ${f.type}.`, { status: 500 });
    const cle = f.cleChiffree ? dechiffrer(f.cleChiffree) : null;
    if (type.cleRequise && !cle) throw new AIError('CLE_ABSENTE', `Aucune clé API enregistrée pour ${f.nom}.`, { status: 503, reessayable: true });
    return { m, f, type, cfg: { type: f.type, baseUrl: f.baseUrl || '', cle } };
}

function ligneUsage({ tache, user, m, f, debut, secours }) {
    return {
        tache, userId: user ? user.id : null, role: user ? user.role : null,
        providerId: f ? f.id : null, fournisseur: f ? f.nom : null,
        modeleId: m ? m.id : null, modele: m ? m.modele : null,
        dureeMs: Date.now() - debut, secours,
    };
}

async function executer({ tache, system = '', messages, maxTokens, json = false, user = null, modeleId = null }) {
    verifierActivation();
    if (!estTache(tache)) throw new AIError('TACHE_INCONNUE', `Fonctionnalité IA inconnue : ${tache}.`, { status: 400 });
    if (!Array.isArray(messages) || messages.length === 0) throw new AIError('MESSAGES_VIDES', 'Aucun message à envoyer au modèle.', { status: 400 });
    const liste = candidats(tache, modeleId);
    if (liste.length === 0) {
        throw new AIError('IA_NON_CONFIGUREE', 'Aucun modèle IA n\'est configuré. Un administrateur doit le faire dans Paramètres IA.', { status: 503 });
    }
    conso.verifierQuotas(user);
    const max = maxTokens || lireReglages().maxTokensDefaut;

    let derniere = null;
    for (let i = 0; i < liste.length; i++) {
        const debut = Date.now();
        let ctx = {};
        try {
            ctx = resoudre(liste[i]);
            const r = await ctx.type.adaptateur.generer(ctx.cfg, { modele: ctx.m.modele, system, messages, maxTokens: Math.min(max, ctx.m.maxTokens || max), json });
            const coutEstime = conso.estimerCout(ctx.m, r.tokensEntree, r.tokensSortie);
            conso.enregistrer({ ...ligneUsage({ tache, user, m: ctx.m, f: ctx.f, debut, secours: i > 0 }), succes: true, tokensEntree: r.tokensEntree, tokensSortie: r.tokensSortie, coutEstime });
            conso.verifierAlertes();
            return {
                texte: r.texte,
                tronque: r.tronque,
                modele: { id: ctx.m.id, modele: ctx.m.modele, libelle: ctx.m.libelle || ctx.m.modele },
                fournisseur: { id: ctx.f.id, nom: ctx.f.nom },
                usage: { tokensEntree: r.tokensEntree, tokensSortie: r.tokensSortie, coutEstime },
                secours: i > 0,
            };
        } catch (e) {
            const err = e instanceof AIError ? e : new AIError('ERREUR_INTERNE', 'Erreur interne du moteur IA.', { status: 500 });
            if (!(e instanceof AIError)) console.error('❌ Moteur IA :', e.message);
            conso.enregistrer({ ...ligneUsage({ tache, user, m: ctx.m, f: ctx.f, debut, secours: i > 0 }), succes: false, erreurCode: err.code, tokensEntree: 0, tokensSortie: 0, coutEstime: null });
            derniere = err;
            if (!err.reessayable) break;
        }
    }
    throw derniere;
}

async function embeddings({ textes, user = null }) {
    verifierActivation();
    const liste = candidats('embeddings');
    if (liste.length === 0) {
        throw new AIError('IA_NON_CONFIGUREE', 'Aucun modèle d\'embeddings n\'est configuré (Paramètres IA › Fonctionnalités).', { status: 503 });
    }
    conso.verifierQuotas(user);
    let derniere = null;
    for (let i = 0; i < liste.length; i++) {
        const debut = Date.now();
        let ctx = {};
        try {
            ctx = resoudre(liste[i]);
            const r = await ctx.type.adaptateur.embeddings(ctx.cfg, { modele: ctx.m.modele, textes });
            conso.enregistrer({ ...ligneUsage({ tache: 'embeddings', user, m: ctx.m, f: ctx.f, debut, secours: i > 0 }), succes: true, tokensEntree: r.tokensEntree, tokensSortie: 0, coutEstime: conso.estimerCout(ctx.m, r.tokensEntree, 0) });
            return { vecteurs: r.vecteurs, modele: ctx.m.modele };
        } catch (e) {
            const err = e instanceof AIError ? e : new AIError('ERREUR_INTERNE', 'Erreur interne du moteur IA.', { status: 500 });
            conso.enregistrer({ ...ligneUsage({ tache: 'embeddings', user, m: ctx.m, f: ctx.f, debut, secours: i > 0 }), succes: false, erreurCode: err.code });
            derniere = err;
            if (!err.reessayable) break;
        }
    }
    throw derniere;
}

// Test de connexion d'un fournisseur : liste ses modèles (aucun token consommé).
async function testerFournisseur(fournisseur, cleEnClair = null) {
    verifierActivation();
    const type = TYPES[fournisseur.type];
    if (!type) throw new AIError('TYPE_INCONNU', 'Type de fournisseur inconnu.', { status: 400 });
    const cle = cleEnClair || (fournisseur.cleChiffree ? dechiffrer(fournisseur.cleChiffree) : null);
    if (type.cleRequise && !cle) throw new AIError('CLE_ABSENTE', 'Aucune clé API enregistrée.', { status: 400 });
    return type.adaptateur.listerModeles({ type: fournisseur.type, baseUrl: fournisseur.baseUrl || '', cle });
}

// Pour les modules : savoir si l'IA est utilisable avant d'afficher une action.
const estConfiguree = (tache = 'programme') => IA_ACTIVEE && candidats(tache).length > 0;

module.exports = { executer, embeddings, testerFournisseur, estConfiguree, AIError, iaActivee: () => IA_ACTIVEE, MESSAGE_NON_ACTIVEE };
