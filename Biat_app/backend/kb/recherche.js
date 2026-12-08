// backend/kb/recherche.js
// Découpage en extraits, recherche par mots-clés (BM25) et par similarité
// sémantique (cosinus sur les embeddings). Aucune dépendance externe.

const TAILLE_EXTRAIT = 1000;
const CHEVAUCHEMENT = 150;

/**
 * Découpe les sections d'un document en extraits d'environ 1 000 caractères,
 * en respectant les paragraphes, avec un léger chevauchement pour ne pas couper
 * une idée en deux. Chaque extrait garde la référence de sa section.
 */
function decouper(sections) {
    const extraits = [];
    for (const s of sections) {
        // Unités : paragraphes, eux-mêmes coupés en phrases puis en tranches s'ils sont trop longs.
        const unites = [];
        for (const p of s.texte.split(/\n+/).map((x) => x.trim()).filter(Boolean)) {
            if (p.length <= TAILLE_EXTRAIT) { unites.push(p); continue; }
            for (const phrase of p.match(/[^.!?]+[.!?]*\s*/g) || [p]) {
                for (let i = 0; i < phrase.length; i += TAILLE_EXTRAIT) unites.push(phrase.slice(i, i + TAILLE_EXTRAIT).trim());
            }
        }
        let courant = '';
        let nouveau = false; // l'extrait en cours contient-il autre chose que le chevauchement ?
        for (const u of unites.filter(Boolean)) {
            if (nouveau && courant.length + u.length + 1 > TAILLE_EXTRAIT) {
                extraits.push({ reference: s.reference, texte: courant.trim() });
                courant = courant.slice(-CHEVAUCHEMENT);
                nouveau = false;
            }
            courant += (courant ? ' ' : '') + u;
            nouveau = true;
        }
        if (nouveau) extraits.push({ reference: s.reference, texte: courant.trim() });
    }
    return extraits.map((e, i) => ({ ...e, ordre: i }));
}

const MOTS_VIDES = new Set(('au aux avec ce ces dans de des du elle en et eux il ils je la le les leur lui ma mais me même mes moi mon ne nos notre nous on ou par pas pour qu que qui sa se ses son sur ta te tes toi ton tu un une vos votre vous c d j l à m n s t y été être avoir est sont a ont fait faire comme plus moins très tout tous toute toutes quel quelle quels quelles comment quoi quand où dont cette cet the of and to in is').split(' '));

function jetons(texte) {
    return String(texte).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
        .split(/[^a-z0-9]+/).filter((m) => m.length > 1 && !MOTS_VIDES.has(m))
        .map((m) => (m.length > 4 ? m.replace(/(s|x)$/, '') : m)); // pluriel simple
}

/** Scores BM25 de la requête pour chaque extrait (tableau aligné sur `extraits`). */
function bm25(requete, extraits, { k1 = 1.4, b = 0.75 } = {}) {
    const q = [...new Set(jetons(requete))];
    if (!q.length || !extraits.length) return extraits.map(() => 0);
    const docs = extraits.map((e) => jetons(e.texte));
    const moyenne = docs.reduce((n, d) => n + d.length, 0) / docs.length || 1;
    const df = Object.fromEntries(q.map((t) => [t, docs.filter((d) => d.includes(t)).length]));
    return docs.map((d) => {
        let score = 0;
        for (const t of q) {
            const tf = d.filter((x) => x === t).length;
            if (!tf) continue;
            const idf = Math.log(1 + (docs.length - df[t] + 0.5) / (df[t] + 0.5));
            score += idf * ((tf * (k1 + 1)) / (tf + k1 * (1 - b + b * (d.length / moyenne))));
        }
        return score;
    });
}

function cosinus(a, b) {
    if (!a || !b || a.length !== b.length) return null;
    let p = 0; let na = 0; let nb = 0;
    for (let i = 0; i < a.length; i++) { p += a[i] * b[i]; na += a[i] * a[i]; nb += b[i] * b[i]; }
    return na && nb ? p / (Math.sqrt(na) * Math.sqrt(nb)) : 0;
}

module.exports = { decouper, jetons, bm25, cosinus, TAILLE_EXTRAIT };
