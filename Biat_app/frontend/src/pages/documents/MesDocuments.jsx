// Mes documents — espace documentaire commun aux trois rôles (Administrateur :
// « Gestion documentaire »). Import multiple et glisser-déposer, dossiers,
// recherche, filtres, tri, pagination, aperçu, téléchargement, renommage,
// classement, partage, versions, historique, corbeille.
// API : /api/fichiers (voir backend/Routes/fichiersRoutes.js). Les droits sont
// vérifiés par le serveur à chaque opération.
import React, { useCallback, useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { UploadCloud, Folder, FolderPlus, Search, Download, Eye, Pencil, Share2, History, Trash2, RotateCcw, FileText, FileSpreadsheet, FileImage, Presentation, Link2, ChevronRight, X, Upload, Globe2, Check, Ban } from 'lucide-react'
import { api, get, post, put, patch, del, downloadBlobUrl } from '../../services/apiClient.js'
import { C, champ, etiquette, Bouton, Alerte, Modale, Confirmation, Pastille, Carte, Chargement } from '../../components/ui/kit.jsx'
import Pagination from '../../components/ui/Pagination.jsx'
import { telechargerFichier } from '../../components/pedagogie/Indicateurs.jsx'
import { tailleLisible, dateHeure } from '../../components/documents/format.js'

const ICONES = { pdf: FileText, doc: FileText, docx: FileText, xls: FileSpreadsheet, xlsx: FileSpreadsheet, ppt: Presentation, pptx: Presentation, png: FileImage, jpg: FileImage, jpeg: FileImage }
const ESPACES = {
  admin: [['tous', 'Tous les documents'], ['mes', 'Mes documents'], ['partages', 'Partagés avec moi'], ['global', 'Accès global'], ['corbeille', 'Corbeille']],
  formateur: [['mes', 'Mes documents'], ['partages', 'Partagés avec moi'], ['global', 'Accès global'], ['corbeille', 'Corbeille']],
  collaborateur: [['mes', 'Mes documents'], ['partages', 'Partagés avec moi'], ['global', 'Accès global'], ['corbeille', 'Corbeille']],
}
const ACCEPT = '.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.png,.jpg,.jpeg'

export default function MesDocuments({ role }) {
  const [params, setParams] = useSearchParams()
  const espace = params.get('espace') || (role === 'admin' ? 'tous' : 'mes')
  const [dossierId, setDossierId] = useState('racine')
  const [filtres, setFiltres] = useState({ q: '', type: '', categorie: '', tri: 'date', ordre: 'desc' })
  const [page, setPage] = useState(1)
  const [d, setD] = useState(null)
  const [meta, setMeta] = useState(null)
  const [erreur, setErreur] = useState('')
  const [succes, setSucces] = useState('')
  const [import_, setImport] = useState(false)
  const [survol, setSurvol] = useState(false)
  const [fiche, setFiche] = useState(null)
  const [apercu, setApercu] = useState(null)
  const [renommer, setRenommer] = useState(null)
  const [partager, setPartager] = useState(null)
  const [aSupprimer, setASupprimer] = useState(null)
  const [nouveauDossier, setNouveauDossier] = useState(null)
  const champFichiers = useRef(null)

  const charger = useCallback(() => {
    setErreur('')
    const p = new URLSearchParams({ espace, page, parPage: 15, tri: filtres.tri, ordre: filtres.ordre })
    if (filtres.q) p.set('q', filtres.q)
    if (filtres.type) p.set('type', filtres.type)
    if (filtres.categorie) p.set('categorie', filtres.categorie)
    if (espace === 'mes') p.set('dossierId', dossierId)
    get(`/api/fichiers?${p}`).then(setD).catch((e) => setErreur(e.message))
  }, [espace, page, filtres, dossierId])
  useEffect(() => { const t = setTimeout(charger, filtres.q ? 250 : 0); return () => clearTimeout(t) }, [charger, filtres.q])
  useEffect(() => { get('/api/fichiers/meta').then(setMeta).catch(() => {}) }, [])

  const notifier = (m) => { setSucces(m); setTimeout(() => setSucces(''), 6000) }
  const changerEspace = (e) => { setParams({ espace: e }); setPage(1); setDossierId('racine') }

  const importer = async (fichiers, categorie = 'Autre') => {
    if (!fichiers.length) return
    setImport(true); setErreur('')
    const fd = new FormData()
    for (const f of fichiers) fd.append('fichiers', f)
    fd.append('categorie', categorie)
    if (dossierId !== 'racine' && espace === 'mes') fd.append('dossierId', dossierId)
    try {
      const r = await api('/api/fichiers', { method: 'POST', body: fd, isForm: true })
      notifier(r.message + (r.rejets?.length ? ` Refusés : ${r.rejets.map((x) => `${x.nom} (${x.message})`).join(' ; ')}` : ''))
      if (espace !== 'mes') changerEspace('mes'); else charger()
    } catch (e) { setErreur(e.message + (e.payload?.rejets?.length > 1 ? ` (${e.payload.rejets.map((x) => x.nom).join(', ')})` : '')) } finally { setImport(false) }
  }
  const ouvrirFiche = async (id) => { try { setFiche((await get(`/api/fichiers/${id}`)).document) } catch (e) { setErreur(e.message) } }
  const ouvrirApercu = async (doc) => {
    try { setApercu({ doc, url: await downloadBlobUrl(`/api/fichiers/${doc.id}/apercu`) }) } catch (e) { setErreur(e.message) }
  }
  const action = async (fn, m) => { try { const r = await fn(); notifier(r?.message || m); charger(); return r } catch (e) { setErreur(e.message); return null } }

  const dossiers = d?.dossiers || []
  const dossierCourant = dossiers.find((x) => String(x.id) === String(dossierId))
  const sousDossiers = espace === 'mes' && !filtres.q ? dossiers.filter((x) => String(x.parentId || 'racine') === String(dossierId)) : []
  const titre = role === 'admin' ? 'Gestion documentaire' : 'Mes documents'

  return (
    <div style={{ display: 'grid', gap: 16 }}
      onDragOver={(e) => { e.preventDefault(); if (espace !== 'corbeille') setSurvol(true) }}
      onDragLeave={(e) => { if (e.currentTarget === e.target) setSurvol(false) }}
      onDrop={(e) => { e.preventDefault(); setSurvol(false); if (espace !== 'corbeille') importer([...e.dataTransfer.files]) }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', gap: 12, flexWrap: 'wrap' }}>
        <div>
          <h1 style={{ fontSize: '1.5rem', fontWeight: 800, color: C.navy, margin: 0 }}>{titre}</h1>
          <p style={{ color: C.muted, margin: '4px 0 0' }}>Vos fichiers sont conservés sur le serveur. Partagez-les, joignez-les à une formation ou à un quiz sans les dupliquer.</p>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          {espace === 'mes' && <Bouton variante="secondaire" onClick={() => setNouveauDossier('')}><FolderPlus size={15} /> Nouveau dossier</Bouton>}
          <Bouton chargement={import_} onClick={() => champFichiers.current?.click()}><UploadCloud size={15} /> Importer des fichiers</Bouton>
          <input ref={champFichiers} type="file" multiple accept={ACCEPT} hidden aria-label="Fichiers à importer" onChange={(e) => { importer([...e.target.files]); e.target.value = '' }} />
        </div>
      </div>
      <Alerte>{erreur}</Alerte>
      <Alerte type="succes">{succes}</Alerte>

      <div role="tablist" style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
        {(ESPACES[role] || ESPACES.collaborateur).map(([k, l]) => (
          <button key={k} role="tab" aria-selected={espace === k} onClick={() => changerEspace(k)} style={{
            padding: '8px 14px', borderRadius: 999, border: `1.5px solid ${espace === k ? C.orange : C.border}`, background: espace === k ? C.orange : C.white,
            color: espace === k ? C.white : C.blue, fontWeight: 700, fontSize: '0.82rem', cursor: 'pointer', fontFamily: 'inherit',
          }}>{l}</button>
        ))}
      </div>

      {espace !== 'corbeille' && (
        <div onClick={() => champFichiers.current?.click()} role="button" tabIndex={0} onKeyDown={(e) => e.key === 'Enter' && champFichiers.current?.click()} style={{
          border: `2px dashed ${survol ? C.orange : C.border}`, background: survol ? '#FFF4EE' : C.white, borderRadius: 12, padding: '18px 14px',
          textAlign: 'center', color: C.muted, fontSize: '0.86rem', cursor: 'pointer',
        }}>
          <Upload size={20} style={{ verticalAlign: 'middle', marginRight: 6 }} />
          Glissez-déposez vos fichiers ici ou cliquez pour les choisir · PDF, Word, Excel, PowerPoint, PNG, JPG · {meta ? `${meta.tailleMaxMo} Mo max. par fichier, ${meta.nbMax} fichiers par envoi` : ''}
        </div>
      )}

      <Carte>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 8, marginBottom: 12 }}>
          <div style={{ position: 'relative', gridColumn: 'span 2' }}>
            <Search size={16} style={{ position: 'absolute', left: 10, top: 12, color: C.muted }} />
            <input aria-label="Rechercher un document" placeholder="Rechercher par nom, description, catégorie…" value={filtres.q} onChange={(e) => { setFiltres({ ...filtres, q: e.target.value }); setPage(1) }} style={{ ...champ, paddingLeft: 32 }} />
          </div>
          <select aria-label="Filtrer par type" value={filtres.type} onChange={(e) => { setFiltres({ ...filtres, type: e.target.value }); setPage(1) }} style={champ}>
            <option value="">Tous les types</option>{['PDF', 'Word', 'Excel', 'PowerPoint', 'Image'].map((t) => <option key={t} value={t}>{t}</option>)}
          </select>
          <select aria-label="Filtrer par catégorie" value={filtres.categorie} onChange={(e) => { setFiltres({ ...filtres, categorie: e.target.value }); setPage(1) }} style={champ}>
            <option value="">Toutes les catégories</option>{(meta?.categories || []).map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
          <select aria-label="Trier" value={`${filtres.tri}:${filtres.ordre}`} onChange={(e) => { const [tri, ordre] = e.target.value.split(':'); setFiltres({ ...filtres, tri, ordre }) }} style={champ}>
            <option value="date:desc">Plus récents</option><option value="date:asc">Plus anciens</option>
            <option value="nom:asc">Nom (A → Z)</option><option value="nom:desc">Nom (Z → A)</option>
            <option value="taille:desc">Plus volumineux</option><option value="type:asc">Type</option>
          </select>
        </div>

        {espace === 'mes' && (
          <nav aria-label="Dossiers" style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: '0.84rem', marginBottom: 10, flexWrap: 'wrap' }}>
            <Bouton variante="lien" onClick={() => { setDossierId('racine'); setPage(1) }}>Mes documents</Bouton>
            {dossierCourant && <><ChevronRight size={14} color={C.muted} /><strong style={{ color: C.navy }}>{dossierCourant.nom}</strong>
              <Bouton variante="lien" aria-label="Supprimer ce dossier" onClick={() => action(() => del(`/api/fichiers/dossiers/${dossierCourant.id}`), 'Dossier supprimé.').then((r) => r && setDossierId('racine'))} style={{ color: C.danger }}><Trash2 size={13} /></Bouton></>}
          </nav>
        )}
        {sousDossiers.length > 0 && (
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 12 }}>
            {sousDossiers.map((x) => (
              <button key={x.id} type="button" onClick={() => { setDossierId(String(x.id)); setPage(1) }} style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '8px 12px', borderRadius: 8, border: `1px solid ${C.border}`, background: C.gray50, cursor: 'pointer', fontFamily: 'inherit', fontSize: '0.84rem', color: C.navy, fontWeight: 600 }}>
                <Folder size={16} color={C.orange} /> {x.nom} <span style={{ color: C.muted, fontWeight: 400 }}>({x.nbDocuments})</span>
              </button>
            ))}
          </div>
        )}

        {!d ? <Chargement /> : !d.documents.length ? (
          <p style={{ color: C.muted, textAlign: 'center', padding: 20 }}>{filtres.q || filtres.type || filtres.categorie ? 'Aucun document ne correspond à ces critères.' : espace === 'corbeille' ? 'La corbeille est vide.' : espace === 'mes' ? 'Aucun document ici. Importez vos premiers fichiers.' : 'Aucun document.'}</p>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.85rem', minWidth: 780 }}>
              <thead><tr>{['Nom', 'Catégorie', 'Taille', 'Modifié', espace === 'mes' ? 'Partage' : 'Propriétaire', 'Actions'].map((h) => <th key={h} style={{ textAlign: 'left', padding: '8px 10px', fontSize: '0.7rem', textTransform: 'uppercase', color: C.muted, borderBottom: `1px solid ${C.border}` }}>{h}</th>)}</tr></thead>
              <tbody>
                {d.documents.map((x) => {
                  const I = ICONES[x.extension] || FileText
                  return (
                    <tr key={x.id} style={{ borderBottom: `1px solid ${C.gray50}` }}>
                      <td style={{ padding: '8px 10px' }}>
                        <button type="button" onClick={() => ouvrirFiche(x.id)} style={{ display: 'flex', alignItems: 'center', gap: 8, background: 'none', border: 'none', padding: 0, cursor: 'pointer', fontFamily: 'inherit', textAlign: 'left' }}>
                          <I size={18} color={C.blue} style={{ flexShrink: 0 }} />
                          <span><span style={{ fontWeight: 600, color: C.navy }}>{x.nom}</span><span style={{ display: 'block', fontSize: '0.72rem', color: C.muted }}>{x.type}{x.nbVersions > 1 ? ` · v${x.versionCourante}` : ''}</span></span>
                        </button>
                      </td>
                      <td style={{ padding: '8px 10px' }}>{x.categorie}</td>
                      <td style={{ padding: '8px 10px', whiteSpace: 'nowrap' }}>{tailleLisible(x.taille)}</td>
                      <td style={{ padding: '8px 10px', whiteSpace: 'nowrap' }}>{dateHeure(x.modifieLe)}</td>
                      <td style={{ padding: '8px 10px' }}>
                        {espace === 'mes'
                          ? <span style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>{x.global === 'approuve' && <Pastille couleur={C.success} fond="#DCFCE7">Global</Pastille>}{x.global === 'en_attente' && <Pastille couleur="#B45309" fond="#FEF3C7">Global en attente</Pastille>}{x.partages.length + x.liens.length ? <Pastille couleur={C.blue} fond={C.blueLight}>{x.partages.length + x.liens.length} partage(s)</Pastille> : x.global === 'non' ? <span style={{ color: C.muted }}>Privé</span> : null}</span>
                          : x.proprietaire}
                      </td>
                      <td style={{ padding: '6px 10px' }}>
                        <div style={{ display: 'flex', gap: 2 }}>
                          {espace === 'corbeille' ? (
                            <>
                              <Bouton variante="lien" title="Restaurer" aria-label={`Restaurer ${x.nom}`} onClick={() => action(() => post(`/api/fichiers/${x.id}/restaurer`), 'Document restauré.')}><RotateCcw size={15} /></Bouton>
                              {role === 'admin' && <Bouton variante="lien" title="Supprimer définitivement" aria-label={`Supprimer définitivement ${x.nom}`} style={{ color: C.danger }} onClick={() => setASupprimer({ ...x, definitif: true })}><Trash2 size={15} /></Bouton>}
                            </>
                          ) : (
                            <>
                              {x.apercu && <Bouton variante="lien" title="Aperçu" aria-label={`Aperçu de ${x.nom}`} onClick={() => ouvrirApercu(x)}><Eye size={15} /></Bouton>}
                              <Bouton variante="lien" title="Télécharger" aria-label={`Télécharger ${x.nom}`} onClick={() => telechargerFichier(`/api/fichiers/${x.id}/telecharger`, x.nom).catch((e) => setErreur(e.message))}><Download size={15} /></Bouton>
                              {x.droits.modifier && <Bouton variante="lien" title="Renommer / classer" aria-label={`Renommer ${x.nom}`} onClick={() => setRenommer({ ...x })}><Pencil size={15} /></Bouton>}
                              {x.droits.modifier && <Bouton variante="lien" title="Partager" aria-label={`Partager ${x.nom}`} onClick={() => setPartager(x)}><Share2 size={15} /></Bouton>}
                              <Bouton variante="lien" title="Détails et historique" aria-label={`Historique de ${x.nom}`} onClick={() => ouvrirFiche(x.id)}><History size={15} /></Bouton>
                              {x.droits.supprimer && <Bouton variante="lien" title="Mettre à la corbeille" aria-label={`Supprimer ${x.nom}`} style={{ color: C.danger }} onClick={() => setASupprimer(x)}><Trash2 size={15} /></Bouton>}
                              {role === 'admin' && x.global === 'en_attente' && <>
                                <Bouton variante="lien" title="Approuver l'accès global" aria-label={`Approuver ${x.nom}`} style={{ color: C.success }} onClick={() => action(() => post(`/api/fichiers/${x.id}/global/decision`, { approuver: true }), 'Accès global approuvé.')}><Check size={15} /></Bouton>
                                <Bouton variante="lien" title="Refuser l'accès global" aria-label={`Refuser ${x.nom}`} style={{ color: C.danger }} onClick={() => action(() => post(`/api/fichiers/${x.id}/global/decision`, { approuver: false }), 'Accès global refusé.')}><Ban size={15} /></Bouton>
                              </>}
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
        {d && <Pagination page={d.page} pages={d.pages} total={d.total} onPage={setPage} libelle="document(s)" />}
      </Carte>

      {apercu && (
        <Modale titre={apercu.doc.nom} ouverte onFermer={() => { URL.revokeObjectURL(apercu.url); setApercu(null) }} largeur={920}>
          {apercu.doc.extension === 'pdf'
            ? <iframe title={`Aperçu de ${apercu.doc.nom}`} src={apercu.url} style={{ width: '100%', height: '70vh', border: 'none' }} />
            : <img alt={apercu.doc.nom} src={apercu.url} style={{ maxWidth: '100%', display: 'block', margin: '0 auto' }} />}
        </Modale>
      )}
      {renommer && <FenetreRenommer doc={renommer} meta={meta} dossiers={dossiers} onFermer={() => setRenommer(null)} onValide={(m) => { setRenommer(null); notifier(m); charger() }} />}
      {partager && <FenetrePartage doc={partager} meta={meta} role={role} onFermer={() => setPartager(null)} onValide={(m) => { setPartager(null); notifier(m); charger() }} />}
      {fiche && <FicheDocument doc={fiche} role={role} onFermer={() => setFiche(null)} onMaj={(doc, m) => { setFiche(doc); if (m) notifier(m); charger() }} onErreur={setErreur} />}
      <Modale titre="Nouveau dossier" ouverte={nouveauDossier !== null} onFermer={() => setNouveauDossier(null)} largeur={420}>
        <label style={etiquette} htmlFor="nom-dossier">Nom du dossier</label>
        <input id="nom-dossier" value={nouveauDossier || ''} onChange={(e) => setNouveauDossier(e.target.value)} style={champ} maxLength={120} />
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 14 }}>
          <Bouton variante="secondaire" onClick={() => setNouveauDossier(null)}>Annuler</Bouton>
          <Bouton onClick={async () => { const r = await action(() => post('/api/fichiers/dossiers', { nom: nouveauDossier, parentId: dossierId === 'racine' ? null : dossierId }), 'Dossier créé.'); if (r) setNouveauDossier(null) }}>Créer</Bouton>
        </div>
      </Modale>
      <Confirmation ouverte={!!aSupprimer} danger titre={aSupprimer?.definitif ? 'Supprimer définitivement ?' : 'Mettre à la corbeille ?'} libelle={aSupprimer?.definitif ? 'Supprimer définitivement' : 'Mettre à la corbeille'}
        message={aSupprimer?.definitif ? `« ${aSupprimer?.nom} » et toutes ses versions seront effacés du stockage. Cette action est irréversible.` : `« ${aSupprimer?.nom} » pourra être restauré depuis la corbeille. Un document utilisé ailleurs (formation, quiz, Knowledge Bank) ne peut pas être supprimé.`}
        onAnnuler={() => setASupprimer(null)}
        onConfirmer={() => { const x = aSupprimer; setASupprimer(null); action(() => del(x.definitif ? `/api/fichiers/${x.id}/definitif` : `/api/fichiers/${x.id}`), x.definitif ? 'Document supprimé définitivement.' : 'Document placé à la corbeille.') }} />
    </div>
  )
}

function FenetreRenommer({ doc, meta, dossiers, onFermer, onValide }) {
  const [v, setV] = useState({ nom: doc.nom.replace(new RegExp(`\\.${doc.extension}$`, 'i'), ''), categorie: doc.categorie, description: doc.description, dossierId: doc.dossierId || '' })
  const [erreur, setErreur] = useState('')
  const enregistrer = async () => {
    try {
      const corps = { nom: v.nom, categorie: v.categorie, description: v.description }
      if (doc.espace === 'personnel') corps.dossierId = v.dossierId || null
      await patch(`/api/fichiers/${doc.id}`, corps); onValide('Document mis à jour.')
    } catch (e) { setErreur(e.message) }
  }
  return (
    <Modale titre="Renommer et classer" ouverte onFermer={onFermer} largeur={480}>
      <Alerte>{erreur}</Alerte>
      <div style={{ display: 'grid', gap: 10 }}>
        <div><label style={etiquette} htmlFor="doc-nom">Nom (l'extension .{doc.extension} est conservée)</label><input id="doc-nom" value={v.nom} onChange={(e) => setV({ ...v, nom: e.target.value })} style={champ} /></div>
        <div><label style={etiquette} htmlFor="doc-cat">Catégorie</label><select id="doc-cat" value={v.categorie} onChange={(e) => setV({ ...v, categorie: e.target.value })} style={champ}>{(meta?.categories || []).map((c) => <option key={c}>{c}</option>)}</select></div>
        {doc.espace === 'personnel' && <div><label style={etiquette} htmlFor="doc-dossier">Dossier</label><select id="doc-dossier" value={v.dossierId} onChange={(e) => setV({ ...v, dossierId: e.target.value })} style={champ}><option value="">Racine</option>{dossiers.map((x) => <option key={x.id} value={x.id}>{x.nom}</option>)}</select></div>}
        <div><label style={etiquette} htmlFor="doc-desc">Description</label><textarea id="doc-desc" rows={3} value={v.description} onChange={(e) => setV({ ...v, description: e.target.value })} style={{ ...champ, resize: 'vertical' }} /></div>
      </div>
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 14 }}>
        <Bouton variante="secondaire" onClick={onFermer}>Annuler</Bouton><Bouton onClick={enregistrer}>Enregistrer</Bouton>
      </div>
    </Modale>
  )
}

function FenetrePartage({ doc, meta, role, onFermer, onValide }) {
  const [partages, setPartages] = useState(doc.partages.map(({ type, id, libelle }) => ({ type, id, libelle })))
  const [global, setGlobal] = useState(doc.global !== 'non')
  const [personnes, setPersonnes] = useState([])
  const [q, setQ] = useState('')
  const [erreur, setErreur] = useState('')
  useEffect(() => {
    if (role === 'collaborateur') return
    get(`/api/quiz/destinataires?q=${encodeURIComponent(q)}`).then((r) => setPersonnes(r.destinataires.slice(0, 30))).catch(() => {})
  }, [q, role])
  const ajouter = (p) => setPartages((l) => (l.some((x) => x.type === p.type && String(x.id) === String(p.id)) ? l : [...l, p]))
  const enregistrer = async () => {
    try { const r = await put(`/api/fichiers/${doc.id}/partages`, { partages, global }); onValide(`Partage enregistré${r.notifies ? ` : ${r.notifies} personne(s) prévenue(s)` : ''}.${r.document.global === 'en_attente' ? ' L\'accès global attend la validation de l\'administrateur.' : ''}`) } catch (e) { setErreur(e.message) }
  }
  return (
    <Modale titre={`Partager « ${doc.nom} »`} ouverte onFermer={onFermer} largeur={620}>
      <Alerte>{erreur}</Alerte>
      <p style={{ marginTop: 0, fontSize: '0.84rem', color: C.muted }}>Le document reste stocké une seule fois ; les personnes choisies peuvent le consulter et le télécharger, pas le modifier.</p>
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 12 }}>
        {!partages.length && <span style={{ fontSize: '0.84rem', color: C.muted }}>Aucun partage pour l'instant.</span>}
        {partages.map((p) => <Pastille key={`${p.type}-${p.id}`} couleur={C.blue} fond={C.blueLight}>{p.libelle || `${p.type} ${p.id}`} <button type="button" aria-label={`Retirer ${p.libelle}`} onClick={() => setPartages(partages.filter((x) => x !== p))} style={{ border: 'none', background: 'none', cursor: 'pointer', color: C.blue, padding: 0, marginLeft: 4 }}><X size={12} /></button></Pastille>)}
      </div>
      {role !== 'collaborateur' && (
        <div style={{ display: 'grid', gap: 10 }}>
          {(meta?.formations || []).length > 0 && <div><label style={etiquette} htmlFor="p-formation">Partager avec une formation (participants et formateurs)</label>
            <select id="p-formation" value="" onChange={(e) => { const f = meta.formations.find((x) => String(x.id) === e.target.value); if (f) ajouter({ type: 'formation', id: f.id, libelle: `Formation « ${f.titre} »` }) }} style={champ}><option value="">Choisir…</option>{meta.formations.map((f) => <option key={f.id} value={f.id}>{f.titre}</option>)}</select></div>}
          {(meta?.groupes || []).length > 0 && <div><label style={etiquette} htmlFor="p-groupe">Partager avec un groupe</label>
            <select id="p-groupe" value="" onChange={(e) => { const g = meta.groupes.find((x) => String(x.id) === e.target.value); if (g) ajouter({ type: 'groupe', id: g.id, libelle: `Groupe « ${g.nom} »` }) }} style={champ}><option value="">Choisir…</option>{meta.groupes.map((g) => <option key={g.id} value={g.id}>{g.nom}</option>)}</select></div>}
          {role === 'admin' && <div><label style={etiquette} htmlFor="p-role">Partager avec un rôle entier</label>
            <select id="p-role" value="" onChange={(e) => e.target.value && ajouter({ type: 'role', id: e.target.value, libelle: e.target.value === 'formateur' ? 'Tous les formateurs' : 'Tous les collaborateurs' })} style={champ}><option value="">Choisir…</option><option value="collaborateur">Tous les collaborateurs</option><option value="formateur">Tous les formateurs</option></select></div>}
          <div><label style={etiquette} htmlFor="p-personne">Partager avec des collaborateurs précis</label>
            <input id="p-personne" placeholder="Rechercher…" value={q} onChange={(e) => setQ(e.target.value)} style={champ} />
            <div style={{ maxHeight: 150, overflowY: 'auto', marginTop: 6, display: 'grid', gap: 4 }}>
              {personnes.map((p) => <Bouton key={p.id} variante="lien" style={{ justifyContent: 'flex-start' }} onClick={() => ajouter({ type: 'utilisateur', id: p.id, libelle: `${p.prenom} ${p.nom}` })}>+ {p.prenom} {p.nom} <span style={{ color: C.muted, fontWeight: 400 }}>· {p.email}</span></Bouton>)}
            </div>
          </div>
        </div>
      )}
      {role === 'collaborateur' && <p style={{ fontSize: '0.84rem', color: C.muted }}>Un collaborateur peut proposer un document en accès global ; l'administrateur valide.</p>}
      <label style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: '0.86rem', marginTop: 12 }}>
        <input type="checkbox" checked={global} onChange={(e) => setGlobal(e.target.checked)} /> <Globe2 size={15} />
        {role === 'admin' ? 'Accès global : visible par tous les utilisateurs' : 'Proposer en accès global (validation de l\'administrateur)'}
      </label>
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 14 }}>
        <Bouton variante="secondaire" onClick={onFermer}>Annuler</Bouton><Bouton onClick={enregistrer}>Enregistrer le partage</Bouton>
      </div>
    </Modale>
  )
}

