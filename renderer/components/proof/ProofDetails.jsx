import React from 'react'

export default function ProofDetails({ settings, onOpenSettings }) {
  return (
    <section className="panel" aria-labelledby="proof-details-title" style={{ marginBottom: 16 }}>
      <div className="panel-header">
        <h2 id="proof-details-title" className="panel-title">
          Deine Angaben
        </h2>
        <p className="panel-subtitle">Erscheinen in der Kopfzeile des PDF-Nachweises. Du änderst sie in den Einstellungen.</p>
      </div>
      <dl className="proof-details">
        <div>
          <dt>Name</dt>
          <dd>{settings.applicant_name || <span className="muted">nicht angegeben</span>}</dd>
        </div>
        <div>
          <dt>Kundennummer</dt>
          <dd>{settings.customer_number || <span className="muted">nicht angegeben</span>}</dd>
        </div>
        <div>
          <dt>BG-Nummer</dt>
          <dd>{settings.bg_number || <span className="muted">nicht angegeben</span>}</dd>
        </div>
      </dl>
      {onOpenSettings && (
        <div className="form-actions">
          <button type="button" className="btn" onClick={onOpenSettings}>
            Angaben in den Einstellungen ändern
          </button>
        </div>
      )}
    </section>
  )
}
