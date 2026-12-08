// Administration — Paramètres IA : fournisseurs, modèles, modèle par
// fonctionnalité, quotas, consommation et essai. Réservé à l'administrateur.
// Les clés API sont saisies ici puis chiffrées par le serveur : elles ne sont
// jamais renvoyées au navigateur (seuls les 4 derniers caractères s'affichent).
import React, { useCallback, useEffect, useState } from 'react'
import { Plug, Cpu, GitBranch, Gauge, FlaskConical, Plus, Pencil, Trash2, CheckCircle2, XCircle, RefreshCw, AlertTriangle, Send } from 'lucide-react'
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts'
import { get, post, put, del } from '../../services/apiClient.js'
import { C, champ, etiquette, Bouton, Alerte, Modale, Confirmation, Pastille, Carte, Chargement } from '../../components/ui/kit.jsx'
import { BandeauIA, TableauModulesIA } from '../../components/ia/EtatIA.jsx'

const ONGLETS = [
  ['fournisseurs', 'Fournisseurs', Plug], ['modeles', 'Modèles', Cpu], ['fonctionnalites', 'Fonctionnalités', GitBranch],
  ['consommation', 'Quotas et consommation', Gauge], ['essai', 'Essai', FlaskConical],
]
const dateFr = (d) => (d ? new Date(d).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' }) : '—')
const libelleTache = (etat, c) => (c === 'essai' ? 'Essai administrateur' : etat.taches.find((x) => x.code === c)?.libelle || c)
const nb = (n) => (n ?? 0).toLocaleString('fr-FR')
const th = { textAlign: 'left', padding: '9px 10px', fontSize: '0.72rem', color: C.muted, textTransform: 'uppercase', borderBottom: `1px solid ${C.border}` }
const td = { padding: '9px 10px', borderBottom: `1px solid ${C.border}`, fontSize: '0.86rem', color: C.text, verticalAlign: 'middle' }
const icone = { background: 'none', border: 'none', cursor: 'pointer', color: C.blue, padding: 5 }

function Champ({ label, children, aide }) {
  return (
    <div>
      <label style={etiquette}>{label}</label>
      {children}
      {aide && <p style={{ fontSize: '0.74rem', color: C.muted, margin: '4px 0 0' }}>{aide}</p>}
    </div>
  )
}

/* ---------------- Fournisseurs ---------------- */
function FormFournisseur({ etat, initial, onFini }) {
  const creation = !initial.id
  const [f, setF] = useState({ nom: initial.nom || '', type: initial.type || 'openai', baseUrl: initial.baseUrl || '', cle: '', actif: initial.actif !== false })
  const [erreur, setErreur] = useState('')
  const [charge, setCharge] = useState(false)
  const type = etat.types.find((t) => t.code === f.type)
  const envoyer = async (e) => {
    e.preventDefault(); setErreur(''); setCharge(true)
    try {
      const corps = { ...f }
      if (!corps.cle) delete corps.cle
      if (creation) await post('/api/admin/ai/providers', corps)
      else await put(`/api/admin/ai/providers/${initial.id}`, corps)
      onFini(creation ? 'Fournisseur ajouté.' : 'Fournisseur mis à jour.')
    } catch (err) { setErreur(err.message) } finally { setCharge(false) }
  }
  return (
    <form onSubmit={envoyer} style={{ display: 'grid', gap: 12 }}>
      <Alerte>{erreur}</Alerte>
      <Champ label="Type de fournisseur">
        <select value={f.type} disabled={!creation} onChange={(e) => setF({ ...f, type: e.target.value })} style={champ}>
          {etat.types.map((t) => <option key={t.code} value={t.code}>{t.libelle}</option>)}
        </select>
      </Champ>
      <Champ label="Nom affiché"><input required value={f.nom} onChange={(e) => setF({ ...f, nom: e.target.value })} style={champ} placeholder="Ex. OpenAI production" /></Champ>
      <Champ label="URL de base" aide={type?.urlDefaut ? `Vide = ${type.urlDefaut}` : 'Obligatoire, ex. http://localhost:4000/v1 pour LiteLLM ou http://localhost:11434/v1 pour Ollama.'}>
        <input value={f.baseUrl} onChange={(e) => setF({ ...f, baseUrl: e.target.value })} style={champ} placeholder={type?.urlDefaut || 'https://…'} />
      </Champ>
      <Champ label={creation ? 'Clé API' : 'Nouvelle clé API'} aide={creation ? 'Chiffrée par le serveur, jamais réaffichée.' : `Clé actuelle : ${initial.cleIndice || 'aucune'}. Laissez vide pour la conserver.`}>
        <input type="password" autoComplete="off" value={f.cle} onChange={(e) => setF({ ...f, cle: e.target.value })} style={champ} />
      </Champ>
      <label style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: '0.88rem' }}>
        <input type="checkbox" checked={f.actif} onChange={(e) => setF({ ...f, actif: e.target.checked })} /> Fournisseur actif
      </label>
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
        <Bouton type="button" variante="secondaire" onClick={() => onFini(null)}>Annuler</Bouton>
        <Bouton type="submit" chargement={charge}>{creation ? 'Ajouter' : 'Enregistrer'}</Bouton>
      </div>
    </form>
  )
}

