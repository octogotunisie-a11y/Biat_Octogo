// backend/ai/consommation.js — suivi des requêtes, tokens, coûts estimés,
// quotas et alertes. Aucun contenu (prompt ou réponse) n'est enregistré ici.
const { collection } = require('../store');
const { lireReglages } = require('./config');
const { AIError } = require('./erreurs');

const usage = collection('ai_usage');
const alertes = collection('ai_alerts');
const MAX_LIGNES = 50000;

const debutMois = (d = new Date()) => new Date(d.getFullYear(), d.getMonth(), 1).toISOString();
const debutJour = (d = new Date()) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).toISOString();
const arrondi = (n) => Math.round(n * 1e6) / 1e6;

// Coût estimé à partir des tarifs saisis pour le modèle (par million de tokens).
function estimerCout(modele, tokensEntree, tokensSortie) {
    if (!modele || (modele.prixEntree == null && modele.prixSortie == null)) return null;
    return arrondi(((tokensEntree || 0) * (Number(modele.prixEntree) || 0) + (tokensSortie || 0) * (Number(modele.prixSortie) || 0)) / 1e6);
}

function enregistrer(ligne) {
    const liste = usage.all();
    liste.push({ id: Date.now() + liste.length, date: new Date().toISOString(), ...ligne });
    if (liste.length > MAX_LIGNES) liste.splice(0, liste.length - MAX_LIGNES);
    usage.replaceAll(liste);
}

function totaux(lignes) {
    return lignes.reduce((t, l) => {
        t.requetes++;
        if (l.succes) t.reussies++; else t.echecs++;
        t.tokensEntree += l.tokensEntree || 0;
        t.tokensSortie += l.tokensSortie || 0;
        if (l.coutEstime != null) t.coutEstime = arrondi(t.coutEstime + l.coutEstime);
        else if (l.succes) t.sansTarif++;
        return t;
    }, { requetes: 0, reussies: 0, echecs: 0, tokensEntree: 0, tokensSortie: 0, coutEstime: 0, sansTarif: 0 });
}

function grouper(lignes, cle) {
    const g = {};
    for (const l of lignes) (g[l[cle] || '—'] = g[l[cle] || '—'] || []).push(l);
    return Object.entries(g).map(([k, v]) => ({ cle: k, ...totaux(v) })).sort((a, b) => b.requetes - a.requetes);
}

function resume({ depuis = debutMois(), jusqua = null } = {}) {
    const lignes = usage.all().filter((l) => l.date >= depuis && (!jusqua || l.date <= jusqua));
    const parJour = grouper(lignes.map((l) => ({ ...l, jour: l.date.slice(0, 10) })), 'jour').sort((a, b) => a.cle.localeCompare(b.cle));
    return {
        depuis, jusqua,
        totaux: totaux(lignes),
        parTache: grouper(lignes, 'tache'),
        parModele: grouper(lignes, 'modele'),
        parJour,
        erreurs: grouper(lignes.filter((l) => !l.succes), 'erreurCode'),
        dernieres: lignes.slice(-30).reverse(),
    };
}

// Vérifie les quotas AVANT l'appel au fournisseur.
function verifierQuotas(user) {
    const { quotas } = lireReglages();
    const mois = usage.all().filter((l) => l.date >= debutMois());
    if (quotas.requetesParMois && mois.length >= quotas.requetesParMois) {
        throw new AIError('QUOTA_ATTEINT', 'Le quota mensuel de requêtes IA est atteint. Contactez un administrateur.', { status: 429 });
    }
    if (quotas.coutParMois) {
        const cout = totaux(mois).coutEstime;
        if (cout >= quotas.coutParMois) throw new AIError('QUOTA_ATTEINT', 'Le budget IA mensuel est atteint. Contactez un administrateur.', { status: 429 });
    }
    if (quotas.requetesParUtilisateurParJour && user) {
        const jour = debutJour();
        const n = mois.filter((l) => l.date >= jour && String(l.userId) === String(user.id)).length;
        if (n >= quotas.requetesParUtilisateurParJour) {
            throw new AIError('QUOTA_UTILISATEUR', 'Vous avez atteint votre limite quotidienne de requêtes IA.', { status: 429 });
        }
    }
}

// Alerte (une fois par mois et par indicateur) quand le seuil est franchi.
function verifierAlertes() {
    const { quotas, devise } = lireReglages();
    const mois = debutMois().slice(0, 7);
    const t = totaux(usage.all().filter((l) => l.date >= debutMois()));
    const seuil = (quotas.seuilAlerte || 80) / 100;
    const controles = [
        ['requetes', quotas.requetesParMois, t.requetes, (v, q) => `${v} requêtes IA sur ${q} autorisées ce mois-ci.`],
        ['cout', quotas.coutParMois, t.coutEstime, (v, q) => `Coût IA estimé : ${v.toFixed(2)} ${devise} sur ${q} ${devise} ce mois-ci.`],
    ];
    for (const [indicateur, quota, valeur, msg] of controles) {
        if (!quota || valeur < quota * seuil) continue;
        if (alertes.findOne((a) => a.mois === mois && a.indicateur === indicateur)) continue;
        alertes.insert({ mois, indicateur, message: msg(valeur, quota), lue: false });
    }
}

const alertesActives = () => alertes.all().filter((a) => a.mois === debutMois().slice(0, 7)).reverse();

module.exports = { enregistrer, estimerCout, resume, verifierQuotas, verifierAlertes, alertesActives, alertes, debutMois };
