// Tableaux de bord des espaces Formateur et Collaborateur (indicateurs calculés,
// GET /api/pedagogie/tableau-de-bord). Aucune donnée simulée.
import React, { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { GraduationCap, Users, Layers, CalendarClock, ClipboardCheck, PenLine, Percent, BarChart3, PlayCircle, CheckCircle2, Award, ListChecks, Send, Inbox, ClipboardList } from 'lucide-react'
import { QuizAFaire, DerniersResultatsQuiz, SuiviQuiz, DocumentsRecents, CalendrierSessions } from '../../components/pedagogie/BlocsQuizDocuments.jsx'
import { get } from '../../services/apiClient.js'
import { C, Carte, Alerte, Chargement } from '../../components/ui/kit.jsx'
import { Tuile, GrilleTuiles, AvantApres, Tableau, ProchainesSessions, StatutFormation, BarreProgression, Vide, fmt, dateFr } from '../../components/pedagogie/Indicateurs.jsx'

function useTableau() {
  const [d, setD] = useState(null)
  const [erreur, setErreur] = useState('')
  useEffect(() => { get('/api/pedagogie/tableau-de-bord').then(setD).catch((e) => setErreur(e.message)) }, [])
  return { d, erreur }
}

const lien = { fontSize: '0.8rem', color: C.blue, fontWeight: 600, textDecoration: 'none' }

export function TableauFormateur() {
  const { d, erreur } = useTableau()
  if (erreur) return <Alerte>{erreur}</Alerte>
  if (!d) return <Chargement />
  const c = d.compteurs
  return (
    <div style={{ display: 'grid', gap: 16 }}>
      {(c.presencesASaisir > 0 || c.resultatsASaisir > 0) && (
        <Alerte type="info">
          À faire : {[c.presencesASaisir && `${c.presencesASaisir} feuille(s) de présence`, c.resultatsASaisir && `${c.resultatsASaisir} résultat(s) d'évaluation`].filter(Boolean).join(' et ')} à saisir.{' '}
          <Link to="/formateur/formations" style={{ fontWeight: 700 }}>Ouvrir le suivi</Link>
        </Alerte>
      )}
      <GrilleTuiles min={150}>
        <Tuile icone={GraduationCap} libelle="Mes formations" valeur={c.formations} detail={`${c.formationsEnCours} en cours`} />
        <Tuile icone={Users} libelle="Participants" valeur={c.participants} />
        <Tuile icone={Layers} libelle="Groupes" valeur={c.groupes} />
        <Tuile icone={CalendarClock} libelle="Sessions à venir" valeur={c.sessionsAVenir} />
        <Tuile icone={Percent} libelle="Taux de présence" valeur={fmt(d.tauxPresence, ' %')} accent={C.orange} />
        <Tuile icone={BarChart3} libelle="Moyenne des résultats" valeur={fmt(d.moyenne, ' %')} accent={C.success} />
        <Tuile icone={ClipboardCheck} libelle="Évaluations ouvertes" valeur={c.evaluationsOuvertes} />
        <Tuile icone={PenLine} libelle="Résultats à saisir" valeur={c.resultatsASaisir} />
        <Tuile icone={Send} libelle="Quiz envoyés" valeur={c.quizEnvoyes} />
        <Tuile icone={Inbox} libelle="Réponses reçues" valeur={c.reponsesQuiz} accent={C.orange} detail={c.copiesACorriger ? <Link to="/formateur/resultats" style={lien}>{c.copiesACorriger} à corriger</Link> : undefined} />
      </GrilleTuiles>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: 16 }}>
        <SuiviQuiz quiz={d.quiz} base="/formateur" />
        <CalendrierSessions sessions={d.calendrier || []} />
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: 16 }}>
        <ProchainesSessions sessions={d.prochainesSessions} />
        <Carte titre="Évolution des compétences de mes participants"><AvantApres competences={d.competences} hauteur={200} /></Carte>
      </div>
      <DocumentsRecents documents={d.documentsRecents || []} base="/formateur" />
      <Carte titre="Mes formations" action={<Link to="/formateur/formations" style={lien}>Suivi pédagogique</Link>}>
        <Tableau cle="cle" lignes={d.formations} vide="Aucune formation ne vous est encore affectée." colonnes={[
          ['libelle', 'Formation', (v) => <strong style={{ color: C.navy }}>{v}</strong>], ['statut', 'Statut', (v) => <StatutFormation s={v} />],
          ['participants', 'Participants'], ['tauxPresence', 'Présence', (v) => fmt(v, ' %')], ['moyenne', 'Moyenne', (v) => fmt(v, ' %')],
        ]} />
      </Carte>
    </div>
  )
}