function OngletFournisseurs({ etat, recharger, notifier, setErreur }) {
  const [edition, setEdition] = useState(null)
  const [suppr, setSuppr] = useState(null)
  const [test, setTest] = useState({})
  const tester = async (f) => {
    setTest((t) => ({ ...t, [f.id]: true }))
    try {
      const r = await post(`/api/admin/ai/providers/${f.id}/test`)
      notifier(r.statut.message, !r.success)
      recharger()
    } catch (e) { setErreur(e.message) } finally { setTest((t) => ({ ...t, [f.id]: false })) }
  }
  const libelleType = (code) => etat.types.find((t) => t.code === code)?.libelle || code
  return (
    <Carte titre="Fournisseurs IA" action={<Bouton onClick={() => setEdition({})} disabled={!etat.cleMaitreConfiguree}><Plus size={15} /> Ajouter</Bouton>}>
      {etat.fournisseurs.length === 0 ? <p style={{ color: C.muted }}>Aucun fournisseur. Ajoutez-en un pour activer les fonctionnalités IA.</p> : (
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: 760 }}>
            <thead><tr>{['Nom', 'Type', 'URL', 'Clé', 'Statut de connexion', ''].map((h) => <th key={h} style={th}>{h}</th>)}</tr></thead>
            <tbody>{etat.fournisseurs.map((f) => (
              <tr key={f.id} style={{ opacity: f.actif === false ? 0.55 : 1 }}>
                <td style={{ ...td, fontWeight: 700, color: C.navy }}>{f.nom}{f.actif === false && ' (inactif)'}</td>
                <td style={td}>{libelleType(f.type)}</td>
                <td style={{ ...td, color: C.muted, fontSize: '0.8rem' }}>{f.baseUrl || 'par défaut'}</td>
                <td style={td}>{f.cleIndice || '—'}</td>
                <td style={td}>
                  {!f.statut ? <span style={{ color: C.muted }}>Non testé</span> : (
                    <span style={{ display: 'inline-flex', gap: 6, alignItems: 'center', color: f.statut.ok ? C.success : C.danger }} title={f.statut.message}>
                      {f.statut.ok ? <CheckCircle2 size={15} /> : <XCircle size={15} />} {f.statut.ok ? 'Connecté' : 'Échec'} · {dateFr(f.statut.testeLe)}
                    </span>
                  )}
                </td>
                <td style={{ ...td, textAlign: 'right', whiteSpace: 'nowrap' }}>
                  <Bouton variante="secondaire" chargement={test[f.id]} onClick={() => tester(f)} style={{ padding: '6px 10px' }}>Tester</Bouton>
                  <button style={icone} title="Modifier" aria-label="Modifier" onClick={() => setEdition(f)}><Pencil size={16} /></button>
                  <button style={{ ...icone, color: C.danger }} title="Supprimer" aria-label="Supprimer" onClick={() => setSuppr(f)}><Trash2 size={16} /></button>
                </td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      )}
      <Modale titre={edition?.id ? 'Modifier le fournisseur' : 'Ajouter un fournisseur'} ouverte={!!edition} onFermer={() => setEdition(null)}>
        {edition && <FormFournisseur etat={etat} initial={edition} onFini={(msg) => { setEdition(null); if (msg) { notifier(msg); recharger() } }} />}
      </Modale>
      <Confirmation ouverte={!!suppr} titre="Supprimer le fournisseur" danger libelle="Supprimer"
        message={`Supprimer « ${suppr?.nom} » et sa clé API ?`} onAnnuler={() => setSuppr(null)}
        onConfirmer={async () => { try { await del(`/api/admin/ai/providers/${suppr.id}`); notifier('Fournisseur supprimé.'); recharger() } catch (e) { setErreur(e.message) } setSuppr(null) }} />
    </Carte>
  )
}

/* ---------------- Modèles ---------------- */
function FormModele({ etat, initial, onFini }) {
  const creation = !initial.id
  const [f, setF] = useState({
    providerId: initial.providerId || etat.fournisseurs[0]?.id || '', modele: initial.modele || '', libelle: initial.libelle || '',
    usage: initial.usage || 'texte', prixEntree: initial.prixEntree ?? '', prixSortie: initial.prixSortie ?? '', maxTokens: initial.maxTokens ?? '', actif: initial.actif !== false,
  })
  const [dispo, setDispo] = useState(null)
  const [erreur, setErreur] = useState('')
  const [charge, setCharge] = useState(false)
  const chargerDispo = async () => {
    setErreur(''); setDispo('chargement')
    try { setDispo((await post(`/api/admin/ai/providers/${f.providerId}/test`)).modelesDisponibles || []) } catch (e) { setErreur(e.message); setDispo(null) }
  }
  const envoyer = async (e) => {
    e.preventDefault(); setErreur(''); setCharge(true)
    try {
      if (creation) await post('/api/admin/ai/models', f)
      else await put(`/api/admin/ai/models/${initial.id}`, f)
      onFini(creation ? 'Modèle ajouté.' : 'Modèle mis à jour.')
    } catch (err) { setErreur(err.message) } finally { setCharge(false) }
  }
  const g = { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }
  return (
    <form onSubmit={envoyer} style={{ display: 'grid', gap: 12 }}>
      <Alerte>{erreur}</Alerte>
      <div style={g}>
        <Champ label="Fournisseur">
          <select value={f.providerId} onChange={(e) => { setF({ ...f, providerId: e.target.value }); setDispo(null) }} style={champ} required>
            {etat.fournisseurs.map((p) => <option key={p.id} value={p.id}>{p.nom}</option>)}
          </select>
        </Champ>
        <Champ label="Usage">
          <select value={f.usage} onChange={(e) => setF({ ...f, usage: e.target.value })} style={champ}>
            <option value="texte">Génération de texte</option><option value="embeddings">Embeddings (recherche sémantique)</option>
          </select>
        </Champ>
      </div>
      <Champ label="Identifiant du modèle" aide="Tel que le fournisseur le nomme. « Lister » interroge le fournisseur.">
        <div style={{ display: 'flex', gap: 8 }}>
          <input required value={f.modele} onChange={(e) => setF({ ...f, modele: e.target.value })} style={champ} list="modeles-dispo" />
          <Bouton type="button" variante="secondaire" onClick={chargerDispo} chargement={dispo === 'chargement'} disabled={!f.providerId}>Lister</Bouton>
        </div>
        {Array.isArray(dispo) && <datalist id="modeles-dispo">{dispo.map((m) => <option key={m.id} value={m.id}>{m.libelle}</option>)}</datalist>}
        {Array.isArray(dispo) && <p style={{ fontSize: '0.74rem', color: C.success, margin: '4px 0 0' }}>{dispo.length} modèle(s) proposés dans la liste.</p>}
      </Champ>
      <Champ label="Libellé"><input value={f.libelle} onChange={(e) => setF({ ...f, libelle: e.target.value })} style={champ} /></Champ>
      <div style={{ ...g, gridTemplateColumns: '1fr 1fr 1fr' }}>
        <Champ label={`Prix entrée / 1M tokens (${etat.reglages.devise})`}><input type="number" min="0" step="any" value={f.prixEntree} onChange={(e) => setF({ ...f, prixEntree: e.target.value })} style={champ} /></Champ>
        <Champ label={`Prix sortie / 1M tokens (${etat.reglages.devise})`}><input type="number" min="0" step="any" value={f.prixSortie} onChange={(e) => setF({ ...f, prixSortie: e.target.value })} style={champ} /></Champ>
        <Champ label="Tokens max. en sortie"><input type="number" min="1" value={f.maxTokens} onChange={(e) => setF({ ...f, maxTokens: e.target.value })} style={champ} /></Champ>
      </div>
      <p style={{ fontSize: '0.75rem', color: C.muted, margin: 0 }}>Les prix servent à estimer les coûts. Reprenez les tarifs publiés par le fournisseur ; sans prix, le coût n'est pas estimé.</p>
      <label style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: '0.88rem' }}>
        <input type="checkbox" checked={f.actif} onChange={(e) => setF({ ...f, actif: e.target.checked })} /> Modèle actif
      </label>
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
        <Bouton type="button" variante="secondaire" onClick={() => onFini(null)}>Annuler</Bouton>
        <Bouton type="submit" chargement={charge}>{creation ? 'Ajouter' : 'Enregistrer'}</Bouton>
      </div>
    </form>
  )
}

