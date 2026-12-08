// Administration — Knowledge Bank BIAT : dépôts, validation des contributions,
// versions, droits d'accès, embeddings, recherche et questions avec sources.
import React, { useCallback, useEffect, useState } from 'react'
import { Upload, CheckCircle2, XCircle, Archive, RefreshCw, Trash2, Download, FilePlus2 } from 'lucide-react'
import { get, post, put, del } from '../../services/apiClient.js'
import { C, champ, etiquette, Bouton, Alerte, Modale, Confirmation, Carte, Chargement } from '../../components/ui/kit.jsx'
import { RechercheKB, DepotKB, ListeDocumentsKB, StatutDoc, STATUTS_DOC, ETATS_EMBEDDINGS, useEtatKB, telecharger, tailleLisible, dateCourte } from '../../components/kb/KnowledgeBank.jsx'

function FicheDocument({ id, etat, onChange, onFermer, onNouvelleVersion }) {
  const [donnees, setDonnees] = useState(null)
  const [meta, setMeta] = useState(null)
  const [erreur, setErreur] = useState('')
  const [succes, setSucces] = useState('')
  const [chargement, setChargement] = useState('')
  const [rejet, setRejet] = useState(false)
  const [motif, setMotif] = useState('')
  const [suppression, setSuppression] = useState(false)

  const charger = useCallback(async () => {
    try {
      const r = await get(`/api/kb/documents/${id}`)
      setDonnees(r)
      setMeta({ titre: r.document.titre, description: r.document.description || '', categorie: r.document.categorie || '', tags: (r.document.tags || []).join(', '), lecteurs: r.document.rolesAutorises })
    } catch (e) { setErreur(e.message) }
  }, [id])
  useEffect(() => { charger() }, [charger])

  const agir = async (nom, appel, message) => {
    setErreur(''); setSucces(''); setChargement(nom)
    try { await appel(); setSucces(message); await charger(); onChange() } catch (e) { setErreur(e.message) } finally { setChargement('') }
  }
  if (!donnees) return erreur ? <Alerte>{erreur}</Alerte> : <Chargement />
  const d = donnees.document
  const emb = d.embeddings || { etat: 'absent' }
  const basculer = (r) => setMeta((x) => ({ ...x, lecteurs: x.lecteurs.includes(r) ? x.lecteurs.filter((y) => y !== r) : [...x.lecteurs, r] }))

  return (
    <div style={{ display: 'grid', gap: 14 }}>
      <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
        <StatutDoc statut={d.statut} />
        <span style={{ fontSize: '0.82rem', color: C.muted }}>Version {d.version} · {d.fichier.nom} · {d.fichier.format.toUpperCase()} · {tailleLisible(d.fichier.taille)} · {d.nbExtraits} extrait(s)</span>
      </div>
      <Alerte>{erreur}</Alerte>
      <Alerte type="succes">{succes}</Alerte>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 12, fontSize: '0.84rem' }}>
        <div><div style={etiquette}>Déposé par</div>{d.depose.nom} ({d.depose.role}), le {dateCourte(d.depose.le)}</div>
        <div><div style={etiquette}>Décision</div>{d.decision ? `${STATUTS_DOC[d.decision.decision] ? STATUTS_DOC[d.decision.decision].libelle : d.decision.decision} par ${d.decision.nom}, le ${dateCourte(d.decision.le)}${d.decision.commentaire ? ` — « ${d.decision.commentaire} »` : ''}` : 'En attente'}</div>
        <div>
          <div style={etiquette}>Recherche sémantique</div>
          {ETATS_EMBEDDINGS[emb.etat] || emb.etat}{emb.modele ? ` (${emb.modele})` : ''}{emb.erreur ? ` — ${emb.erreur}` : ''}
          {d.statut === 'publie' && etat && etat.rechercheSemantique && emb.etat !== 'ok' && (
            <div><Bouton variante="lien" chargement={chargement === 'emb'} onClick={() => agir('emb', () => post(`/api/kb/documents/${d.id}/embeddings`), 'Embeddings calculés.')}><RefreshCw size={14} /> Calculer</Bouton></div>
          )}
          {etat && !etat.rechercheSemantique && <div style={{ color: C.muted, fontSize: '0.78rem' }}>Aucun modèle d'embeddings configuré : recherche par mots-clés.</div>}
        </div>
      </div>

      {d.apercu && d.apercu.length > 0 && (
        <details>
          <summary style={{ cursor: 'pointer', fontWeight: 600, color: C.navy, fontSize: '0.86rem' }}>Aperçu du texte extrait</summary>
          {d.apercu.map((a, i) => <p key={i} style={{ fontSize: '0.82rem', color: C.text, background: C.gray50, padding: 10, borderRadius: 8, whiteSpace: 'pre-wrap' }}>{a.reference ? <strong>{a.reference} : </strong> : null}{a.texte}</p>)}
        </details>
      )}

      {meta && (
        <Carte titre="Fiche">
          <div style={{ display: 'grid', gap: 10 }}>
            <div><label style={etiquette} htmlFor="m-titre">Titre</label><input id="m-titre" value={meta.titre} onChange={(e) => setMeta({ ...meta, titre: e.target.value })} style={champ} /></div>
            <div><label style={etiquette} htmlFor="m-desc">Description</label><textarea id="m-desc" rows={2} value={meta.description} onChange={(e) => setMeta({ ...meta, description: e.target.value })} style={champ} /></div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
              <div><label style={etiquette} htmlFor="m-cat">Catégorie</label><input id="m-cat" value={meta.categorie} onChange={(e) => setMeta({ ...meta, categorie: e.target.value })} style={champ} /></div>
              <div><label style={etiquette} htmlFor="m-tags">Mots-clés</label><input id="m-tags" value={meta.tags} onChange={(e) => setMeta({ ...meta, tags: e.target.value })} style={champ} /></div>
            </div>
            <div style={{ fontSize: '0.86rem' }}>
              <span style={{ ...etiquette, display: 'inline', marginRight: 10 }}>Accessible aux</span>
              {[['collaborateur', 'Collaborateurs'], ['formateur', 'Formateurs']].map(([r, l]) => (
                <label key={r} style={{ marginRight: 14 }}><input type="checkbox" checked={meta.lecteurs.includes(r)} onChange={() => basculer(r)} /> {l}</label>
              ))}
            </div>
            <div><Bouton variante="secondaire" chargement={chargement === 'meta'} onClick={() => agir('meta', () => put(`/api/kb/documents/${d.id}`, { ...meta, tags: meta.tags.split(',').map((t) => t.trim()).filter(Boolean), rolesAutorises: meta.lecteurs }), 'Fiche enregistrée.')}>Enregistrer la fiche</Bouton></div>
          </div>
        </Carte>
      )}

      {donnees.versions.length > 1 && (
        <Carte titre="Versions">
          <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'grid', gap: 6, fontSize: '0.84rem' }}>
            {donnees.versions.map((v) => (
              <li key={v.id} style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
                <strong>v{v.version}</strong> <StatutDoc statut={v.statut} /> <span style={{ color: C.muted }}>{v.fichier} · {v.depose.nom}, {dateCourte(v.depose.le)}</span>
              </li>
            ))}
          </ul>
        </Carte>
      )}

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, justifyContent: 'space-between', paddingTop: 12, borderTop: `1px solid ${C.border}` }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          {d.statut === 'en_attente' && <>
            <Bouton chargement={chargement === 'publier'} onClick={() => agir('publier', () => post(`/api/kb/documents/${d.id}/decision`, { decision: 'publier' }), 'Document publié.')}><CheckCircle2 size={15} /> Valider et publier</Bouton>
            <Bouton variante="secondaire" onClick={() => { setMotif(''); setRejet(true) }}><XCircle size={15} /> Rejeter</Bouton>
          </>}
          {d.statut === 'publie' && <>
            <Bouton variante="secondaire" onClick={() => onNouvelleVersion(d)}><FilePlus2 size={15} /> Nouvelle version</Bouton>
            <Bouton variante="secondaire" chargement={chargement === 'archiver'} onClick={() => agir('archiver', () => post(`/api/kb/documents/${d.id}/archiver`), 'Document archivé : il ne sort plus dans les recherches.')}><Archive size={15} /> Archiver</Bouton>
          </>}
          <Bouton variante="secondaire" onClick={() => telecharger(d).catch((e) => setErreur(e.message))}><Download size={15} /> Télécharger</Bouton>
          {d.statut !== 'publie' && <Bouton variante="lien" style={{ color: C.danger }} onClick={() => setSuppression(true)}><Trash2 size={15} /> Supprimer</Bouton>}
        </div>
        <Bouton variante="secondaire" onClick={onFermer}>Fermer</Bouton>
      </div>

      <Modale titre="Rejeter la contribution" ouverte={rejet} onFermer={() => setRejet(false)} largeur={440}>
        <label style={etiquette} htmlFor="kb-motif">Motif (communiqué au formateur)</label>
        <textarea id="kb-motif" rows={3} value={motif} onChange={(e) => setMotif(e.target.value)} style={champ} />
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 12 }}>
          <Bouton variante="secondaire" onClick={() => setRejet(false)}>Retour</Bouton>
          <Bouton variante="danger" disabled={!motif.trim()} chargement={chargement === 'rejeter'}
            onClick={() => { setRejet(false); agir('rejeter', () => post(`/api/kb/documents/${d.id}/decision`, { decision: 'rejeter', commentaire: motif }), 'Contribution rejetée.') }}>Rejeter</Bouton>
        </div>
      </Modale>
      <Confirmation ouverte={suppression} titre="Supprimer le document" danger libelle="Supprimer" message={`« ${d.titre} » (version ${d.version}) et son fichier seront supprimés définitivement.`}
        onAnnuler={() => setSuppression(false)} onConfirmer={async () => { setSuppression(false); try { await del(`/api/kb/documents/${d.id}`); onChange(); onFermer() } catch (e) { setErreur(e.message) } }} />
    </div>
  )
}

