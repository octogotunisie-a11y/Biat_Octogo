import React from 'react'
import { Inbox } from 'lucide-react'

const C = {
  navy: '#0A1F44',
  orange: '#E85D25',
  white: '#FFFFFF',
  gray50: '#F7F9FC',
  gray200: '#DCE3EC',
  muted: '#5A6779',
  border: '#DCE3EC',
}

const EmptyState = ({
  icon: Icon = Inbox,
  title = 'Aucune donnée',
  message = '',
  action = null,
}) => (
  <div style={{
    padding: '3rem 2rem', textAlign: 'center',
    background: C.white, border: `1px solid ${C.border}`,
    borderRadius: 14,
  }}>
    <div style={{
      width: 64, height: 64, borderRadius: 16,
      background: C.gray50, color: C.muted,
      display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
      marginBottom: 16,
    }}>
      <Icon size={28} />
    </div>
    <h3 style={{
      fontSize: '1rem', fontWeight: 700, color: C.navy,
      marginBottom: 6,
    }}>{title}</h3>
    {message && (
      <p style={{
        fontSize: '0.88rem', color: C.muted,
        maxWidth: 400, margin: '0 auto', lineHeight: 1.6,
      }}>{message}</p>
    )}
    {action && <div style={{ marginTop: 20 }}>{action}</div>}
  </div>
)

export default EmptyState