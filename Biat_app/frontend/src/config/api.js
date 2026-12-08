// src/config/api.js — adresse du backend, en un seul endroit.
//
// Deux variables acceptées (fichier frontend/.env, ou variables Vercel) :
//   VITE_API_URL=https://biat-octogo.onrender.com/api   (avec le préfixe /api)
//   VITE_API_BASE_URL=https://biat-octogo.onrender.com  (sans le préfixe)
// Sans variable (développement local) : chemins relatifs « /api/... », relayés
// vers http://127.0.0.1:5000 par le proxy de Vite (vite.config.js).
// Toutes les routes du backend commencent par /api (server.js).
const nettoyer = (v) => String(v || '').trim().replace(/\/+$/, '')

const avecPrefixe = nettoyer(import.meta.env.VITE_API_URL)
export const API_ROOT = avecPrefixe ? avecPrefixe.replace(/\/api$/, '') : nettoyer(import.meta.env.VITE_API_BASE_URL)
export const API_URL = `${API_ROOT}/api`

export default API_URL
