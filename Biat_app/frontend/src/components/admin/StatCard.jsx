import React from 'react'

const C = {
  navy: '#0A1F44',
  blue: '#1B3A6B',
  blueLight: '#E8EEF7',
  orange: '#E85D25',
  white: '#FFFFFF',
  muted: '#5A6779',
  border: '#DCE3EC',
  success: '#10B981',
  danger: '#C0392B',
}

const StatCard = ({ icon: Icon, label, value, sublabel, accent = C.orange }) => (
  <div style={{
    background: C.white,
    border: `1px solid ${C.border}`,
    borderRadius: 14,
    padding: '1.25rem 1.4rem',
    position: 'relative',
    overflow: 'hidden',
    transition: 'all .25s ease',
  }}
    onMouseEnter={(e) => {
      e.currentTarget.style.boxShadow = '0 8px 24px rgba(10,31,68,0.08)'
      e.currentTarget.style.transform = 'translateY(-2px)'
    }}
    onMouseLeave={(e) => {
      e.currentTarget.style.boxShadow = 'none'
      e.currentTarget.style.transform = 'none'
    }}
  >
    <div style={{
      position: 'absolute', top: -12, right: -12,
      width: 70, height: 70, borderRadius: '50%',
      background: `${accent}10`, pointerEvents: 'none',
    }} />
    <div style={{
      display: 'flex', alignItems: 'center', justifyContent: 'space-between',
      marginBottom: 10, position: 'relative',
    }}>
      <div style={{
        fontSize: '0.72rem', fontWeight: 700,
        letterSpacing: '0.08em', textTransform: 'uppercase',
        color: C.muted,
      }}>{label}</div>
      <div style={{
        width: 34, height: 34, borderRadius: 9,
        background: `${accent}15`, color: accent,
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        flexShrink: 0,
      }}>
        <Icon size={17} />
      </div>
    </div>
    <div style={{
      fontSize: '1.75rem', fontWeight: 800,
      color: C.navy, lineHeight: 1,
      position: 'relative',
    }}>{value}</div>
    {sublabel && (
      <div style={{
        fontSize: '0.78rem', color: C.muted,
        marginTop: 6, position: 'relative',
      }}>{sublabel}</div>
    )}
  </div>
)

export default StatCard