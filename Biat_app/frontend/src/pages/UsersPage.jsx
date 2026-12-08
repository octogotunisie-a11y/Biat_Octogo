import React, { useState, useEffect, useCallback } from 'react'
import { useAuth } from '../AuthContext.jsx'
import {
  Users as UsersIcon, UserCog, Plus, Pencil, Trash2, KeyRound,
  ShieldCheck, Loader2, AlertCircle, X, Search, RefreshCw,
  CheckCircle2, XCircle, Mail, Phone, Building2, Clock
} from 'lucide-react'
import { API_ROOT } from '../config/api.js';

/* ============================================================
   PALETTE BIAT
   ============================================================ */
const C = {
  navy: '#0A1F44',
  blue: '#1B3A6B',
  blueLight: '#E8EEF7',
  orange: '#E85D25',
  orangeDark: '#C94A18',
  gold: '#C9A227',
  white: '#FFFFFF',
  gray50: '#F7F9FC',
  gray100: '#EEF2F7',
  gray200: '#DCE3EC',
  text: '#2A3441',
  muted: '#5A6779',
  border: '#DCE3EC',
  success: '#10B981',
  danger: '#C0392B',
}

const API = `${API_ROOT}/api`
const getToken = () => localStorage.getItem('token') || ''

const apiFetch = async (path, options = {}) => {
  const res = await fetch(`${API}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${getToken()}`,
      ...(options.headers || {}),
    },
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(data.message || `Erreur ${res.status}`)
  return data
}

const formatDateTime = (iso) => {
  if (!iso) return 'Jamais'
  try {
    const d = new Date(iso)
    return d.toLocaleDateString('fr-FR', {
      day: '2-digit', month: 'short', year: 'numeric',
      hour: '2-digit', minute: '2-digit',
    })
  } catch { return iso }
}

const ROLES = ['admin', 'client']
const ROLE_LABELS = { admin: 'Administrateur', client: 'Client' }

const STATUS_OPTIONS = ['active', 'inactive']
const STATUS_LABELS = { active: 'Actif', inactive: 'Inactif' }

const emptyForm = {
  name: '',
  email: '',
  role: 'client',
  status: 'active',
  company: 'BIAT',
  phone: '',
  matriculeFiscale: '',
  password: '',
}

/* ============================================================
   UI HELPERS
   ============================================================ */
const Input = ({ label, required, hint, ...props }) => (
  <div style={{ marginBottom: 14 }}>
    <label style={{
      display: 'block', fontSize: '0.82rem',
      fontWeight: 600, color: C.navy, marginBottom: 6,
    }}>
      {label} {required && <span style={{ color: C.orange }}>*</span>}
    </label>
    <input
      {...props}
      style={{
        width: '100%', padding: '11px 14px',
        border: `1.5px solid ${C.border}`, borderRadius: 8,
        fontSize: '0.92rem', color: C.text, background: C.white,
        outline: 'none', fontFamily: 'inherit',
      }}
    />
    {hint && <p style={{ fontSize: '0.72rem', color: C.muted, marginTop: 4 }}>{hint}</p>}
  </div>
)

const Select = ({ label, required, children, ...props }) => (
  <div style={{ marginBottom: 14 }}>
    <label style={{
      display: 'block', fontSize: '0.82rem',
      fontWeight: 600, color: C.navy, marginBottom: 6,
    }}>
      {label} {required && <span style={{ color: C.orange }}>*</span>}
    </label>
    <select
      {...props}
      style={{
        width: '100%', padding: '11px 14px',
        border: `1.5px solid ${C.border}`, borderRadius: 8,
        fontSize: '0.92rem', color: C.text, background: C.white,
        outline: 'none', fontFamily: 'inherit',
      }}
    >
      {children}
    </select>
  </div>
)

const Badge = ({ color = C.blue, children }) => (
  <span style={{
    display: 'inline-block',
    padding: '3px 10px', borderRadius: 999,
    background: `${color}15`, color,
    fontSize: '0.7rem', fontWeight: 700,
    textTransform: 'uppercase', letterSpacing: '0.05em',
    whiteSpace: 'nowrap',
  }}>{children}</span>
)

