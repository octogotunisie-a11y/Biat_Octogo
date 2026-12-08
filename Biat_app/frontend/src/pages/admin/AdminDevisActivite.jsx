import React, { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Users, FileText, GraduationCap, Activity, TrendingUp,
  Sparkles, ArrowRight, Loader2, AlertCircle, RefreshCw,
  BarChart3, CalendarDays
} from 'lucide-react'
import {
  LineChart, Line, PieChart, Pie, Cell,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer
} from 'recharts'
import { useAuth } from '../../AuthContext.jsx'
import StatCard from '../../components/admin/StatCard'
import EmptyState from '../../components/admin/EmptyState'
import { API_ROOT } from '../../config/api.js';

const C = {
  navy: '#0A1F44',
  blue: '#1B3A6B',
  blueLight: '#E8EEF7',
  orange: '#E85D25',
  gold: '#C9A227',
  white: '#FFFFFF',
  gray50: '#F7F9FC',
  muted: '#5A6779',
  border: '#DCE3EC',
  success: '#10B981',
  danger: '#C0392B',
}

const API = `${API_ROOT}/api`
const getToken = () => localStorage.getItem('token') || ''

const apiFetch = async (path) => {
  const res = await fetch(`${API}${path}`, {
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${getToken()}`,
    },
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(data.message || `Erreur ${res.status}`)
  return data
}

const formatDate = (iso) => {
  if (!iso) return '—'
  try {
    return new Date(iso).toLocaleDateString('fr-FR', {
      day: '2-digit', month: 'short', year: 'numeric',
    })
  } catch { return iso }
}

const CHART_COLORS = [C.orange, C.blue, C.gold, '#10B981', '#C0392B', '#7C3AED']

// Ancien tableau de bord (devis du site vitrine, activité), conservé tel quel.
// Le tableau de bord principal est désormais pages/admin/TableauDeBordAdmin.jsx.
const DashboardAdmin = () => {
  const { user } = useAuth()
  const [stats, setStats] = useState(null)
  const [devis, setDevis] = useState([])
  const [activities, setActivities] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  const load = async () => {
    setLoading(true)
    setError(null)
    try {
      const [statsRes, devisRes, actRes] = await Promise.allSettled([
        apiFetch('/admin/stats'),
        apiFetch('/devis'),
        apiFetch('/admin/activities'),
      ])
      if (statsRes.status === 'fulfilled') setStats(statsRes.value.stats)
      if (devisRes.status === 'fulfilled') setDevis(devisRes.value.devis || [])
      if (actRes.status === 'fulfilled') setActivities(actRes.value.activities || [])
      if (statsRes.status === 'rejected') throw new Error(statsRes.reason.message)
    } catch (err) {
      setError(err.message || 'Erreur de chargement')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { load() }, [])

  const devisParStatut = devis.reduce((acc, d) => {
    const s = d.status || 'en attente'
    acc[s] = (acc[s] || 0) + 1
    return acc
  }, {})
  const pieData = Object.entries(devisParStatut).map(([name, value]) => ({ name, value }))

  const activityByDay = (() => {
    const days = {}
    const now = new Date()
    for (let i = 6; i >= 0; i--) {
      const d = new Date(now)
      d.setDate(d.getDate() - i)
      days[d.toISOString().slice(0, 10)] = 0
    }
    activities.forEach((a) => {
      if (!a.timestamp) return
      const key = a.timestamp.slice(0, 10)
      if (key in days) days[key]++
    })
    return Object.entries(days).map(([date, count]) => ({
      date: new Date(date).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short' }),
      actions: count,
    }))
  })()

  const statCards = stats ? [
    { icon: Users, label: 'Utilisateurs', value: stats.totalUsers || 0, accent: C.blue, sublabel: `${stats.totalClients || 0} clients` },
    { icon: FileText, label: 'Devis', value: stats.totalDevis || 0, accent: C.orange, sublabel: `${stats.devisStats?.enAttente || 0} en attente` },
    { icon: GraduationCap, label: 'Formations', value: devis.length, accent: C.gold, sublabel: 'Toutes catégories' },
    { icon: Activity, label: 'Actifs 30j', value: stats.recentActiveUsers || 0, accent: C.success, sublabel: 'Utilisateurs actifs' },
  ] : []

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      {/* Bandeau d'accueil */}
      <div style={{
        background: `linear-gradient(135deg, ${C.navy} 0%, ${C.blue} 100%)`,
        color: C.white, borderRadius: 16,
        padding: '1.75rem 2rem',
        position: 'relative', overflow: 'hidden',
      }}>
        <div style={{
          position: 'absolute', top: -80, right: -80,
          width: 260, height: 260, borderRadius: '50%',
          background: 'radial-gradient(circle, rgba(232,93,37,0.2) 0%, transparent 70%)',
        }} />
        <div style={{ position: 'relative', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 16 }}>
          <div>
            <div style={{
              fontSize: '0.72rem', fontWeight: 700,
              letterSpacing: '0.14em', textTransform: 'uppercase',
              color: '#F6C68A', marginBottom: 6,
            }}>
              Devis &amp; activité du site
            </div>
            <h2 style={{
              fontSize: 'clamp(1.3rem, 2.6vw, 1.7rem)',
              fontWeight: 800, marginBottom: 6, letterSpacing: '-0.02em',
            }}>
              Bienvenue, {user?.name || 'Administrateur'}
            </h2>
            <p style={{ fontSize: '0.9rem', color: 'rgba(255,255,255,0.75)', maxWidth: 520 }}>
              Vue d'ensemble de la plateforme BIAT Formation — données en temps réel.
            </p>
          </div>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <button
              onClick={load}
              disabled={loading}
              style={{
                display: 'inline-flex', alignItems: 'center', gap: 8,
                padding: '10px 16px', borderRadius: 9,
                background: 'rgba(255,255,255,0.1)', color: C.white,
                border: '1px solid rgba(255,255,255,0.2)',
                fontSize: '0.85rem', fontWeight: 600,
                cursor: loading ? 'not-allowed' : 'pointer',
              }}
            >
              <RefreshCw size={14} style={{ animation: loading ? 'spin 1s linear infinite' : 'none' }} />
              Rafraîchir
            </button>
            <Link to="/admin/generation" style={{
              display: 'inline-flex', alignItems: 'center', gap: 8,
              padding: '10px 16px', borderRadius: 9,
              background: C.orange, color: C.white,
              fontSize: '0.85rem', fontWeight: 600, textDecoration: 'none',
              boxShadow: '0 4px 12px rgba(232,93,37,0.3)',
            }}>
              <Sparkles size={14} /> Générer
            </Link>
          </div>
        </div>
      </div>

      {error && (
        <div style={{
          display: 'flex', alignItems: 'center', gap: 10,
          padding: '12px 14px', borderRadius: 9,
          background: '#FEF2F2', color: C.danger,
          border: `1px solid ${C.danger}30`,
          fontSize: '0.88rem',
        }}>
          <AlertCircle size={16} /> {error}
        </div>
      )}

      {loading && !stats ? (
        <div style={{ padding: '3rem', textAlign: 'center', background: C.white, borderRadius: 14 }}>
          <Loader2 size={32} style={{ color: C.blue, animation: 'spin 1s linear infinite', margin: '0 auto 12px' }} />
          <p style={{ color: C.muted }}>Chargement des données…</p>
        </div>
      ) : (
        <>
          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
            gap: 14,
          }}>
            {statCards.map((s) => <StatCard key={s.label} {...s} />)}
          </div>

          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))',
            gap: 14,
          }}>
            <div style={{
              background: C.white, border: `1px solid ${C.border}`,
              borderRadius: 14, padding: '1.25rem',
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 16 }}>
                <div style={{
                  width: 32, height: 32, borderRadius: 9,
                  background: C.blueLight, color: C.blue,
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                }}>
                  <TrendingUp size={16} />
                </div>
                <div>
                  <h3 style={{ fontSize: '0.95rem', fontWeight: 700, color: C.navy, margin: 0 }}>
                    Activité (7 jours)
                  </h3>
                  <p style={{ fontSize: '0.78rem', color: C.muted, margin: 0 }}>Nombre d'actions par jour</p>
                </div>
              </div>
              <ResponsiveContainer width="100%" height={220}>
                <LineChart data={activityByDay}>
                  <CartesianGrid strokeDasharray="3 3" stroke={C.border} />
                  <XAxis dataKey="date" tick={{ fontSize: 11, fill: C.muted }} />
                  <YAxis tick={{ fontSize: 11, fill: C.muted }} />
                  <Tooltip contentStyle={{ borderRadius: 8, border: `1px solid ${C.border}`, fontSize: 12 }} />
                  <Line type="monotone" dataKey="actions" stroke={C.orange} strokeWidth={2.5} dot={{ r: 4, fill: C.orange }} />
                </LineChart>
              </ResponsiveContainer>
            </div>

            <div style={{
              background: C.white, border: `1px solid ${C.border}`,
              borderRadius: 14, padding: '1.25rem',
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 16 }}>
                <div style={{
                  width: 32, height: 32, borderRadius: 9,
                  background: `${C.orange}15`, color: C.orange,
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                }}>
                  <BarChart3 size={16} />
                </div>
                <div>
                  <h3 style={{ fontSize: '0.95rem', fontWeight: 700, color: C.navy, margin: 0 }}>
                    Devis par statut
                  </h3>
                  <p style={{ fontSize: '0.78rem', color: C.muted, margin: 0 }}>Répartition actuelle</p>
                </div>
              </div>
              {pieData.length === 0 ? (
                <div style={{ height: 220, display: 'flex', alignItems: 'center', justifyContent: 'center', color: C.muted, fontSize: '0.85rem' }}>
                  Aucun devis
                </div>
              ) : (
                <ResponsiveContainer width="100%" height={220}>
                  <PieChart>
                    <Pie
                      data={pieData}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      outerRadius={70}
                      label={({ name, value }) => `${name}: ${value}`}
                      labelLine={false}
                      style={{ fontSize: 11 }}
                    >
                      {pieData.map((entry, i) => (
                        <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip contentStyle={{ borderRadius: 8, fontSize: 12 }} />
                  </PieChart>
                </ResponsiveContainer>
              )}
            </div>
          </div>

          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))',
            gap: 14,
          }}>
            <div style={{
              background: C.white, border: `1px solid ${C.border}`,
              borderRadius: 14, overflow: 'hidden',
            }}>
              <div style={{
                padding: '14px 20px', borderBottom: `1px solid ${C.border}`,
                display: 'flex', justifyContent: 'space-between', alignItems: 'center',
              }}>
                <div>
                  <h3 style={{ fontSize: '0.95rem', fontWeight: 700, color: C.navy, margin: 0 }}>
                    Activité récente
                  </h3>
                  <p style={{ fontSize: '0.78rem', color: C.muted, margin: 0 }}>Derniers événements</p>
                </div>
                <Link to="/admin/activites" style={{
                  fontSize: '0.78rem', fontWeight: 600, color: C.blue,
                  textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: 4,
                }}>
                  Voir tout <ArrowRight size={12} />
                </Link>
              </div>
              {activities.length === 0 ? (
                <EmptyState icon={Activity} title="Aucune activité" message="Les actions de la plateforme apparaîtront ici." />
              ) : (
                <ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>
                  {activities.slice(0, 6).map((a) => (
                    <li key={a.id} style={{
                      display: 'flex', alignItems: 'center', gap: 12,
                      padding: '12px 20px', borderBottom: `1px solid ${C.border}`,
                    }}>
                      <div style={{ width: 6, height: 6, borderRadius: '50%', background: C.orange, flexShrink: 0 }} />
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ fontSize: '0.85rem', fontWeight: 600, color: C.navy, textTransform: 'capitalize' }}>
                          {(a.type || '').replace(/_/g, ' ')}
                        </div>
                        <div style={{ fontSize: '0.75rem', color: C.muted }}>
                          {a.user?.name || 'Système'} · {formatDate(a.timestamp)}
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div style={{
              background: C.white, border: `1px solid ${C.border}`,
              borderRadius: 14, overflow: 'hidden',
            }}>
              <div style={{
                padding: '14px 20px', borderBottom: `1px solid ${C.border}`,
                display: 'flex', justifyContent: 'space-between', alignItems: 'center',
              }}>
                <div>
                  <h3 style={{ fontSize: '0.95rem', fontWeight: 700, color: C.navy, margin: 0 }}>
                    Devis récents
                  </h3>
                  <p style={{ fontSize: '0.78rem', color: C.muted, margin: 0 }}>Dernières demandes</p>
                </div>
                <Link to="/admin/documents" style={{
                  fontSize: '0.78rem', fontWeight: 600, color: C.blue,
                  textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: 4,
                }}>
                  Voir tout <ArrowRight size={12} />
                </Link>
              </div>
              {devis.length === 0 ? (
                <EmptyState icon={FileText} title="Aucun devis" message="Les demandes de devis apparaîtront ici." />
              ) : (
                <ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>
                  {devis.slice(0, 6).map((d) => (
                    <li key={d.id} style={{
                      display: 'flex', alignItems: 'center', gap: 12,
                      padding: '12px 20px', borderBottom: `1px solid ${C.border}`,
                    }}>
                      <div style={{
                        width: 32, height: 32, borderRadius: 8,
                        background: C.blueLight, color: C.blue,
                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                        flexShrink: 0,
                      }}>
                        <FileText size={14} />
                      </div>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{
                          fontSize: '0.85rem', fontWeight: 600, color: C.navy,
                          overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                        }}>
                          {d.entreprise || d.serviceTitle || 'Devis'}
                        </div>
                        <div style={{ fontSize: '0.75rem', color: C.muted }}>
                          {d.userName || 'Client'} · {formatDate(d.createdAt)}
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>

          <div style={{
            background: C.white, border: `1px solid ${C.border}`,
            borderRadius: 14, padding: '1.25rem',
          }}>
            <h3 style={{ fontSize: '0.95rem', fontWeight: 700, color: C.navy, marginBottom: 12 }}>
              Actions rapides
            </h3>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
              {[
                { to: '/admin/documents', icon: FileText, label: 'Ajouter un document' },
                { to: '/admin/participants', icon: Users, label: 'Nouveau participant' },
                { to: '/admin/generation', icon: Sparkles, label: 'Générer un programme' },
                { to: '/admin/formations', icon: GraduationCap, label: 'Créer une formation' },
                { to: '/admin/agenda', icon: CalendarDays, label: 'Ajouter un événement' },
              ].map(({ to, icon: Icon, label }) => (
                <Link key={to} to={to} style={{
                  display: 'inline-flex', alignItems: 'center', gap: 8,
                  padding: '10px 16px', borderRadius: 9,
                  background: C.gray50, border: `1px solid ${C.border}`,
                  color: C.text || '#2A3441', fontSize: '0.85rem', fontWeight: 600,
                  textDecoration: 'none', transition: 'all .15s ease',
                }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.background = C.white
                    e.currentTarget.style.borderColor = C.orange
                    e.currentTarget.style.color = C.orange
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.background = C.gray50
                    e.currentTarget.style.borderColor = C.border
                    e.currentTarget.style.color = '#2A3441'
                  }}
                >
                  <Icon size={15} /> {label}
                </Link>
              ))}
            </div>
          </div>
        </>
      )}

      <style>{`
        @keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
      `}</style>
    </div>
  )
}

export default DashboardAdmin 