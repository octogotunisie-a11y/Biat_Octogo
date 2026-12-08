// Écrans OCTOGO AI en phase 1 : interfaces prêtes, IA non activée.
// Aucune réponse, génération ou analyse n'est produite ni simulée ici.
import React from 'react'
import { Cpu, Library, ClipboardCheck, BarChart3, MessageCircle, Route as IconeParcours, Send } from 'lucide-react'
import { C, champ, etiquette, Bouton } from '../../components/ui/kit.jsx'
import { PageModuleIA, BandeauIA, TableauModulesIA, useEtatIA } from '../../components/ia/EtatIA.jsx'

// Vue d'ensemble du moteur (admin).
export function OctogoAIEngine() {
  const etat = useEtatIA()
  return (
    <div style={{ maxWidth: 1100 }}>
      <div style={{ display: 'flex', gap: 14, alignItems: 'center', marginBottom: 18 }}>
        <div style={{ width: 48, height: 48, borderRadius: 12, background: C.navy, color: '#F6C68A', display: 'grid', placeItems: 'center' }}><Cpu size={24} /></div>
        <div>
          <div style={{ fontSize: '0.72rem', letterSpacing: 1.2, fontWeight: 700, color: C.orange }}>OCTOGO AI ENGINE</div>
          <h1 style={{ margin: 0, fontSize: '1.45rem', color: C.navy }}>Moteur IA de la plateforme</h1>
          <p style={{ margin: '2px 0 0', color: C.muted, fontSize: '0.9rem' }}>Six modules, un seul point de passage vers les modèles, activable par la DSI en phase 2.</p>
        </div>
      </div>
      <BandeauIA etat={etat}>
        Les six modules sont développés côté interface et côté serveur (routes, services, journalisation, quotas), mais l'interrupteur
        IA_ACTIVEE est coupé : aucune clé API, aucun abonnement, aucun appel à un modèle externe.
      </BandeauIA>
      <TableauModulesIA />
    </div>
  )
}

const apercuQuestion = (placeholder) => (
  <div style={{ display: 'grid', gap: 8 }}>
    <label style={etiquette} htmlFor="apercu-question">Votre question</label>
    <textarea id="apercu-question" rows={3} placeholder={placeholder} style={{ ...champ, resize: 'vertical' }} />
    <div><Bouton><Send size={15} /> Envoyer</Bouton></div>
  </div>
)

export function AIKnowledgeBank() {
  return (
    <PageModuleIA titre="AI Knowledge Bank" sousTitre="Analyse et capitalisation des connaissances" icone={Library}
      prevu={[
        'Réponses aux questions à partir des seuls documents autorisés, avec citation des sources',
        'Recherche sémantique (embeddings) en plus de la recherche par mots-clés',
        'Résumé et classement automatique des documents déposés',
        'Repérage des doublons et des documents à mettre à jour',
      ]}
      disponible={[
        ['Knowledge Bank : dépôt, validation, versions et droits', '/admin/knowledge-bank'],
        ['Recherche par mots-clés dans les documents publiés', '/admin/knowledge-bank'],
        ['Capitalisation : contributions des formateurs soumises à validation', '/admin/knowledge-bank'],
      ]}
      apercu={apercuQuestion('Ex. : quelle est la procédure de déclaration de soupçon ?')} />
  )
}

export function AIEvaluation() {
  return (
    <PageModuleIA titre="AI Évaluation" sousTitre="Tests, QCM et compétences" icone={ClipboardCheck}
      prevu={[
        "Proposition de QCM et d'exercices à partir d'un support validé",
        'Analyse des réponses ouvertes avec grille de correction',
        "Identification des besoins de formation à partir des écarts de compétences",
      ]}
      disponible={[
        ['Évaluations créées et corrigées par les formateurs', null],
        ['Compétences avant et après formation', null],
        ['Résultats par collaborateur, groupe et formation', null],
      ]} />
  )
}

export function AIAnalyse() {
  return (
    <PageModuleIA titre="AI Analyse & Reporting" sousTitre="Analyse des résultats et rapports" icone={BarChart3}
      prevu={[
        'Commentaire rédigé des indicateurs (tendances, points d’attention)',
        'Rapports de synthèse par formation, direction ou période',
        'Détection des groupes en difficulté et recommandations',
      ]}
      disponible={[
        ['Tableau de bord : indicateurs calculés sur les données réelles', '/admin/dashboard'],
        ['Exports des indicateurs', '/admin/analytics'],
      ]} />
  )
}

export function AssistantIA({ role }) {
  const formateur = role === 'formateur'
  return (
    <PageModuleIA titre={formateur ? 'Assistant IA du formateur' : 'Assistant IA'} sousTitre="Questions et explications" icone={MessageCircle}
      prevu={formateur ? [
        'Préparer une séance à partir des supports validés',
        'Proposer des exercices et des questions de contrôle',
        'Synthétiser les observations d’un groupe',
      ] : [
        'Répondre à vos questions sur vos formations et les documents autorisés',
        'Expliquer une notion avec les sources citées',
        'Vous aider à réviser avant une évaluation',
      ]}
      disponible={[
        ['Recherche dans les documents autorisés (Knowledge Bank)', `/${role}/knowledge-bank`],
      ]}
      apercu={apercuQuestion(formateur ? 'Ex. : propose trois exercices sur la conformité KYC' : 'Ex. : explique-moi la différence entre KYC et KYB')} />
  )
}

export function AssistantApprentissage() {
  return (
    <PageModuleIA titre="Assistant d'apprentissage personnel" sousTitre="AI Learning : parcours personnalisé" icone={IconeParcours}
      prevu={[
        'Recommandations de formations selon vos compétences et vos objectifs',
        'Plan de révision personnalisé après une évaluation',
        'Rappels adaptés à votre progression',
      ]}
      disponible={[
        ['Votre parcours : formations à faire, en cours et terminées', '/collaborateur/parcours'],
        ['Vos évaluations et compétences', '/collaborateur/competences'],
      ]} />
  )
}