export default function AdminKnowledgeBank() {
  const [etat, rechargerEtat] = useEtatKB()
  const [onglet, setOnglet] = useState('documents')
  const [docs, setDocs] = useState(null)
  const [filtre, setFiltre] = useState('')
  const [q, setQ] = useState('')
  const [erreur, setErreur] = useState('')
  const [depot, setDepot] = useState(false)
  const [versionDe, setVersionDe] = useState(null)
  const [ouvert, setOuvert] = useState(null)
  const [succes, setSucces] = useState('')

  const charger = useCallback(async () => {
    try {
      const r = await get(`/api/kb/documents?statut=${filtre}&q=${encodeURIComponent(q)}`)
      setDocs(r.documents); setErreur('')
    } catch (e) { setErreur(e.message) }
  }, [filtre, q])
  useEffect(() => { charger() }, [charger])
  const toutRecharger = () => { charger(); rechargerEtat() }

  const compteurs = (etat && etat.compteurs) || {}
  const total = Object.values(compteurs).reduce((a, b) => a + b, 0)
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h1 style={{ fontSize: '1.5rem', fontWeight: 800, color: C.navy, margin: 0 }}>Knowledge Bank</h1>
          <p style={{ fontSize: '0.88rem', color: C.muted, margin: '4px 0 0' }}>
            {total} document(s){compteurs.en_attente ? ` · ${compteurs.en_attente} contribution(s) à valider` : ''}
            {etat ? ` · ${etat.rechercheSemantique ? 'recherche sémantique active' : 'recherche par mots-clés (aucun modèle d\'embeddings)'}` : ''}
          </p>
        </div>
        <Bouton onClick={() => { setVersionDe(null); setDepot(true) }} disabled={!etat}><Upload size={15} /> Déposer un document</Bouton>
      </div>
      <Alerte>{erreur}</Alerte>
      <Alerte type="succes">{succes}</Alerte>

      <div role="tablist" style={{ display: 'flex', gap: 4, borderBottom: `1px solid ${C.border}` }}>
        {[['documents', 'Documents'], ['recherche', 'Rechercher et interroger']].map(([k, l]) => (
          <button key={k} role="tab" aria-selected={onglet === k} onClick={() => setOnglet(k)} style={{
            padding: '8px 14px', background: 'none', border: 'none', cursor: 'pointer', fontFamily: 'inherit', fontWeight: 600, fontSize: '0.88rem',
            color: onglet === k ? C.orange : C.muted, borderBottom: `2px solid ${onglet === k ? C.orange : 'transparent'}`,
          }}>{l}</button>
        ))}
      </div>

      {onglet === 'recherche' && <RechercheKB etat={etat} />}
      {onglet === 'documents' && (
        <>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
            {[['', 'Tous', total], ...Object.entries(STATUTS_DOC).map(([k, v]) => [k, v.libelle, compteurs[k] || 0])].map(([k, l, n]) => (
              <button key={k || 'tous'} onClick={() => setFiltre(k)} aria-pressed={filtre === k} style={{
                padding: '6px 12px', borderRadius: 999, cursor: 'pointer', fontFamily: 'inherit', fontSize: '0.8rem', fontWeight: 600,
                border: `1.5px solid ${filtre === k ? C.navy : C.border}`, background: filtre === k ? C.navy : C.white, color: filtre === k ? C.white : C.text,
              }}>{l} · {n}</button>
            ))}
            <input aria-label="Filtrer les documents" placeholder="Titre, catégorie, mot-clé…" value={q} onChange={(e) => setQ(e.target.value)} style={{ ...champ, marginLeft: 'auto', maxWidth: 300 }} />
          </div>
          {docs === null ? <Chargement /> : <ListeDocumentsKB documents={docs} onOuvrir={(d) => setOuvert(d)} colonnesAdmin />}
        </>
      )}

      <DepotKB ouverte={depot} etat={etat} role="admin" versionDe={versionDe} onFermer={() => setDepot(false)}
        onDepose={(d) => { setDepot(false); setSucces(versionDe ? `Version ${d.version} publiée ; la précédente est archivée.` : `« ${d.titre} » est publié (${d.nbExtraits} extrait(s)).`); setOuvert(null); toutRecharger() }} />
      <Modale titre={ouvert ? ouvert.titre : ''} ouverte={!!ouvert} onFermer={() => setOuvert(null)} largeur={860}>
        {ouvert && <FicheDocument id={ouvert.id} etat={etat} onChange={toutRecharger} onFermer={() => setOuvert(null)}
          onNouvelleVersion={(d) => { setOuvert(null); setVersionDe(d); setDepot(true) }} />}
      </Modale>
    </div>
  )
}