const Avatar = ({ name, color }) => {
  const initials = (name || 'U').split(' ').map((p) => p[0]).join('').slice(0, 2).toUpperCase()
  return (
    <div style={{
      width: 36, height: 36, borderRadius: '50%',
      background: color || C.blue,
      color: C.white, fontWeight: 700, fontSize: '0.78rem',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      flexShrink: 0,
    }}>{initials}</div>
  )
}

const Toast = ({ toast, onClose }) => {
  useEffect(() => {
    if (!toast) return
    const t = setTimeout(onClose, 3500)
    return () => clearTimeout(t)
  }, [toast, onClose])

  if (!toast) return null
  const color = toast.type === 'success' ? C.success : C.danger
  return (
    <div style={{
      position: 'fixed', top: 90, right: 20, zIndex: 9999,
      padding: '14px 18px', borderRadius: 10,
      background: C.white, border: `1px solid ${color}30`,
      borderLeft: `4px solid ${color}`,
      boxShadow: '0 10px 30px rgba(10,31,68,0.15)',
      minWidth: 280, maxWidth: 400,
      display: 'flex', alignItems: 'flex-start', gap: 10,
    }}>
      {toast.type === 'success' ? (
        <CheckCircle2 size={20} style={{ color, flexShrink: 0, marginTop: 1 }} />
      ) : (
        <XCircle size={20} style={{ color, flexShrink: 0, marginTop: 1 }} />
      )}
      <div style={{ flex: 1 }}>
        <div style={{ fontSize: '0.88rem', fontWeight: 700, color: C.navy }}>{toast.title}</div>
        {toast.message && <div style={{ fontSize: '0.8rem', color: C.muted, marginTop: 2 }}>{toast.message}</div>}
      </div>
      <button onClick={onClose} style={{
        background: 'transparent', border: 'none',
        color: C.muted, cursor: 'pointer', padding: 2,
      }}><X size={16} /></button>
    </div>
  )
}

const Modal = ({ open, onClose, title, subtitle, children, footer }) => {
  if (!open) return null
  return (
    <div
      onClick={onClose}
      style={{
        position: 'fixed', inset: 0, background: 'rgba(10,31,68,0.55)',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        padding: 20, zIndex: 10000,
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          background: C.white, borderRadius: 16,
          width: '100%', maxWidth: 620, maxHeight: '90vh',
          overflow: 'auto', boxShadow: '0 20px 60px rgba(10,31,68,0.3)',
        }}
      >
        <div style={{
          padding: '20px 24px', borderBottom: `1px solid ${C.border}`,
          display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start',
        }}>
          <div>
            <h2 style={{ fontSize: '1.15rem', fontWeight: 800, color: C.navy, marginBottom: 4 }}>
              {title}
            </h2>
            {subtitle && <p style={{ fontSize: '0.82rem', color: C.muted }}>{subtitle}</p>}
          </div>
          <button onClick={onClose} style={{
            background: 'transparent', border: 'none',
            color: C.muted, cursor: 'pointer', padding: 4,
          }}><X size={20} /></button>
        </div>
        <div style={{ padding: '20px 24px' }}>{children}</div>
        {footer && (
          <div style={{
            padding: '16px 24px', borderTop: `1px solid ${C.border}`,
            display: 'flex', justifyContent: 'flex-end', gap: 10,
          }}>{footer}</div>
        )}
      </div>
    </div>
  )
}

