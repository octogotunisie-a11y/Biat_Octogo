// Administration — Génération IA : programmes et contenus pédagogiques générés à
// partir de sources, versionnés, corrigés et validés par un humain.
// API : /api/generation-ia (voir backend/Routes/generationIARoutes.js).
import React, { useCallback, useEffect, useState } from 'react'
import { Wand2, Plus, RefreshCw, Pencil, Send, CheckCircle2, XCircle, FileDown, Trash2, BookOpen, AlertTriangle, Bot, User } from 'lucide-react'
import { get, post, del, api, API_BASE } from '../../services/apiClient.js'
import { C, champ, etiquette, Bouton, Alerte, Modale, Confirmation, Pastille, Carte, Chargement } from '../../components/ui/kit.jsx'
import { BandeauIA } from '../../components/ia/EtatIA.jsx'

const STATUTS = {
  brouillon: { libelle: 'Brouillon', couleur: C.muted, fond: '#EEF1F5' },
  en_revision: { libelle: 'En revue', couleur: '#B45309', fond: '#FEF3C7' },
  valide: { libelle: 'Validé', couleur: C.success, fond: '#F0FDF4' },
  rejete: { libelle: 'Rejeté', couleur: C.danger, fond: '#FEF2F2' },
}
const MODALITES = { presentiel: 'Présentiel', distanciel: 'Distanciel', hybride: 'Hybride' }
const dateHeure = (d) => (d ? new Date(d).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' }) : '—')
const lignes = (t) => String(t || '').split('\n').map((x) => x.trim()).filter(Boolean)
const Statut = ({ s }) => { const v = STATUTS[s] || STATUTS.brouillon; return <Pastille couleur={v.couleur} fond={v.fond}>{v.libelle}</Pastille> }

// ── Nouvelle demande ─────────────────────────────────────────────────────────
function NouvelleGeneration({ type, options, onFermer, onCree }) {
  const [f, setF] = useState({ theme: '', publicCible: '', niveau: 'intermediaire', dureeHeures: '', modalite: 'presentiel', objectifsMetier: '', contraintes: '', typeContenu: 'support', nbQuestions: 10, consignes: '' })
  const [kbIds, setKbIds] = useState([])
  const [fichiers, setFichiers] = useState([])
  const [erreur, setErreur] = useState('')
  const [chargement, setChargement] = useState(false)
  const maj = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }))
  const programme = type === 'programme'
  const iaPrete = programme ? options.iaProgramme : options.iaContenu

  const lancer = async (e) => {
    e.preventDefault()
    setErreur(''); setChargement(true)
    const fd = new FormData()
    fd.append('type', type)
    for (const [k, v] of Object.entries(f)) fd.append(k, v)
    fd.append('kbIds', JSON.stringify(kbIds))
    for (const fi of fichiers) fd.append('fichiers', fi)
    try {
      const r = await api('/api/generation-ia', { method: 'POST', body: fd, isForm: true })
      onCree(r.generation.id)
    } catch (err) {
      setErreur(err.message)
      if (err.payload && err.payload.generationId) onCree(err.payload.generationId, err.message)
    } finally { setChargement(false) }
  }

  const g2 = { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 12 }
  return (
    <form onSubmit={lancer} style={{ display: 'grid', gap: 12 }}>
      {!options.iaActivee && <BandeauIA etat={options}>Le bouton « Générer » sera actif en phase 2.</BandeauIA>}
      {options.iaActivee && !iaPrete && <Alerte>Aucun modèle IA n'est configuré pour cette fonctionnalité. Un administrateur doit le faire dans Paramètres IA › Fonctionnalités.</Alerte>}
      <Alerte>{erreur}</Alerte>
      <div><label style={etiquette} htmlFor="g-theme">{programme ? 'Thème de la formation *' : 'Sujet *'}</label><input id="g-theme" value={f.theme} onChange={maj('theme')} style={champ} required /></div>
      {!programme && (
        <div style={g2}>
          <div><label style={etiquette} htmlFor="g-type">Type de contenu</label>
            <select id="g-type" value={f.typeContenu} onChange={maj('typeContenu')} style={champ}>{Object.entries(options.typesContenu).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></div>
          {f.typeContenu === 'quiz' && <div><label style={etiquette} htmlFor="g-nbq">Nombre de questions</label><input id="g-nbq" type="number" min={3} max={40} value={f.nbQuestions} onChange={maj('nbQuestions')} style={champ} /></div>}
        </div>
      )}
      <div style={g2}>
        <div><label style={etiquette} htmlFor="g-public">Public cible</label><input id="g-public" value={f.publicCible} onChange={maj('publicCible')} style={champ} placeholder="Chargés de clientèle, managers…" /></div>
        <div><label style={etiquette} htmlFor="g-niveau">Niveau</label>
          <select id="g-niveau" value={f.niveau} onChange={maj('niveau')} style={champ}><option value="debutant">Débutant</option><option value="intermediaire">Intermédiaire</option><option value="avance">Avancé</option></select></div>
        {programme && <>
          <div><label style={etiquette} htmlFor="g-duree">Durée visée (heures)</label><input id="g-duree" type="number" min={1} value={f.dureeHeures} onChange={maj('dureeHeures')} style={champ} /></div>
          <div><label style={etiquette} htmlFor="g-modalite">Modalité</label>
            <select id="g-modalite" value={f.modalite} onChange={maj('modalite')} style={champ}>{Object.entries(MODALITES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></div>
        </>}
      </div>
      {programme
        ? <>
          <div><label style={etiquette} htmlFor="g-obj">Objectifs métier attendus</label><textarea id="g-obj" rows={2} value={f.objectifsMetier} onChange={maj('objectifsMetier')} style={champ} /></div>
          <div><label style={etiquette} htmlFor="g-contraintes">Contraintes</label><input id="g-contraintes" value={f.contraintes} onChange={maj('contraintes')} style={champ} placeholder="Ex. : deux demi-journées, en agence" /></div>
        </>
        : <div><label style={etiquette} htmlFor="g-consignes">Consignes complémentaires</label><textarea id="g-consignes" rows={2} value={f.consignes} onChange={maj('consignes')} style={champ} /></div>}

      <fieldset style={{ border: `1px solid ${C.border}`, borderRadius: 8, padding: 12 }}>
        <legend style={{ ...etiquette, padding: '0 4px' }}>Sources</legend>
        <p style={{ margin: '0 0 8px', fontSize: '0.8rem', color: C.muted }}>L'IA s'appuie sur ces sources et les cite. Sans source, elle s'appuie sur ses connaissances générales et le signale dans les points à vérifier.</p>
        {options.documentsKB.length > 0 ? (
          <div style={{ maxHeight: 150, overflowY: 'auto', border: `1px solid ${C.border}`, borderRadius: 8, marginBottom: 10 }}>
            {options.documentsKB.map((d) => (
              <label key={d.id} style={{ display: 'flex', gap: 8, padding: '6px 10px', fontSize: '0.85rem', borderBottom: `1px solid ${C.gray50}` }}>
                <input type="checkbox" checked={kbIds.includes(d.id)} onChange={() => setKbIds((x) => (x.includes(d.id) ? x.filter((y) => y !== d.id) : [...x, d.id]))} />
                <span>{d.titre} <span style={{ color: C.muted }}>{d.categorie ? `· ${d.categorie}` : ''}</span></span>
              </label>
            ))}
          </div>
        ) : <p style={{ fontSize: '0.82rem', color: C.muted }}>Aucun document publié dans la Knowledge Bank.</p>}
        <label style={etiquette} htmlFor="g-fichiers">Fichiers à analyser (5 au maximum : {options.formats.join(', ').toUpperCase()})</label>
        <input id="g-fichiers" type="file" multiple accept={options.formats.map((x) => `.${x}`).join(',')} onChange={(e) => setFichiers([...e.target.files].slice(0, 5))} style={champ} />
        <p style={{ margin: '4px 0 0', fontSize: '0.76rem', color: C.muted }}>Seul le texte extrait est conservé, pas le fichier. N'utilisez aucune donnée client réelle.</p>
      </fieldset>
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, alignItems: 'center' }}>
        {chargement && <span style={{ fontSize: '0.82rem', color: C.muted }}>Génération en cours, cela peut prendre une minute…</span>}
        <Bouton variante="secondaire" type="button" onClick={onFermer}>Annuler</Bouton>
        <Bouton type="submit" chargement={chargement} disabled={!iaPrete || !f.theme.trim()}><Wand2 size={15} /> Générer</Bouton>
      </div>
    </form>
  )
}

// ── Affichage et édition d'un programme ──────────────────────────────────────
function VueProgramme({ p }) {
  return (
    <div style={{ display: 'grid', gap: 12, fontSize: '0.88rem', color: C.text }}>
      <div>
        <h3 style={{ margin: 0, color: C.navy }}>{p.titre}</h3>
        <p style={{ margin: '6px 0' }}>{p.objectifGeneral}</p>
        <div style={{ color: C.muted }}>{p.publicCible || '—'} · Prérequis : {p.prerequis || '—'} · {p.dureeHeures || '—'} h · {MODALITES[p.modalite] || p.modalite}</div>
      </div>
      <div><strong>Objectifs pédagogiques</strong><ul style={{ margin: '4px 0' }}>{p.objectifsPedagogiques.map((o, i) => <li key={i}>{o}</li>)}</ul></div>
      {p.modules.map((m, i) => (
        <div key={i} style={{ border: `1px solid ${C.border}`, borderRadius: 10, padding: 12 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
            <strong style={{ color: C.navy }}>Module {i + 1} — {m.titre}</strong>
            <span style={{ color: C.muted }}>{m.dureeHeures ? `${m.dureeHeures} h` : ''}{m.sources.length ? ` · sources ${m.sources.map((s) => `[${s}]`).join(' ')}` : ''}</span>
          </div>
          {m.objectifs.length > 0 && <div style={{ marginTop: 6 }}><em>Objectifs :</em> {m.objectifs.join(' ; ')}</div>}
          {m.contenus.length > 0 && <div><em>Contenus :</em> {m.contenus.join(' ; ')}</div>}
          {m.methodes.length > 0 && <div><em>Méthodes :</em> {m.methodes.join(', ')}</div>}
          {m.evaluation && <div><em>Évaluation :</em> {m.evaluation}</div>}
        </div>
      ))}
      <div><strong>Évaluation</strong> — avant : {p.evaluation.avant || '—'} · pendant : {p.evaluation.pendant || '—'} · après : {p.evaluation.apres || '—'}</div>
      {p.pointsAVerifier.length > 0 && (
        <div style={{ background: '#FFFBEB', border: '1px solid #FDE68A', borderRadius: 8, padding: 10, color: '#92400E' }}>
          <strong style={{ display: 'flex', gap: 6, alignItems: 'center' }}><AlertTriangle size={15} /> Points à vérifier</strong>
          <ul style={{ margin: '4px 0 0' }}>{p.pointsAVerifier.map((o, i) => <li key={i}>{o}</li>)}</ul>
        </div>
      )}
    </div>
  )
}

function EditeurProgramme({ initial, onEnregistrer, onAnnuler, chargement }) {
  const [p, setP] = useState(() => ({
    ...initial,
    objectifsTexte: initial.objectifsPedagogiques.join('\n'),
    pointsTexte: initial.pointsAVerifier.join('\n'),
    modules: initial.modules.map((m) => ({ ...m, objectifsTexte: m.objectifs.join('\n'), contenusTexte: m.contenus.join('\n'), methodesTexte: m.methodes.join(', ') })),
  }))
  const [commentaire, setCommentaire] = useState('')
  const maj = (k) => (e) => setP((x) => ({ ...x, [k]: e.target.value }))
  const majModule = (i, k, v) => setP((x) => ({ ...x, modules: x.modules.map((m, j) => (j === i ? { ...m, [k]: v } : m)) }))
  const enregistrer = () => onEnregistrer({
    titre: p.titre, objectifGeneral: p.objectifGeneral, objectifsPedagogiques: lignes(p.objectifsTexte), publicCible: p.publicCible, prerequis: p.prerequis,
    dureeHeures: Number(p.dureeHeures) || null, modalite: p.modalite, evaluation: p.evaluation, pointsAVerifier: lignes(p.pointsTexte),
    modules: p.modules.map((m) => ({ titre: m.titre, dureeHeures: Number(m.dureeHeures) || null, objectifs: lignes(m.objectifsTexte), contenus: lignes(m.contenusTexte), methodes: m.methodesTexte.split(',').map((x) => x.trim()).filter(Boolean), evaluation: m.evaluation, sources: m.sources || [] })),
  }, commentaire)
  const g2 = { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 10 }
  return (
    <div style={{ display: 'grid', gap: 10 }}>
      <div><label style={etiquette} htmlFor="p-titre">Titre</label><input id="p-titre" value={p.titre} onChange={maj('titre')} style={champ} /></div>
      <div><label style={etiquette} htmlFor="p-og">Objectif général</label><textarea id="p-og" rows={2} value={p.objectifGeneral} onChange={maj('objectifGeneral')} style={champ} /></div>
      <div><label style={etiquette} htmlFor="p-obj">Objectifs pédagogiques (un par ligne)</label><textarea id="p-obj" rows={3} value={p.objectifsTexte} onChange={maj('objectifsTexte')} style={champ} /></div>
      <div style={g2}>
        <div><label style={etiquette} htmlFor="p-public">Public</label><input id="p-public" value={p.publicCible} onChange={maj('publicCible')} style={champ} /></div>
        <div><label style={etiquette} htmlFor="p-prereq">Prérequis</label><input id="p-prereq" value={p.prerequis} onChange={maj('prerequis')} style={champ} /></div>
        <div><label style={etiquette} htmlFor="p-duree">Durée (h)</label><input id="p-duree" type="number" value={p.dureeHeures || ''} onChange={maj('dureeHeures')} style={champ} /></div>
        <div><label style={etiquette} htmlFor="p-mod">Modalité</label><select id="p-mod" value={p.modalite} onChange={maj('modalite')} style={champ}>{Object.entries(MODALITES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></div>
      </div>
      {p.modules.map((m, i) => (
        <div key={i} style={{ border: `1px solid ${C.border}`, borderRadius: 10, padding: 10, display: 'grid', gap: 8 }}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 110px auto', gap: 8, alignItems: 'end' }}>
            <div><label style={etiquette} htmlFor={`m-${i}-titre`}>Module {i + 1}</label><input id={`m-${i}-titre`} value={m.titre} onChange={(e) => majModule(i, 'titre', e.target.value)} style={champ} /></div>
            <div><label style={etiquette} htmlFor={`m-${i}-duree`}>Durée (h)</label><input id={`m-${i}-duree`} type="number" value={m.dureeHeures || ''} onChange={(e) => majModule(i, 'dureeHeures', e.target.value)} style={champ} /></div>
            <Bouton variante="lien" style={{ color: C.danger }} onClick={() => setP((x) => ({ ...x, modules: x.modules.filter((_, j) => j !== i) }))}>Retirer</Bouton>
          </div>
          <div style={g2}>
            <textarea aria-label={`Objectifs du module ${i + 1}`} rows={2} value={m.objectifsTexte} onChange={(e) => majModule(i, 'objectifsTexte', e.target.value)} style={champ} placeholder="Objectifs (un par ligne)" />
            <textarea aria-label={`Contenus du module ${i + 1}`} rows={2} value={m.contenusTexte} onChange={(e) => majModule(i, 'contenusTexte', e.target.value)} style={champ} placeholder="Contenus (un par ligne)" />
          </div>
          <div style={g2}>
            <input aria-label={`Méthodes du module ${i + 1}`} value={m.methodesTexte} onChange={(e) => majModule(i, 'methodesTexte', e.target.value)} style={champ} placeholder="Méthodes (séparées par des virgules)" />
            <input aria-label={`Évaluation du module ${i + 1}`} value={m.evaluation} onChange={(e) => majModule(i, 'evaluation', e.target.value)} style={champ} placeholder="Évaluation" />
          </div>
        </div>
      ))}
      <div><Bouton variante="secondaire" onClick={() => setP((x) => ({ ...x, modules: [...x.modules, { titre: '', dureeHeures: '', objectifsTexte: '', contenusTexte: '', methodesTexte: '', evaluation: '', sources: [] }] }))}><Plus size={14} /> Ajouter un module</Bouton></div>
      <div><label style={etiquette} htmlFor="p-points">Points à vérifier (un par ligne)</label><textarea id="p-points" rows={2} value={p.pointsTexte} onChange={maj('pointsTexte')} style={champ} /></div>
      <div><label style={etiquette} htmlFor="p-comm">Commentaire de version</label><input id="p-comm" value={commentaire} onChange={(e) => setCommentaire(e.target.value)} style={champ} placeholder="Ce qui a été corrigé" /></div>
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
        <Bouton variante="secondaire" onClick={onAnnuler}>Annuler</Bouton>
        <Bouton chargement={chargement} onClick={enregistrer}>Enregistrer comme nouvelle version</Bouton>
      </div>
    </div>
  )
}

// ── Détail d'une génération ──────────────────────────────────────────────────
function DetailGeneration({ id, options, avertissement, onChange, onFermer }) {
  const [g, setG] = useState(null)
  const [num, setNum] = useState(null)
  const [mode, setMode] = useState('vue')
  const [texteEdite, setTexteEdite] = useState('')
  const [consigne, setConsigne] = useState('')
  const [motif, setMotif] = useState('')
  const [avecFormation, setAvecFormation] = useState(true)
  const [erreur, setErreur] = useState(avertissement || '')
  const [succes, setSucces] = useState('')
  const [chargement, setChargement] = useState('')
  const [suppression, setSuppression] = useState(false)

  const charger = useCallback(async () => {
    try { const r = await get(`/api/generation-ia/${id}`); setG(r.generation); setNum(r.generation.versions.length || null) } catch (e) { setErreur(e.message) }
  }, [id])
  useEffect(() => { charger() }, [charger])

  const agir = async (nom, fn, message) => {
    setErreur(''); setSucces(''); setChargement(nom)
    try { const r = await fn(); if (r && r.generation) { setG(r.generation); setNum(r.generation.versions.length || null) } setSucces(message); setMode('vue'); onChange() } catch (e) { setErreur(e.message) } finally { setChargement('') }
  }
  const exporter = async () => {
    try {
      const token = localStorage.getItem('token')
      const r = await fetch(`${API_BASE}/api/generation-ia/${id}/export?version=${num}`, { headers: { Authorization: `Bearer ${token}` } })
      if (!r.ok) throw new Error('Export impossible')
      const url = URL.createObjectURL(await r.blob())
      const a = document.createElement('a'); a.href = url; a.download = `${g.titre} - v${num}.md`; document.body.appendChild(a); a.click(); a.remove()
      setTimeout(() => URL.revokeObjectURL(url), 10000)
    } catch (e) { setErreur(e.message) }
  }

  if (!g) return erreur ? <Alerte>{erreur}</Alerte> : <Chargement />
  const v = num ? g.versions[num - 1] : null
  const modifiable = ['brouillon', 'rejete'].includes(g.statut)
  const derniere = num === g.versions.length
  const programme = g.type === 'programme'

  return (
    <div style={{ display: 'grid', gap: 12 }}>
      <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
        <Statut s={g.statut} />
        <span style={{ fontSize: '0.82rem', color: C.muted }}>{programme ? 'Programme' : options.typesContenu[g.parametres.typeContenu]} · créé par {g.creePar.nom} le {dateHeure(g.createdAt)}</span>
        {g.validation && <span style={{ fontSize: '0.82rem', color: C.success }}>Version {g.validation.version} validée par {g.validation.parNom} le {dateHeure(g.validation.le)}</span>}
      </div>
      <Alerte>{erreur}</Alerte>
      <Alerte type="succes">{succes}</Alerte>
      {g.liens && g.liens.programmeId && <Alerte type="info">Programme créé{g.liens.formationId ? ' ainsi qu\'une formation en brouillon (menu Formations & sessions)' : ''}.</Alerte>}

      {g.versions.length > 0 && (
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }} role="tablist" aria-label="Versions">
          {g.versions.map((x) => (
            <button key={x.numero} role="tab" aria-selected={x.numero === num} onClick={() => { setNum(x.numero); setMode('vue') }} style={{
              display: 'inline-flex', gap: 5, alignItems: 'center', padding: '5px 10px', borderRadius: 999, cursor: 'pointer', fontFamily: 'inherit', fontSize: '0.78rem', fontWeight: 600,
              border: `1.5px solid ${x.numero === num ? C.navy : C.border}`, background: x.numero === num ? C.navy : C.white, color: x.numero === num ? C.white : C.text,
            }}>{x.origine === 'ia' ? <Bot size={13} /> : <User size={13} />} v{x.numero}{g.validation && g.validation.version === x.numero ? ' ✓' : ''}</button>
          ))}
        </div>
      )}

      {!v && <p style={{ color: C.muted }}>Aucune version générée.{g.derniereErreur ? ` Dernière erreur : ${g.derniereErreur}` : ''}</p>}
      {v && mode === 'vue' && (
        <>
          <div style={{ fontSize: '0.8rem', color: C.muted }}>
            {v.origine === 'ia' ? `Généré par IA (${v.modele}, ${v.fournisseur})` : `Corrigé par ${v.parNom}`} le {dateHeure(v.le)}{v.consigne ? ` — « ${v.consigne} »` : ''}
            {v.usage && v.usage.coutEstime != null ? ` · coût estimé ${v.usage.coutEstime}` : ''}
            {v.tronque && <span style={{ color: '#B45309' }}> · réponse tronquée (limite de longueur)</span>}
            {v.sourcesTronquees && <span style={{ color: '#B45309' }}> · sources trop longues, une partie n'a pas été transmise</span>}
          </div>
          <div style={{ border: `1px solid ${C.border}`, borderRadius: 10, padding: 14, background: C.white, maxHeight: '50vh', overflowY: 'auto' }}>
            {programme ? <VueProgramme p={v.contenu} /> : <div style={{ whiteSpace: 'pre-wrap', fontSize: '0.88rem', lineHeight: 1.6, color: C.text }}>{v.contenu}</div>}
          </div>
          {v.sources.length > 0 && (
            <details>
              <summary style={{ cursor: 'pointer', fontWeight: 600, color: C.navy, fontSize: '0.86rem' }}>Sources transmises à l'IA ({v.sources.length})</summary>
              <ul style={{ fontSize: '0.82rem', color: C.text }}>{v.sources.map((s) => <li key={s.numero}>[{s.numero}] {s.titre}{s.reference ? ` (${s.reference})` : ''}{s.origine === 'fichier' ? ' — fichier déposé' : ''}</li>)}</ul>
            </details>
          )}
        </>
      )}
      {v && mode === 'edition' && (programme
        ? <EditeurProgramme initial={v.contenu} chargement={chargement === 'version'} onAnnuler={() => setMode('vue')}
          onEnregistrer={(contenu, commentaire) => agir('version', () => post(`/api/generation-ia/${id}/versions`, { contenu, commentaire }), 'Nouvelle version enregistrée.')} />
        : <div style={{ display: 'grid', gap: 8 }}>
          <textarea aria-label="Contenu" rows={18} value={texteEdite} onChange={(e) => setTexteEdite(e.target.value)} style={{ ...champ, fontFamily: 'ui-monospace, monospace', fontSize: '0.84rem' }} />
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
            <Bouton variante="secondaire" onClick={() => setMode('vue')}>Annuler</Bouton>
            <Bouton chargement={chargement === 'version'} onClick={() => agir('version', () => post(`/api/generation-ia/${id}/versions`, { contenu: texteEdite }), 'Nouvelle version enregistrée.')}>Enregistrer comme nouvelle version</Bouton>
          </div>
        </div>)}
      {mode === 'regenerer' && (
        <div style={{ display: 'grid', gap: 8 }}>
          <label style={etiquette} htmlFor="g-consigne">Que faut-il changer ? (vide = nouvelle proposition)</label>
          <textarea id="g-consigne" rows={3} value={consigne} onChange={(e) => setConsigne(e.target.value)} style={champ} placeholder="Ex. : ajoute un module sur les cas pratiques, réduis la durée à 7 heures" />
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, alignItems: 'center' }}>
            {chargement === 'regen' && <span style={{ fontSize: '0.82rem', color: C.muted }}>Génération en cours…</span>}
            <Bouton variante="secondaire" onClick={() => setMode('vue')}>Annuler</Bouton>
            <Bouton chargement={chargement === 'regen'} onClick={() => agir('regen', () => post(`/api/generation-ia/${id}/regenerer`, { consigne }), 'Nouvelle version générée.')}><RefreshCw size={15} /> Régénérer</Bouton>
          </div>
        </div>
      )}
      {mode === 'rejet' && (
        <div style={{ display: 'grid', gap: 8 }}>
          <label style={etiquette} htmlFor="g-motif">Motif du rejet</label>
          <textarea id="g-motif" rows={2} value={motif} onChange={(e) => setMotif(e.target.value)} style={champ} />
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
            <Bouton variante="secondaire" onClick={() => setMode('vue')}>Annuler</Bouton>
            <Bouton variante="danger" disabled={!motif.trim()} chargement={chargement === 'rejeter'} onClick={() => agir('rejeter', () => post(`/api/generation-ia/${id}/transition`, { action: 'rejeter', commentaire: motif }), 'Génération rejetée : elle peut être corrigée puis resoumise.')}>Rejeter</Bouton>
          </div>
        </div>
      )}

      {(g.revue || []).length > 0 && (
        <details>
          <summary style={{ cursor: 'pointer', fontWeight: 600, color: C.navy, fontSize: '0.86rem' }}>Historique de revue</summary>
          <ul style={{ fontSize: '0.82rem' }}>{g.revue.map((h, i) => <li key={i}>{dateHeure(h.le)} · {h.parNom} · {h.action === 'soumettre' ? 'soumis' : h.action === 'valider' ? 'validé' : 'rejeté'} (v{h.version}){h.commentaire ? ` — « ${h.commentaire} »` : ''}</li>)}</ul>
        </details>
      )}

      {mode === 'vue' && (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, justifyContent: 'space-between', paddingTop: 12, borderTop: `1px solid ${C.border}` }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
            {modifiable && <>
              <Bouton variante="secondaire" onClick={() => { setConsigne(''); setMode('regenerer') }}><RefreshCw size={15} /> Régénérer</Bouton>
              {v && <Bouton variante="secondaire" onClick={() => { setTexteEdite(programme ? '' : v.contenu); setMode('edition') }}><Pencil size={15} /> Modifier{derniere ? '' : ` à partir de la v${num}`}</Bouton>}
              {v && <Bouton chargement={chargement === 'soumettre'} onClick={() => agir('soumettre', () => post(`/api/generation-ia/${id}/transition`, { action: 'soumettre' }), `Version ${g.versions.length} soumise à validation.`)}><Send size={15} /> Soumettre la v{g.versions.length}</Bouton>}
            </>}
            {g.statut === 'en_revision' && <>
              <Bouton chargement={chargement === 'valider'} onClick={() => agir('valider', () => post(`/api/generation-ia/${id}/transition`, { action: 'valider' }), 'Version validée.')}><CheckCircle2 size={15} /> Valider la v{g.versions.length}</Bouton>
              <Bouton variante="secondaire" onClick={() => { setMotif(''); setMode('rejet') }}><XCircle size={15} /> Rejeter</Bouton>
            </>}
            {g.statut === 'valide' && programme && !(g.liens && g.liens.programmeId) && <>
              <label style={{ fontSize: '0.84rem' }}><input type="checkbox" checked={avecFormation} onChange={(e) => setAvecFormation(e.target.checked)} /> et une formation en brouillon</label>
              <Bouton chargement={chargement === 'creer'} onClick={() => agir('creer', () => post(`/api/generation-ia/${id}/creer-programme`, { formation: avecFormation }), avecFormation ? 'Programme et formation (brouillon) créés.' : 'Programme créé.')}><BookOpen size={15} /> Créer le programme</Bouton>
            </>}
            {v && <Bouton variante="lien" onClick={exporter}><FileDown size={15} /> Exporter la v{num}</Bouton>}
            {g.statut !== 'valide' && <Bouton variante="lien" style={{ color: C.danger }} onClick={() => setSuppression(true)}><Trash2 size={15} /> Supprimer</Bouton>}
          </div>
          <Bouton variante="secondaire" onClick={onFermer}>Fermer</Bouton>
        </div>
      )}
      <Confirmation ouverte={suppression} titre="Supprimer la génération" danger libelle="Supprimer" message={`« ${g.titre} » et ses ${g.versions.length} version(s) seront supprimés.`}
        onAnnuler={() => setSuppression(false)} onConfirmer={async () => { setSuppression(false); try { await del(`/api/generation-ia/${id}`); onChange(); onFermer() } catch (e) { setErreur(e.message) } }} />
    </div>
  )
}

// filtre : 'programme' (génération de programmes) ou 'contenu' (génération de supports).
export default function AdminGenerationIA({ filtre = 'programme' }) {
  const [options, setOptions] = useState(null)
  const [liste, setListe] = useState(null)
  const [erreur, setErreur] = useState('')
  const [nouveau, setNouveau] = useState(null)
  const [ouvert, setOuvert] = useState(null)

  const charger = useCallback(async () => {
    try {
      const [o, l] = await Promise.all([get('/api/generation-ia/options'), get('/api/generation-ia')])
      setOptions(o); setListe(l.generations.filter((g) => g.type === filtre)); setErreur('')
    } catch (e) { setErreur(e.message) }
  }, [filtre])
  useEffect(() => { charger() }, [charger])

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', gap: 12, flexWrap: 'wrap' }}>
        <div>
          <div style={{ fontSize: '0.72rem', letterSpacing: 1.2, fontWeight: 700, color: C.orange }}>OCTOGO AI · AI GENERATION</div>
          <h1 style={{ fontSize: '1.5rem', fontWeight: 800, color: C.navy, margin: 0 }}>{filtre === 'contenu' ? 'Génération de supports' : 'Génération de programmes'}</h1>
          <p style={{ fontSize: '0.88rem', color: C.muted, margin: '4px 0 0' }}>
            {filtre === 'contenu'
              ? "Supports, fiches, quiz et études de cas proposés à partir de vos sources. Rien n'est utilisé sans validation humaine."
              : "Programmes proposés à partir de vos sources (Knowledge Bank, fichiers). Rien n'est utilisé sans validation humaine."}
          </p>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          {filtre === 'contenu'
            ? <Bouton disabled={!options} onClick={() => setNouveau('contenu')}><Plus size={15} /> Nouveau support</Bouton>
            : <Bouton disabled={!options} onClick={() => setNouveau('programme')}><Wand2 size={15} /> Nouveau programme</Bouton>}
        </div>
      </div>
      {options && !options.iaActivee && (
        <BandeauIA etat={options}>
          Le formulaire et le circuit de validation sont prêts ; la génération sera branchée en phase 2.
          Aucune proposition n'est produite ni simulée en attendant. Les programmes se créent manuellement dans « Programmes » et « Formations ».
        </BandeauIA>
      )}
      <Alerte>{erreur}</Alerte>
      {options && options.iaActivee && !(filtre === 'contenu' ? options.iaContenu : options.iaProgramme) && <Alerte type="info">Aucun modèle IA n'est configuré : configurez-le dans Paramètres IA pour lancer une génération.</Alerte>}

      {liste === null ? <Chargement /> : !liste.length ? (
        <Carte style={{ textAlign: 'center', padding: 36 }}><Wand2 size={40} color={C.border} /><p style={{ color: C.muted }}>Aucune génération pour le moment.</p></Carte>
      ) : (
        <div style={{ background: C.white, border: `1px solid ${C.border}`, borderRadius: 12, overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.86rem', minWidth: 720 }}>
            <thead><tr style={{ background: C.gray50 }}>
              {['Génération', 'Type', 'Versions', 'Dernière version', 'Statut'].map((h) => <th key={h} style={{ padding: '10px 14px', textAlign: 'left', fontSize: '0.7rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em', color: C.muted, borderBottom: `1px solid ${C.border}` }}>{h}</th>)}
            </tr></thead>
            <tbody>
              {liste.map((g) => (
                <tr key={g.id} style={{ borderBottom: `1px solid ${C.gray50}` }}>
                  <td style={{ padding: '10px 14px' }}>
                    <button onClick={() => setOuvert({ id: g.id })} style={{ background: 'none', border: 'none', padding: 0, cursor: 'pointer', fontFamily: 'inherit', textAlign: 'left' }}><strong style={{ color: C.navy }}>{g.titre}</strong></button>
                    {g.derniereErreur && !g.nbVersions && <div style={{ color: C.danger, fontSize: '0.78rem' }}>Échec : {g.derniereErreur}</div>}
                  </td>
                  <td style={{ padding: '10px 14px' }}>{g.type === 'programme' ? 'Programme' : options.typesContenu[g.typeContenu]}</td>
                  <td style={{ padding: '10px 14px' }}>{g.nbVersions}</td>
                  <td style={{ padding: '10px 14px', whiteSpace: 'nowrap' }}>{g.derniereVersion ? `${g.derniereVersion.origine === 'ia' ? g.derniereVersion.modele : 'correction humaine'} · ${dateHeure(g.derniereVersion.le)}` : '—'}</td>
                  <td style={{ padding: '10px 14px' }}><Statut s={g.statut} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Modale titre={nouveau === 'programme' ? 'Nouveau programme' : 'Nouveau contenu pédagogique'} ouverte={!!nouveau && !!options} onFermer={() => setNouveau(null)} largeur={720}>
        {nouveau && options && <NouvelleGeneration type={nouveau} options={options} onFermer={() => setNouveau(null)}
          onCree={(id, avertissement) => { setNouveau(null); charger(); setOuvert({ id, avertissement }) }} />}
      </Modale>
      <Modale titre="Génération" ouverte={!!ouvert && !!options} onFermer={() => setOuvert(null)} largeur={940}>
        {ouvert && options && <DetailGeneration key={ouvert.id} id={ouvert.id} avertissement={ouvert.avertissement} options={options} onChange={charger} onFermer={() => setOuvert(null)} />}
      </Modale>
    </div>
  )
}