function OngletModeles({ etat, recharger, notifier, setErreur }) {
  const [edition, setEdition] = useState(null)
  const [suppr, setSuppr] = useState(null)
  const fournisseur = (id) => etat.fournisseurs.find((f) => String(f.id) === String(id))?.nom || '—'
  const defaut = String(etat.reglages.modeleDefautId)
  const definirDefaut = async (m) => {
    try { await put('/api/admin/ai/settings', { modeleDefautId: m.id }); notifier(`« ${m.libelle || m.modele} » est le modèle par défaut.`); recharger() } catch (e) { setErreur(e.message) }
  }
  return (
    <Carte titre="Modèles" action={<Bouton onClick={() => setEdition({})} disabled={etat.fournisseurs.length === 0}><Plus size={15} /> Ajouter</Bouton>}>
      {etat.modeles.length === 0 ? <p style={{ color: C.muted }}>Aucun modèle. Ajoutez d'abord un fournisseur, puis ses modèles.</p> : (
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: 760 }}>
            <thead><tr>{['Modèle', 'Fournisseur', 'Usage', `Prix entrée / sortie (${etat.reglages.devise} / 1M)`, '', ''].map((h, i) => <th key={i} style={th}>{h}</th>)}</tr></thead>
            <tbody>{etat.modeles.map((m) => (
              <tr key={m.id} style={{ opacity: m.actif === false ? 0.55 : 1 }}>
                <td style={td}><div style={{ fontWeight: 700, color: C.navy }}>{m.libelle || m.modele}</div><div style={{ fontSize: '0.78rem', color: C.muted }}>{m.modele}</div></td>
                <td style={td}>{fournisseur(m.providerId)}</td>
                <td style={td}>{m.usage === 'embeddings' ? 'Embeddings' : 'Texte'}</td>
                <td style={td}>{m.prixEntree ?? '—'} / {m.prixSortie ?? '—'}</td>
                <td style={td}>{String(m.id) === defaut
                  ? <Pastille couleur={C.success} fond="#DCFCE7">Par défaut</Pastille>
                  : m.usage !== 'embeddings' && <Bouton variante="lien" onClick={() => definirDefaut(m)}>Définir par défaut</Bouton>}</td>
                <td style={{ ...td, textAlign: 'right', whiteSpace: 'nowrap' }}>
                  <button style={icone} title="Modifier" aria-label="Modifier" onClick={() => setEdition(m)}><Pencil size={16} /></button>
                  <button style={{ ...icone, color: C.danger }} title="Supprimer" aria-label="Supprimer" onClick={() => setSuppr(m)}><Trash2 size={16} /></button>
                </td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      )}
      <Modale titre={edition?.id ? 'Modifier le modèle' : 'Ajouter un modèle'} ouverte={!!edition} onFermer={() => setEdition(null)} largeur={620}>
        {edition && <FormModele etat={etat} initial={edition} onFini={(msg) => { setEdition(null); if (msg) { notifier(msg); recharger() } }} />}
      </Modale>
      <Confirmation ouverte={!!suppr} titre="Supprimer le modèle" danger libelle="Supprimer"
        message={`Supprimer « ${suppr?.libelle || suppr?.modele} » ?`} onAnnuler={() => setSuppr(null)}
        onConfirmer={async () => { try { await del(`/api/admin/ai/models/${suppr.id}`); notifier('Modèle supprimé.'); recharger() } catch (e) { setErreur(e.message) } setSuppr(null) }} />
    </Carte>
  )
}