const ConfirmDialog = ({ open, title, message, onCancel, onConfirm, loading }) => {
  if (!open) return null
  return (
    <div onClick={onCancel} style={{
      position: 'fixed', inset: 0, background: 'rgba(10,31,68,0.55)',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      padding: 20, zIndex: 10001,
    }}>
      <div onClick={(e) => e.stopPropagation()} style={{
        background: C.white, borderRadius: 14,
        width: '100%', maxWidth: 420, padding: '24px',
        boxShadow: '0 20px 60px rgba(10,31,68,0.3)',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 12 }}>
          <div style={{
            width: 44, height: 44, borderRadius: 12,
            background: `${C.danger}15`, color: C.danger,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
          }}>
            <Trash2 size={20} />
          </div>
          <h2 style={{ fontSize: '1.1rem', fontWeight: 800, color: C.navy, margin: 0 }}>{title}</h2>
        </div>
        <p style={{ fontSize: '0.9rem', color: C.muted, lineHeight: 1.6, marginBottom: 20 }}>
          {message}
        </p>
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
          <button onClick={onCancel} disabled={loading} style={{
            padding: '10px 18px', borderRadius: 8,
            background: 'transparent', border: `1px solid ${C.border}`,
            color: C.text, fontSize: '0.88rem', fontWeight: 600,
            cursor: loading ? 'not-allowed' : 'pointer',
          }}>Annuler</button>
          <button onClick={onConfirm} disabled={loading} style={{
            padding: '10px 18px', borderRadius: 8,
            background: C.danger, color: C.white, border: 'none',
            fontSize: '0.88rem', fontWeight: 600,
            cursor: loading ? 'not-allowed' : 'pointer',
            display: 'inline-flex', alignItems: 'center', gap: 8,
          }}>
            {loading && <Loader2 size={14} style={{ animation: 'spin 1s linear infinite' }} />}
            Supprimer
          </button>
        </div>
      </div>
    </div>
  )
}

/* ============================================================
   PAGE
   ============================================================ */
