// Pagination simple (listes longues : quiz, résultats, documents).
import React from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { C } from './kit.jsx'

export const PAR_PAGE = 10

export function paginer(liste, page, parPage = PAR_PAGE) {
  const pages = Math.max(1, Math.ceil(liste.length / parPage))
  const p = Math.min(Math.max(1, page), pages)
  return { lignes: liste.slice((p - 1) * parPage, p * parPage), page: p, pages, total: liste.length }
}

export default function Pagination({ page, pages, total, onPage, libelle = 'élément(s)' }) {
  if (!total) return null
  const bouton = (actif) => ({
    display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: 32, height: 32, borderRadius: 8,
    border: `1px solid ${C.border}`, background: C.white, color: actif ? C.blue : C.border, cursor: actif ? 'pointer' : 'default',
  })
  return (
    <nav aria-label="Pagination" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginTop: 12, fontSize: '0.8rem', color: C.muted }}>
      <span>{total} {libelle}</span>
      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
        <button type="button" aria-label="Page précédente" disabled={page <= 1} onClick={() => onPage(page - 1)} style={bouton(page > 1)}><ChevronLeft size={16} /></button>
        <span>Page {page} / {pages}</span>
        <button type="button" aria-label="Page suivante" disabled={page >= pages} onClick={() => onPage(page + 1)} style={bouton(page < pages)}><ChevronRight size={16} /></button>
      </span>
    </nav>
  )
}
