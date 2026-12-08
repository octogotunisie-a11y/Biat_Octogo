// Composants partagés de la Knowledge Bank (admin, formateur, collaborateur).
// API : /api/kb (voir backend/Routes/kbRoutes.js).
import React, { useCallback, useEffect, useRef, useState } from 'react'
import { Search, Sparkles, Download, FileText, Upload, Info } from 'lucide-react'
import { get, post, api, API_BASE } from '../../services/apiClient.js'
import { C, champ, etiquette, Bouton, Alerte, Modale, Pastille, Carte, Chargement } from '../ui/kit.jsx'
import { BandeauIA } from '../ia/EtatIA.jsx'
import SelecteurDocuments from '../documents/SelecteurDocuments.jsx'

export const STATUTS_DOC = {
  en_attente: { libelle: 'En attente de validation', couleur: '#B45309', fond: '#FEF3C7' },
  publie: { libelle: 'Publié', couleur: C.success, fond: '#F0FDF4' },
  rejete: { libelle: 'Rejeté', couleur: C.danger, fond: '#FEF2F2' },
  archive: { libelle: 'Archivé', couleur: C.muted, fond: '#EEF1F5' },
}
const ETATS_EMBEDDINGS = {
  absent: 'Non calculés',
  en_cours: 'Calcul en cours',
  ok: 'Calculés',
  erreur: 'Erreur',
}
export const tailleLisible = (o) => (o > 1024 * 1024 ? `${(o / 1024 / 1024).toFixed(1)} Mo` : `${Math.max(1, Math.round(o / 1024))} Ko`)
export const dateCourte = (d) => (d ? new Date(d).toLocaleDateString('fr-FR', { dateStyle: 'medium' }) : '—')

export function StatutDoc({ statut }) {
  const s = STATUTS_DOC[statut] || { libelle: statut, couleur: C.muted, fond: '#EEF1F5' }
  return <Pastille couleur={s.couleur} fond={s.fond}>{s.libelle}</Pastille>
}

// Téléchargement authentifié (le jeton ne passe jamais dans l'URL).
export async function telecharger(doc) {
  const token = localStorage.getItem('token')
  const r = await fetch(`${API_BASE}/api/kb/documents/${doc.id}/fichier`, { headers: token ? { Authorization: `Bearer ${token}` } : {} })
  if (!r.ok) throw new Error('Téléchargement impossible')
  const url = URL.createObjectURL(await r.blob())
  const a = document.createElement('a')
  a.href = url; a.download = doc.fichier ? doc.fichier.nom : doc.titre
  document.body.appendChild(a); a.click(); a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 10000)
}

export function useEtatKB() {
  const [etat, setEtat] = useState(null)
  const recharger = useCallback(() => get('/api/kb/etat').then(setEtat).catch(() => setEtat(null)), [])
  useEffect(() => { recharger() }, [recharger])
  return [etat, recharger]
}

