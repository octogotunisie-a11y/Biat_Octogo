import React, { useState, useEffect, useCallback } from 'react'
import { Plus, Search, Edit3, Trash2, Loader2, AlertCircle, CheckCircle2, Users, X } from 'lucide-react'
import { API_ROOT } from '../../config/api.js';

const C = {
  navy: '#0A1F44', blue: '#1B3A6B', blueLight: '#E8EEF7',
  orange: '#E85D25', white: '#FFF',
  gray50: '#F7F9FC', muted: '#5A6779', border: '#DCE3EC',
  success: '#10B981', danger: '#C0392B',
}

const API = `${API_ROOT}/api`
const getToken = () => localStorage.getItem('token') || ''

const AdminGroupes = () => {
  const [list, setList] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [search, setSearch] = useState('')
  const [showForm, setShowForm] = useState(false)
  const [editing, setEditing] = useState(null)
  const VIDE = { nom: '', description: '', formationId: '', collaborateurIds: [], formateurId: '' }
  const [form, setForm] = useState(VIDE)
  const [formations, setFormations] = useState([])
  useEffect(() => {
    fetch(`${API}/formations`, { headers: { Authorization: `Bearer ${getToken()}` } })
      .then((r) => r.json()).then((d) => setFormations((d.formations || []).filter((f) => f.statut !== 'annulee'))).catch(() => {})
  }, [])
  const formationChoisie = formations.find((f) => String(f.id) === String(form.formationId))
  const [saving, setSaving] = useState(false)
  const [toast, setToast] = useState(null)

  const showToast = (type, message) => {
    setToast({ type, message })
    setTimeout(() => setToast(null), 3000)
  }

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const res = await fetch(`${API}/groupes`, { headers: { Authorization: `Bearer ${getToken()}` } })
      const data = await res.json()
      if (!res.ok) throw new Error(data.message)
      setList(data.groupes || [])
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { load() }, [load])

  const save = async () => {
    if (!form.nom.trim()) { showToast('error', 'Nom requis'); return }
    setSaving(true)
    try {
      const url = editing ? `${API}/groupes/${editing.id}` : `${API}/groupes`
      const method = editing ? 'PUT' : 'POST'
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${getToken()}` },
        body: JSON.stringify(form),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.message)
      showToast('success', editing ? 'Groupe mis à jour' : 'Groupe créé')
      setShowForm(false)
      setEditing(null)
      setForm(VIDE)
      await load()
    } catch (err) { showToast('error', err.message) } finally { setSaving(false) }
  }

  const remove = async (g) => {
    if (!window.confirm(`Supprimer "${g.nom}" ?`)) return
    try {
      const res = await fetch(`${API}/groupes/${g.id}`, {
        method: 'DELETE', headers: { Authorization: `Bearer ${getToken()}` },
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.message)
      showToast('success', 'Groupe supprimé')
      await load()
    } catch (err) { showToast('error', err.message) }
  }

  const openEdit = (g) => {
    setEditing(g)
    setForm({ nom: g.nom, description: g.description || '', formationId: g.formationId || '', collaborateurIds: g.collaborateurIds || [], formateurId: g.formateurId || '' })
    setShowForm(true)
  }

  const filtered = list.filter(g => !search.trim() || g.nom.toLowerCase().includes(search.toLowerCase()))

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {toast && <Toast toast={toast} />}
      <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h1 style={{ fontSize: '1.5rem', fontWeight: 800, color: C.navy }}>Groupes</h1>
          <p style={{ fontSize: '0.88rem', color: C.muted }}>{list.length} groupe(s)</p>
        </div>
        <button onClick={() => { setEditing(null); setForm(VIDE); setShowForm(true) }} style={btnPrimary}>
          <Plus size={15} /> Nouveau groupe
        </button>
      </div>

      <div style={{ position: 'relative', maxWidth: 400 }}>
        <Search size={16} style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: C.muted }} />
        <input type="text" placeholder="Rechercher…" value={search} onChange={(e) => setSearch(e.target.value)} style={{ ...inputStyle, paddingLeft: 38 }} />
      </div>

      {error && <div style={errorBox}><AlertCircle size={16} /> {error}</div>}

      {loading && list.length === 0 ? <Loader text="Chargement…" /> : filtered.length === 0 ? (
        <div style={emptyBox}><Users size={48} style={{ color: '#DCE3EC' }} /><p style={{ marginTop: 12, color: C.muted }}>Aucun groupe</p></div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: 14 }}>
          {filtered.map(g => (
            <div key={g.id} style={cardStyle}>
              <h3 style={{ fontSize: '1rem', fontWeight: 700, color: C.navy, marginBottom: 6 }}>{g.nom}</h3>
              <p style={{ fontSize: '0.85rem', color: C.muted, marginBottom: 6, minHeight: 20 }}>{g.description || 'Aucune description'}</p>
              <p style={{ fontSize: '0.8rem', color: C.text, marginBottom: 12 }}>
                {g.formation ? <>Formation : <strong>{g.formation}</strong> · {(g.collaborateurIds || []).length} membre(s)</> : 'Non rattaché à une formation'}
              </p>
              <div style={{ display: 'flex', gap: 6, borderTop: `1px solid ${C.border}`, paddingTop: 10 }}>
                <button onClick={() => openEdit(g)} style={{ ...iconBtn(C.blue), flex: 1 }}><Edit3 size={14} /> Modifier</button>
                <button onClick={() => remove(g)} style={iconBtn(C.danger)}><Trash2 size={14} /></button>
              </div>
            </div>
          ))}
        </div>
      )}

      {showForm && (
        <Modal onClose={() => setShowForm(false)} title={editing ? 'Modifier le groupe' : 'Nouveau groupe'}>
          <div style={{ marginBottom: 14 }}>
            <label style={labelStyle}>Nom *</label>
            <input type="text" value={form.nom} onChange={(e) => setForm({ ...form, nom: e.target.value })} style={inputStyle} />
          </div>
          <div style={{ marginBottom: 20 }}>
            <label style={labelStyle}>Description</label>
            <textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} rows={3} style={{ ...inputStyle, resize: 'vertical' }} />
          </div>
          <div style={{ marginBottom: 14 }}>
            <label style={labelStyle} htmlFor="grp-formation">Formation</label>
            <select id="grp-formation" value={form.formationId} onChange={(e) => setForm({ ...form, formationId: e.target.value, collaborateurIds: [], formateurId: '' })} style={inputStyle}>
              <option value="">Aucune</option>
              {formations.map((f) => <option key={f.id} value={f.id}>{f.titre}</option>)}
            </select>
          </div>
          {formationChoisie && (
            <>
              <div style={{ marginBottom: 14 }}>
                <label style={labelStyle} htmlFor="grp-formateur">Formateur référent</label>
                <select id="grp-formateur" value={form.formateurId} onChange={(e) => setForm({ ...form, formateurId: e.target.value })} style={inputStyle}>
                  <option value="">Aucun</option>
                  {(formationChoisie.formateurs || []).map((x) => <option key={x.id} value={x.id}>{x.nom}</option>)}
                </select>
              </div>
              <fieldset style={{ marginBottom: 20, border: `1px solid ${C.border}`, borderRadius: 8, padding: 10 }}>
                <legend style={{ ...labelStyle, padding: '0 4px' }}>Membres (participants inscrits)</legend>
                {!(formationChoisie.participants || []).length ? <span style={{ fontSize: '0.82rem', color: C.muted }}>Aucun participant inscrit à cette formation.</span>
                  : formationChoisie.participants.map((p) => (
                    <label key={p.id} style={{ display: 'flex', gap: 6, alignItems: 'center', fontSize: '0.85rem', padding: '2px 0' }}>
                      <input type="checkbox" checked={form.collaborateurIds.includes(p.id)} onChange={(e) => setForm({ ...form, collaborateurIds: e.target.checked ? [...form.collaborateurIds, p.id] : form.collaborateurIds.filter((x) => x !== p.id) })} /> {p.nom}
                    </label>
                  ))}
              </fieldset>
            </>
          )}
          <ModalFooter onCancel={() => setShowForm(false)} onSave={save} saving={saving} />
        </Modal>
      )}
      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
    </div>
  )
}

// ===== HELPERS PARTAGÉS (copie dans un fichier séparé si tu veux) =====
const Toast = ({ toast }) => (
  <div style={{
    position: 'fixed', top: 80, right: 20, zIndex: 9999,
    padding: '12px 18px', borderRadius: 10, background: '#FFF',
    borderLeft: `4px solid ${toast.type === 'success' ? C.success : C.danger}`,
    boxShadow: '0 10px 30px rgba(10,31,68,0.15)',
    display: 'flex', alignItems: 'center', gap: 10, fontSize: '0.88rem',
  }}>
    {toast.type === 'success' ? <CheckCircle2 size={18} color={C.success} /> : <AlertCircle size={18} color={C.danger} />}
    {toast.message}
  </div>
)
const Modal = ({ children, onClose, title }) => (
  <div onClick={onClose} style={{ position: 'fixed', inset: 0, background: 'rgba(10,31,68,0.55)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20, zIndex: 10000 }}>
    <div onClick={e => e.stopPropagation()} style={{ background: '#FFF', borderRadius: 16, width: '100%', maxWidth: 520, padding: '1.5rem', maxHeight: '90vh', overflowY: 'auto', boxShadow: '0 20px 60px rgba(10,31,68,0.3)' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
        <h2 style={{ fontSize: '1.15rem', fontWeight: 800, color: C.navy }}>{title}</h2>
        <button onClick={onClose} style={{ background: 'transparent', border: 'none', cursor: 'pointer', color: C.muted }}><X size={20} /></button>
      </div>
      {children}
    </div>
  </div>
)
const ModalFooter = ({ onCancel, onSave, saving }) => (
  <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
    <button onClick={onCancel} disabled={saving} style={btnSecondary}>Annuler</button>
    <button onClick={onSave} disabled={saving} style={btnPrimary}>
      {saving && <Loader2 size={14} style={{ animation: 'spin 1s linear infinite' }} />}
      Enregistrer
    </button>
  </div>
)
const Loader = ({ text }) => (
  <div style={{ padding: '3rem', textAlign: 'center', background: C.white, borderRadius: 12 }}>
    <Loader2 size={32} style={{ color: C.orange, animation: 'spin 1s linear infinite', margin: '0 auto 12px' }} />
    <p style={{ color: C.muted }}>{text}</p>
  </div>
)
const iconBtn = (color) => ({ padding: 6, borderRadius: 7, background: 'transparent', border: 'none', color, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 4 })
const labelStyle = { display: 'block', fontSize: '0.82rem', fontWeight: 600, color: C.navy, marginBottom: 6 }
const inputStyle = { width: '100%', padding: '10px 12px', border: `1px solid ${C.border}`, borderRadius: 8, fontSize: '0.9rem', outline: 'none', fontFamily: 'inherit' }
const btnPrimary = { padding: '10px 18px', borderRadius: 8, background: C.orange, color: C.white, border: 'none', fontSize: '0.88rem', fontWeight: 600, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 8, boxShadow: '0 4px 12px rgba(232,93,37,0.3)' }
const btnSecondary = { padding: '10px 18px', borderRadius: 8, background: 'transparent', border: `1px solid ${C.border}`, color: C.text, fontSize: '0.88rem', fontWeight: 600, cursor: 'pointer' }
const cardStyle = { background: C.white, border: `1px solid ${C.border}`, borderRadius: 12, padding: '1.25rem' }
const errorBox = { padding: '12px 16px', borderRadius: 9, background: '#FEF2F2', color: C.danger, border: `1px solid ${C.danger}30`, display: 'flex', alignItems: 'center', gap: 8 }
const emptyBox = { padding: '3rem', textAlign: 'center', background: C.white, borderRadius: 12, border: `1px dashed ${C.border}`, display: 'flex', flexDirection: 'column', alignItems: 'center' }

export default AdminGroupes