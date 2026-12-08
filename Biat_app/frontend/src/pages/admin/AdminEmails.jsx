import React, { useState, useEffect, useCallback } from 'react'
import { Mail, Send, Loader2, AlertCircle, CheckCircle2, X, Clock } from 'lucide-react'
import { API_ROOT } from '../../config/api.js';

const C = {
  navy: '#0A1F44', blue: '#1B3A6B', blueLight: '#E8EEF7',
  orange: '#E85D25', white: '#FFF',
  gray50: '#F7F9FC', muted: '#5A6779', border: '#DCE3EC',
  success: '#10B981', danger: '#C0392B',
}

const API = `${API_ROOT}/api`
const getToken = () => localStorage.getItem('token') || ''

const AdminEmails = () => {
  const [history, setHistory] = useState([])
  const [smtpConfigured, setSmtpConfigured] = useState(false)
  const [loading, setLoading] = useState(true)
  const [sending, setSending] = useState(false)
  const [error, setError] = useState(null)
  const [toast, setToast] = useState(null)
  const [form, setForm] = useState({ to: '', subject: '', body: '' })

  const showToast = (type, message) => {
    setToast({ type, message })
    setTimeout(() => setToast(null), 4000)
  }

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const [statusRes, histRes] = await Promise.all([
        fetch(`${API}/emails/status`, { headers: { Authorization: `Bearer ${getToken()}` } }),
        fetch(`${API}/emails/history`, { headers: { Authorization: `Bearer ${getToken()}` } }),
      ])
      const statusData = await statusRes.json()
      const histData = await histRes.json()
      setSmtpConfigured(statusData.configured)
      setHistory(histData.emails || [])
    } catch (err) { setError(err.message) } finally { setLoading(false) }
  }, [])

  useEffect(() => { load() }, [load])

  const send = async () => {
    if (!form.to || !form.subject || !form.body) { showToast('error', 'Tous les champs requis'); return }
    setSending(true)
    try {
      const res = await fetch(`${API}/emails/send`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${getToken()}` },
        body: JSON.stringify(form),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.message)
      showToast('success', 'Email envoyé')
      setForm({ to: '', subject: '', body: '' })
      await load()
    } catch (err) { showToast('error', err.message) } finally { setSending(false) }
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {toast && (
        <div style={{ position: 'fixed', top: 80, right: 20, zIndex: 9999, padding: '12px 18px', borderRadius: 10, background: '#FFF', borderLeft: `4px solid ${toast.type === 'success' ? C.success : C.danger}`, boxShadow: '0 10px 30px rgba(10,31,68,0.15)', display: 'flex', alignItems: 'center', gap: 10, fontSize: '0.88rem' }}>
          {toast.type === 'success' ? <CheckCircle2 size={18} color={C.success} /> : <AlertCircle size={18} color={C.danger} />}
          {toast.message}
        </div>
      )}

      <div>
        <h1 style={{ fontSize: '1.5rem', fontWeight: 800, color: C.navy }}>Emails</h1>
        <p style={{ fontSize: '0.88rem', color: C.muted }}>{history.length} email(s) envoyé(s)</p>
      </div>

      {!smtpConfigured && (
        <div style={{ padding: '14px 18px', borderRadius: 10, background: '#FEF3C7', color: '#92400E', border: '1px solid #FCD34D', fontSize: '0.88rem' }}>
          ⚠️ SMTP non configuré. Ajoute <code>SMTP_HOST</code>, <code>SMTP_USER</code>, <code>SMTP_PASS</code> dans <code>backend/.env</code> puis redémarre le serveur.
        </div>
      )}

      {error && <div style={{ padding: '12px 16px', borderRadius: 9, background: '#FEF2F2', color: C.danger, border: `1px solid ${C.danger}30` }}><AlertCircle size={16} /> {error}</div>}

      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1.2fr)', gap: 16 }}>
        {/* Formulaire */}
        <div style={{ background: C.white, border: `1px solid ${C.border}`, borderRadius: 12, padding: '1.5rem' }}>
          <h2 style={{ fontSize: '1.05rem', fontWeight: 700, color: C.navy, marginBottom: 16 }}>Composer un email</h2>
          <div style={{ marginBottom: 14 }}>
            <label style={labelStyle}>Destinataire *</label>
            <input type="email" value={form.to} onChange={(e) => setForm({ ...form, to: e.target.value })} placeholder="client@example.com" style={inputStyle} />
          </div>
          <div style={{ marginBottom: 14 }}>
            <label style={labelStyle}>Sujet *</label>
            <input type="text" value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} placeholder="Confirmation de formation" style={inputStyle} />
          </div>
          <div style={{ marginBottom: 16 }}>
            <label style={labelStyle}>Message *</label>
            <textarea value={form.body} onChange={(e) => setForm({ ...form, body: e.target.value })} rows={10} style={{ ...inputStyle, resize: 'vertical', fontFamily: 'inherit' }} placeholder="Bonjour,&#10;&#10;Votre formation est confirmée…" />
          </div>
          <button onClick={send} disabled={sending || !smtpConfigured} style={{ ...btnPrimary, width: '100%', justifyContent: 'center', opacity: !smtpConfigured ? 0.5 : 1 }}>
            {sending ? <Loader2 size={16} style={{ animation: 'spin 1s linear infinite' }} /> : <Send size={16} />}
            {sending ? 'Envoi…' : 'Envoyer'}
          </button>
        </div>

        {/* Historique */}
        <div style={{ background: C.white, border: `1px solid ${C.border}`, borderRadius: 12, overflow: 'hidden' }}>
          <div style={{ padding: '14px 20px', borderBottom: `1px solid ${C.border}` }}>
            <h2 style={{ fontSize: '1.05rem', fontWeight: 700, color: C.navy }}>Historique</h2>
          </div>
          {loading ? (
            <div style={{ padding: '2rem', textAlign: 'center' }}><Loader2 size={24} style={{ color: C.orange, animation: 'spin 1s linear infinite' }} /></div>
          ) : history.length === 0 ? (
            <div style={{ padding: '2rem', textAlign: 'center', color: C.muted }}>Aucun email envoyé</div>
          ) : (
            <ul style={{ listStyle: 'none', margin: 0, padding: 0, maxHeight: 500, overflowY: 'auto' }}>
              {history.map(e => (
                <li key={e.id} style={{ padding: '12px 20px', borderBottom: `1px solid ${C.border}` }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                    <span style={{ padding: '2px 8px', borderRadius: 999, background: e.status === 'sent' ? `${C.success}15` : '#FEF2F2', color: e.status === 'sent' ? C.success : C.danger, fontSize: '0.65rem', fontWeight: 600, textTransform: 'uppercase' }}>{e.status}</span>
                    <span style={{ fontSize: '0.72rem', color: C.muted }}>{new Date(e.createdAt).toLocaleDateString('fr-FR')}</span>
                  </div>
                  <div style={{ fontSize: '0.85rem', fontWeight: 600, color: C.navy }}>{e.subject}</div>
                  <div style={{ fontSize: '0.78rem', color: C.muted }}>À: {e.to}</div>
                  {e.error && <div style={{ fontSize: '0.72rem', color: C.danger, marginTop: 2 }}>{e.error}</div>}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
    </div>
  )
}

const labelStyle = { display: 'block', fontSize: '0.82rem', fontWeight: 600, color: C.navy, marginBottom: 6 }
const inputStyle = { width: '100%', padding: '10px 12px', border: `1px solid ${C.border}`, borderRadius: 8, fontSize: '0.9rem', outline: 'none', fontFamily: 'inherit' }
const btnPrimary = { padding: '10px 18px', borderRadius: 8, background: C.orange, color: C.white, border: 'none', fontSize: '0.88rem', fontWeight: 600, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 8, boxShadow: '0 4px 12px rgba(232,93,37,0.3)' }

export default AdminEmails