// Recherche dans les documents autorisés et question à l'assistant, avec sources.
export function RechercheKB({ etat }) {
  const [q, setQ] = useState('')
  const [mode, setMode] = useState('recherche')
  const [res, setRes] = useState(null)
  const iaOff = !etat || etat.iaActivee === false
  const [erreur, setErreur] = useState('')
  const [chargement, setChargement] = useState(false)

  const lancer = async (e) => {
    e.preventDefault()
    setErreur(''); setRes(null); setChargement(true)
    try {
      if (mode === 'question') setRes({ type: 'question', ...(await post('/api/kb/question', { question: q })) })
      else setRes({ type: 'recherche', ...(await get(`/api/kb/recherche?q=${encodeURIComponent(q)}`)) })
    } catch (err) { setErreur(err.message) } finally { setChargement(false) }
  }

  const libelleMode = res && (res.mode === 'hybride' ? 'Recherche sémantique et mots-clés' : 'Recherche par mots-clés')
  return (
    <Carte>
      <form onSubmit={lancer} style={{ display: 'grid', gap: 10 }}>
        <div role="radiogroup" aria-label="Type de recherche" style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          {[['recherche', 'Rechercher des passages', Search], ['question', 'Poser une question (IA)', Sparkles]].map(([k, l, Icone]) => (
            <button key={k} type="button" role="radio" aria-checked={mode === k} onClick={() => { setMode(k); setRes(null) }} style={{
              display: 'inline-flex', alignItems: 'center', gap: 6, padding: '7px 12px', borderRadius: 999, cursor: 'pointer', fontFamily: 'inherit', fontSize: '0.82rem', fontWeight: 600,
              border: `1.5px solid ${mode === k ? C.navy : C.border}`, background: mode === k ? C.navy : C.white, color: mode === k ? C.white : C.text,
            }}><Icone size={14} /> {l}</button>
          ))}
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <input aria-label={mode === 'question' ? 'Votre question' : 'Mots recherchés'} value={q} onChange={(e) => setQ(e.target.value)}
            placeholder={mode === 'question' ? 'Ex. : quelle est la procédure de déclaration de soupçon ?' : 'Ex. : déclaration de soupçon'}
            style={{ ...champ, flex: '1 1 320px' }} />
          <Bouton type="submit" chargement={chargement} disabled={(mode === 'question' && iaOff) || q.trim().length < (mode === 'question' ? 5 : 2)}>
            {mode === 'question' ? <><Sparkles size={15} /> Demander</> : <><Search size={15} /> Rechercher</>}
          </Bouton>
        </div>
        {mode === 'question' && iaOff && (
          <BandeauIA etat={etat}>L'assistant qui répond aux questions à partir des documents sera connecté en phase 2. La recherche de passages fonctionne dès maintenant.</BandeauIA>
        )}
        {etat && !iaOff && mode === 'question' && !etat.assistantDisponible && (
          <p style={{ margin: 0, fontSize: '0.8rem', color: C.muted, display: 'flex', gap: 6, alignItems: 'center' }}>
            <Info size={14} /> Aucun modèle IA n'est configuré : la recherche de passages reste disponible.
          </p>
        )}
      </form>
      <div style={{ marginTop: 12 }}><Alerte>{erreur}</Alerte></div>

      {res && res.type === 'question' && (
        <div style={{ display: 'grid', gap: 12 }}>
          {res.reponse ? (
            <div style={{ background: C.gray50, border: `1px solid ${C.border}`, borderRadius: 10, padding: 14 }}>
              <div style={{ fontSize: '0.75rem', color: C.muted, marginBottom: 6 }}>Réponse générée par l'IA ({res.modele}) à partir des sources ci-dessous. Vérifiez-la dans les documents cités.</div>
              <div style={{ whiteSpace: 'pre-wrap', lineHeight: 1.6, color: C.text }}>{res.reponse}</div>
              {res.tronque && <div style={{ fontSize: '0.78rem', color: '#B45309', marginTop: 6 }}>Réponse tronquée (limite de longueur atteinte).</div>}
            </div>
          ) : <Alerte type="info">{res.message}</Alerte>}
          {res.sources.length > 0 && <Sources titre="Sources" sources={res.sources} />}
        </div>
      )}
      {res && res.type === 'recherche' && (
        res.resultats.length ? <Sources titre={`${res.resultats.length} passage(s) · ${libelleMode}`} sources={res.resultats} />
          : <p style={{ color: C.muted }}>Aucun passage ne correspond dans les documents auxquels vous avez accès.</p>
      )}
    </Carte>
  )
}

