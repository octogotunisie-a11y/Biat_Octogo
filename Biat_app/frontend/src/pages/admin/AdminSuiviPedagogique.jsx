// Admin › Évaluations & compétences : suivi pédagogique de toutes les formations,
// référentiel de compétences et rapports par formation, groupe ou collaborateur.
import React, { useCallback, useEffect, useState } from 'react'
import { ClipboardCheck, Target, BarChart3, Plus, Pencil, Trash2, Download, ArrowLeft } from 'lucide-react'
import { get, post, put, del } from '../../services/apiClient.js'
import { C, champ, etiquette, Bouton, Alerte, Modale, Confirmation, Carte, Chargement } from '../../components/ui/kit.jsx'
import { Tableau, StatutFormation, fmt, dateFr, telechargerFichier } from '../../components/pedagogie/Indicateurs.jsx'
import SuiviFormation from '../../components/pedagogie/SuiviFormation.jsx'

const ONGLETS = [['suivi', 'Suivi des formations', ClipboardCheck], ['competences', 'Référentiel de compétences', Target], ['rapports', 'Rapports', BarChart3]]

export default function AdminSuiviPedagogique() {
  const [onglet, setOnglet] = useState('suivi')
  return (
    <div style={{ display: 'grid', gap: 16 }}>
      <div>
        <h1 style={{ margin: 0, fontSize: '1.5rem', fontWeight: 800, color: C.navy }}>Évaluations & compétences</h1>
        <p style={{ margin: '4px 0 0', color: C.muted, fontSize: '0.88rem' }}>Présences, évaluations, compétences avant / après et résultats, calculés à partir des saisies des formateurs.</p>
      </div>
      <div role="tablist" style={{ display: 'flex', gap: 4, flexWrap: 'wrap', borderBottom: `1px solid ${C.border}` }}>
        {ONGLETS.map(([k, l, I]) => (
          <button key={k} role="tab" aria-selected={onglet === k} onClick={() => setOnglet(k)} style={{
            display: 'flex', alignItems: 'center', gap: 6, padding: '10px 14px', background: 'none', border: 'none', cursor: 'pointer', fontFamily: 'inherit',
            fontWeight: 600, fontSize: '0.88rem', color: onglet === k ? C.orange : C.muted, borderBottom: `2px solid ${onglet === k ? C.orange : 'transparent'}`, marginBottom: -1,
          }}><I size={15} /> {l}</button>
        ))}
      </div>
      {onglet === 'suivi' && <ListeSuivi />}
      {onglet === 'competences' && <Referentiel />}
      {onglet === 'rapports' && <Rapports />}
    </div>
  )
}

// Liste des formations suivies (admin) ou des formations du formateur.
export function ListeSuivi({ titreVide = 'Aucune formation publiée.', ongletInitial, libelleOuvrir = 'Ouvrir le suivi' }) {
  const [liste, setListe] = useState(null)
  const [ouverte, setOuverte] = useState(null)
  const [erreur, setErreur] = useState('')
  useEffect(() => { get('/api/pedagogie/formations').then((r) => setListe(r.formations)).catch((e) => setErreur(e.message)) }, [ouverte])
  if (ouverte) return (
    <div style={{ display: 'grid', gap: 10 }}>
      <div><Bouton variante="lien" onClick={() => setOuverte(null)}><ArrowLeft size={15} /> Toutes les formations</Bouton></div>
      <SuiviFormation formationId={ouverte} ongletInitial={ongletInitial} />
    </div>
  )
  if (erreur) return <Alerte>{erreur}</Alerte>
  if (!liste) return <Chargement />
  return (
    <Carte>
      <Tableau lignes={liste} vide={titreVide} colonnes={[
        ['titre', 'Formation', (v, f) => <button onClick={() => setOuverte(f.id)} style={{ background: 'none', border: 'none', padding: 0, cursor: 'pointer', fontFamily: 'inherit', color: C.navy, fontWeight: 700, textAlign: 'left' }}>{v}</button>],
        ['statut', 'Statut', (v) => <StatutFormation s={v} />],
        ['participants', 'Participants'],
        ['prochaineSession', 'Prochaine session', (s) => (s ? `${dateFr(s.date)} · ${s.heureDebut}` : '—')],
        ['aSaisir', 'Présences à saisir', (n) => (n ? <strong style={{ color: '#B45309' }}>{n} session(s)</strong> : 'À jour')],
        ['id', '', (id) => <Bouton variante="secondaire" onClick={() => setOuverte(id)} style={{ padding: '6px 10px' }}>{libelleOuvrir}</Bouton>],
      ]} />
    </Carte>
  )
}