function FicheDocument({ doc, role, onFermer, onMaj, onErreur }) {
  const champVersion = useRef(null)
  const [meta, setMeta] = useState(null)
  const [lien, setLien] = useState({ module: 'formation', id: '' })
  useEffect(() => { if (role !== 'collaborateur') get('/api/fichiers/meta').then(setMeta).catch(() => {}) }, [role])
  const nouvelleVersion = async (f) => {
    if (!f) return
    const fd = new FormData(); fd.append('fichier', f)
    try { const r = await api(`/api/fichiers/${doc.id}/versions`, { method: 'POST', body: fd, isForm: true }); onMaj(r.document, 'Nouvelle version enregistrée.') } catch (e) { onErreur(e.message) }
  }
  const lier = async () => {
    try { const r = await post(`/api/fichiers/${doc.id}/liens`, { module: lien.module, id: Number(lien.id) }); onMaj(r.document, `Document joint${r.notifies ? ` : ${r.notifies} participant(s) prévenu(s)` : ''}.`) } catch (e) { onErreur(e.message) }
  }
  const delier = async (l) => { try { const r = await del(`/api/fichiers/${doc.id}/liens/${l.module}/${l.id}`); onMaj(r.document, 'Lien retiré.') } catch (e) { onErreur(e.message) } }
  return (
    <Modale titre={doc.nom} ouverte onFermer={onFermer} largeur={720}>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 8, fontSize: '0.84rem', marginBottom: 14 }}>
        <div><span style={{ color: C.muted }}>Type</span><br />{doc.type}</div>
        <div><span style={{ color: C.muted }}>Taille</span><br />{tailleLisible(doc.taille)}</div>
        <div><span style={{ color: C.muted }}>Propriétaire</span><br />{doc.proprietaire}</div>
        <div><span style={{ color: C.muted }}>Catégorie</span><br />{doc.categorie}</div>
        <div><span style={{ color: C.muted }}>Ajouté le</span><br />{dateHeure(doc.creeLe)}</div>
        <div><span style={{ color: C.muted }}>Visibilité</span><br />{doc.global === 'approuve' ? 'Globale' : doc.global === 'en_attente' ? 'Globale (en attente)' : doc.partages.length ? 'Partagée' : 'Privée'}</div>
      </div>
      {doc.description && <p style={{ fontSize: '0.86rem' }}>{doc.description}</p>}

      <h3 style={{ fontSize: '0.92rem', color: C.navy, margin: '12px 0 6px' }}>Utilisé dans</h3>
      {!doc.references.length ? <p style={{ fontSize: '0.84rem', color: C.muted, margin: 0 }}>Aucun module.</p> : (
        <ul style={{ margin: 0, paddingLeft: 18, fontSize: '0.84rem' }}>
          {doc.references.map((r) => <li key={`${r.module}-${r.id}`}>{r.libelle} {role !== 'collaborateur' && doc.liens.some((l) => l.module === r.module && String(l.id) === String(r.id)) && <Bouton variante="lien" onClick={() => delier(r)}>Retirer</Bouton>}</li>)}
        </ul>
      )}
      {role !== 'collaborateur' && (
        <div style={{ display: 'flex', gap: 8, alignItems: 'flex-end', marginTop: 8, flexWrap: 'wrap' }}>
          <div><label style={etiquette} htmlFor="lien-module">Joindre à</label>
            <select id="lien-module" value={lien.module} onChange={(e) => setLien({ module: e.target.value, id: '' })} style={champ}><option value="formation">Une formation</option><option value="groupe">Un groupe</option></select></div>
          <div style={{ flex: 1, minWidth: 200 }}><label style={etiquette} htmlFor="lien-cible">{lien.module === 'formation' ? 'Formation' : 'Groupe'}</label>
            <select id="lien-cible" value={lien.id} onChange={(e) => setLien({ ...lien, id: e.target.value })} style={champ}><option value="">Choisir…</option>
              {(lien.module === 'formation' ? meta?.formations || [] : meta?.groupes || []).map((x) => <option key={x.id} value={x.id}>{x.titre || x.nom}</option>)}</select></div>
          <Bouton variante="secondaire" disabled={!lien.id} onClick={lier}><Link2 size={15} /> Joindre</Bouton>
        </div>
      )}

      <h3 style={{ fontSize: '0.92rem', color: C.navy, margin: '16px 0 6px' }}>Versions</h3>
      <ul style={{ margin: 0, paddingLeft: 0, listStyle: 'none', display: 'grid', gap: 4, fontSize: '0.84rem' }}>
        {doc.versions.map((v) => (
          <li key={v.numero} style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            <strong>v{v.numero}</strong> {v.nom} · {tailleLisible(v.taille)} · {dateHeure(v.date)} · {v.par} {v.courante && <Pastille couleur={C.success} fond="#DCFCE7">Courante</Pastille>}
            <Bouton variante="lien" aria-label={`Télécharger la version ${v.numero}`} onClick={() => telechargerFichier(`/api/fichiers/${doc.id}/telecharger?version=${v.numero}`, v.nom).catch((e) => onErreur(e.message))}><Download size={14} /></Bouton>
          </li>
        ))}
      </ul>
      {doc.droits.modifier && doc.statut === 'actif' && <>
        <Bouton variante="secondaire" style={{ marginTop: 8 }} onClick={() => champVersion.current?.click()}><Upload size={15} /> Déposer une nouvelle version</Bouton>
        <input ref={champVersion} type="file" hidden accept={`.${doc.extension}`} aria-label="Nouvelle version" onChange={(e) => { nouvelleVersion(e.target.files[0]); e.target.value = '' }} />
      </>}

      <h3 style={{ fontSize: '0.92rem', color: C.navy, margin: '16px 0 6px' }}>Historique</h3>
      <ul style={{ margin: 0, paddingLeft: 18, fontSize: '0.82rem', maxHeight: 200, overflowY: 'auto' }}>
        {doc.historique.map((h) => <li key={h.id}>{dateHeure(h.date)} — <strong>{h.libelle}</strong> par {h.par}</li>)}
      </ul>
    </Modale>
  )
}
