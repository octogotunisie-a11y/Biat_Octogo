// Blocs de tableau de bord : quiz (à faire, résultats, suivi), documents récents
// et calendrier des sessions. Données issues de GET /api/pedagogie/tableau-de-bord.
import React, { useState } from 'react'
import { Link } from 'react-router-dom'
import { ClipboardList, FileText, ChevronLeft, ChevronRight } from 'lucide-react'
import { C, Carte } from '../ui/kit.jsx'
import { Vide, fmt } from './Indicateurs.jsx'
import { dateHeure, tailleLisible } from '../documents/format.js'

const lien = { fontSize: '0.8rem', color: C.blue, fontWeight: 600, textDecoration: 'none' }
const ligne = { display: 'flex', gap: 8, alignItems: 'center', fontSize: '0.84rem' }

export function QuizAFaire({ quiz }) {
  return (
    <Carte titre="Quiz à compléter" action={<Link to="/collaborateur/quiz" style={lien}>Mes Quiz</Link>}>
      {!quiz.length ? <Vide texte="Aucun quiz en attente." /> : (
        <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gap: 8 }}>
          {quiz.slice(0, 5).map((q) => (
            <li key={q.id} style={ligne}>
              <ClipboardList size={15} color={C.orange} />
              <span style={{ flex: 1 }}><Link to={`/collaborateur/quiz?id=${q.id}`} style={{ color: C.navy, fontWeight: 600, textDecoration: 'none' }}>{q.titre}</Link>
                <span style={{ display: 'block', fontSize: '0.74rem', color: C.muted }}>{q.libelleStatut}{q.dateLimite ? ` · avant le ${dateHeure(q.dateLimite)}` : ''}</span></span>
            </li>
          ))}
        </ul>
      )}
    </Carte>
  )
}

export function DerniersResultatsQuiz({ resultats }) {
  return (
    <Carte titre="Derniers résultats de quiz" action={<Link to="/collaborateur/quiz" style={lien}>Tout voir</Link>}>
      {!resultats.length ? <Vide texte="Aucun résultat publié pour l'instant." /> : (
        <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gap: 8 }}>
          {resultats.map((q) => (
            <li key={q.id} style={ligne}>
              <ClipboardList size={15} color={C.blue} />
              <span style={{ flex: 1, color: C.navy, fontWeight: 600 }}>{q.titre}</span>
              <strong style={{ color: C.navy }}>{fmt(q.resultat.pourcentage, ' %')}</strong>
            </li>
          ))}
        </ul>
      )}
    </Carte>
  )
}

export function SuiviQuiz({ quiz, base }) {
  const resultats = base === '/admin' ? '/admin/quiz-resultats' : `${base}/resultats`
  return (
    <Carte titre="Quiz envoyés" action={<Link to={base === '/admin' ? '/admin/quiz' : `${base}/quiz`} style={lien}>Gérer les quiz</Link>}>
      <p style={{ margin: '0 0 10px', fontSize: '0.82rem', color: C.muted }}>
        {quiz.envois} envoi(s) · {quiz.reponsesRecues} réponse(s) reçue(s) · participation {fmt(quiz.tauxParticipation, ' %')} · score moyen {fmt(quiz.scoreMoyen, ' %')}
      </p>
      {!quiz.recents.length ? <Vide texte="Aucun quiz envoyé pour l'instant." /> : (
        <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gap: 8 }}>
          {quiz.recents.map((q) => (
            <li key={q.id} style={ligne}>
              <ClipboardList size={15} color={C.blue} />
              <span style={{ flex: 1 }}><Link to={`${resultats}?quiz=${q.id}`} style={{ color: C.navy, fontWeight: 600, textDecoration: 'none' }}>{q.titre}</Link></span>
              <span style={{ color: C.muted }}>{q.reponsesRecues}/{q.destinataires}</span>
              {q.aCorriger > 0 && <span style={{ color: C.orange, fontWeight: 700 }}>{q.aCorriger} à corriger</span>}
            </li>
          ))}
        </ul>
      )}
    </Carte>
  )
}

export function DocumentsRecents({ documents, base }) {
  return (
    <Carte titre="Documents récents" action={<Link to={`${base}/documents`} style={lien}>Mes documents</Link>}>
      {!documents.length ? <Vide texte="Aucun document pour l'instant." /> : (
        <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gap: 8 }}>
          {documents.map((d) => (
            <li key={d.id} style={ligne}>
              <FileText size={15} color={C.blue} />
              <span style={{ flex: 1, minWidth: 0 }}><span style={{ color: C.navy, fontWeight: 600 }}>{d.nom}</span>
                <span style={{ display: 'block', fontSize: '0.74rem', color: C.muted }}>{d.type} · {tailleLisible(d.taille)} · {d.espace === 'personnel' ? 'à moi' : d.proprietaire} · {dateHeure(d.modifieLe)}</span></span>
            </li>
          ))}
        </ul>
      )}
    </Carte>
  )
}

// Calendrier mensuel des sessions (formateur).
export function CalendrierSessions({ sessions }) {
  const [mois, setMois] = useState(() => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), 1) })
  const cle = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
  const parJour = {}
  for (const s of sessions) (parJour[s.date] = parJour[s.date] || []).push(s)
  const premier = (mois.getDay() + 6) % 7 // lundi = 0
  const nbJours = new Date(mois.getFullYear(), mois.getMonth() + 1, 0).getDate()
  const cases = [...Array(premier).fill(null), ...Array.from({ length: nbJours }, (_, i) => new Date(mois.getFullYear(), mois.getMonth(), i + 1))]
  const auj = cle(new Date())
  const nav = (d) => setMois(new Date(mois.getFullYear(), mois.getMonth() + d, 1))
  return (
    <Carte titre="Calendrier des sessions" action={
      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: '0.84rem', color: C.navy, fontWeight: 700 }}>
        <button type="button" aria-label="Mois précédent" onClick={() => nav(-1)} style={{ border: 'none', background: 'none', cursor: 'pointer', color: C.blue }}><ChevronLeft size={16} /></button>
        {mois.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' })}
        <button type="button" aria-label="Mois suivant" onClick={() => nav(1)} style={{ border: 'none', background: 'none', cursor: 'pointer', color: C.blue }}><ChevronRight size={16} /></button>
      </span>}>
      <div role="grid" aria-label="Calendrier" style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 4, fontSize: '0.76rem' }}>
        {['L', 'M', 'M', 'J', 'V', 'S', 'D'].map((j, i) => <div key={i} style={{ textAlign: 'center', color: C.muted, fontWeight: 700 }}>{j}</div>)}
        {cases.map((d, i) => {
          if (!d) return <div key={`v${i}`} />
          const l = parJour[cle(d)] || []
          return (
            <div key={i} title={l.map((s) => `${s.formation} ${s.heureDebut}–${s.heureFin}`).join('\n')} style={{
              minHeight: 38, borderRadius: 6, padding: 4, background: l.length ? '#FFF4EE' : C.gray50,
              border: `1px solid ${cle(d) === auj ? C.blue : l.length ? '#FDBA8C' : 'transparent'}`,
            }}>
              <div style={{ fontWeight: 700, color: C.navy }}>{d.getDate()}</div>
              {l.slice(0, 2).map((s, k) => <div key={k} style={{ fontSize: '0.66rem', color: C.orange, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{s.heureDebut} {s.formation}</div>)}
              {l.length > 2 && <div style={{ fontSize: '0.66rem', color: C.muted }}>+{l.length - 2}</div>}
            </div>
          )
        })}
      </div>
    </Carte>
  )
}
