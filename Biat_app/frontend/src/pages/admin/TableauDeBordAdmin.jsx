// Tableau de bord administrateur : indicateurs calculés sur les données réelles
// (GET /api/pedagogie/tableau-de-bord). Aucune donnée simulée.
import React, { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { UserCog, UserPlus, UserX, Activity, Users, UserCheck, GraduationCap, PlayCircle, CheckCircle2, CalendarClock, Percent, TrendingUp, ClipboardCheck, AlertTriangle, Download, RefreshCw, Layers, ClipboardList, Inbox, FileText } from 'lucide-react'
import { SuiviQuiz } from '../../components/pedagogie/BlocsQuizDocuments.jsx'
import { get } from '../../services/apiClient.js'
import { useAuth } from '../../AuthContext.jsx'
import { C, Carte, Alerte, Chargement, Bouton } from '../../components/ui/kit.jsx'
import { Tuile, GrilleTuiles, Barres, AvantApres, Tableau, ProchainesSessions, StatutFormation, fmt, moisFr, moisAnFr, telechargerFichier, STATUTS_FORMATION } from '../../components/pedagogie/Indicateurs.jsx'

export default function TableauDeBordAdmin() {
  const { user } = useAuth()
  const [d, setD] = useState(null)
  const [erreur, setErreur] = useState('')
  const charger = () => { setErreur(''); get('/api/pedagogie/tableau-de-bord').then(setD).catch((e) => setErreur(e.message)) }
  useEffect(charger, [])

  if (erreur) return <Alerte>{erreur}</Alerte>
  if (!d) return <Chargement />
  const c = d.compteurs
  const t = d.aTraiter
  const aTraiter = [
    [t.formationsEnValidation, 'formation(s) à valider', '/admin/formations'],
    [t.comptesEnAttente, 'demande(s) d\'accès en attente', '/admin/demandes'],
    [t.documentsKBEnAttente, 'document(s) Knowledge Bank à valider', '/admin/knowledge-bank'],
    [t.presencesASaisir, 'session(s) passée(s) sans présences complètes', '/admin/analytics'],
    [t.copiesACorriger, 'copie(s) de quiz à corriger', '/admin/quiz-resultats'],
    [t.documentsGlobalEnAttente, 'document(s) proposé(s) en accès global', '/admin/documents?espace=global'],
  ].filter(([n]) => n > 0)
  const statuts = Object.entries(d.statuts).filter(([, n]) => n > 0).map(([s, n]) => ({ statut: STATUTS_FORMATION[s].libelle, formations: n }))

  return (
    <div style={{ display: 'grid', gap: 18 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', gap: 12, flexWrap: 'wrap' }}>
        <div>
          <div style={{ fontSize: '0.72rem', letterSpacing: 1.2, fontWeight: 700, color: C.orange }}>BIAT SKILLS ACADEMY</div>
          <h1 style={{ margin: 0, fontSize: '1.5rem', fontWeight: 800, color: C.navy }}>Tableau de bord</h1>
          <p style={{ margin: '2px 0 0', color: C.muted, fontSize: '0.88rem' }}>Bonjour {user?.name?.split(' ')[0] || ''}, voici l'activité de l'académie.</p>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <Bouton variante="secondaire" onClick={charger}><RefreshCw size={14} /> Actualiser</Bouton>
          <Bouton variante="secondaire" onClick={() => telechargerFichier('/api/pedagogie/rapports/export.csv?dimension=formation', 'rapport-formations.csv').catch((e) => setErreur(e.message))}><Download size={14} /> Export CSV</Bouton>
        </div>
      </div>

      {aTraiter.length > 0 && (
        <div style={{ background: '#FFFBEB', border: '1px solid #FCD34D', borderRadius: 12, padding: '12px 16px', display: 'flex', gap: 10, alignItems: 'flex-start' }}>
          <AlertTriangle size={18} color="#B45309" style={{ flexShrink: 0, marginTop: 2 }} />
          <div style={{ fontSize: '0.86rem', color: '#78350F' }}>
            <strong>À traiter :</strong>{' '}
            {aTraiter.map(([n, l, lien], i) => <span key={l}>{i > 0 && ' · '}<Link to={lien} style={{ color: '#78350F', fontWeight: 600 }}>{n} {l}</Link></span>)}
          </div>
        </div>
      )}

      <GrilleTuiles min={165}>
        <Tuile icone={UserCog} libelle="Comptes" valeur={d.comptes.total} detail={`${d.comptes.actifs} actif(s)`} />
        <Tuile icone={UserPlus} libelle="Demandes en attente" valeur={d.comptes.enAttente} accent={C.orange} detail={<Link to="/admin/demandes" style={{ color: C.blue }}>Traiter les demandes</Link>} />
        <Tuile icone={UserX} libelle="Comptes désactivés" valeur={d.comptes.desactives} detail={`${d.comptes.refuses} demande(s) refusée(s)`} />
        <Tuile icone={Users} libelle="Participants" valeur={d.participantsInscrits} detail="inscrits aux formations publiées" />
      </GrilleTuiles>

      <GrilleTuiles min={165}>
        <Tuile icone={Users} libelle="Collaborateurs" valeur={c.collaborateurs} detail={`${c.collaborateursInscrits} inscrit(s) à une formation`} />
        <Tuile icone={UserCheck} libelle="Formateurs" valeur={c.formateurs} detail="comptes actifs" />
        <Tuile icone={GraduationCap} libelle="Formations" valeur={c.formations} detail={`${c.formationsAVenir} à venir`} />
        <Tuile icone={PlayCircle} libelle="En cours" valeur={c.formationsEnCours} accent={C.orange} />
        <Tuile icone={CheckCircle2} libelle="Terminées" valeur={c.formationsTerminees} accent={C.success} detail={`${c.collaborateursFormes} collaborateur(s) formé(s)`} />
        <Tuile icone={CalendarClock} libelle="Sessions à venir" valeur={c.sessionsAVenir} />
        <Tuile icone={Layers} libelle="Groupes" valeur={c.groupes} detail={<Link to="/admin/groupes" style={{ color: C.blue }}>Gérer les groupes</Link>} />
        <Tuile icone={ClipboardList} libelle="Quiz" valeur={c.quiz} detail={`${d.quiz.quizPublies} publié(s)`} />
        <Tuile icone={Inbox} libelle="Réponses reçues" valeur={c.reponsesQuiz} accent={C.orange} detail={`participation ${fmt(d.quiz.tauxParticipation, ' %')}`} />
        <Tuile icone={FileText} libelle="Documents" valeur={c.documents} detail={<Link to="/admin/documents" style={{ color: C.blue }}>Gestion documentaire</Link>} />
      </GrilleTuiles>
      <SuiviQuiz quiz={d.quiz} base="/admin" />

      <GrilleTuiles min={240}>
        <Tuile icone={Percent} libelle="Taux de participation" valeur={fmt(d.tauxPresence, ' %')} detail={d.presencesSaisies ? `présents sur ${d.presencesSaisies} présences saisies` : 'aucune présence saisie'} accent={C.orange} />
        <Tuile icone={Users} libelle="Taux de couverture" valeur={fmt(d.tauxCouverture, ' %')} detail="collaborateurs inscrits à au moins une formation" />
        <Tuile icone={TrendingUp} libelle="Progression des compétences" valeur={d.progressionMoyenne === null ? '—' : `${d.progressionMoyenne > 0 ? '+' : ''}${fmt(d.progressionMoyenne)} niv.`} detail="moyenne après – avant (échelle 1 à 4)" accent={C.success} />
        <Tuile icone={ClipboardCheck} libelle="Évaluations" valeur={c.evaluations} detail={`${c.resultats} résultat(s) · ${c.competences} compétence(s) au référentiel`} />
      </GrilleTuiles>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))', gap: 16 }}>
        <Carte titre="Sessions par mois">
          <Barres donnees={d.sessionsParMois} x="mois" y="sessions" libelleY="Sessions" formatX={moisFr} formatInfobulle={moisAnFr} />
        </Carte>
        <Carte titre="Formations par statut">
          <Barres donnees={statuts} x="statut" y="formations" libelleY="Formations" />
        </Carte>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 2fr) minmax(280px, 1fr)', gap: 16 }} className="grille-2-1">
        <Carte titre="Compétences : avant / après formation" action={<Link to="/admin/analytics" style={{ fontSize: '0.8rem', color: C.blue, fontWeight: 600 }}>Référentiel et rapports</Link>}>
          <AvantApres competences={d.competences} />
        </Carte>
        <ProchainesSessions sessions={d.prochainesSessions} />
      </div>

      <Carte titre="Indicateurs par formation" action={<Link to="/admin/analytics" style={{ fontSize: '0.8rem', color: C.blue, fontWeight: 600 }}>Par groupe ou collaborateur</Link>}>
        <Tableau cle="cle" lignes={d.parFormation} vide="Aucune formation publiée." colonnes={[
          ['libelle', 'Formation'], ['statut', 'Statut', (v) => <StatutFormation s={v} />], ['participants', 'Participants'],
          ['tauxPresence', 'Présence', (v) => fmt(v, ' %')], ['moyenne', 'Moyenne', (v) => fmt(v, ' %')],
          ['progressionCompetences', 'Progression', (v) => (v === null ? '—' : `${v > 0 ? '+' : ''}${fmt(v)} niv.`)],
        ]} />
      </Carte>
      <Carte titre="Dernières activités" action={<Link to="/admin/activites" style={{ fontSize: '0.8rem', color: C.blue, fontWeight: 600 }}>Journal complet</Link>}>
        {d.dernieresActivites.length === 0 ? <p style={{ color: C.muted, margin: 0 }}>Aucune activité enregistrée.</p> : (
          <ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>
            {d.dernieresActivites.map((a) => (
              <li key={a.id} style={{ display: 'flex', gap: 10, alignItems: 'center', padding: '8px 0', borderBottom: `1px solid ${C.border}`, fontSize: '0.85rem' }}>
                <Activity size={15} color={C.muted} />
                <span style={{ color: C.muted, minWidth: 120 }}>{a.date ? new Date(a.date).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' }) : '—'}</span>
                <strong style={{ color: C.navy }}>{a.libelle}</strong>
                <span style={{ color: C.text }}>{[a.acteur, a.cible && a.cible !== a.acteur ? `→ ${a.cible}` : null].filter(Boolean).join(' ')}</span>
              </li>
            ))}
          </ul>
        )}
      </Carte>
      <style>{'@media (max-width: 900px) { .grille-2-1 { grid-template-columns: 1fr !important; } }'}</style>
    </div>
  )
}