const GROUPES_PARCOURS = [['en_cours', 'En cours', PlayCircle], ['publiee', 'À faire', ListChecks], ['terminee', 'Terminées', CheckCircle2]]

export function TableauCollaborateur() {
  const { d, erreur } = useTableau()
  if (erreur) return <Alerte>{erreur}</Alerte>
  if (!d) return <Chargement />
  const c = d.compteurs
  return (
    <div style={{ display: 'grid', gap: 16 }}>
      {c.quizAFaire > 0 && <Alerte type="info">{c.quizAFaire} quiz à compléter. <Link to="/collaborateur/quiz" style={{ fontWeight: 700 }}>Ouvrir Mes Quiz</Link></Alerte>}
      {c.qcmAPasser > 0 && <Alerte type="info">{c.qcmAPasser} QCM vous attend(ent). <Link to="/collaborateur/evaluations" style={{ fontWeight: 700 }}>Passer le QCM</Link></Alerte>}
      <GrilleTuiles min={150}>
        <Tuile icone={ClipboardList} libelle="Quiz à faire" valeur={c.quizAFaire} accent={C.orange} detail={<Link to="/collaborateur/quiz" style={lien}>Mes Quiz</Link>} />
        <Tuile icone={PlayCircle} libelle="En cours" valeur={c.enCours} accent={C.orange} />
        <Tuile icone={ListChecks} libelle="À faire" valeur={c.aVenir} />
        <Tuile icone={CheckCircle2} libelle="Terminées" valeur={c.terminees} accent={C.success} />
        <Tuile icone={Percent} libelle="Mon assiduité" valeur={fmt(d.tauxPresence, ' %')} />
        <Tuile icone={BarChart3} libelle="Ma moyenne" valeur={fmt(d.moyenne, ' %')} />
        <Tuile icone={Award} libelle="Attestations" valeur={c.attestations} detail={<Link to="/collaborateur/attestations" style={lien}>Voir</Link>} />
      </GrilleTuiles>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 16 }}>
        <QuizAFaire quiz={d.quiz?.aFaire || []} />
        <DerniersResultatsQuiz resultats={d.quiz?.derniersResultats || []} />
        <DocumentsRecents documents={d.documentsRecents || []} base="/collaborateur" />
      </div>
      <Carte titre="Mon parcours de formation">
        {!d.parcours.length ? <Vide texte="Vous n'êtes inscrit(e) à aucune formation pour l'instant." /> : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 14 }}>
            {GROUPES_PARCOURS.map(([statut, libelle, Icone]) => {
              const l = d.parcours.filter((p) => p.statut === statut)
              return (
                <div key={statut}>
                  <div style={{ display: 'flex', gap: 6, alignItems: 'center', fontWeight: 700, color: C.navy, fontSize: '0.88rem', marginBottom: 8 }}><Icone size={15} /> {libelle} ({l.length})</div>
                  {!l.length ? <div style={{ fontSize: '0.8rem', color: C.muted }}>—</div> : l.map((p) => (
                    <div key={p.id} style={{ border: `1px solid ${C.border}`, borderRadius: 10, padding: '10px 12px', marginBottom: 8 }}>
                      <div style={{ fontWeight: 600, color: C.text, fontSize: '0.86rem' }}>{p.titre}</div>
                      <div style={{ fontSize: '0.74rem', color: C.muted, margin: '2px 0 6px' }}>
                        {p.prochaineSession ? `Prochaine session : ${dateFr(p.prochaineSession.date)} à ${p.prochaineSession.heureDebut}` : `${p.sessionsPassees}/${p.sessionsTotal} session(s) passée(s)`}
                      </div>
                      <BarreProgression valeur={p.progression} libelle={`Avancement de ${p.titre}`} />
                    </div>
                  ))}
                </div>
              )
            })}
          </div>
        )}
      </Carte>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: 16 }}>
        <Carte titre="Mes compétences : avant / après"><AvantApres competences={d.competences} hauteur={200} /></Carte>
        <ProchainesSessions sessions={d.prochainesSessions} />
      </div>
    </div>
  )
}
