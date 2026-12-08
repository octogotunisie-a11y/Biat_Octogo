// Adaptateur « compatible OpenAI » : OpenAI, Mistral, LiteLLM (proxy), Ollama,
// vLLM, Azure OpenAI via passerelle… Toute API qui expose /chat/completions.
const { appelJSON } = require('./http');
const { AIError } = require('../erreurs');

const URLS_DEFAUT = {
    openai: 'https://api.openai.com/v1',
    mistral: 'https://api.mistral.ai/v1',
};

const base = (cfg) => String(cfg.baseUrl || URLS_DEFAUT[cfg.type] || '').replace(/\/+$/, '');
const entetes = (cfg) => (cfg.cle ? { Authorization: `Bearer ${cfg.cle}` } : {});

async function generer(cfg, { modele, system, messages, maxTokens, json }) {
    if (!base(cfg)) throw new AIError('URL_MANQUANTE', 'URL de base du fournisseur non renseignée.', { status: 400 });
    const corps = {
        model: modele,
        messages: [...(system ? [{ role: 'system', content: system }] : []), ...messages],
    };
    // OpenAI attend max_completion_tokens ; les autres services compatibles, max_tokens.
    if (cfg.type === 'openai') corps.max_completion_tokens = maxTokens;
    else corps.max_tokens = maxTokens;
    if (json) corps.response_format = { type: 'json_object' };

    const r = await appelJSON(`${base(cfg)}/chat/completions`, { headers: entetes(cfg), body: corps });
    const choix = r && r.choices && r.choices[0];
    const texte = choix && choix.message ? choix.message.content : null;
    if (typeof texte !== 'string' || !texte) {
        throw new AIError('REPONSE_VIDE', 'Le fournisseur a renvoyé une réponse vide.', { reessayable: true });
    }
    return {
        texte,
        tronque: choix.finish_reason === 'length',
        tokensEntree: r.usage ? r.usage.prompt_tokens || 0 : 0,
        tokensSortie: r.usage ? r.usage.completion_tokens || 0 : 0,
        modeleServi: r.model || modele,
    };
}

async function embeddings(cfg, { modele, textes }) {
    const r = await appelJSON(`${base(cfg)}/embeddings`, { headers: entetes(cfg), body: { model: modele, input: textes } });
    const vecteurs = (r.data || []).sort((a, b) => a.index - b.index).map((d) => d.embedding);
    if (vecteurs.length !== textes.length) throw new AIError('REPONSE_VIDE', 'Réponse d\'embeddings incomplète.', { reessayable: true });
    return { vecteurs, tokensEntree: r.usage ? r.usage.prompt_tokens || 0 : 0 };
}

async function listerModeles(cfg) {
    const r = await appelJSON(`${base(cfg)}/models`, { method: 'GET', headers: entetes(cfg), timeoutMs: 20000 });
    return (r.data || []).map((m) => ({ id: m.id, libelle: m.id })).sort((a, b) => a.id.localeCompare(b.id));
}

module.exports = { generer, embeddings, listerModeles, URLS_DEFAUT };
