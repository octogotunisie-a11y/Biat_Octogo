import React, { useState, useEffect, useCallback } from 'react'
import { Link } from 'react-router-dom'
import {
  Plus, Search, Edit3, Trash2, Loader2, AlertCircle, CheckCircle2,
  BookOpen, X, Eye, Copy, Sparkles
} from 'lucide-react'
import { API_ROOT } from '../../config/api.js';

const C = {
  navy: '#0A1F44', blue: '#1B3A6B', blueLight: '#E8EEF7',
  orange: '#E85D25', white: '#FFF',
  gray50: '#F7F9FC', muted: '#5A6779', border: '#DCE3EC',
  success: '#10B981', danger: '#C0392B', gold: '#C9A227',
}

const API = `${API_ROOT}/api`
const getToken = () => localStorage.getItem('token') || ''

const empty = {
  titre: '', objectifs: '', publicCible: '', prerequis: '',
  duree: '', nbParticipants: 0, formateur: '', methodes: '',
  modules: [], evaluation: '', statut: 'brouillon',
}

const STATUTS = ['brouillon', 'en preparation', 'valide', 'publie', 'archive']

const AdminProgrammes = () => {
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
    setError(null)
    try {
      const res = await fetch(`${API}/programmes`, {
        headers: { Authorization: `Bearer ${getToken()}` },
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.message)
      setList(data.programmes || [])
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { load() }, [load])

  const openCreate = () => {
    setEditing(null)
    setForm(empty)
    setShowForm(true)
  }

  const openEdit = (p) => {
    setEditing(p)
    setForm({
      titre: p.titre || '', objectifs: p.objectifs || '',
      publicCible: p.publicCible || '', prerequis: p.prerequis || '',
      duree: p.duree || '', nbParticipants: p.nbParticipants || 0,
      formateur: p.formateur || '', methodes: p.methodes || '',
      modules: p.modules || [], evaluation: p.evaluation || '',
      statut: p.statut || 'brouillon',
    })
    setShowForm(true)
  }

  const save = async () => {
    if (!form.titre.trim()) {
      showToast('error', 'Titre requis')
      return
    }
    setSaving(true)
    try {
      const url = editing ? `${API}/programmes/${editing.id}` : `${API}/programmes`
      const method = editing ? 'PUT' : 'POST'
      const res = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${getToken()}`,
        },
        body: JSON.stringify(form),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.message)
      showToast('success', editing ? 'Programme mis à jour' : 'Programme créé')
      setShowForm(false)
      await load()
    } catch (err) {
      showToast('error', err.message)
    } finally {
      setSaving(false)
    }
  }

  const remove = async (p) => {
    if (!window.confirm(`Supprimer "${p.titre}" ?`)) return
    try {
      const res = await fetch(`${API}/programmes/${p.id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${getToken()}` },
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.message)
      showToast('success', 'Programme supprimé')
      await load()
    } catch (err) {
      showToast('error', err.message)
    }
  }

  const duplicate = async (p) => {
    try {
      const res = await fetch(`${API}/programmes`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${getToken()}`,
        },
        body: JSON.stringify({ ...p, titre: `${p.titre} (copie)`, statut: 'brouillon' }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.message)
      showToast('success', 'Programme dupliqué')
      await load()
    } catch (err) {
      showToast('error', err.message)
    }
  }

  const filtered = list.filter(p => {
    if (!search.trim()) return true
    return p.titre.toLowerCase().includes(search.toLowerCase())
  })

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {toast && (
        <div style={{
          position: 'fixed', top: 80, right: 20, zIndex: 9999,
          padding: '12px 18px', borderRadius: 10, background: C.white,
          borderLeft: `4px solid ${toast.type === 'success' ? C.success : C.danger}`,
          boxShadow: '0 10px 30px rgba(10,31,68,0.15)',
          display: 'flex', alignItems: 'center', gap: 10, fontSize: '0.88rem',
        }}>
          {toast.type === 'success' ? <CheckCircle2 size={18} color={C.success} /> : <AlertCircle size={18} color={C.danger} />}
          {toast.message}
        </div>
      )}

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h1 style={{ fontSize: '1.5rem', fontWeight: 800, color: C.navy, marginBottom: 4 }}>
            Programmes de formation
          </h1>
          <p style={{ fontSize: '0.88rem', color: C.muted }}>{list.length} programme(s)</p>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <Link to="/admin/generation" style={{
            display: 'inline-flex', alignItems: 'center', gap: 8,
            padding: '10px 16px', borderRadius: 9,
            background: C.white, border: `1px solid ${C.border}`,
            fontSize: '0.88rem', fontWeight: 600, color: C.text || '#2A3441',
            textDecoration: 'none',
          }}>
            <Sparkles size={15} /> Générer
          </Link>
          <button onClick={openCreate} style={{
            display: 'inline-flex', alignItems: 'center', gap: 8,
            padding: '10px 18px', borderRadius: 9,
            background: C.orange, color: C.white, border: 'none',
            fontSize: '0.88rem', fontWeight: 600, cursor: 'pointer',
            boxShadow: '0 4px 12px rgba(232,93,37,0.3)',
          }}>
            <Plus size={15} /> Nouveau
          </button>
        </div>
      </div>

      <div style={{ position: 'relative', maxWidth: 400 }}>
        <Search size={16} style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: C.muted }} />
        <input
          type="text"
          placeholder="Rechercher un programme…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          style={{
            width: '100%', padding: '10px 14px 10px 38px',
            border: `1px solid ${C.border}`, borderRadius: 8,
            fontSize: '0.9rem', outline: 'none',
          }}
        />
      </div>

      {error && (
        <div style={{ padding: '12px 16px', borderRadius: 9, background: '#FEF2F2', color: C.danger, border: `1px solid ${C.danger}30` }}>
          <AlertCircle size={16} style={{ marginRight: 6 }} />{error}
        </div>
      )}

      {loading && list.length === 0 ? (
        <div style={{ padding: '3rem', textAlign: 'center', background: C.white, borderRadius: 12 }}>
          <Loader2 size={32} style={{ color: C.orange, animation: 'spin 1s linear infinite', margin: '0 auto 12px' }} />
          <p style={{ color: C.muted }}>Chargement…</p>
        </div>
      ) : filtered.length === 0 ? (
        <div style={{ padding: '3rem', textAlign: 'center', background: C.white, borderRadius: 12, border: `1px dashed ${C.border}` }}>
          <BookOpen size={48} style={{ color: '#DCE3EC', marginBottom: 12 }} />
          <h3 style={{ fontSize: '1rem', fontWeight: 700, color: C.navy, marginBottom: 4 }}>
            {list.length === 0 ? 'Aucun programme' : 'Aucun résultat'}
          </h3>
        </div>
      ) : (
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))',
          gap: 14,
        }}>
          {filtered.map(p => (
            <div key={p.id} style={{
              background: C.white, border: `1px solid ${C.border}`,
              borderRadius: 12, padding: '1.25rem',
              display: 'flex', flexDirection: 'column',
            }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 10 }}>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <h3 style={{ fontSize: '1rem', fontWeight: 700, color: C.navy, marginBottom: 4, overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {p.titre}
                  </h3>
                  <p style={{ fontSize: '0.78rem', color: C.muted }}>
                    {p.duree || 'Durée non définie'} · {p.nbParticipants || 0} participants
                  </p>
                </div>
                <span style={{
                  padding: '3px 10px', borderRadius: 999,
                  background: `${C.gold}15`, color: C.gold,
                  fontSize: '0.7rem', fontWeight: 600,
                  textTransform: 'uppercase', whiteSpace: 'nowrap', marginLeft: 8,
                }}>{p.statut}</span>
              </div>
              <p style={{
                fontSize: '0.85rem', color: C.muted, lineHeight: 1.5,
                flex: 1, marginBottom: 14,
                overflow: 'hidden', display: '-webkit-box',
                WebkitLineClamp: 3, WebkitBoxOrient: 'vertical',
              }}>{p.objectifs || 'Aucun objectif défini'}</p>
              <div style={{ display: 'flex', gap: 4, borderTop: `1px solid ${C.border}`, paddingTop: 10 }}>
                <button onClick={() => openEdit(p)} style={{ ...iconBtn(C.blue), flex: 1, gap: 6, padding: '8px' }} title="Modifier">
                  <Edit3 size={14} /> Modifier
                </button>
                <button onClick={() => duplicate(p)} style={iconBtn(C.gold)} title="Dupliquer"><Copy size={14} /></button>
                <button onClick={() => remove(p)} style={iconBtn(C.danger)} title="Supprimer"><Trash2 size={14} /></button>
              </div>
            </div>
          ))}
        </div>
      )}

      {showForm && (
        <div onClick={() => setShowForm(false)} style={modalOverlay}>
          <div onClick={e => e.stopPropagation()} style={{ ...modalContent, maxWidth: 720 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
              <h2 style={{ fontSize: '1.15rem', fontWeight: 800, color: C.navy }}>
                {editing ? 'Modifier le programme' : 'Nouveau programme'}
              </h2>
              <button onClick={() => setShowForm(false)} style={{ background: 'transparent', border: 'none', cursor: 'pointer', color: C.muted }}>
                <X size={20} />
              </button>
            </div>

            <div style={{ display: 'grid', gap: 14 }}>
              <div>
                <label style={labelStyle}>Titre *</label>
                <input type="text" value={form.titre} onChange={(e) => setForm({ ...form, titre: e.target.value })} style={inputStyle} />
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 12 }}>
                <div>
                  <label style={labelStyle}>Durée</label>
                  <input type="text" value={form.duree} onChange={(e) => setForm({ ...form, duree: e.target.value })} placeholder="ex: 3 jours" style={inputStyle} />
                </div>
                <div>
                  <label style={labelStyle}>Participants</label>
                  <input type="number" value={form.nbParticipants} onChange={(e) => setForm({ ...form, nbParticipants: parseInt(e.target.value) || 0 })} style={inputStyle} />
                </div>
                <div>
                  <label style={labelStyle}>Statut</label>
                  <select value={form.statut} onChange={(e) => setForm({ ...form, statut: e.target.value })} style={inputStyle}>
                    {STATUTS.map(s => <option key={s} value={s}>{s}</option>)}
                  </select>
                </div>
              </div>
              <div>
                <label style={labelStyle}>Formateur</label>
                <input type="text" value={form.formateur} onChange={(e) => setForm({ ...form, formateur: e.target.value })} style={inputStyle} />
              </div>
              <div>
                <label style={labelStyle}>Objectifs</label>
                <textarea value={form.objectifs} onChange={(e) => setForm({ ...form, objectifs: e.target.value })} rows={3} style={{ ...inputStyle, resize: 'vertical' }} />
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 12 }}>
                <div>
                  <label style={labelStyle}>Public cible</label>
                  <input type="text" value={form.publicCible} onChange={(e) => setForm({ ...form, publicCible: e.target.value })} style={inputStyle} />
                </div>
                <div>
                  <label style={labelStyle}>Prérequis</label>
                  <input type="text" value={form.prerequis} onChange={(e) => setForm({ ...form, prerequis: e.target.value })} style={inputStyle} />
                </div>
              </div>
              <div>
                <label style={labelStyle}>Méthodes pédagogiques</label>
                <textarea value={form.methodes} onChange={(e) => setForm({ ...form, methodes: e.target.value })} rows={2} style={{ ...inputStyle, resize: 'vertical' }} />
              </div>
              <div>
                <label style={labelStyle}>Évaluation</label>
                <textarea value={form.evaluation} onChange={(e) => setForm({ ...form, evaluation: e.target.value })} rows={2} style={{ ...inputStyle, resize: 'vertical' }} />
              </div>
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