function Sources({ titre, sources }) {
  const [erreur, setErreur] = useState('')
  return (
    <div>
      <h3 style={{ fontSize: '0.9rem', color: C.navy, margin: '0 0 8px' }}>{titre}</h3>
      <Alerte>{erreur}</Alerte>
      <ol style={{ listStyle: 'none', padding: 0, margin: 0, display: 'grid', gap: 8 }}>
        {sources.map((s, i) => (
          <li key={`${s.documentId}-${i}`} style={{ border: `1px solid ${C.border}`, borderRadius: 10, padding: 12 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
              <strong style={{ color: C.navy, fontSize: '0.88rem' }}>{s.numero ? `[${s.numero}] ` : ''}{s.titre}{s.reference ? ` — ${s.reference}` : ''}{s.version > 1 ? ` (v${s.version})` : ''}</strong>
              <Bouton variante="lien" onClick={() => telecharger({ id: s.documentId, titre: s.titre }).catch((e) => setErreur(e.message))}><Download size={14} /> Document</Bouton>
            </div>
            <p style={{ margin: '6px 0 0', fontSize: '0.84rem', color: C.text, lineHeight: 1.55, whiteSpace: 'pre-wrap' }}>{s.texte.length > 600 ? `${s.texte.slice(0, 600)}…` : s.texte}</p>
          </li>
        ))}
      </ol>
    </div>
  )
}

// Formulaire de dépôt (nouveau document ou nouvelle version).
export const VISIBILITES_KB = {
  personnel: ['Personnel', '#475569', '#E2E8F0'],
  partage: ['Partagé', '#1D4ED8', '#DBEAFE'],
  global: ['Global', '#15803D', '#DCFCE7'],
}
export const Visibilite = ({ v }) => { const [l, c, f] = VISIBILITES_KB[v || 'global']; return <Pastille couleur={c} fond={f}>{l}</Pastille> }

export function DepotKB({ ouverte, onFermer, onDepose, etat, versionDe = null, role }) {
  const VIDE = { titre: '', description: '', categorie: '', domaine: '', tags: '', lecteurs: ['collaborateur', 'formateur'], visibilite: role === 'admin' ? 'global' : 'partage', formationIds: [], groupeIds: [] }
  const [champs, setChamps] = useState(VIDE)
  const [fichier, setFichier] = useState(null)
  const [source, setSource] = useState(null) // document existant de « Mes documents »
  const [selecteur, setSelecteur] = useState(false)
  const [perimetre, setPerimetre] = useState({ formations: [], groupes: [] })
  useEffect(() => { if (ouverte) get('/api/fichiers/meta').then((m) => setPerimetre({ formations: m.formations || [], groupes: m.groupes || [] })).catch(() => {}) }, [ouverte])
  const [erreur, setErreur] = useState('')
  const [chargement, setChargement] = useState(false)
  const entree = useRef(null)

  useEffect(() => {
    if (ouverte) { setChamps(VIDE); setFichier(null); setSource(null); setErreur('') }
  }, [ouverte]) // eslint-disable-line react-hooks/exhaustive-deps

  const formats = etat ? etat.formats.map((f) => `.${f}`).join(',') : ''
  const envoyer = async (e) => {
    e.preventDefault()
    setErreur('')
    if (!fichier && !source) return setErreur('Choisissez un fichier ou un document existant.')
    if (champs.visibilite === 'partage' && !champs.formationIds.length && !champs.groupeIds.length) return setErreur('Choisissez au moins une formation ou un groupe.')
    if (source && !versionDe) {
      setChargement(true)
      try {
        const r = await post('/api/kb/documents/depuis-fichier', {
          fichierId: source.id, titre: champs.titre || undefined, description: champs.description, categorie: champs.categorie, domaine: champs.domaine,
          tags: champs.tags.split(',').map((t) => t.trim()).filter(Boolean), rolesAutorises: champs.lecteurs,
          visibilite: champs.visibilite, formationIds: champs.formationIds, groupeIds: champs.groupeIds,
        })
        onDepose(r.document)
      } catch (err) { setErreur(err.message) } finally { setChargement(false) }
      return
    }
    if (etat && fichier.size > etat.tailleMaxMo * 1024 * 1024) return setErreur(`Fichier trop volumineux (maximum ${etat.tailleMaxMo} Mo).`)
    setChargement(true)
    try {
      const fd = new FormData()
      fd.append('fichier', fichier)
      if (!versionDe) {
        fd.append('titre', champs.titre)
        fd.append('description', champs.description)
        fd.append('categorie', champs.categorie)
        fd.append('tags', JSON.stringify(champs.tags.split(',').map((t) => t.trim()).filter(Boolean)))
        fd.append('rolesAutorises', JSON.stringify(champs.lecteurs))
        fd.append('domaine', champs.domaine)
        fd.append('visibilite', champs.visibilite)
        fd.append('formationIds', JSON.stringify(champs.formationIds))
        fd.append('groupeIds', JSON.stringify(champs.groupeIds))
      }
      const r = await api(versionDe ? `/api/kb/documents/${versionDe.id}/versions` : '/api/kb/documents', { method: 'POST', body: fd, isForm: true })
      onDepose(r.document)
    } catch (err) { setErreur(err.message) } finally { setChargement(false) }
  }
  const maj = (k) => (e) => setChamps((x) => ({ ...x, [k]: e.target.value }))
  const basculer = (r) => setChamps((x) => ({ ...x, lecteurs: x.lecteurs.includes(r) ? x.lecteurs.filter((y) => y !== r) : [...x.lecteurs, r] }))

  return (
    <Modale titre={versionDe ? `Nouvelle version — ${versionDe.titre}` : role === 'admin' ? 'Déposer un document' : 'Proposer un document'} ouverte={ouverte} onFermer={onFermer} largeur={600}>
      <form onSubmit={envoyer} style={{ display: 'grid', gap: 12 }}>
        <Alerte>{erreur}</Alerte>
        <div>
          <label style={etiquette} htmlFor="kb-fichier">Fichier * {etat ? `(${etat.formats.join(', ').toUpperCase()} — ${etat.tailleMaxMo} Mo maximum)` : ''}</label>
          <input ref={entree} id="kb-fichier" type="file" accept={formats} onChange={(e) => { setFichier(e.target.files[0] || null); setSource(null) }} style={champ} disabled={!!source} />
          {fichier && <p style={{ margin: '4px 0 0', fontSize: '0.78rem', color: C.muted }}>{fichier.name} · {tailleLisible(fichier.size)}</p>}
          {!versionDe && <div style={{ marginTop: 6, fontSize: '0.82rem' }}>
            {source ? <span>Document existant : <strong>{source.nom}</strong> <Bouton variante="lien" type="button" onClick={() => setSource(null)}>Retirer</Bouton></span>
              : <Bouton variante="lien" type="button" onClick={() => setSelecteur(true)}>… ou réutiliser un document de « Mes documents »</Bouton>}
          </div>}
        </div>
        <SelecteurDocuments ouvert={selecteur} multiple={false} titre="Réutiliser un document existant" filtreExtensions={etat ? etat.formats : null}
          onFermer={() => setSelecteur(false)} onValider={(ids, docs) => { setSource(docs[0] || null); setFichier(null); if (entree.current) entree.current.value = ''; setSelecteur(false); if (docs[0] && !champs.titre) setChamps((x) => ({ ...x, titre: docs[0].nom.replace(/\.[^.]+$/, '') })) }} />
        {!versionDe && (
          <>
            <div><label style={etiquette} htmlFor="kb-titre">Titre *</label><input id="kb-titre" value={champs.titre} onChange={maj('titre')} style={champ} required /></div>
            <div><label style={etiquette} htmlFor="kb-description">Description</label><textarea id="kb-description" rows={2} value={champs.description} onChange={maj('description')} style={champ} /></div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
              <div><label style={etiquette} htmlFor="kb-categorie">Catégorie</label><input id="kb-categorie" list="kb-categories" value={champs.categorie} onChange={maj('categorie')} style={champ} placeholder="Conformité, Crédit…" />
                <datalist id="kb-categories">{(etat ? etat.categories : []).map((c) => <option key={c} value={c} />)}</datalist></div>
              <div><label style={etiquette} htmlFor="kb-tags">Mots-clés (séparés par des virgules)</label><input id="kb-tags" value={champs.tags} onChange={maj('tags')} style={champ} /></div>
            </div>
            <div><label style={etiquette} htmlFor="kb-domaine">Domaine</label><input id="kb-domaine" value={champs.domaine} onChange={maj('domaine')} style={champ} placeholder="Conformité, Crédit, Réglementation…" /></div>
            <fieldset style={{ border: `1px solid ${C.border}`, borderRadius: 8, padding: '8px 12px' }}>
              <legend style={{ ...etiquette, padding: '0 4px' }}>Visibilité</legend>
              {[['personnel', 'Personnel (moi seul)'], ['partage', 'Partagé avec une formation ou un groupe'], ['global', role === 'admin' ? 'Global' : 'Global (validation de l\'administrateur)']].map(([v, l]) => (
                <label key={v} style={{ display: 'block', fontSize: '0.86rem', marginBottom: 4 }}><input type="radio" name="kb-visibilite" checked={champs.visibilite === v} onChange={() => setChamps((x) => ({ ...x, visibilite: v }))} /> {l}</label>
              ))}
              {champs.visibilite === 'partage' && (
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginTop: 6 }}>
                  <div><span style={etiquette}>Formations</span>{!perimetre.formations.length ? <span style={{ fontSize: '0.8rem', color: C.muted }}>Aucune.</span> : perimetre.formations.map((f) => (
                    <label key={f.id} style={{ display: 'block', fontSize: '0.82rem' }}><input type="checkbox" checked={champs.formationIds.includes(f.id)} onChange={() => setChamps((x) => ({ ...x, formationIds: x.formationIds.includes(f.id) ? x.formationIds.filter((y) => y !== f.id) : [...x.formationIds, f.id] }))} /> {f.titre}</label>))}</div>
                  <div><span style={etiquette}>Groupes</span>{!perimetre.groupes.length ? <span style={{ fontSize: '0.8rem', color: C.muted }}>Aucun.</span> : perimetre.groupes.map((g) => (
                    <label key={g.id} style={{ display: 'block', fontSize: '0.82rem' }}><input type="checkbox" checked={champs.groupeIds.includes(g.id)} onChange={() => setChamps((x) => ({ ...x, groupeIds: x.groupeIds.includes(g.id) ? x.groupeIds.filter((y) => y !== g.id) : [...x.groupeIds, g.id] }))} /> {g.nom}</label>))}</div>
                </div>
              )}
            </fieldset>
            {champs.visibilite === 'global' && <fieldset style={{ border: `1px solid ${C.border}`, borderRadius: 8, padding: '8px 12px' }}>
              <legend style={{ ...etiquette, padding: '0 4px' }}>Accessible aux</legend>
              {[['collaborateur', 'Collaborateurs'], ['formateur', 'Formateurs']].map(([r, l]) => (
                <label key={r} style={{ marginRight: 16, fontSize: '0.86rem' }}><input type="checkbox" checked={champs.lecteurs.includes(r)} onChange={() => basculer(r)} /> {l}</label>
              ))}
              <span style={{ fontSize: '0.78rem', color: C.muted }}>Les administrateurs ont toujours accès.</span>
            </fieldset>}
          </>
        )}
        {role !== 'admin' && champs.visibilite === 'global' && <p style={{ margin: 0, fontSize: '0.8rem', color: C.muted }}>En accès global, votre document sera visible après validation par un administrateur.</p>}
        <p style={{ margin: 0, fontSize: '0.78rem', color: C.muted }}>N'utilisez que des documents autorisés à la diffusion interne. Aucune donnée client ne doit figurer dans la Knowledge Bank.</p>
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
          <Bouton variante="secondaire" type="button" onClick={onFermer}>Annuler</Bouton>
          <Bouton type="submit" chargement={chargement}><Upload size={15} /> {versionDe ? 'Déposer la version' : role === 'admin' ? 'Déposer et publier' : 'Proposer'}</Bouton>
        </div>
      </form>
    </Modale>
  )
}

