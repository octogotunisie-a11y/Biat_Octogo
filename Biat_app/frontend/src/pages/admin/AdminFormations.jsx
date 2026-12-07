import React, { useState, useEffect, useCallback } from 'react'
import { Plus, Search, Edit3, Trash2, Loader2, AlertCircle, CheckCircle2, GraduationCap, X } from 'lucide-react'

const C = {
  navy: '#0A1F44', blue: '#1B3A6B', blueLight: '#E8EEF7',
  orange: '#E85D25', white: '#FFF',
  gray50: '#F7F9FC', muted: '#5A6779', border: '#DCE3EC',
  success: '#10B981', danger: '#C0392B',
}

const API = `${import.meta.env.VITE_API_BASE_URL || ''}/api`
const getToken = () => localStorage.getItem('token') || ''

const STATUTS = ['planifiee', 'en cours', 'terminee', 'annulee', 'cloturee']

const empty = {
  nom: '', code: '', entreprise: '', formateur: '',
  dateDebut: '', dateFin: '', horaires: '', lieu: '', salle: '',
  duree: '', statut: 'planifiee', observations: '',
}

const AdminFormations = () => {
  const [list, setList] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [search, setSearch] = useState('')
  const [showForm, setShowForm] = useState(false)
  const [editing, setEditing] = useState(null)
  const [form, setForm] = useState(empty)
  const [saving, setSaving] = useState(false)
  const [toast, setToast] = useState(null)

  const showToast = (type, message) => {
    setToast({ type, message })
    setTimeout(() => setToast(null), 3000)
  }

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const res = await fetch(`${API}/formations`, { headers: { Authorization: `Bearer ${getToken()}` } })
      const data = await res.json()
      if (!res.ok) throw new Error(data.message)
      setList(data.formations || [])
    } catch (err) { setError(err.message) } finally { setLoading(false) }
  }, [])

  useEffect(() => { load() }, [load])

  const save = async () => {
    if (!form.nom.trim()) { showToast('error', 'Nom requis'); return }
    setSaving(true)
    try {
      const url = editing ? `${API}/formations/${editing.id}` : `${API}/formations`
      const method = editing ? 'PUT' : 'POST'
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${getToken()}` },
        body: JSON.stringify(form),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.message)
      showToast('success', editing ? 'Formation mise à jour' : 'Formation créée')
      setShowForm(false); setEditing(null); setForm(empty)
      await load()
    } catch (err) { showToast('error', err.message) } finally { setSaving(false) }
  }

  const remove = async (f) => {
    if (!window.confirm(`Supprimer "${f.nom}" ?`)) return
    try {
      const res = await fetch(`${API}/formations/${f.id}`, { method: 'DELETE', headers: { Authorization: `Bearer ${getToken()}` } })
      const data = await res.json()
      if (!res.ok) throw new Error(data.message)
      showToast('success', 'Formation supprimée')
      await load()
    } catch (err) { showToast('error', err.message) }
  }

  const openEdit = (f) => {
    setEditing(f)
    setForm({
      nom: f.nom || '', code: f.code || '', entreprise: f.entreprise || '',
      formateur: f.formateur || '', dateDebut: f.dateDebut || '', dateFin: f.dateFin || '',
      horaires: f.horaires || '', lieu: f.lieu || '', salle: f.salle || '',
      duree: f.duree || '', statut: f.statut || 'planifiee', observations: f.observations || '',
    })
    setShowForm(true)
  }

  const filtered = list.filter(f => !search.trim() || f.nom.toLowerCase().includes(search.toLowerCase()) || (f.code || '').toLowerCase().includes(search.toLowerCase()))

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {toast && (
        <div style={{ position: 'fixed', top: 80, right: 20, zIndex: 9999, padding: '12px 18px', borderRadius: 10, background: '#FFF', borderLeft: `4px solid ${toast.type === 'success' ? C.success : C.danger}`, boxShadow: '0 10px 30px rgba(10,31,68,0.15)', display: 'flex', alignItems: 'center', gap: 10, fontSize: '0.88rem' }}>
          {toast.type === 'success' ? <CheckCircle2 size={18} color={C.success} /> : <AlertCircle size={18} color={C.danger} />}
          {toast.message}
        </div>
      )}

      <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h1 style={{ fontSize: '1.5rem', fontWeight: 800, color: C.navy }}>Formations & sessions</h1>
          <p style={{ fontSize: '0.88rem', color: C.muted }}>{list.length} formation(s)</p>
        </div>
        <button onClick={() => { setEditing(null); setForm(empty); setShowForm(true) }} style={btnPrimary}>
          <Plus size={15} /> Nouvelle formation
        </button>
      </div>

      <div style={{ position: 'relative', maxWidth: 400 }}>
        <Search size={16} style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: C.muted }} />
        <input type="text" placeholder="Rechercher…" value={search} onChange={(e) => setSearch(e.target.value)} style={{ ...inputStyle, paddingLeft: 38 }} />
      </div>

      {error && <div style={errorBox}><AlertCircle size={16} /> {error}</div>}

      {loading && list.length === 0 ? <Loader text="Chargement…" /> : filtered.length === 0 ? (
        <div style={emptyBox}><GraduationCap size={48} style={{ color: '#DCE3EC' }} /><p style={{ marginTop: 12, color: C.muted }}>Aucune formation</p></div>
      ) : (
        <div style={{ background: C.white, border: `1px solid ${C.border}`, borderRadius: 12, overflow: 'hidden' }}>
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.88rem', minWidth: 800 }}>
              <thead>
                <tr style={{ background: C.gray50 }}>
                  {['Formation', 'Code', 'Période', 'Lieu', 'Statut', 'Actions'].map(h => (
                    <th key={h} style={{ padding: '12px 16px', textAlign: h === 'Actions' ? 'right' : 'left', fontSize: '0.7rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', color: C.muted, borderBottom: `1px solid ${C.border}` }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filtered.map(f => (
                  <tr key={f.id} style={{ borderBottom: `1px solid ${C.border}` }}>
                    <td style={{ padding: '12px 16px' }}>
                      <div style={{ fontWeight: 600, color: C.navy }}>{f.nom}</div>
                      {f.entreprise && <div style={{ fontSize: '0.75rem', color: C.muted }}>{f.entreprise}</div>}
                    </td>
                    <td style={{ padding: '12px 16px', color: C.muted, fontFamily: 'monospace' }}>{f.code || '—'}</td>
                    <td style={{ padding: '12px 16px', color: C.muted, fontSize: '0.82rem' }}>
                      {f.dateDebut ? new Date(f.dateDebut).toLocaleDateString('fr-FR') : '—'}
                      {f.dateFin ? ` → ${new Date(f.dateFin).toLocaleDateString('fr-FR')}` : ''}
                    </td>
                    <td style={{ padding: '12px 16px', color: C.muted, fontSize: '0.82rem' }}>{f.lieu || '—'}</td>
                    <td style={{ padding: '12px 16px' }}>
                      <span style={{ padding: '3px 10px', borderRadius: 999, background: statutColor(f.statut), color: statutText(f.statut), fontSize: '0.7rem', fontWeight: 600, textTransform: 'uppercase' }}>{f.statut}</span>
                    </td>
                    <td style={{ padding: '12px 16px', textAlign: 'right' }}>
                      <button onClick={() => openEdit(f)} style={iconBtn(C.blue)}><Edit3 size={14} /></button>
                      <button onClick={() => remove(f)} style={iconBtn(C.danger)}><Trash2 size={14} /></button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {showForm && (
        <div onClick={() => setShowForm(false)} style={overlayStyle}>
          <div onClick={e => e.stopPropagation()} style={{ ...modalStyle, maxWidth: 680 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
              <h2 style={{ fontSize: '1.15rem', fontWeight: 800, color: C.navy }}>{editing ? 'Modifier la formation' : 'Nouvelle formation'}</h2>
              <button onClick={() => setShowForm(false)} style={{ background: 'transparent', border: 'none', cursor: 'pointer', color: C.muted }}><X size={20} /></button>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 14 }}>
              <div><label style={labelStyle}>Nom *</label><input type="text" value={form.nom} onChange={(e) => setForm({ ...form, nom: e.target.value })} style={inputStyle} /></div>
              <div><label style={labelStyle}>Code</label><input type="text" value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} style={inputStyle} /></div>
              <div><label style={labelStyle}>Entreprise</label><input type="text" value={form.entreprise} onChange={(e) => setForm({ ...form, entreprise: e.target.value })} style={inputStyle} /></div>
              <div><label style={labelStyle}>Formateur</label><input type="text" value={form.formateur} onChange={(e) => setForm({ ...form, formateur: e.target.value })} style={inputStyle} /></div>
              <div><label style={labelStyle}>Date début</label><input type="date" value={form.dateDebut} onChange={(e) => setForm({ ...form, dateDebut: e.target.value })} style={inputStyle} /></div>
              <div><label style={labelStyle}>Date fin</label><input type="date" value={form.dateFin} onChange={(e) => setForm({ ...form, dateFin: e.target.value })} style={inputStyle} /></div>
              <div><label style={labelStyle}>Horaires</label><input type="text" value={form.horaires} onChange={(e) => setForm({ ...form, horaires: e.target.value })} placeholder="ex: 9h-17h" style={inputStyle} /></div>
              <div><label style={labelStyle}>Durée</label><input type="text" value={form.duree} onChange={(e) => setForm({ ...form, duree: e.target.value })} placeholder="ex: 3 jours" style={inputStyle} /></div>
              <div><label style={labelStyle}>Lieu</label><input type="text" value={form.lieu} onChange={(e) => setForm({ ...form, lieu: e.target.value })} style={inputStyle} /></div>
              <div><label style={labelStyle}>Salle</label><input type="text" value={form.salle} onChange={(e) => setForm({ ...form, salle: e.target.value })} style={inputStyle} /></div>
              <div><label style={labelStyle}>Statut</label>
                <select value={form.statut} onChange={(e) => setForm({ ...form, statut: e.target.value })} style={inputStyle}>
                  {STATUTS.map(s => <option key={s} value={s}>{s}</option>)}
                </select>
              </div>
            </div>
            <div style={{ marginTop: 14 }}>
              <label style={labelStyle}>Observations</label>
              <textarea value={form.observations} onChange={(e) => setForm({ ...form, observations: e.target.value })} rows={2} style={{ ...inputStyle, resize: 'vertical' }} />
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 20 }}>
              <button onClick={() => setShowForm(false)} disabled={saving} style={btnSecondary}>Annuler</button>
              <button onClick={save} disabled={saving} style={btnPrimary}>
                {saving && <Loader2 size={14} style={{ animation: 'spin 1s linear infinite' }} />}
                Enregistrer
              </button>
            </div>
          </div>
        </div>
      )}

      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
    </div>
  )
}

const statutColor = (s) => s === 'terminee' || s === 'cloturee' ? '#ECFDF5' : s === 'annulee' ? '#FEF2F2' : s === 'en cours' ? '#FEF3C7' : '#E8EEF7'
const statutText = (s) => s === 'terminee' || s === 'cloturee' ? C.success : s === 'annulee' ? C.danger : s === 'en cours' ? '#B45309' : C.blue
const iconBtn = (color) => ({ padding: 6, borderRadius: 7, background: 'transparent', border: 'none', color, cursor: 'pointer' })
const labelStyle = { display: 'block', fontSize: '0.82rem', fontWeight: 600, color: C.navy, marginBottom: 6 }
const inputStyle = { width: '100%', padding: '10px 12px', border: `1px solid ${C.border}`, borderRadius: 8, fontSize: '0.9rem', outline: 'none', fontFamily: 'inherit' }
const btnPrimary = { padding: '10px 18px', borderRadius: 8, background: C.orange, color: C.white, border: 'none', fontSize: '0.88rem', fontWeight: 600, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 8, boxShadow: '0 4px 12px rgba(232,93,37,0.3)' }
const btnSecondary = { padding: '10px 18px', borderRadius: 8, background: 'transparent', border: `1px solid ${C.border}`, color: C.navy, fontSize: '0.88rem', fontWeight: 600, cursor: 'pointer' }
const errorBox = { padding: '12px 16px', borderRadius: 9, background: '#FEF2F2', color: C.danger, border: `1px solid ${C.danger}30`, display: 'flex', alignItems: 'center', gap: 8 }
const emptyBox = { padding: '3rem', textAlign: 'center', background: C.white, borderRadius: 12, border: `1px dashed ${C.border}`, display: 'flex', flexDirection: 'column', alignItems: 'center' }
const Loader = ({ text }) => <div style={{ padding: '3rem', textAlign: 'center', background: C.white, borderRadius: 12 }}><Loader2 size={28} style={{ color: C.orange, animation: 'spin 1s linear infinite', margin: '0 auto 12px' }} /><p style={{ color: C.muted }}>{text}</p></div>
const overlayStyle = { position: 'fixed', inset: 0, background: 'rgba(10,31,68,0.55)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20, zIndex: 10000 }
const modalStyle = { background: '#FFF', borderRadius: 16, width: '100%', maxWidth: 540, padding: '1.5rem', maxHeight: '90vh', overflowY: 'auto', boxShadow: '0 20px 60px rgba(10,31,68,0.3)' }

export default AdminFormations