const iconBtn = (color) => ({
  padding: 6, borderRadius: 7, background: 'transparent',
  border: 'none', color, cursor: 'pointer',
  display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
})

const labelStyle = { display: 'block', fontSize: '0.82rem', fontWeight: 600, color: C.navy, marginBottom: 6 }
const inputStyle = {
  width: '100%', padding: '10px 12px',
  border: `1px solid ${C.border}`, borderRadius: 8,
  fontSize: '0.9rem', outline: 'none',
  fontFamily: 'inherit',
}
const btnPrimary = {
  padding: '10px 18px', borderRadius: 8,
  background: C.orange, color: C.white, border: 'none',
  fontSize: '0.88rem', fontWeight: 600, cursor: 'pointer',
  display: 'inline-flex', alignItems: 'center', gap: 8,
}
const btnSecondary = {
  padding: '10px 18px', borderRadius: 8,
  background: 'transparent', border: `1px solid ${C.border}`,
  color: C.text || '#2A3441', fontSize: '0.88rem', fontWeight: 600, cursor: 'pointer',
}
const modalOverlay = {
  position: 'fixed', inset: 0, background: 'rgba(10,31,68,0.55)',
  display: 'flex', alignItems: 'center', justifyContent: 'center',
  padding: 20, zIndex: 10000,
}
const modalContent = {
  background: '#FFF', borderRadius: 16,
  width: '100%', maxWidth: 560, padding: '1.5rem',
  maxHeight: '90vh', overflowY: 'auto',
  boxShadow: '0 20px 60px rgba(10,31,68,0.3)',
}

export default AdminProgrammes