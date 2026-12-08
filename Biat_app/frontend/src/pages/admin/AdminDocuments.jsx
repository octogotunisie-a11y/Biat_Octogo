import React, { useState, useEffect, useCallback, useRef } from 'react'
import {
  Upload, FileText, Trash2, Download, Search, X, Loader2,
  AlertCircle, CheckCircle2, Pencil, FileSpreadsheet, FileImage,
  File as FileIcon, RefreshCw, FolderOpen
} from 'lucide-react'
import { API_ROOT } from '../../config/api.js';

const C = {
  navy: '#0A1F44', blue: '#1B3A6B', blueLight: '#E8EEF7',
  orange: '#E85D25', gold: '#C9A227', white: '#FFF',
  gray50: '#F7F9FC', muted: '#5A6779', border: '#DCE3EC',
  success: '#10B981', danger: '#C0392B',
}

const API = `${API_ROOT}/api`
const getToken = () => localStorage.getItem('token') || ''

const CATEGORIES = [
  { value: 'programmes', label: 'Programmes' },
  { value: 'supports', label: 'Supports de formation' },
  { value: 'presentations', label: 'Présentations' },
  { value: 'participants', label: 'Documents participants' },
  { value: 'administratifs', label: 'Documents administratifs' },
  { value: 'rapports', label: 'Rapports' },
  { value: 'autres', label: 'Autres' },
]

const formatSize = (b) => {
  if (!b) return '0 o'
  if (b < 1024) return `${b} o`
  if (b < 1024 * 1024) return `${(b / 1024).toFixed(1)} Ko`
  return `${(b / (1024 * 1024)).toFixed(1)} Mo`
}

const formatDate = (iso) => {
  if (!iso) return '—'
  return new Date(iso).toLocaleDateString('fr-FR', {
    day: '2-digit', month: 'short', year: 'numeric',
    hour: '2-digit', minute: '2-digit',
  })
}

const getFileIcon = (type) => {
  if (['PDF'].includes(type)) return FileText
  if (['XLS', 'XLSX', 'CSV'].includes(type)) return FileSpreadsheet
  if (['PNG', 'JPG', 'JPEG', 'GIF'].includes(type)) return FileImage
  return FileIcon
}

