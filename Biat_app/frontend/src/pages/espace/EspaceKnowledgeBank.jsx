// Knowledge Bank dans les espaces Collaborateur et Formateur : recherche et
// questions avec sources sur les documents autorisés ; le formateur peut aussi
// proposer des documents (publiés après validation par un administrateur).
import React, { useCallback, useEffect, useState } from 'react'
import { Upload, Trash2 } from 'lucide-react'
import { get, del } from '../../services/apiClient.js'
import { useAuth } from '../../AuthContext.jsx'
import { C, champ, Bouton, Alerte, Carte, Chargement } from '../../components/ui/kit.jsx'
import { RechercheKB, DepotKB, ListeDocumentsKB, StatutDoc, useEtatKB, dateCourte } from '../../components/kb/KnowledgeBank.jsx'

export default function EspaceKnowledgeBank() {
  const { user } = useAuth()
  const formateur = user.role === 'formateur'
  const [etat, rechargerEtat] = useEtatKB()
  const [docs, setDocs] = useState(null)
  const [contributions, setContributions] = useState([])
  const [categorie, setCategorie] = useState('')
  const [visibilite, setVisibilite] = useState('')
  const [format, setFormat] = useState('')
  const [q, setQ] = useState('')
  const [erreur, setErreur] = useState('')
  const [succes, setSucces] = useState('')
  const [depot, setDepot] = useState(false)

  const charger = useCallback(async () => {
    try {
      const p = new URLSearchParams({ statut: 'publie', categorie, visibilite, format, q })
      const r = await get(`/api/kb/documents?${p}`)
      setDocs(r.documents)
      if (formateur) setContributions((await get('/api/kb/documents?mes=1')).documents)
    } catch (e) { setErreur(e.message) }
  }, [categorie, visibilite, format, q, formateur])
  useEffect(() => { charger() }, [charger])

  const retirer = async (d) => {
    try { await del(`/api/kb/documents/${d.id}`); setSucces('Contribution retirée.'); charger() } catch (e) { setErreur(e.message) }
  }

  return (
    <div style={{ display: 'grid', gap: 18, maxWidth: 1100 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', gap: 12, flexWrap: 'wrap' }}>
        <div>
          <h1 style={{ fontSize: '1.5rem', fontWeight: 800, color: C.navy, margin: 0 }}>Knowledge Bank</h1>
          <p style={{ color: C.muted, margin: '6px 0 0' }}>Documents de référence de la BIAT Skills Academy. Les réponses de l'assistant s'appuient uniquement sur ces documents et citent leurs sources.</p>
        </div>
        {formateur && <Bouton onClick={() => setDepot(true)} disabled={!etat}><Upload size={15} /> Ajouter un document</Bouton>}
      </div>
      <Alerte>{erreur}</Alerte>
      <Alerte type="succes">{succes}</Alerte>

      <RechercheKB etat={etat} />

      {formateur && contributions.length > 0 && (
        <Carte titre="Mes contributions">
          <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'grid', gap: 8 }}>
            {contributions.map((d) => (
              <li key={d.id} style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap', fontSize: '0.86rem' }}>
                <strong style={{ color: C.navy }}>{d.titre}</strong> <StatutDoc statut={d.statut} />
                <span style={{ color: C.muted }}>proposé le {dateCourte(d.depose.le)}</span>
                {d.decision && d.decision.decision === 'rejete' && d.decision.commentaire && <span style={{ color: C.danger }}>Motif : {d.decision.commentaire}</span>}
                {d.statut === 'en_attente' && <Bouton variante="lien" style={{ color: C.danger }} onClick={() => retirer(d)}><Trash2 size={14} /> Retirer</Bouton>}
              </li>
            ))}
          </ul>
        </Carte>
      )}

      <div>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap', marginBottom: 10 }}>
          <h2 style={{ fontSize: '1.05rem', color: C.navy, margin: 0 }}>Documents disponibles</h2>
          <span style={{ flex: 1 }} />
          <input aria-label="Filtrer par titre" placeholder="Titre, mot-clé…" value={q} onChange={(e) => setQ(e.target.value)} style={{ ...champ, width: 200 }} />
          <select aria-label="Visibilité" value={visibilite} onChange={(e) => setVisibilite(e.target.value)} style={{ ...champ, width: 'auto' }}>
            <option value="">Toutes les visibilités</option><option value="personnel">Personnel</option><option value="partage">Partagé (formation / groupe)</option><option value="global">Global</option>
          </select>
          <select aria-label="Format" value={format} onChange={(e) => setFormat(e.target.value)} style={{ ...champ, width: 'auto' }}>
            <option value="">Tous les formats</option>{(etat?.formats || []).map((f) => <option key={f} value={f}>{f.toUpperCase()}</option>)}
          </select>
          {etat && etat.categories.length > 0 && (
            <select aria-label="Catégorie" value={categorie} onChange={(e) => setCategorie(e.target.value)} style={{ ...champ, width: 'auto' }}>
              <option value="">Toutes les catégories</option>
              {etat.categories.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          )}
        </div>
        {docs === null ? <Chargement /> : <ListeDocumentsKB documents={docs} />}
      </div>

      {formateur && (
        <DepotKB ouverte={depot} etat={etat} role="formateur" onFermer={() => setDepot(false)}
          onDepose={(d) => { setDepot(false); setSucces(`« ${d.titre} » a été transmis pour validation.`); charger(); rechargerEtat() }} />
      )}
    </div>
  )
}