function Referentiel() {
  const [liste, setListe] = useState(null)
  const [edition, setEdition] = useState(null)
  const [suppr, setSuppr] = useState(null)
  const [erreur, setErreur] = useState('')
  const charger = useCallback(() => get('/api/pedagogie/referentiels').then((r) => setListe(r.competences)).catch((e) => setErreur(e.message)), [])
  useEffect(() => { charger() }, [charger])
  return (
    <Carte titre="Référentiel de compétences" action={<Bouton onClick={() => setEdition({})}><Plus size={14} /> Ajouter</Bouton>}>
      <Alerte>{erreur}</Alerte>
      {!liste ? <Chargement /> : (
        <Tableau lignes={liste} vide="Le référentiel est vide. Ajoutez les compétences visées par les formations (ex. : Vigilance KYC, Analyse du risque crédit)." colonnes={[
          ['code', 'Code', (v) => v || '—'], ['nom', 'Compétence', (v) => <strong style={{ color: C.navy }}>{v}</strong>], ['domaine', 'Domaine', (v) => v || '—'], ['description', 'Description', (v) => v || '—'],
          ['id', '', (_, c) => <div style={{ display: 'flex', gap: 2 }}>
            <Bouton variante="lien" aria-label={`Modifier ${c.nom}`} onClick={() => setEdition(c)}><Pencil size={14} /></Bouton>
            <Bouton variante="lien" aria-label={`Supprimer ${c.nom}`} onClick={() => setSuppr(c)}><Trash2 size={14} color={C.danger} /></Bouton>
          </div>],
        ]} />
      )}
      <Modale titre={edition && edition.id ? 'Modifier la compétence' : 'Nouvelle compétence'} ouverte={!!edition} onFermer={() => setEdition(null)}>
        {edition && <FormCompetence initial={edition} onFini={(ok) => { setEdition(null); if (ok) charger() }} />}
      </Modale>
      <Confirmation ouverte={!!suppr} titre="Supprimer la compétence" message={suppr ? `Supprimer « ${suppr.nom} » ?` : ''} danger libelle="Supprimer"
        onAnnuler={() => setSuppr(null)} onConfirmer={async () => { try { await del(`/api/pedagogie/competences/${suppr.id}`); charger() } catch (e) { setErreur(e.message) } setSuppr(null) }} />
    </Carte>
  )
}

function FormCompetence({ initial, onFini }) {
  const [f, setF] = useState({ nom: initial.nom || '', code: initial.code || '', domaine: initial.domaine || '', description: initial.description || '' })
  const [erreur, setErreur] = useState('')
  const [charge, setCharge] = useState(false)
  const envoyer = async (e) => {
    e.preventDefault(); setCharge(true); setErreur('')
    try { initial.id ? await put(`/api/pedagogie/competences/${initial.id}`, f) : await post('/api/pedagogie/competences', f); onFini(true) } catch (x) { setErreur(x.message) } finally { setCharge(false) }
  }
  const ch = (k, l, props = {}) => <div><label style={etiquette} htmlFor={`comp-${k}`}>{l}</label><input id={`comp-${k}`} value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} style={champ} {...props} /></div>
  return (
    <form onSubmit={envoyer} style={{ display: 'grid', gap: 10 }}>
      <Alerte>{erreur}</Alerte>
      <div style={{ display: 'grid', gridTemplateColumns: '120px 1fr', gap: 10 }}>{ch('code', 'Code')}{ch('nom', 'Compétence *')}</div>
      {ch('domaine', 'Domaine')}
      <div><label style={etiquette} htmlFor="comp-desc">Description</label><textarea id="comp-desc" rows={3} value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} style={{ ...champ, resize: 'vertical' }} /></div>
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
        <Bouton variante="secondaire" type="button" onClick={() => onFini(false)}>Annuler</Bouton>
        <Bouton type="submit" chargement={charge}>Enregistrer</Bouton>
      </div>
    </form>
  )
}

const DIMENSIONS = [['formation', 'Par formation'], ['groupe', 'Par groupe'], ['collaborateur', 'Par collaborateur']]
function Rapports() {
  const [dim, setDim] = useState('formation')
  const [lignes, setLignes] = useState(null)
  const [erreur, setErreur] = useState('')
  useEffect(() => { setLignes(null); get(`/api/pedagogie/rapports?dimension=${dim}`).then((r) => setLignes(r.lignes)).catch((e) => setErreur(e.message)) }, [dim])
  const prog = (v) => (v === null ? '—' : `${v > 0 ? '+' : ''}${fmt(v)} niv.`)
  const colonnes = [
    ['libelle', dim === 'collaborateur' ? 'Collaborateur' : dim === 'groupe' ? 'Groupe' : 'Formation', (v) => <strong style={{ color: C.navy }}>{v}</strong>],
    ...(dim === 'formation' ? [['statut', 'Statut', (v) => <StatutFormation s={v} />]] : []),
    ...(dim === 'groupe' ? [['formation', 'Formation']] : []),
    ...(dim === 'collaborateur' ? [['departement', 'Département', (v) => v || '—'], ['formations', 'Formations']] : []),
    ['participants', 'Participants'], ['tauxPresence', 'Présence', (v) => fmt(v, ' %')], ['moyenne', 'Moyenne', (v) => fmt(v, ' %')],
    ['nbResultats', 'Résultats'], ['progressionCompetences', 'Progression compétences', prog],
  ]
  return (
    <Carte titre="Rapports" action={<Bouton variante="secondaire" onClick={() => telechargerFichier(`/api/pedagogie/rapports/export.csv?dimension=${dim}`, `rapport-${dim}.csv`).catch((e) => setErreur(e.message))}><Download size={14} /> Exporter (CSV)</Bouton>}>
      <div role="radiogroup" aria-label="Dimension" style={{ display: 'flex', gap: 6, marginBottom: 12, flexWrap: 'wrap' }}>
        {DIMENSIONS.map(([k, l]) => (
          <button key={k} type="button" role="radio" aria-checked={dim === k} onClick={() => setDim(k)} style={{
            padding: '7px 12px', borderRadius: 999, cursor: 'pointer', fontFamily: 'inherit', fontSize: '0.82rem', fontWeight: 600,
            border: `1.5px solid ${dim === k ? C.navy : C.border}`, background: dim === k ? C.navy : C.white, color: dim === k ? C.white : C.text,
          }}>{l}</button>
        ))}
      </div>
      <Alerte>{erreur}</Alerte>
      {!lignes ? <Chargement /> : <Tableau cle="cle" lignes={lignes} colonnes={colonnes} vide="Aucune donnée pour cette vue." />}
      <p style={{ margin: '8px 0 0', fontSize: '0.76rem', color: C.muted }}>Présence : présents ou en retard / présences saisies. Moyenne : résultats ramenés en pourcentage du barème. Progression : niveau après – niveau avant (1 à 4).</p>
    </Carte>
  )
}