/* ---------------- Fonctionnalités ---------------- */
function OngletFonctionnalites({ etat, recharger, notifier, setErreur }) {
  const [routes, setRoutes] = useState(etat.reglages.routes || {})
  const [charge, setCharge] = useState(false)
  const texte = etat.modeles.filter((m) => m.usage !== 'embeddings')
  const emb = etat.modeles.filter((m) => m.usage === 'embeddings')
  const defaut = etat.modeles.find((m) => String(m.id) === String(etat.reglages.modeleDefautId))
  const maj = (tache, k, v) => setRoutes((r) => ({ ...r, [tache]: { ...(r[tache] || {}), [k]: v || null } }))
  const enregistrer = async () => {
    setCharge(true)
    try { await put('/api/admin/ai/settings', { routes }); notifier('Affectation des modèles enregistrée.'); recharger() } catch (e) { setErreur(e.message) } finally { setCharge(false) }
  }
  return (
    <Carte titre="Modèle utilisé par chaque fonctionnalité" action={<Bouton onClick={enregistrer} chargement={charge}>Enregistrer</Bouton>}>
      <p style={{ color: C.muted, fontSize: '0.86rem', marginTop: 0 }}>
        Sans choix, la fonctionnalité utilise le modèle par défaut ({defaut ? defaut.libelle || defaut.modele : 'aucun défini'}).
        Le modèle de secours est utilisé si le principal est indisponible.
      </p>
      <div style={{ overflowX: 'auto' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: 680 }}>
          <thead><tr>{['Fonctionnalité', 'Modèle principal', 'Modèle de secours'].map((h) => <th key={h} style={th}>{h}</th>)}</tr></thead>
          <tbody>{etat.taches.map((t) => {
            const liste = t.code === 'embeddings' ? emb : texte
            const r = routes[t.code] || {}
            return (
              <tr key={t.code}>
                <td style={td}><div style={{ fontWeight: 600, color: C.navy }}>{t.libelle}</div></td>
                {['principalId', 'secoursId'].map((k) => (
                  <td key={k} style={td}>
                    <select aria-label={`${t.libelle} — ${k === 'principalId' ? 'principal' : 'secours'}`} value={r[k] || ''} onChange={(e) => maj(t.code, k, e.target.value)} style={champ}>
                      <option value="">{k === 'principalId' ? (t.code === 'embeddings' ? '— Aucun —' : 'Modèle par défaut') : '— Aucun —'}</option>
                      {liste.map((m) => <option key={m.id} value={m.id}>{m.libelle || m.modele}</option>)}
                    </select>
                  </td>
                ))}
              </tr>
            )
          })}</tbody>
        </table>
      </div>
    </Carte>
  )
}