// Liste des documents.
export function ListeDocumentsKB({ documents, onOuvrir, colonnesAdmin }) {
  const [erreur, setErreur] = useState('')
  if (!documents.length) {
    return <Carte style={{ textAlign: 'center', padding: 36 }}><FileText size={40} color={C.border} /><p style={{ color: C.muted }}>Aucun document.</p></Carte>
  }
  return (
    <div style={{ background: C.white, border: `1px solid ${C.border}`, borderRadius: 12, overflowX: 'auto' }}>
      <Alerte>{erreur}</Alerte>
      <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.86rem', minWidth: 700 }}>
        <thead>
          <tr style={{ background: C.gray50 }}>
            {['Document', 'Catégorie', 'Visibilité', 'Format', colonnesAdmin ? 'Déposé par' : 'Mis à jour', 'Statut', ''].map((h, i) => (
              <th key={i} style={{ padding: '10px 14px', textAlign: 'left', fontSize: '0.7rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em', color: C.muted, borderBottom: `1px solid ${C.border}` }}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {documents.map((d) => (
            <tr key={d.id} style={{ borderBottom: `1px solid ${C.gray50}` }}>
              <td style={{ padding: '10px 14px' }}>
                {onOuvrir ? (
                  <button onClick={() => onOuvrir(d)} style={{ background: 'none', border: 'none', padding: 0, cursor: 'pointer', fontFamily: 'inherit', textAlign: 'left' }}>
                    <strong style={{ color: C.navy }}>{d.titre}</strong>
                  </button>
                ) : <strong style={{ color: C.navy }}>{d.titre}</strong>}
                {d.version > 1 && <span style={{ color: C.muted, fontSize: '0.78rem' }}> · v{d.version}</span>}
                {d.description && <div style={{ color: C.muted, fontSize: '0.78rem' }}>{d.description.slice(0, 110)}</div>}
              </td>
              <td style={{ padding: '10px 14px' }}>{d.categorie || '—'}{d.domaine ? <div style={{ fontSize: '0.74rem', color: C.muted }}>{d.domaine}</div> : null}</td>
              <td style={{ padding: '10px 14px' }}><Visibilite v={d.visibilite} /></td>
              <td style={{ padding: '10px 14px', whiteSpace: 'nowrap' }}>{d.fichier.format.toUpperCase()} · {tailleLisible(d.fichier.taille)}</td>
              <td style={{ padding: '10px 14px', whiteSpace: 'nowrap' }}>{colonnesAdmin ? `${d.depose.nom || '—'} (${d.depose.role})` : dateCourte(d.updatedAt)}</td>
              <td style={{ padding: '10px 14px' }}><StatutDoc statut={d.statut} /></td>
              <td style={{ padding: '10px 14px', textAlign: 'right' }}>
                <Bouton variante="lien" aria-label={`Télécharger ${d.titre}`} onClick={() => telecharger(d).catch((e) => setErreur(e.message))}><Download size={15} /></Bouton>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export { ETATS_EMBEDDINGS, Chargement }