const AdminDocuments = () => {
  const [documents, setDocuments] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [search, setSearch] = useState('')
  const [filterCat, setFilterCat] = useState('all')
  const [uploadOpen, setUploadOpen] = useState(false)
  const [uploadFiles, setUploadFiles] = useState([])
  const [uploadCategorie, setUploadCategorie] = useState('programmes')
  const [uploadNom, setUploadNom] = useState('')
  const [uploading, setUploading] = useState(false)
  const [toast, setToast] = useState(null)
  const [renaming, setRenaming] = useState(null)
  const [newName, setNewName] = useState('')
  const fileInputRef = useRef(null)

  const showToast = (type, message) => {
    setToast({ type, message })
    setTimeout(() => setToast(null), 3000)
  }

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const res = await fetch(`${API}/documents`, {
        headers: { Authorization: `Bearer ${getToken()}` },
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.message || 'Erreur chargement')
      setDocuments(data.documents || [])
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { load() }, [load])

  const handleUpload = async () => {
    if (uploadFiles.length === 0) {
      showToast('error', 'Sélectionnez au moins un fichier')
      return
    }
    setUploading(true)
    try {
      const formData = new FormData()
      uploadFiles.forEach(f => formData.append('files', f))
      formData.append('categorie', uploadCategorie)
      if (uploadNom.trim()) formData.append('nom', uploadNom.trim())

      const res = await fetch(`${API}/documents/upload`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${getToken()}` },
        body: formData,
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.message || 'Erreur upload')

      showToast('success', `${data.documents.length} document(s) uploadé(s)`)
      setUploadOpen(false)
      setUploadFiles([])
      setUploadNom('')
      await load()
    } catch (err) {
      showToast('error', err.message)
    } finally {
      setUploading(false)
    }
  }

  const handleDelete = async (doc) => {
    if (!window.confirm(`Supprimer "${doc.nom}" ?`)) return
    try {
      const res = await fetch(`${API}/documents/${doc.id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${getToken()}` },
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.message)
      showToast('success', 'Document supprimé')
      await load()
    } catch (err) {
      showToast('error', err.message)
    }
  }

  const handleRename = async () => {
    if (!newName.trim() || !renaming) return
    try {
      const res = await fetch(`${API}/documents/${renaming.id}/rename`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${getToken()}`,
        },
        body: JSON.stringify({ nom: newName.trim() }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.message)
      showToast('success', 'Document renommé')
      setRenaming(null)
      setNewName('')
      await load()
    } catch (err) {
      showToast('error', err.message)
    }
  }

  const handleDownload = async (doc) => {
    try {
      const res = await fetch(`${API}/documents/${doc.id}/download`, {
        headers: { Authorization: `Bearer ${getToken()}` },
      })
      if (!res.ok) throw new Error('Téléchargement impossible')
      const blob = await res.blob()
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = doc.nomOriginal || doc.nom
      document.body.appendChild(a)
      a.click()
      a.remove()
      URL.revokeObjectURL(url)
    } catch (err) {
      showToast('error', err.message)
    }
  }

  const filtered = documents.filter(d => {
    if (filterCat !== 'all' && d.categorie !== filterCat) return false
    if (!search.trim()) return true
    const q = search.toLowerCase()
    return d.nom.toLowerCase().includes(q) || (d.nomOriginal || '').toLowerCase().includes(q)
  })

  const onDragOver = (e) => { e.preventDefault() }
  const onDrop = (e) => {
    e.preventDefault()
    setUploadFiles(Array.from(e.dataTransfer.files))
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {/* Toast */}
      {toast && (
        <div style={{
          position: 'fixed', top: 80, right: 20, zIndex: 9999,
          padding: '12px 18px', borderRadius: 10,
          background: C.white,
          borderLeft: `4px solid ${toast.type === 'success' ? C.success : C.danger}`,
          boxShadow: '0 10px 30px rgba(10,31,68,0.15)',
          display: 'flex', alignItems: 'center', gap: 10,
          fontSize: '0.88rem', fontWeight: 500,
        }}>
          {toast.type === 'success' ? <CheckCircle2 size={18} color={C.success} /> : <AlertCircle size={18} color={C.danger} />}
          {toast.message}
        </div>
      )}

      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h1 style={{ fontSize: '1.5rem', fontWeight: 800, color: C.navy, marginBottom: 4 }}>
            Bibliothèque documentaire
          </h1>
          <p style={{ fontSize: '0.88rem', color: C.muted }}>
            {documents.length} document(s) au total
          </p>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button
            onClick={load}
            disabled={loading}
            style={{
              display: 'inline-flex', alignItems: 'center', gap: 8,
              padding: '10px 16px', borderRadius: 9,
              background: C.white, border: `1px solid ${C.border}`,
              color: C.text || '#2A3441', fontSize: '0.88rem', fontWeight: 600,
              cursor: loading ? 'not-allowed' : 'pointer',
            }}
          >
            <RefreshCw size={15} style={{ animation: loading ? 'spin 1s linear infinite' : 'none' }} />
            Rafraîchir
          </button>
          <button
            onClick={() => setUploadOpen(true)}
            style={{
              display: 'inline-flex', alignItems: 'center', gap: 8,
              padding: '10px 18px', borderRadius: 9,
              background: C.orange, color: C.white, border: 'none',
              fontSize: '0.88rem', fontWeight: 600, cursor: 'pointer',
              boxShadow: '0 4px 12px rgba(232,93,37,0.3)',
            }}
          >
            <Upload size={15} /> Importer
          </button>
        </div>
      </div>

      {/* Filtres */}
      <div style={{
        background: C.white, border: `1px solid ${C.border}`,
        borderRadius: 12, padding: 14,
        display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center',
      }}>
        <div style={{ position: 'relative', flex: '1 1 260px', minWidth: 200 }}>
          <Search size={16} style={{
            position: 'absolute', left: 12, top: '50%',
            transform: 'translateY(-50%)', color: C.muted,
          }} />
          <input
            type="text"
            placeholder="Rechercher un document…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            style={{
              width: '100%', padding: '10px 14px 10px 38px',
              border: `1px solid ${C.border}`, borderRadius: 8,
              fontSize: '0.9rem', outline: 'none',
            }}
          />
        </div>
        <select
          value={filterCat}
          onChange={(e) => setFilterCat(e.target.value)}
          style={{
            padding: '10px 14px', border: `1px solid ${C.border}`,
            borderRadius: 8, fontSize: '0.9rem', background: C.white,
            outline: 'none', minWidth: 180,
          }}
        >
          <option value="all">Toutes catégories</option>
          {CATEGORIES.map(c => <option key={c.value} value={c.value}>{c.label}</option>)}
        </select>
      </div>

      {/* Liste */}
      {error && (
        <div style={{
          padding: '12px 16px', borderRadius: 9,
          background: '#FEF2F2', color: C.danger,
          border: `1px solid ${C.danger}30`,
          display: 'flex', alignItems: 'center', gap: 8,
        }}>
          <AlertCircle size={16} /> {error}
        </div>
      )}

      {loading && documents.length === 0 ? (
        <div style={{ padding: '3rem', textAlign: 'center', background: C.white, borderRadius: 12 }}>
          <Loader2 size={32} style={{ color: C.orange, animation: 'spin 1s linear infinite', margin: '0 auto 12px' }} />
          <p style={{ color: C.muted }}>Chargement…</p>
        </div>
      ) : filtered.length === 0 ? (
        <div style={{ padding: '3rem', textAlign: 'center', background: C.white, borderRadius: 12, border: `1px dashed ${C.border}` }}>
          <FolderOpen size={48} style={{ color: C.gray200 || '#DCE3EC', marginBottom: 12 }} />
          <h3 style={{ fontSize: '1rem', fontWeight: 700, color: C.navy, marginBottom: 4 }}>
            {documents.length === 0 ? 'Aucun document' : 'Aucun résultat'}
          </h3>
          <p style={{ color: C.muted, fontSize: '0.88rem' }}>
            {documents.length === 0 ? 'Importez votre premier document.' : 'Modifiez vos filtres.'}
          </p>
        </div>
      ) : (
        <div style={{
          background: C.white, border: `1px solid ${C.border}`,
          borderRadius: 12, overflow: 'hidden',
        }}>
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.88rem', minWidth: 700 }}>
              <thead>
                <tr style={{ background: C.gray50 }}>
                  {['Document', 'Catégorie', 'Taille', 'Ajouté le', 'Actions'].map(h => (
                    <th key={h} style={{
                      padding: '12px 16px', textAlign: h === 'Actions' ? 'right' : 'left',
                      fontSize: '0.7rem', fontWeight: 700, textTransform: 'uppercase',
                      letterSpacing: '0.06em', color: C.muted,
                      borderBottom: `1px solid ${C.border}`,
                    }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filtered.map(doc => {
                  const Icon = getFileIcon(doc.type)
                  return (
                    <tr key={doc.id} style={{ borderBottom: `1px solid ${C.border}` }}>
                      <td style={{ padding: '12px 16px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                          <div style={{
                            width: 34, height: 34, borderRadius: 8,
                            background: C.blueLight, color: C.blue,
                            display: 'flex', alignItems: 'center', justifyContent: 'center',
                            flexShrink: 0,
                          }}>
                            <Icon size={16} />
                          </div>
                          <div style={{ minWidth: 0 }}>
                            <div style={{ fontWeight: 600, color: C.navy, overflow: 'hidden', textOverflow: 'ellipsis' }}>
                              {doc.nom}
                            </div>
                            <div style={{ fontSize: '0.75rem', color: C.muted }}>
                              {doc.type} · par {doc.userName || 'Admin'}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td style={{ padding: '12px 16px' }}>
                        <span style={{
                          padding: '3px 10px', borderRadius: 999,
                          background: `${C.orange}15`, color: C.orange,
                          fontSize: '0.72rem', fontWeight: 600,
                        }}>
                          {CATEGORIES.find(c => c.value === doc.categorie)?.label || doc.categorie}
                        </span>
                      </td>
                      <td style={{ padding: '12px 16px', color: C.muted, fontSize: '0.82rem' }}>
                        {formatSize(doc.taille)}
                      </td>
                      <td style={{ padding: '12px 16px', color: C.muted, fontSize: '0.82rem', whiteSpace: 'nowrap' }}>
                        {formatDate(doc.createdAt)}
                      </td>
                      <td style={{ padding: '12px 16px', textAlign: 'right' }}>
                        <div style={{ display: 'inline-flex', gap: 4 }}>
                          <button
                            onClick={() => handleDownload(doc)}
                            title="Télécharger"
                            style={iconBtn(C.blue)}
                          ><Download size={15} /></button>
                          <button
                            onClick={() => { setRenaming(doc); setNewName(doc.nom) }}
                            title="Renommer"
                            style={iconBtn(C.gold)}
                          ><Pencil size={15} /></button>
                          <button
                            onClick={() => handleDelete(doc)}
                            title="Supprimer"
                            style={iconBtn(C.danger)}
                          ><Trash2 size={15} /></button>
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Modal Upload */}
      {uploadOpen && (
        <div onClick={() => !uploading && setUploadOpen(false)} style={modalOverlay}>
          <div onClick={e => e.stopPropagation()} style={modalContent}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
              <h2 style={{ fontSize: '1.15rem', fontWeight: 800, color: C.navy }}>Importer des documents</h2>
              <button onClick={() => setUploadOpen(false)} disabled={uploading} style={{ background: 'transparent', border: 'none', cursor: 'pointer', color: C.muted }}>
                <X size={20} />
              </button>
            </div>

            <div
              onDragOver={onDragOver}
              onDrop={onDrop}
              onClick={() => fileInputRef.current?.click()}
              style={{
                border: `2px dashed ${C.border}`, borderRadius: 12,
                padding: '2.5rem 1.5rem', textAlign: 'center',
                cursor: 'pointer', marginBottom: 16,
                background: C.gray50,
              }}
            >
              <Upload size={32} style={{ color: C.orange, marginBottom: 8 }} />
              <p style={{ fontSize: '0.92rem', fontWeight: 600, color: C.navy, marginBottom: 4 }}>
                Glissez-déposez vos fichiers ici
              </p>
              <p style={{ fontSize: '0.8rem', color: C.muted }}>
                ou cliquez pour sélectionner (PDF, DOC, XLS, PPT, images — max 20 Mo)
              </p>
              <input
                ref={fileInputRef}
                type="file"
                multiple
                onChange={(e) => setUploadFiles(Array.from(e.target.files))}
                style={{ display: 'none' }}
              />
            </div>

            {uploadFiles.length > 0 && (
              <div style={{ marginBottom: 16 }}>
                <p style={{ fontSize: '0.82rem', fontWeight: 600, color: C.navy, marginBottom: 8 }}>
                  {uploadFiles.length} fichier(s) sélectionné(s) :
                </p>
                <ul style={{ listStyle: 'none', padding: 0, margin: 0, maxHeight: 140, overflowY: 'auto' }}>
                  {uploadFiles.map((f, i) => (
                    <li key={i} style={{
                      display: 'flex', justifyContent: 'space-between',
                      padding: '6px 10px', background: C.gray50,
                      borderRadius: 6, marginBottom: 4, fontSize: '0.82rem',
                    }}>
                      <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{f.name}</span>
                      <span style={{ color: C.muted, flexShrink: 0 }}>{formatSize(f.size)}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div style={{ marginBottom: 16 }}>
              <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, color: C.navy, marginBottom: 6 }}>
                Catégorie
              </label>
              <select
                value={uploadCategorie}
                onChange={(e) => setUploadCategorie(e.target.value)}
                style={{
                  width: '100%', padding: '10px 14px',
                  border: `1px solid ${C.border}`, borderRadius: 8,
                  fontSize: '0.9rem', outline: 'none',
                }}
              >
                {CATEGORIES.map(c => <option key={c.value} value={c.value}>{c.label}</option>)}
              </select>
            </div>

            <div style={{ marginBottom: 20 }}>
              <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, color: C.navy, marginBottom: 6 }}>
                Nom personnalisé (optionnel)
              </label>
              <input
                type="text"
                value={uploadNom}
                onChange={(e) => setUploadNom(e.target.value)}
                placeholder="Laisser vide pour garder le nom du fichier"
                style={{
                  width: '100%', padding: '10px 14px',
                  border: `1px solid ${C.border}`, borderRadius: 8,
                  fontSize: '0.9rem', outline: 'none',
                }}
              />
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
              <button
                onClick={() => setUploadOpen(false)}
                disabled={uploading}
                style={{
                  padding: '10px 18px', borderRadius: 8,
                  background: 'transparent', border: `1px solid ${C.border}`,
                  color: C.text || '#2A3441', fontSize: '0.88rem', fontWeight: 600,
                  cursor: uploading ? 'not-allowed' : 'pointer',
                }}
              >Annuler</button>
              <button
                onClick={handleUpload}
                disabled={uploading || uploadFiles.length === 0}
                style={{
                  padding: '10px 18px', borderRadius: 8,
                  background: uploadFiles.length === 0 ? C.muted : C.orange,
                  color: C.white, border: 'none',
                  fontSize: '0.88rem', fontWeight: 600,
                  cursor: uploading || uploadFiles.length === 0 ? 'not-allowed' : 'pointer',
                  display: 'inline-flex', alignItems: 'center', gap: 8,
                }}
              >
                {uploading && <Loader2 size={14} style={{ animation: 'spin 1s linear infinite' }} />}
                {uploading ? 'Envoi…' : 'Importer'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Rename */}
      {renaming && (
        <div onClick={() => setRenaming(null)} style={modalOverlay}>
          <div onClick={e => e.stopPropagation()} style={{ ...modalContent, maxWidth: 420 }}>
            <h2 style={{ fontSize: '1.1rem', fontWeight: 800, color: C.navy, marginBottom: 16 }}>
              Renommer le document
            </h2>
            <input
              type="text"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              autoFocus
              style={{
                width: '100%', padding: '10px 14px',
                border: `1px solid ${C.border}`, borderRadius: 8,
                fontSize: '0.9rem', outline: 'none', marginBottom: 16,
              }}
            />
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
              <button onClick={() => setRenaming(null)} style={{
                padding: '10px 18px', borderRadius: 8,
                background: 'transparent', border: `1px solid ${C.border}`,
                color: C.text || '#2A3441', fontSize: '0.88rem', fontWeight: 600, cursor: 'pointer',
              }}>Annuler</button>
              <button onClick={handleRename} style={{
                padding: '10px 18px', borderRadius: 8,
                background: C.orange, color: C.white, border: 'none',
                fontSize: '0.88rem', fontWeight: 600, cursor: 'pointer',
              }}>Renommer</button>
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

export default AdminDocuments