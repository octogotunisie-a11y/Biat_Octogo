// Adaptateur Anthropic (modèles Claude), via le SDK officiel @anthropic-ai/sdk.
const Anthropic = require('@anthropic-ai/sdk');
const { AIError, depuisStatut } = require('../erreurs');

// Clé et URL passées explicitement : le serveur n'utilise jamais d'identifiants
// ou d'adresse Anthropic trouvés dans ses variables d'environnement.
const client = (cfg) => new Anthropic({
    apiKey: cfg.cle,
    authToken: null,
    baseURL: cfg.baseUrl || 'https://api.anthropic.com',
    maxRetries: 1, // le moteur gère lui-même le modèle de secours
    timeout: 120000,
});

function normaliser(e) {
    if (e instanceof AIError) return e;
    if (e instanceof Anthropic.APIConnectionTimeoutError) return new AIError('DELAI_DEPASSE', 'Le fournisseur IA n\'a pas répondu à temps.', { status: 504, reessayable: true });
    if (e instanceof Anthropic.APIConnectionError) return new AIError('RESEAU', 'Fournisseur IA injoignable.', { status: 503, reessayable: true });
    if (e instanceof Anthropic.APIError && e.status) return depuisStatut(e.status, e.message);
    return new AIError('ERREUR_FOURNISSEUR', 'Erreur inattendue du fournisseur IA.', { reessayable: true });
}

async function generer(cfg, { modele, system, messages, maxTokens }) {
    let r;
    try {
        r = await client(cfg).messages.create({
            model: modele,
            max_tokens: maxTokens,
            ...(system ? { system } : {}),
            messages,
        });
    } catch (e) {
        throw normaliser(e);
    }
    if (r.stop_reason === 'refusal') {
        const cat = r.stop_details && r.stop_details.category ? ` (${r.stop_details.category})` : '';
        throw new AIError('REFUS_MODELE', `Le modèle a décliné la demande${cat}.`, { status: 422, reessayable: true });
    }
    const texte = r.content.filter((b) => b.type === 'text').map((b) => b.text).join('');
    if (!texte) throw new AIError('REPONSE_VIDE', 'Le fournisseur a renvoyé une réponse vide.', { reessayable: true });
    return {
        texte,
        tronque: r.stop_reason === 'max_tokens',
        tokensEntree: (r.usage.input_tokens || 0) + (r.usage.cache_read_input_tokens || 0) + (r.usage.cache_creation_input_tokens || 0),
        tokensSortie: r.usage.output_tokens || 0,
        modeleServi: r.model || modele,
    };
}

async function embeddings() {
    throw new AIError('NON_SUPPORTE', 'Anthropic ne fournit pas de modèle d\'embeddings : choisissez un autre fournisseur pour la recherche sémantique.', { status: 400 });
}

async function listerModeles(cfg) {
    try {
        const liste = [];
        for await (const m of client(cfg).models.list({ limit: 100 })) liste.push({ id: m.id, libelle: m.display_name || m.id });
        return liste;
    } catch (e) {
        throw normaliser(e);
    }
}

module.exports = { generer, embeddings, listerModeles };