/* ---------------- Quotas et consommation ---------------- */
function OngletConsommation({ etat, recharger, notifier, setErreur }) {
  const q = etat.reglages.quotas
  const [f, setF] = useState({
    requetesParMois: q.requetesParMois ?? '', coutParMois: q.coutParMois ?? '', requetesParUtilisateurParJour: q.requetesParUtilisateurParJour ?? '',
    seuilAlerte: q.seuilAlerte ?? 80, devise: etat.reglages.devise, maxTokensDefaut: etat.reglages.maxTokensDefaut,
  })
  const [charge, setCharge] = useState(false)
  const t = etat.consommation.totaux
  const enregistrer = async (e) => {
    e.preventDefault(); setCharge(true)
    try {
      await put('/api/admin/ai/settings', {
        quotas: { requetesParMois: f.requetesParMois, coutParMois: f.coutParMois, requetesParUtilisateurParJour: f.requetesParUtilisateurParJour, seuilAlerte: f.seuilAlerte },
        devise: f.devise, maxTokensDefaut: f.maxTokensDefaut,
      })
      notifier('Quotas enregistrés.'); recharger()
    } catch (err) { setErreur(err.message) } finally { setCharge(false) }
  }
  const cartes = [
    ['Requêtes ce mois', nb(t.requetes)], ['Échecs', nb(t.echecs)], ['Tokens en entrée', nb(t.tokensEntree)],
    ['Tokens en sortie', nb(t.tokensSortie)], [`Coût estimé (${etat.reglages.devise})`, t.coutEstime.toFixed(4)],
  ]
  return (
    <div style={{ display: 'grid', gap: 18 }}>
      {etat.alertes.filter((a) => !a.lue).map((a) => (
        <div key={a.id} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '10px 14px', borderRadius: 10, background: '#FEF3C7', color: '#92400E', border: '1px solid #FDE68A' }}>
          <AlertTriangle size={17} /> <span style={{ flex: 1 }}>{a.message}</span>
          <Bouton variante="lien" onClick={async () => { await put(`/api/admin/ai/alerts/${a.id}/read`); recharger() }}>Marquer comme lue</Bouton>
        </div>
      ))}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 12 }}>
        {cartes.map(([l, v]) => (
          <div key={l} style={{ background: C.white, border: `1px solid ${C.border}`, borderRadius: 10, padding: '12px 14px' }}>
            <div style={{ fontSize: '0.74rem', color: C.muted }}>{l}</div><div style={{ fontSize: '1.4rem', fontWeight: 800, color: C.navy }}>{v}</div>
          </div>
        ))}
      </div>
      {t.sansTarif > 0 && <p style={{ fontSize: '0.8rem', color: C.muted, margin: 0 }}>{t.sansTarif} requête(s) sur des modèles sans tarif saisi : leur coût n'est pas compté.</p>}

      <Carte titre="Requêtes par jour (mois en cours)">
        {etat.consommation.parJour.length === 0 ? <p style={{ color: C.muted }}>Aucune requête IA ce mois-ci.</p> : (
          <div style={{ height: 220 }}>
            <ResponsiveContainer>
              <BarChart data={etat.consommation.parJour.map((j) => ({ jour: j.cle.slice(8, 10) + '/' + j.cle.slice(5, 7), Réussies: j.reussies, Échecs: j.echecs }))}>
                <CartesianGrid strokeDasharray="3 3" stroke="#EEF2F7" vertical={false} />
                <XAxis dataKey="jour" tick={{ fontSize: 12, fill: C.muted }} /><YAxis allowDecimals={false} tick={{ fontSize: 12, fill: C.muted }} />
                <Tooltip /><Bar dataKey="Réussies" stackId="a" fill={C.blue} maxBarSize={36} /><Bar dataKey="Échecs" stackId="a" fill={C.danger} maxBarSize={36} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </Carte>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 18 }}>
        {[['Par fonctionnalité', etat.consommation.parTache, (c) => libelleTache(etat, c)], ['Par modèle', etat.consommation.parModele, (c) => c]].map(([titre, lignes, nom]) => (
          <Carte key={titre} titre={titre}>
            {lignes.length === 0 ? <p style={{ color: C.muted }}>—</p> : (
              <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                <thead><tr>{['', 'Requêtes', 'Tokens', `Coût (${etat.reglages.devise})`].map((h) => <th key={h} style={th}>{h}</th>)}</tr></thead>
                <tbody>{lignes.map((l) => (
                  <tr key={l.cle}><td style={td}>{nom(l.cle)}</td><td style={td}>{nb(l.requetes)}</td><td style={td}>{nb(l.tokensEntree + l.tokensSortie)}</td><td style={td}>{l.coutEstime.toFixed(4)}</td></tr>
                ))}</tbody>
              </table>
            )}
          </Carte>
        ))}
      </div>

      <Carte titre="Quotas et limites">
        <form onSubmit={enregistrer} style={{ display: 'grid', gap: 12 }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 12 }}>
            <Champ label="Requêtes max. par mois" aide="Vide = illimité"><input type="number" min="0" value={f.requetesParMois} onChange={(e) => setF({ ...f, requetesParMois: e.target.value })} style={champ} /></Champ>
            <Champ label={`Budget max. par mois (${f.devise})`} aide="Calculé sur les coûts estimés"><input type="number" min="0" step="any" value={f.coutParMois} onChange={(e) => setF({ ...f, coutParMois: e.target.value })} style={champ} /></Champ>
            <Champ label="Requêtes max. par utilisateur et par jour"><input type="number" min="0" value={f.requetesParUtilisateurParJour} onChange={(e) => setF({ ...f, requetesParUtilisateurParJour: e.target.value })} style={champ} /></Champ>
            <Champ label="Seuil d'alerte (%)"><input type="number" min="1" max="100" value={f.seuilAlerte} onChange={(e) => setF({ ...f, seuilAlerte: e.target.value })} style={champ} /></Champ>
            <Champ label="Devise des tarifs"><input value={f.devise} maxLength={5} onChange={(e) => setF({ ...f, devise: e.target.value })} style={champ} /></Champ>
            <Champ label="Tokens max. en sortie (défaut)"><input type="number" min="1" value={f.maxTokensDefaut} onChange={(e) => setF({ ...f, maxTokensDefaut: e.target.value })} style={champ} /></Champ>
          </div>
          <div><Bouton type="submit" chargement={charge}>Enregistrer les quotas</Bouton></div>
        </form>
      </Carte>

      <Carte titre="Dernières requêtes" action={<Bouton variante="secondaire" onClick={recharger}><RefreshCw size={14} /> Actualiser</Bouton>}>
        {etat.consommation.dernieres.length === 0 ? <p style={{ color: C.muted }}>—</p> : (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: 720 }}>
              <thead><tr>{['Date', 'Fonctionnalité', 'Modèle', 'Résultat', 'Tokens', 'Durée'].map((h) => <th key={h} style={th}>{h}</th>)}</tr></thead>
              <tbody>{etat.consommation.dernieres.map((l) => (
                <tr key={l.id}>
                  <td style={td}>{dateFr(l.date)}</td><td style={td}>{libelleTache(etat, l.tache)}</td>
                  <td style={td}>{l.modele || '—'}{l.secours ? ' (secours)' : ''}</td>
                  <td style={{ ...td, color: l.succes ? C.success : C.danger }}>{l.succes ? 'Réussie' : l.erreurCode}</td>
                  <td style={td}>{nb((l.tokensEntree || 0) + (l.tokensSortie || 0))}</td><td style={td}>{(l.dureeMs / 1000).toFixed(1)} s</td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        )}
      </Carte>
    </div>
  )
}

