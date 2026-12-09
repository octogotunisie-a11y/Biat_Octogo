import React, { useState, useEffect, useCallback } from 'react'
import { Bell, Send, Loader2, AlertCircle, CheckCircle2, Trash2, X } from 'lucide-react'
import { API_ROOT } from '../../config/api.js';

const C = {
  navy: '#0A1F44', blue: '#1B3A6B', blueLight: '#E8EEF7',
  orange: '#E85D25', white: '#FFF',
  gray50: '#F7F9FC', muted: '#5A6779', border: '#DCE3EC',
  success: '#10B981', danger: '#C0392B',
}

const API = `${API_ROOT}/api`
const getToken = () => localStorage.getItem('token') || ''

const AdminNotifications = () => {
  const [list, setList] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [form, setForm] = useState({ titre: '', message: '', targetRole: 'all', type: 'info' })
  const [saving, setSaving] = useState(false)
  const [showForm, setShowForm] = useState(false)
  const [toast, setToast] = useState(null)

  const showToast = (type, message) => {
    setToast({ type, message })
    setTimeout(() => setToast(null), 3000)
  }

  const load = useCallback(async () => {
    setLoading(true)
    try {
      // Reçues (avec l'état lu propre à l'administrateur) + envoyées à d'autres rôles.
      const h = { headers: { Authorization: `Bearer ${getToken()}` } }
      const [res, res2] = await Promise.all([fetch(`${API}/notifications`, h), fetch(`${API}/notifications/envoyees`, h)])
      const data = await res.json(); const data2 = await res2.json()
      if (!res.ok) throw new Error(data.message)
      if (!res2.ok) throw new Error(data2.message)
      const recues = data.notifications || []
      const ids = new Set(recues.map((n) => String(n.id)))
      const envoyees = (data2.notifications || []).filter((n) => !ids.has(String(n.id))).map((n) => ({ ...n, read: true, envoyee: true }))
      setList([...recues, ...envoyees].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)))
    } catch (err) { setError(err.message) } finally { setLoading(false) }
  }, [])

  useEffect(() => { load() }, [load])

  const create = async () => {
    if (!form.titre || !form.message) { showToast('error', 'Titre et message requis'); return }
    setSaving(true)
    try {
      const res = await fetch(`${API}/notifications`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${getToken()}` },
        body: JSON.stringify(form),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.message)
      showToast('success', 'Notification envoyée')
      setShowForm(false)
      setForm({ titre: '', message: '', targetRole: 'all', type: 'info' })
      await load()
    } catch (err) { showToast('error', err.message) } finally { setSaving(false) }
  }

  const markRead = async (id) => {
    try {
      await fetch(`${API}/notifications/${id}/read`, {
        method: 'PUT',
        headers: { Authorization: `Bearer ${getToken()}` },
      })
      await load()
    } catch (err) { showToast('error', err.message) }
  }

  const markAllRead = async () => {
    try {
      await fetch(`${API}/notifications/read-all`, {
        method: 'PUT',
        headers: { Authorization: `Bearer ${getToken()}` },
      })
      showToast('success', 'Toutes marquées lues')
      await load()
    } catch (err) { showToast('error', err.message) }
  }

  const remove = async (id) => {
    if (!window.confirm('Supprimer cette notification ?')) return
    try {
      await fetch(`${API}/notifications/${id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${getToken()}` },
      })
      showToast('success', 'Supprimée')
      await load()
    } catch (err) { showToast('error', err.message) }
  }

  const unread = list.filter(n => !n.read).length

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
          <h1 style={{ fontSize: '1.5rem', fontWeight: 800, color: C.navy }}>Notifications</h1>
          <p style={{ fontSize: '0.88rem', color: C.muted }}>{unread} non lue(s) / {list.length} au total</p>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          {unread > 0 && <button onClick={markAllRead} style={btnSecondary}>Tout marquer lu</button>}
          <button onClick={() => setShowForm(true)} style={btnPrimary}><Send size={15} /> Nouvelle notification</button>
        </div>
      </div>

      {error && <div style={{ padding: '12px 16px', borderRadius: 9, background: '#FEF2F2', color: C.danger, border: `1px solid ${C.danger}30` }}><AlertCircle size={16} /> {error}</div>}

      {loading && list.length === 0 ? (
        <div style={{ padding: '3rem', textAlign: 'center', background: C.white, borderRadius: 12 }}><Loader2 size={28} style={{ color: C.orange, animation: 'spin 1s linear infinite', margin: '0 auto 12px' }} /></div>
      ) : list.length === 0 ? (
        <div style={{ padding: '3rem', textAlign: 'center', background: C.white, borderRadius: 12, border: `1px dashed ${C.border}` }}>
          <Bell size={48} style={{ color: '#DCE3EC', margin: '0 auto 12px' }} />
          <p style={{ color: C.muted }}>Aucune notification</p>
        </div>
      ) : (
        <div style={{ background: C.white, border: `1px solid ${C.border}`, borderRadius: 12, overflow: 'hidden' }}>
          {list.map(n => (
            <div key={n.id} style={{
              padding: '14px 20px', borderBottom: `1px solid ${C.border}`,
              background: n.read ? C.white : C.blueLight,
            }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 }}>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                    {!n.read && <span style={{ width: 6, height: 6, borderRadius: '50%', background: C.orange }} />}
                    <h3 style={{ fontSize: '0.92rem', fontWeight: 700, color: C.navy }}>{n.titre}</h3>
                    <span style={{ padding: '2px 8px', borderRadius: 999, background: C.blueLight, color: C.blue, fontSize: '0.65rem', fontWeight: 600, textTransform: 'uppercase' }}>{n.destinataireId || n.targetUserId ? 'personnelle' : ({ all: 'tous', collaborateur: 'collaborateurs', formateur: 'formateurs', admin: 'administrateurs' }[n.cibleRole || n.targetRole] || n.cibleRole || n.targetRole || '—')}</span>
                  </div>
                  <p style={{ fontSize: '0.85rem', color: C.muted, marginBottom: 4 }}>{n.message}</p>
                  <p style={{ fontSize: '0.72rem', color: C.muted }}>{n.envoyee ? 'Envoyée' : 'Reçue'}{n.envoyee && n.destinataireNom ? ` à ${n.destinataireNom}` : ''}{(n.auteurNom || (n.createdBy && !/^\d+$/.test(String(n.createdBy)) ? n.createdBy : null)) ? ` · par ${n.auteurNom || n.createdBy}` : ''} · {new Date(n.createdAt).toLocaleDateString('fr-FR')}</p>
                </div>
                <div style={{ display: 'flex', gap: 4 }}>
                  {!n.read && <button onClick={() => markRead(n.id)} title="Marquer lu" style={iconBtn(C.success)}><CheckCircle2 size={14} /></button>}
                  <button onClick={() => remove(n.id)} title="Supprimer" style={iconBtn(C.danger)}><Trash2 size={14} /></button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {showForm && (
        <div onClick={() => setShowForm(false)} style={overlayStyle}>
          <div onClick={e => e.stopPropagation()} style={modalStyle}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
              <h2 style={{ fontSize: '1.15rem', fontWeight: 800, color: C.navy }}>Nouvelle notification</h2>
              <button onClick={() => setShowForm(false)} style={{ background: 'transparent', border: 'none', cursor: 'pointer', color: C.muted }}><X size={20} /></button>
            </div>
            <div style={{ marginBottom: 14 }}>
              <label style={labelStyle}>Titre *</label>
              <input type="text" value={form.titre} onChange={(e) => setForm({ ...form, titre: e.target.value })} style={inputStyle} />
            </div>
            <div style={{ marginBottom: 14 }}>
              <label style={labelStyle}>Message *</label>
              <textarea value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} rows={4} style={{ ...inputStyle, resize: 'vertical' }} />
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 20 }}>
              <div>
                <label style={labelStyle}>Destinataire</label>
                <select value={form.targetRole} onChange={(e) => setForm({ ...form, targetRole: e.target.value })} style={inputStyle}>
                  <option value="all">Tous les utilisateurs</option>
                  <option value="collaborateur">Collaborateurs</option>
                  <option value="formateur">Formateurs</option>
                  <option value="admin">Administrateurs</option>
                </select>
              </div>
              <div>
                <label style={labelStyle}>Type</label>
                <select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })} style={inputStyle}>
                  <option value="info">Information</option>
                  <option value="success">Succès</option>
                  <option value="warning">Avertissement</option>
                </select>
              </div>
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
              <button onClick={() => setShowForm(false)} disabled={saving} style={btnSecondary}>Annuler</button>
              <button onClick={create} disabled={saving} style={btnPrimary}>
                {saving && <Loader2 size={14} style={{ animation: 'spin 1s linear infinite' }} />}
                Envoyer
              </button>
            </div>
          </div>
        </div>
      )}

      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
    </div>
  )
}

const iconBtn = (color) => ({ padding: 6, borderRadius: 7, background: 'transparent', border: 'none', color, cursor: 'pointer' })
const labelStyle = { display: 'block', fontSize: '0.82rem', fontWeight: 600, color: C.navy, marginBottom: 6 }
const inputStyle = { width: '100%', padding: '10px 12px', border: `1px solid ${C.border}`, borderRadius: 8, fontSize: '0.9rem', outline: 'none', fontFamily: 'inherit' }
const btnPrimary = { padding: '10px 18px', borderRadius: 8, background: C.orange, color: C.white, border: 'none', fontSize: '0.88rem', fontWeight: 600, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 8, boxShadow: '0 4px 12px rgba(232,93,37,0.3)' }
const btnSecondary = { padding: '10px 18px', borderRadius: 8, background: 'transparent', border: `1px solid ${C.border}`, color: C.navy, fontSize: '0.88rem', fontWeight: 600, cursor: 'pointer' }
const overlayStyle = { position: 'fixed', inset: 0, background: 'rgba(10,31,68,0.55)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20, zIndex: 10000 }
const modalStyle = { background: '#FFF', borderRadius: 16, width: '100%', maxWidth: 540, padding: '1.5rem', maxHeight: '90vh', overflowY: 'auto', boxShadow: '0 20px 60px rgba(10,31,68,0.3)' }

export default AdminNotifications