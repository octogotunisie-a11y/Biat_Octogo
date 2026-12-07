// Adaptateur Google Gemini (API Generative Language).
const { appelJSON } = require('./http');
const { AIError } = require('../erreurs');

const URL_DEFAUT = 'https://generativelanguage.googleapis.com/v1beta';
const base = (cfg) => String(cfg.baseUrl || URL_DEFAUT).replace(/\/+$/, '');
const nomModele = (m) => (String(m).startsWith('models/') ? m : `models/${m}`);

async function generer(cfg, { modele, system, messages, maxTokens, json }) {
    const corps = {
        contents: messages.map((m) => ({ role: m.role === 'assistant' ? 'model' : 'user', parts: [{ text: m.content }] })),
        generationConfig: { maxOutputTokens: maxTokens, ...(json ? { responseMimeType: 'application/json' } : {}) },
        ...(system ? { systemInstruction: { parts: [{ text: system }] } } : {}),
    };
    const r = await appelJSON(`${base(cfg)}/${nomModele(modele)}:generateContent`, { headers: { 'x-goog-api-key': cfg.cle }, body: corps });
    const cand = r && r.candidates && r.candidates[0];
    if (!cand) {
        const raison = r && r.promptFeedback && r.promptFeedback.blockReason;
        throw new AIError('REFUS_MODELE', `Le modèle a décliné la demande${raison ? ` (${raison})` : ''}.`, { status: 422, reessayable: true });
    }
    const texte = ((cand.content && cand.content.parts) || []).map((p) => p.text || '').join('');
    if (!texte) throw new AIError('REPONSE_VIDE', 'Le fournisseur a renvoyé une réponse vide.', { reessayable: true });
    const u = r.usageMetadata || {};
    return {
        texte,
        tronque: cand.finishReason === 'MAX_TOKENS',
        tokensEntree: u.promptTokenCount || 0,
        tokensSortie: u.candidatesTokenCount || 0,
        modeleServi: r.modelVersion || modele,
    };
}

async function embeddings(cfg, { modele, textes }) {
    const r = await appelJSON(`${base(cfg)}/${nomModele(modele)}:batchEmbedContents`, {
        headers: { 'x-goog-api-key': cfg.cle },
        body: { requests: textes.map((t) => ({ model: nomModele(modele), content: { parts: [{ text: t }] } })) },
    });
    const vecteurs = (r.embeddings || []).map((e) => e.values);
    if (vecteurs.length !== textes.length) throw new AIError('REPONSE_VIDE', 'Réponse d\'embeddings incomplète.', { reessayable: true });
    return { vecteurs, tokensEntree: 0 };
}

async function listerModeles(cfg) {
    const r = await appelJSON(`${base(cfg)}/models?pageSize=200`, { method: 'GET', headers: { 'x-goog-api-key': cfg.cle }, timeoutMs: 20000 });
    return (r.models || []).map((m) => ({ id: m.name.replace(/^models\//, ''), libelle: m.displayName || m.name }));
}

module.exports = { generer, embeddings, listerModeles };
