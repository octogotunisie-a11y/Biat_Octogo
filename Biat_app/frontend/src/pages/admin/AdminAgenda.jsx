import React, { useState, useEffect, useCallback } from 'react'
import {
  Plus, Calendar as CalendarIcon, Edit3, Trash2, Loader2, AlertCircle,
  CheckCircle2, X, Clock, MapPin, Eye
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

const AdminAgenda = () => {
  const [events, setEvents] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [showForm, setShowForm] = useState(false)
  const [editing, setEditing] = useState(null)
  const [form, setForm] = useState({
    titre: '', date: '', heureDebut: '09:00', heureFin: '17:00',
    lieu: '', type: 'formation', description: '', visibleToClients: false,
  })
  const [saving, setSaving] = useState(false)
  const [toast, setToast] = useState(null)
  const [viewDate, setViewDate] = useState(new Date())

  const showToast = (type, message) => {
    setToast({ type, message })
    setTimeout(() => setToast(null), 3000)
  }

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const res = await fetch(`${API}/agenda`, { headers: { Authorization: `Bearer ${getToken()}` } })
      const data = await res.json()
      if (!res.ok) throw new Error(data.message)
      setEvents(data.events || [])
    } catch (err) { setError(err.message) } finally { setLoading(false) }
  }, [])

  useEffect(() => { load() }, [load])

  const save = async () => {
    if (!form.titre || !form.date) { showToast('error', 'Titre et date requis'); return }
    setSaving(true)
    try {
      const url = editing ? `${API}/agenda/${editing.id}` : `${API}/agenda`
      const method = editing ? 'PUT' : 'POST'
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${getToken()}` },
        body: JSON.stringify(form),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.message)
      if (data.conflit) showToast('error', `⚠ ${data.conflit}`)
      else showToast('success', editing ? 'Événement mis à jour' : 'Événement créé')
      setShowForm(false); setEditing(null)
      setForm({ titre: '', date: '', heureDebut: '09:00', heureFin: '17:00', lieu: '', type: 'formation', description: '', visibleToClients: false })
      await load()
    } catch (err) { showToast('error', err.message) } finally { setSaving(false) }
  }

  const remove = async (e) => {
    if (!window.confirm(`Supprimer "${e.titre}" ?`)) return
    try {
      const res = await fetch(`${API}/agenda/${e.id}`, { method: 'DELETE', headers: { Authorization: `Bearer ${getToken()}` } })
      const data = await res.json()
      if (!res.ok) throw new Error(data.message)
      showToast('success', 'Événement supprimé')
      await load()
    } catch (err) { showToast('error', err.message) }
  }

  // Génération des jours du mois
  const year = viewDate.getFullYear()
  const month = viewDate.getMonth()
  const firstDay = new Date(year, month, 1)
  const lastDay = new Date(year, month + 1, 0)
  const daysInMonth = lastDay.getDate()
  const startWeekday = (firstDay.getDay() + 6) % 7 // lundi = 0

  const eventsByDay = {}
  events.forEach(e => {
    if (!e.date) return
    const d = new Date(e.date)
    if (d.getFullYear() === year && d.getMonth() === month) {
      const key = d.getDate()
      if (!eventsByDay[key]) eventsByDay[key] = []
      eventsByDay[key].push(e)
    }
  })

  const monthLabel = viewDate.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' })

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {toast && (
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
      )}

      <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h1 style={{ fontSize: '1.5rem', fontWeight: 800, color: C.navy }}>Agenda</h1>
          <p style={{ fontSize: '0.88rem', color: C.muted }}>{events.length} événement(s)</p>
        </div>
        <button onClick={() => { setEditing(null); setShowForm(true) }} style={btnPrimary}>
          <Plus size={15} /> Nouvel événement
        </button>
      </div>

      {error && <div style={errorBox}><AlertCircle size={16} /> {error}</div>}

      {/* Calendrier */}
      <div style={{ background: C.white, border: `1px solid ${C.border}`, borderRadius: 12, padding: '1.25rem' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
          <h2 style={{ fontSize: '1.1rem', fontWeight: 700, color: C.navy, textTransform: 'capitalize' }}>{monthLabel}</h2>
          <div style={{ display: 'flex', gap: 8 }}>
            <button onClick={() => setViewDate(new Date(year, month - 1, 1))} style={navBtn}>‹</button>
            <button onClick={() => setViewDate(new Date())} style={{ ...navBtn, width: 'auto', padding: '0 12px' }}>Aujourd'hui</button>
            <button onClick={() => setViewDate(new Date(year, month + 1, 1))} style={navBtn}>›</button>
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 4, marginBottom: 8 }}>
          {['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'].map(d => (
            <div key={d} style={{ textAlign: 'center', fontSize: '0.72rem', fontWeight: 700, color: C.muted, padding: 6 }}>
              {d}
            </div>
          ))}
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 4 }}>
          {Array(startWeekday).fill(null).map((_, i) => <div key={`empty-${i}`} />)}
          {Array(daysInMonth).fill(null).map((_, i) => {
            const day = i + 1
            const dayEvents = eventsByDay[day] || []
            const today = new Date()
            const isToday = today.getFullYear() === year && today.getMonth() === month && today.getDate() === day
            return (
              <div key={day} style={{
                minHeight: 80, padding: 6, borderRadius: 8,
                border: `1px solid ${C.border}`,
                background: isToday ? C.blueLight : C.gray50,
              }}>
                <div style={{ fontSize: '0.82rem', fontWeight: 700, color: isToday ? C.blue : C.navy, marginBottom: 4 }}>
                  {day}
                </div>
                {dayEvents.slice(0, 2).map(e => (
                  <div key={e.id} style={{
                    fontSize: '0.68rem', padding: '2px 4px',
                    background: C.orange, color: C.white,
                    borderRadius: 3, marginBottom: 2,
                    overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                  }} title={e.titre}>{e.titre}</div>
                ))}
                {dayEvents.length > 2 && (
                  <div style={{ fontSize: '0.65rem', color: C.muted }}>+{dayEvents.length - 2}</div>
                )}
              </div>
            )
          })}
        </div>
      </div>

      {/* Liste */}
      <div style={{ background: C.white, border: `1px solid ${C.border}`, borderRadius: 12, overflow: 'hidden' }}>
        <div style={{ padding: '14px 20px', borderBottom: `1px solid ${C.border}` }}>
          <h2 style={{ fontSize: '1rem', fontWeight: 700, color: C.navy }}>Tous les événements</h2>
        </div>
        {loading ? <div style={{ padding: '3rem', textAlign: 'center' }}><Loader2 size={28} style={{ color: C.orange, animation: 'spin 1s linear infinite' }} /></div>
          : events.length === 0 ? <div style={{ padding: '3rem', textAlign: 'center', color: C.muted }}>Aucun événement</div>
          : <ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>
            {events.map(e => (
              <li key={e.id} style={{
                display: 'flex', alignItems: 'center', gap: 12,
                padding: '12px 20px', borderBottom: `1px solid ${C.border}`,
              }}>
                <div style={{
                  width: 60, textAlign: 'center', flexShrink: 0,
                  background: C.blueLight, borderRadius: 8, padding: 6,
                }}>
                  <div style={{ fontSize: '0.68rem', fontWeight: 700, color: C.blue, textTransform: 'uppercase' }}>
                    {new Date(e.date).toLocaleDateString('fr-FR', { month: 'short' })}
                  </div>
                  <div style={{ fontSize: '1.1rem', fontWeight: 800, color: C.navy }}>
                    {new Date(e.date).getDate()}
                  </div>
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontWeight: 600, color: C.navy, fontSize: '0.92rem' }}>{e.titre}</div>
                  <div style={{ fontSize: '0.78rem', color: C.muted, display: 'flex', gap: 12, flexWrap: 'wrap', marginTop: 2 }}>
                    <span><Clock size={11} style={{ verticalAlign: 'middle' }} /> {e.heureDebut} – {e.heureFin}</span>
                    {e.lieu && <span><MapPin size={11} style={{ verticalAlign: 'middle' }} /> {e.lieu}</span>}
                    {e.visibleToClients && <span style={{ color: C.success }}><Eye size={11} style={{ verticalAlign: 'middle' }} /> Visible clients</span>}
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 4 }}>
                  <button onClick={() => { setEditing(e); setForm(e); setShowForm(true) }} style={iconBtn(C.blue)}><Edit3 size={14} /></button>
                  <button onClick={() => remove(e)} style={iconBtn(C.danger)}><Trash2 size={14} /></button>
                </div>
              </li>
            ))}
          </ul>}
      </div>

      {showForm && (
        <div onClick={() => setShowForm(false)} style={overlayStyle}>
          <div onClick={e => e.stopPropagation()} style={modalStyle}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
              <h2 style={{ fontSize: '1.15rem', fontWeight: 800, color: C.navy }}>{editing ? 'Modifier' : 'Nouvel événement'}</h2>
              <button onClick={() => setShowForm(false)} style={{ background: 'transparent', border: 'none', cursor: 'pointer', color: C.muted }}><X size={20} /></button>
            </div>
            <div style={{ marginBottom: 14 }}>
              <label style={labelStyle}>Titre *</label>
              <input type="text" value={form.titre} onChange={(e) => setForm({ ...form, titre: e.target.value })} style={inputStyle} />
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 14 }}>
              <div>
                <label style={labelStyle}>Date *</label>
                <input type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} style={inputStyle} />
              </div>
              <div>
                <label style={labelStyle}>Type</label>
                <select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })} style={inputStyle}>
                  <option value="formation">Formation</option>
                  <option value="reunion">Réunion</option>
                  <option value="echeance">Échéance</option>
                  <option value="autre">Autre</option>
                </select>
              </div>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 14 }}>
              <div>
                <label style={labelStyle}>Heure début</label>
                <input type="time" value={form.heureDebut} onChange={(e) => setForm({ ...form, heureDebut: e.target.value })} style={inputStyle} />
              </div>
              <div>
                <label style={labelStyle}>Heure fin</label>
                <input type="time" value={form.heureFin} onChange={(e) => setForm({ ...form, heureFin: e.target.value })} style={inputStyle} />
              </div>
            </div>
            <div style={{ marginBottom: 14 }}>
              <label style={labelStyle}>Lieu / salle</label>
              <input type="text" value={form.lieu} onChange={(e) => setForm({ ...form, lieu: e.target.value })} style={inputStyle} />
            </div>
            <div style={{ marginBottom: 14 }}>
              <label style={labelStyle}>Description</label>
              <textarea value={form.description || ''} onChange={(e) => setForm({ ...form, description: e.target.value })} rows={2} style={{ ...inputStyle, resize: 'vertical' }} />
            </div>
            <label style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 20, cursor: 'pointer', fontSize: '0.85rem' }}>
              <input type="checkbox" checked={form.visibleToClients || false} onChange={(e) => setForm({ ...form, visibleToClients: e.target.checked })} />
              Visible dans le dashboard client
            </label>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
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

const navBtn = { width: 32, height: 32, borderRadius: 8, background: C.white, border: `1px solid ${C.border}`, cursor: 'pointer', color: C.navy, fontSize: '1rem', fontWeight: 700 }
const overlayStyle = { position: 'fixed', inset: 0, background: 'rgba(10,31,68,0.55)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20, zIndex: 10000 }
const modalStyle = { background: '#FFF', borderRadius: 16, width: '100%', maxWidth: 540, padding: '1.5rem', maxHeight: '90vh', overflowY: 'auto', boxShadow: '0 20px 60px rgba(10,31,68,0.3)' }
const iconBtn = (color) => ({ padding: 6, borderRadius: 7, background: 'transparent', border: 'none', color, cursor: 'pointer' })
const labelStyle = { display: 'block', fontSize: '0.82rem', fontWeight: 600, color: C.navy, marginBottom: 6 }
const inputStyle = { width: '100%', padding: '10px 12px', border: `1px solid ${C.border}`, borderRadius: 8, fontSize: '0.9rem', outline: 'none', fontFamily: 'inherit' }
const btnPrimary = { padding: '10px 18px', borderRadius: 8, background: C.orange, color: C.white, border: 'none', fontSize: '0.88rem', fontWeight: 600, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 8, boxShadow: '0 4px 12px rgba(232,93,37,0.3)' }
const btnSecondary = { padding: '10px 18px', borderRadius: 8, background: 'transparent', border: `1px solid ${C.border}`, color: C.navy, fontSize: '0.88rem', fontWeight: 600, cursor: 'pointer' }
const errorBox = { padding: '12px 16px', borderRadius: 9, background: '#FEF2F2', color: C.danger, border: `1px solid ${C.danger}30`, display: 'flex', alignItems: 'center', gap: 8 }

export default AdminAgenda