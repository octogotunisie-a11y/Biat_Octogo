// Registre des types de fournisseurs. Ajouter un fournisseur = un adaptateur
// exposant generer(), embeddings() et listerModeles(), puis une ligne ici.
const openaiCompatible = require('./openaiCompatible');
const anthropic = require('./anthropic');
const gemini = require('./gemini');

const TYPES = {
    openai: { libelle: 'OpenAI', adaptateur: openaiCompatible, urlDefaut: openaiCompatible.URLS_DEFAUT.openai, cleRequise: true },
    anthropic: { libelle: 'Anthropic (Claude)', adaptateur: anthropic, urlDefaut: 'https://api.anthropic.com', cleRequise: true },
    gemini: { libelle: 'Google Gemini', adaptateur: gemini, urlDefaut: 'https://generativelanguage.googleapis.com/v1beta', cleRequise: true },
    mistral: { libelle: 'Mistral AI', adaptateur: openaiCompatible, urlDefaut: openaiCompatible.URLS_DEFAUT.mistral, cleRequise: true },
    compatible_openai: {
        libelle: 'Compatible OpenAI (LiteLLM, Ollama, vLLM, autre)', adaptateur: openaiCompatible, urlDefaut: '', cleRequise: false,
    },
};

module.exports = { TYPES };
