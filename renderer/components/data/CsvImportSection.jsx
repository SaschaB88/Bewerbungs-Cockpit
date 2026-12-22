import React from 'react'
import { useCsvImport } from '../../hooks/useCsvImport.js'
import CsvPreview from './CsvPreview.jsx'

export default function CsvImportSection({ toast, busy, setBusy, onCancel }) {
  const { csv, setCsv, csvError, chooseCsv, confirmCsv } = useCsvImport({ toast, setBusy })

  return (
    <section className="panel" aria-labelledby="csv-title">
      <div className="panel-header">
        <h2 id="csv-title" className="panel-title">
          Bewerbungen aus CSV importieren
        </h2>
        <p className="panel-subtitle">
          Für eine bestehende Excel-Liste: in Excel „Speichern unter“ → „CSV (Trennzeichen-getrennt)“ oder „CSV UTF-8“. Die erste Zeile braucht Überschriften
          wie Firma, Stelle, Datum, Status, Art der Bewerbung, Fundstelle, Link oder Notizen. Andere Spalten landen in den Notizen. Bereits vorhandene
          Bewerbungen (gleiche Firma, Stelle und Datum) werden übersprungen.
        </p>
      </div>
      {!csv && (
        <div className="form-actions">
          <button type="button" className="btn" disabled={!!busy} onClick={chooseCsv}>
            {busy === 'choose-csv' ? 'Lese Datei…' : 'CSV-Datei auswählen…'}
          </button>
        </div>
      )}
      {csvError && (
        <p className="form-error" role="alert">
          {csvError}
        </p>
      )}
      {csv && <CsvPreview csv={csv} busy={busy} onCancel={() => onCancel(() => setCsv(null))} onConfirm={confirmCsv} />}
    </section>
  )
}
