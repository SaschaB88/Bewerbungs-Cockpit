import React from 'react'
import StatusQuickSelect from '../StatusQuickSelect.jsx'
import { ExternalLink } from '../links.jsx'

export default function DetailSummary({ a, tags, statusOptions }) {
  return (
    <>
      <div className="detail-status-row">
        <StatusQuickSelect app={a} options={statusOptions} />
        {a.archived && <span className="badge">Archiviert</span>}
        {a.url && <ExternalLink value={a.url} label="Stellenanzeige öffnen" />}
      </div>
      {tags.length > 0 && (
        <div className="tag-list">
          {tags.map(t => (
            <span key={t} className="tag tag-static">
              {t}
            </span>
          ))}
        </div>
      )}
    </>
  )
}
