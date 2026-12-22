import React from 'react'

export default function DetailField({ label, children, full = false }) {
  const empty = children === null || children === undefined || children === '' || children === false
  return (
    <div className={`detail-field${full ? ' full' : ''}`}>
      <div className="detail-label">{label}</div>
      <div className="detail-value">{empty ? '–' : children}</div>
    </div>
  )
}