const UsersPage = () => {
  const { user: currentUser } = useAuth()
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [search, setSearch] = useState('')
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState(null)
  const [form, setForm] = useState({ ...emptyForm })
  const [saving, setSaving] = useState(false)
  const [deleting, setDeleting] = useState(null)
  const [deleteLoading, setDeleteLoading] = useState(false)
  const [toast, setToast] = useState(null)

  const showToast = (type, title, message) => setToast({ type, title, message })

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const data = await apiFetch('/users')
      setItems(data.users || [])
    } catch (err) {
      setError(err.message || 'Erreur de chargement')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { load() }, [load])

  const openCreate = () => {
    setEditing(null)
    setForm({ ...emptyForm })
    setModalOpen(true)
  }

  const openEdit = (item) => {
    setEditing(item)
    setForm({
      name: item.name || '',
      email: item.email || '',
      role: item.role || 'client',
      status: item.status || 'active',
      company: item.company || '',
      phone: item.phone || '',
      matriculeFiscale: item.matriculeFiscale || '',
      password: '',
    })
    setModalOpen(true)
  }

  const save = async () => {
    if (!form.name.trim() || !form.email.trim()) {
      showToast('error', 'Champs obligatoires', 'Nom et email sont requis.')
      return
    }
    if (!editing && form.password.length < 6) {
      showToast('error', 'Mot de passe trop court', 'Le mot de passe doit contenir au moins 6 caractères.')
      return
    }
    setSaving(true)
    try {
      if (editing) {
        await apiFetch(`/users/${editing.id}`, {
          method: 'PUT',
          body: JSON.stringify({
            name: form.name,
            phone: form.phone,
            company: form.company,
            matriculeFiscale: form.matriculeFiscale,
          }),
        })
        showToast('success', 'Utilisateur mis à jour', form.name)
      } else {
        await apiFetch('/auth/register', {
          method: 'POST',
          body: JSON.stringify({
            name: form.name,
            email: form.email,
            password: form.password,
            phone: form.phone,
            company: form.company,
            matriculeFiscale: form.matriculeFiscale,
          }),
        })
        showToast('success', 'Utilisateur créé', form.name)
      }
      setModalOpen(false)
      await load()
    } catch (err) {
      showToast('error', 'Enregistrement impossible', err.message)
    } finally {
      setSaving(false)
    }
  }

  const confirmDelete = async () => {
    if (!deleting) return
    setDeleteLoading(true)
    try {
      await apiFetch(`/users/${deleting.id}`, { method: 'DELETE' })
      showToast('success', 'Utilisateur supprimé', deleting.name)
      setDeleting(null)
      await load()
    } catch (err) {
      showToast('error', 'Suppression impossible', err.message)
    } finally {
      setDeleteLoading(false)
    }
  }

  const filtered = items.filter((i) => {
    if (!search.trim()) return true
    const q = search.toLowerCase()
    return (
      (i.name || '').toLowerCase().includes(q) ||
      (i.email || '').toLowerCase().includes(q) ||
      (i.company || '').toLowerCase().includes(q)
    )
  })

  return (
    <div style={{ background: C.gray50, minHeight: 'calc(100vh - 72px)' }}>
      {/* ============ HERO ============ */}
      <section style={{
        background: `linear-gradient(135deg, ${C.navy} 0%, ${C.blue} 100%)`,
        color: C.white, padding: '2.5rem 24px',
      }}>
        <div style={{ maxWidth: 1280, margin: '0 auto' }}>
          <div style={{
            display: 'flex', justifyContent: 'space-between',
            alignItems: 'flex-end', flexWrap: 'wrap', gap: 20,
          }}>
            <div>
              <div style={{
                display: 'inline-flex', alignItems: 'center', gap: 6,
                fontSize: '0.72rem', fontWeight: 700,
                letterSpacing: '0.16em', textTransform: 'uppercase',
                color: '#F6C68A', marginBottom: 8,
              }}>
                <ShieldCheck size={13} /> Administration
              </div>
              <h1 style={{
                fontSize: 'clamp(1.5rem, 3vw, 2rem)',
                fontWeight: 800, letterSpacing: '-0.02em', marginBottom: 6,
              }}>
                Utilisateurs & permissions
              </h1>
              <p style={{ fontSize: '0.9rem', color: 'rgba(255,255,255,0.72)', maxWidth: 620 }}>
                Gérez les comptes et les rôles. Les autorisations sont contrôlées
                côté serveur sur chaque route API.
              </p>
            </div>
            <div style={{ display: 'flex', gap: 10 }}>
              <button
                onClick={load}
                disabled={loading}
                style={{
                  display: 'inline-flex', alignItems: 'center', gap: 8,
                  padding: '10px 18px', borderRadius: 9,
                  background: 'rgba(255,255,255,0.1)', color: C.white,
                  border: '1px solid rgba(255,255,255,0.2)',
                  fontSize: '0.88rem', fontWeight: 600,
                  cursor: loading ? 'not-allowed' : 'pointer',
                }}
              >
                <RefreshCw size={15} style={{ animation: loading ? 'spin 1s linear infinite' : 'none' }} />
                Rafraîchir
              </button>
              <button
                onClick={openCreate}
                style={{
                  display: 'inline-flex', alignItems: 'center', gap: 8,
                  padding: '10px 18px', borderRadius: 9,
                  background: C.orange, color: C.white,
                  border: 'none', fontSize: '0.88rem', fontWeight: 600,
                  cursor: 'pointer', boxShadow: '0 4px 12px rgba(232,93,37,0.3)',
                }}
              >
                <Plus size={15} /> Nouvel utilisateur
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* ============ CONTENU ============ */}
      <div style={{ maxWidth: 1280, margin: '0 auto', padding: '2rem 24px' }}>
        {error && (
          <div style={{
            display: 'flex', alignItems: 'center', gap: 10,
            padding: '12px 14px', borderRadius: 9,
            background: '#FEF2F2', color: C.danger,
            border: `1px solid ${C.danger}30`,
            fontSize: '0.88rem', marginBottom: 20,
          }}>
            <AlertCircle size={16} /> {error}
          </div>
        )}

        {/* Recherche */}
        <div style={{ marginBottom: 16, display: 'flex', gap: 12, flexWrap: 'wrap' }}>
          <div style={{ position: 'relative', flex: '1 1 300px', maxWidth: 420 }}>
            <Search size={17} style={{
              position: 'absolute', left: 12, top: '50%',
              transform: 'translateY(-50%)', color: C.muted,
            }} />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Rechercher par nom, email, société…"
              style={{
                width: '100%', padding: '11px 14px 11px 40px',
                border: `1.5px solid ${C.border}`, borderRadius: 9,
                fontSize: '0.9rem', color: C.text, background: C.white,
                outline: 'none', fontFamily: 'inherit',
              }}
            />
          </div>
          <div style={{
            padding: '11px 18px', borderRadius: 9,
            background: C.white, border: `1px solid ${C.border}`,
            fontSize: '0.85rem', color: C.muted,
            display: 'inline-flex', alignItems: 'center', gap: 8,
          }}>
            <UsersIcon size={15} />
            <strong style={{ color: C.navy }}>{filtered.length}</strong>
            {filtered.length !== items.length && ` / ${items.length}`} compte(s)
          </div>
        </div>

        {/* Tableau */}
        <div style={{
          background: C.white, border: `1px solid ${C.border}`,
          borderRadius: 14, overflow: 'hidden',
        }}>
          {loading && items.length === 0 ? (
            <div style={{ padding: '3rem', textAlign: 'center' }}>
              <Loader2 size={32} style={{ color: C.blue, animation: 'spin 1s linear infinite', margin: '0 auto 12px' }} />
              <p style={{ color: C.muted }}>Chargement des comptes…</p>
            </div>
          ) : filtered.length === 0 ? (
            <div style={{ padding: '3rem', textAlign: 'center' }}>
              <UserCog size={40} style={{ color: C.gray200, marginBottom: 10 }} />
              <p style={{ color: C.muted }}>
                {items.length === 0 ? 'Aucun compte enregistré.' : 'Aucun résultat pour cette recherche.'}
              </p>
            </div>
          ) : (
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.9rem', minWidth: 820 }}>
                <thead>
                  <tr style={{ background: C.gray50 }}>
                    {['Utilisateur', 'Rôle', 'Statut', 'Dernière connexion', 'Créé le', ''].map((h) => (
                      <th key={h} style={{
                        padding: '12px 16px', textAlign: h === '' ? 'right' : 'left',
                        fontSize: '0.7rem', fontWeight: 700,
                        textTransform: 'uppercase', letterSpacing: '0.08em',
                        color: C.muted, borderBottom: `1px solid ${C.border}`,
                        whiteSpace: 'nowrap',
                      }}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((item) => (
                    <tr key={item.id} style={{ borderBottom: `1px solid ${C.border}` }}>
                      <td style={{ padding: '12px 16px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                          <Avatar name={item.name} color={item.role === 'admin' ? C.orange : C.blue} />
                          <div>
                            <div style={{ fontWeight: 600, color: C.navy }}>{item.name}</div>
                            <div style={{ fontSize: '0.78rem', color: C.muted }}>{item.email}</div>
                            {item.company && (
                              <div style={{ fontSize: '0.75rem', color: C.muted }}>{item.company}</div>
                            )}
                          </div>
                        </div>
                      </td>
                      <td style={{ padding: '12px 16px' }}>
                        <Badge color={item.role === 'admin' ? C.orange : C.blue}>
                          {ROLE_LABELS[item.role] || item.role}
                        </Badge>
                      </td>
                      <td style={{ padding: '12px 16px' }}>
                        <Badge color={item.status === 'active' ? C.success : C.danger}>
                          {STATUS_LABELS[item.status] || item.status || 'Actif'}
                        </Badge>
                      </td>
                      <td style={{ padding: '12px 16px', fontSize: '0.8rem', color: C.muted, whiteSpace: 'nowrap' }}>
                        {formatDateTime(item.lastLogin)}
                      </td>
                      <td style={{ padding: '12px 16px', fontSize: '0.8rem', color: C.muted, whiteSpace: 'nowrap' }}>
                        {formatDateTime(item.createdAt)}
                      </td>
                      <td style={{ padding: '12px 16px', textAlign: 'right' }}>
                        <div style={{ display: 'inline-flex', gap: 4 }}>
                          <button
                            onClick={() => openEdit(item)}
                            title="Modifier"
                            style={{
                              padding: 6, borderRadius: 8,
                              background: 'transparent', border: 'none',
                              color: C.blue, cursor: 'pointer',
                            }}
                            onMouseEnter={(e) => { e.currentTarget.style.background = C.blueLight }}
                            onMouseLeave={(e) => { e.currentTarget.style.background = 'transparent' }}
                          ><Pencil size={15} /></button>
                          {item.id !== currentUser?.id && (
                            <button
                              onClick={() => setDeleting(item)}
                              title="Supprimer"
                              style={{
                                padding: 6, borderRadius: 8,
                                background: 'transparent', border: 'none',
                                color: C.danger, cursor: 'pointer',
                              }}
                              onMouseEnter={(e) => { e.currentTarget.style.background = '#FEF2F2' }}
                              onMouseLeave={(e) => { e.currentTarget.style.background = 'transparent' }}
                            ><Trash2 size={15} /></button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* ============ MODAL ============ */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? "Modifier l'utilisateur" : 'Nouvel utilisateur'}
        subtitle="Les informations sont stockées côté serveur. Le mot de passe n'est jamais affiché."
        footer={
          <>
            <button onClick={() => setModalOpen(false)} disabled={saving} style={{
              padding: '10px 18px', borderRadius: 8,
              background: 'transparent', border: `1px solid ${C.border}`,
              color: C.text, fontSize: '0.88rem', fontWeight: 600,
              cursor: saving ? 'not-allowed' : 'pointer',
            }}>Annuler</button>
            <button onClick={save} disabled={saving} style={{
              padding: '10px 20px', borderRadius: 8,
              background: C.orange, color: C.white, border: 'none',
              fontSize: '0.88rem', fontWeight: 600,
              cursor: saving ? 'not-allowed' : 'pointer',
              display: 'inline-flex', alignItems: 'center', gap: 8,
              boxShadow: '0 4px 12px rgba(232,93,37,0.3)',
            }}>
              {saving && <Loader2 size={14} style={{ animation: 'spin 1s linear infinite' }} />}
              Enregistrer
            </button>
          </>
        }
      >
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 12 }}>
          <Input
            label="Nom complet" required
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            placeholder="Prénom Nom"
          />
          <Input
            label="Email" required type="email"
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
            placeholder="prenom.nom@biat.com.tn"
            disabled={!!editing}
            hint={editing ? "L'email ne peut pas être modifié." : undefined}
          />
          <Select
            label="Rôle" required
            value={form.role}
            onChange={(e) => setForm({ ...form, role: e.target.value })}
            disabled={!!editing}
          >
            {ROLES.map((r) => <option key={r} value={r}>{ROLE_LABELS[r]}</option>)}
          </Select>
          <Select
            label="Statut" required
            value={form.status}
            onChange={(e) => setForm({ ...form, status: e.target.value })}
          >
            {STATUS_OPTIONS.map((s) => <option key={s} value={s}>{STATUS_LABELS[s]}</option>)}
          </Select>
          <Input
            label="Société"
            value={form.company}
            onChange={(e) => setForm({ ...form, company: e.target.value })}
            placeholder="BIAT"
          />
          <Input
            label="Téléphone"
            value={form.phone}
            onChange={(e) => setForm({ ...form, phone: e.target.value })}
            placeholder="+216 …"
          />
          <Input
            label="Matricule fiscale"
            value={form.matriculeFiscale}
            onChange={(e) => setForm({ ...form, matriculeFiscale: e.target.value })}
            placeholder="Optionnel"
          />
          {!editing && (
            <Input
              label="Mot de passe initial" required type="password"
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              placeholder="6 caractères minimum"
              hint="6 caractères minimum."
            />
          )}
        </div>
        <div style={{
          marginTop: 8, padding: '10px 14px', borderRadius: 8,
          background: C.blueLight, color: C.blue,
          fontSize: '0.8rem', display: 'flex', alignItems: 'center', gap: 8,
        }}>
          <KeyRound size={14} />
          Le rôle « {ROLE_LABELS[form.role]} » applique automatiquement les permissions correspondantes côté serveur.
        </div>
      </Modal>

      {/* ============ CONFIRM DELETE ============ */}
      <ConfirmDialog
        open={!!deleting}
        title="Supprimer ce compte ?"
        message={`Le compte de ${deleting?.name || ''} sera supprimé et ses sessions invalidées.`}
        loading={deleteLoading}
        onCancel={() => setDeleting(null)}
        onConfirm={confirmDelete}
      />

      {/* ============ TOAST ============ */}
      <Toast toast={toast} onClose={() => setToast(null)} />

      <style>{`
        @keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
      `}</style>
    </div>
  )
}

export default UsersPage