/* ---------------- Essai ---------------- */
function OngletEssai({ etat, recharger }) {
  const [f, setF] = useState({ tache: 'essai', modeleId: '', message: 'Présente en trois phrases ce que la plateforme Octogo AI peut apporter à une académie de formation bancaire.' })
  const [res, setRes] = useState(null)
  const [erreur, setErreur] = useState('')
  const [charge, setCharge] = useState(false)
  const envoyer = async (e) => {
    e.preventDefault(); setErreur(''); setRes(null); setCharge(true)
    try { setRes((await post('/api/admin/ai/essai', { ...f, modeleId: f.modeleId || null })).resultat); recharger() } catch (err) { setErreur(err.message) } finally { setCharge(false) }
  }
  return (
    <Carte titre="Essai de la configuration">
      <form onSubmit={envoyer} style={{ display: 'grid', gap: 12 }}>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
          <Champ label="Fonctionnalité simulée (pour le choix du modèle)">
            <select value={f.tache} onChange={(e) => setF({ ...f, tache: e.target.value })} style={champ}>
              <option value="essai">Modèle par défaut</option>
              {etat.taches.filter((t) => t.code !== 'embeddings').map((t) => <option key={t.code} value={t.code}>{t.libelle}</option>)}
            </select>
          </Champ>
          <Champ label="Ou forcer un modèle">
            <select value={f.modeleId} onChange={(e) => setF({ ...f, modeleId: e.target.value })} style={champ}>
              <option value="">— Selon la fonctionnalité —</option>
              {etat.modeles.filter((m) => m.usage !== 'embeddings').map((m) => <option key={m.id} value={m.id}>{m.libelle || m.modele}</option>)}
            </select>
          </Champ>
        </div>
        <Champ label="Message"><textarea rows={3} required value={f.message} onChange={(e) => setF({ ...f, message: e.target.value })} style={{ ...champ, resize: 'vertical' }} /></Champ>
        <div><Bouton type="submit" chargement={charge}><Send size={15} /> Envoyer au modèle</Bouton></div>
      </form>
      <div style={{ marginTop: 14 }}>
        <Alerte>{erreur}</Alerte>
        {res && (
          <div style={{ background: C.gray50, border: `1px solid ${C.border}`, borderRadius: 10, padding: 14 }}>
            <div style={{ fontSize: '0.78rem', color: C.muted, marginBottom: 8 }}>
              {res.fournisseur.nom} · {res.modele.libelle}{res.secours ? ' (modèle de secours)' : ''} · {nb(res.usage.tokensEntree)} + {nb(res.usage.tokensSortie)} tokens
              {res.usage.coutEstime != null && ` · ${res.usage.coutEstime} ${etat.reglages.devise}`}
            </div>
            <div style={{ whiteSpace: 'pre-wrap', color: C.text, lineHeight: 1.6 }}>{res.texte}</div>
          </div>
        )}
      </div>
    </Carte>
  )
}

