import React, { useState, useEffect, useCallback } from 'react'
import {
  Plus, Search, Edit3, Trash2, Loader2, AlertCircle, CheckCircle2,
  Upload, Download, Users, X, RefreshCw, FileSpreadsheet
} from 'lucide-react'
import { API_ROOT } from '../../config/api.js';

const C = {
  navy: '#0A1F44', blue: '#1B3A6B', blueLight: '#E8EEF7',
  orange: '#E85D25', white: '#FFF',
  gray50: '#F7F9FC', muted: '#5A6779', border: '#DCE3EC',
  success: '#10B981', danger: '#C0392B',
}

const API = `${API_ROOT}/api`
const getToken = () => localStorage.getItem('token') || ''

const empty = {
  nom: '', prenom: '', email: '', telephone: '',
  societe: '', fonction: '', departement: '', matricule: '',
  statut: 'actif',
}

const AdminParticipants = () => {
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
      const res = await fetch(`${API}/participants`, {
        headers: { Authorization: `Bearer ${getToken()}` },
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.message)
      setList(data.participants || [])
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
      nom: p.nom || '', prenom: p.prenom || '', email: p.email || '',
      telephone: p.telephone || '', societe: p.societe || '',
      fonction: p.fonction || '', departement: p.departement || '',
      matricule: p.matricule || '', statut: p.statut || 'actif',
    })
    setShowForm(true)
  }

  const save = async () => {
    if (!form.nom.trim() || !form.prenom.trim()) {
      showToast('error', 'Nom et prénom requis')
      return
    }
    setSaving(true)
    try {
      const url = editing ? `${API}/participants/${editing.id}` : `${API}/participants`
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
      showToast('success', editing ? 'Participant mis à jour' : 'Participant ajouté')
      setShowForm(false)
      await load()
    } catch (err) {
      showToast('error', err.message)
    } finally {
      setSaving(false)
    }
  }

  const remove = async (p) => {
    if (!window.confirm(`Supprimer ${p.prenom} ${p.nom} ?`)) return
    try {
      const res = await fetch(`${API}/participants/${p.id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${getToken()}` },
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.message)
      showToast('success', 'Participant supprimé')
      await load()
    } catch (err) {
      showToast('error', err.message)
    }
  }

  const handleCsvImport = (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = async (event) => {
      try {
        const text = event.target.result
        const lines = text.split(/\r?\n/).filter(l => l.trim())
        if (lines.length < 2) throw new Error('Fichier vide ou invalide')

        const headers = lines[0].split(/[,;]/).map(h => h.trim().toLowerCase())
        const rows = lines.slice(1).map(line => {
          const vals = line.split(/[,;]/).map(v => v.trim())
          const obj = {}
          headers.forEach((h, i) => { obj[h] = vals[i] || '' })
          return obj
        })

        const res = await fetch(`${API}/participants/import`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${getToken()}`,
          },
          body: JSON.stringify({ rows }),
        })
        const data = await res.json()
        if (!res.ok) throw new Error(data.message)
        showToast('success', `${data.imported} importé(s), ${data.duplicates} doublon(s)`)
        await load()
      } catch (err) {
        showToast('error', err.message)
      }
    }
    reader.readAsText(file)
    e.target.value = ''
  }

  const exportCsv = () => {
    const headers = ['Nom', 'Prénom', 'Email', 'Téléphone', 'Société', 'Fonction', 'Département', 'Matricule', 'Statut']
    const lines = [headers.join(',')]
    list.forEach(p => {
      lines.push([p.nom, p.prenom, p.email, p.telephone, p.societe, p.fonction, p.departement, p.matricule, p.statut].map(v => `"${(v || '').replace(/"/g, '""')}"`).join(','))
    })
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `participants-${new Date().toISOString().slice(0, 10)}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  const filtered = list.filter(p => {
    if (!search.trim()) return true
    const q = search.toLowerCase()
    return (
      (p.nom || '').toLowerCase().includes(q) ||
      (p.prenom || '').toLowerCase().includes(q) ||
      (p.email || '').toLowerCase().includes(q) ||
      (p.societe || '').toLowerCase().includes(q)
    )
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
            Participants
          </h1>
          <p style={{ fontSize: '0.88rem', color: C.muted }}>{list.length} participant(s)</p>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <label style={{
            display: 'inline-flex', alignItems: 'center', gap: 8,
            padding: '10px 16px', borderRadius: 9, cursor: 'pointer',
            background: C.white, border: `1px solid ${C.border}`,
            fontSize: '0.88rem', fontWeight: 600, color: C.text || '#2A3441',
          }}>
            <Upload size={15} /> Importer CSV
            <input type="file" accept=".csv,.txt" onChange={handleCsvImport} style={{ display: 'none' }} />
          </label>
          <button onClick={exportCsv} style={{
            display: 'inline-flex', alignItems: 'center', gap: 8,
            padding: '10px 16px', borderRadius: 9,
            background: C.white, border: `1px solid ${C.border}`,
            fontSize: '0.88rem', fontWeight: 600, color: C.text || '#2A3441', cursor: 'pointer',
          }}>
            <Download size={15} /> Exporter
          </button>
          <button onClick={openCreate} style={{
            display: 'inline-flex', alignItems: 'center', gap: 8,
            padding: '10px 18px', borderRadius: 9,
            background: C.orange, color: C.white, border: 'none',
            fontSize: '0.88rem', fontWeight: 600, cursor: 'pointer',
            boxShadow: '0 4px 12px rgba(232,93,37,0.3)',
          }}>
            <Plus size={15} /> Ajouter
          </button>
        </div>
      </div>

      <div style={{ position: 'relative', maxWidth: 400 }}>
        <Search size={16} style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: C.muted }} />
        <input
          type="text"
          placeholder="Rechercher…"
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
          <Users size={48} style={{ color: '#DCE3EC', marginBottom: 12 }} />
          <h3 style={{ fontSize: '1rem', fontWeight: 700, color: C.navy, marginBottom: 4 }}>
            {list.length === 0 ? 'Aucun participant' : 'Aucun résultat'}
          </h3>
        </div>
      ) : (
        <div style={{ background: C.white, border: `1px solid ${C.border}`, borderRadius: 12, overflow: 'hidden' }}>
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.88rem', minWidth: 800 }}>
              <thead>
                <tr style={{ background: C.gray50 }}>
                  {['Nom', 'Email', 'Société', 'Fonction', 'Statut', 'Actions'].map(h => (
                    <th key={h} style={{
                      padding: '12px 16px', textAlign: h === 'Actions' ? 'right' : 'left',
                      fontSize: '0.7rem', fontWeight: 700, textTransform: 'uppercase',
                      letterSpacing: '0.06em', color: C.muted, borderBottom: `1px solid ${C.border}`,
                    }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filtered.map(p => (
                  <tr key={p.id} style={{ borderBottom: `1px solid ${C.border}` }}>
                    <td style={{ padding: '12px 16px' }}>
                      <div style={{ fontWeight: 600, color: C.navy }}>{p.prenom} {p.nom}</div>
                      {p.matricule && <div style={{ fontSize: '0.75rem', color: C.muted }}>{p.matricule}</div>}
                    </td>
                    <td style={{ padding: '12px 16px', color: C.text || '#2A3441' }}>{p.email || '—'}</td>
                    <td style={{ padding: '12px 16px', color: C.muted }}>{p.societe || '—'}</td>
                    <td style={{ padding: '12px 16px', color: C.muted }}>{p.fonction || '—'}</td>
                    <td style={{ padding: '12px 16px' }}>
                      <span style={{
                        padding: '3px 10px', borderRadius: 999,
                        background: p.statut === 'actif' ? `${C.success}15` : '#FEF2F2',
                        color: p.statut === 'actif' ? C.success : C.danger,
                        fontSize: '0.72rem', fontWeight: 600, textTransform: 'uppercase',
                      }}>{p.statut || 'actif'}</span>
                    </td>
                    <td style={{ padding: '12px 16px', textAlign: 'right' }}>
                      <div style={{ display: 'inline-flex', gap: 4 }}>
                        <button onClick={() => openEdit(p)} style={iconBtn(C.blue)} title="Modifier"><Edit3 size={15} /></button>
                        <button onClick={() => remove(p)} style={iconBtn(C.danger)} title="Supprimer"><Trash2 size={15} /></button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {showForm && (
        <div onClick={() => setShowForm(false)} style={modalOverlay}>
          <div onClick={e => e.stopPropagation()} style={{ ...modalContent, maxWidth: 640 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
              <h2 style={{ fontSize: '1.15rem', fontWeight: 800, color: C.navy }}>
                {editing ? 'Modifier le participant' : 'Nouveau participant'}
              </h2>
              <button onClick={() => setShowForm(false)} style={{ background: 'transparent', border: 'none', cursor: 'pointer', color: C.muted }}>
                <X size={20} />
              </button>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 14 }}>
              {[
                ['nom', 'Nom *'], ['prenom', 'Prénom *'], ['email', 'Email'],
                ['telephone', 'Téléphone'], ['societe', 'Société'],
                ['fonction', 'Fonction'], ['departement', 'Département'], ['matricule', 'Matricule'],
              ].map(([key, label]) => (
                <div key={key}>
                  <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, color: C.navy, marginBottom: 6 }}>
                    {label}
                  </label>
                  <input
                    type={key === 'email' ? 'email' : 'text'}
                    value={form[key]}
                    onChange={(e) => setForm({ ...form, [key]: e.target.value })}
                    style={{
                      width: '100%', padding: '10px 12px',
                      border: `1px solid ${C.border}`, borderRadius: 8,
                      fontSize: '0.9rem', outline: 'none',
                    }}
                  />
                </div>
              ))}
              <div>
                <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, color: C.navy, marginBottom: 6 }}>
                  Statut
                </label>
                <select
                  value={form.statut}
                  onChange={(e) => setForm({ ...form, statut: e.target.value })}
                  style={{
                    width: '100%', padding: '10px 12px',
                    border: `1px solid ${C.border}`, borderRadius: 8,
                    fontSize: '0.9rem', outline: 'none',
                  }}
                >
                  <option value="actif">Actif</option>
                  <option value="inactif">Inactif</option>
                </select>
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 20 }}>
              <button onClick={() => setShowForm(false)} disabled={saving} style={{
                padding: '10px 18px', borderRadius: 8,
                background: 'transparent', border: `1px solid ${C.border}`,
                color: C.text || '#2A3441', fontSize: '0.88rem', fontWeight: 600,
                cursor: saving ? 'not-allowed' : 'pointer',
              }}>Annuler</button>
              <button onClick={save} disabled={saving} style={{
                padding: '10px 18px', borderRadius: 8,
                background: C.orange, color: C.white, border: 'none',
                fontSize: '0.88rem', fontWeight: 600,
                cursor: saving ? 'not-allowed' : 'pointer',
                display: 'inline-flex', alignItems: 'center', gap: 8,
              }}>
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
})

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

export default AdminParticipants