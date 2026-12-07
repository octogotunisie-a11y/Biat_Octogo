import React, { useState, useEffect } from 'react'
import { Outlet, useLocation, Navigate } from 'react-router-dom'
import { useAuth } from '../AuthContext.jsx'
import AdminSidebar from '../components/admin/AdminSidebar'
import AdminNavbar from '../components/admin/AdminNavbar'

const AdminLayout = () => {
  const { user, loading } = useAuth()
  const [collapsed, setCollapsed] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)
  const location = useLocation()

  // Ferme la sidebar mobile au changement de route
  useEffect(() => {
    setMobileOpen(false)
  }, [location.pathname])

  // Vérification des droits
  if (loading) {
    return (
      <div style={{
        display: 'flex', justifyContent: 'center', alignItems: 'center',
        height: '100vh', background: '#F7F9FC',
      }}>
        <div style={{ textAlign: 'center' }}>
          <div style={{
            width: 56, height: 56, borderRadius: '50%',
            border: '3px solid #DCE3EC', borderTopColor: '#E85D25',
            animation: 'spin 1s linear infinite', margin: '0 auto 16px',
          }} />
          <p style={{ color: '#5A6779' }}>Vérification des droits…</p>
        </div>
      </div>
    )
  }

  if (!user) return <Navigate to="/login" replace />
  if (user.role !== 'admin') return <Navigate to="/dashboard-client" replace />

  return (
    <div style={{
      display: 'flex', minHeight: '100vh', background: '#F7F9FC',
    }}>
      <AdminSidebar
        collapsed={collapsed}
        setCollapsed={setCollapsed}
        mobileOpen={mobileOpen}
        setMobileOpen={setMobileOpen}
      />
      <div style={{
        flex: 1, display: 'flex', flexDirection: 'column',
        minWidth: 0,
        marginLeft: 0,
        transition: 'margin-left .25s ease',
      }}>
        <AdminNavbar
          onToggleMobile={() => setMobileOpen((v) => !v)}
        />
        <main style={{
          flex: 1, padding: '1.5rem', overflowX: 'hidden',
        }}>
          <Outlet />
        </main>
      </div>

      <style>{`
        @keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
      `}</style>
    </div>
  )
}

export default AdminLayout