export default function AdminParametresIA() {
  const [etat, setEtat] = useState(null)
  const [onglet, setOnglet] = useState('fournisseurs')
  const [erreur, setErreur] = useState('')
  const [succes, setSucces] = useState('')
  const recharger = useCallback(async () => {
    try { setEtat(await get('/api/admin/ai/etat')) } catch (e) { setErreur(e.message) }
  }, [])
  useEffect(() => { recharger() }, [recharger])
  const notifier = (msg, estErreur = false) => {
    if (estErreur) { setErreur(msg); return }
    setErreur(''); setSucces(msg); setTimeout(() => setSucces(''), 4000)
  }
  const props = { etat, recharger, notifier, setErreur }
  const defaut = etat?.modeles.find((m) => String(m.id) === String(etat.reglages.modeleDefautId))

  return (
    <div style={{ padding: 24, display: 'grid', gap: 18 }}>
      <div>
        <h1 style={{ fontSize: '1.5rem', fontWeight: 800, color: C.navy, margin: 0 }}>Paramètres IA</h1>
        <p style={{ color: C.muted, margin: '4px 0 0' }}>
          Moteur IA central : fournisseurs, modèles et consommation. Modèle par défaut : <strong>{defaut ? defaut.libelle || defaut.modele : 'aucun'}</strong>.
        </p>
      </div>
      {etat && !etat.iaActivee && (
        <>
          <BandeauIA etat={etat}>
            Phase 1 : aucun fournisseur ni aucune clé API ne peut être enregistré, et aucun appel à un modèle n'est possible.
            L'activation se fera en phase 2, après validation de la DSI, en passant IA_ACTIVEE=true côté serveur.
            Les écrans ci-dessous sont consultables en lecture seule.
          </BandeauIA>
          <div>
            <h2 style={{ fontSize: '1.05rem', color: C.navy, margin: '0 0 10px' }}>OCTOGO AI ENGINE : les six modules</h2>
            <TableauModulesIA />
          </div>
        </>
      )}
      <Alerte>{erreur}</Alerte>
      <Alerte type="succes">{succes}</Alerte>
      {etat && etat.iaActivee && !etat.cleMaitreConfiguree && (
        <Alerte>La variable AI_KEYS_MASTER_KEY n'est pas définie dans backend/.env : le serveur ne peut pas chiffrer de clé API. Ajoutez-la puis redémarrez le backend.</Alerte>
      )}
      <div role="tablist" style={{ display: 'flex', gap: 6, flexWrap: 'wrap', borderBottom: `1px solid ${C.border}` }}>
        {ONGLETS.map(([code, libelle, Icone]) => (
          <button key={code} role="tab" aria-selected={onglet === code} onClick={() => setOnglet(code)} style={{
            display: 'flex', alignItems: 'center', gap: 6, padding: '10px 14px', background: 'none', border: 'none', cursor: 'pointer', fontFamily: 'inherit',
            fontWeight: 600, fontSize: '0.88rem', color: onglet === code ? C.orange : C.muted, borderBottom: `2px solid ${onglet === code ? C.orange : 'transparent'}`, marginBottom: -1,
          }}><Icone size={15} /> {libelle}</button>
        ))}
      </div>
      {!etat ? <Chargement /> : (
        <fieldset disabled={!etat.iaActivee} style={{ border: 'none', margin: 0, padding: 0, minWidth: 0 }}>
          {onglet === 'fournisseurs' && <OngletFournisseurs {...props} />}
          {onglet === 'modeles' && <OngletModeles {...props} />}
          {onglet === 'fonctionnalites' && <OngletFonctionnalites key={JSON.stringify(etat.reglages.routes)} {...props} />}
          {onglet === 'consommation' && <OngletConsommation key={JSON.stringify(etat.reglages.quotas)} {...props} />}
          {onglet === 'essai' && <OngletEssai {...props} />}
        </fieldset>
      )}
    </div>
  )
}
