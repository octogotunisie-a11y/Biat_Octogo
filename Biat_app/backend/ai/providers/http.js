// Appel HTTP JSON commun aux adaptateurs, avec délai maximal et erreurs normalisées.
const { AIError, depuisStatut } = require('../erreurs');

async function appelJSON(url, { method = 'POST', headers = {}, body, timeoutMs = 120000 } = {}) {
    let r;
    try {
        r = await fetch(url, {
            method,
            headers: { 'Content-Type': 'application/json', ...headers },
            body: body === undefined ? undefined : JSON.stringify(body),
            signal: AbortSignal.timeout(timeoutMs),
        });
    } catch (e) {
        if (e.name === 'TimeoutError') throw new AIError('DELAI_DEPASSE', 'Le fournisseur IA n\'a pas répondu à temps.', { status: 504, reessayable: true });
        throw new AIError('RESEAU', `Fournisseur IA injoignable (${e.cause && e.cause.code ? e.cause.code : e.message}).`, { status: 503, reessayable: true });
    }
    const texte = await r.text();
    let json = null;
    try { json = texte ? JSON.parse(texte) : null; } catch { /* réponse non JSON */ }
    if (!r.ok) {
        const detail = json && (json.error?.message || json.message || json.error) ;
        throw depuisStatut(r.status, typeof detail === 'string' ? detail : '');
    }
    return json;
}

module.exports = { appelJSON };
