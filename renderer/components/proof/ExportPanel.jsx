import React from 'react'
import { formatDay } from '../../../src/dateFormat.mjs'
import PeriodFields from './PeriodFields.jsx'
import UndatedNotice from './UndatedNotice.jsx'
import ErrorMessage from '../ErrorMessage.jsx'

function PreviousNotice({ report }) {
  return (
    <>
      {report?.previous && (
        <p className="notice notice-warning">
          Für diesen Zeitraum wurde am {formatDay(report.previous.day)} schon ein Nachweis ({report.previous.format_label}, {report.previous.count}{' '}
          {report.previous.count === 1 ? 'Bewerbung' : 'Bewerbungen'}) erstellt.
          {report.previous.added || report.previous.removed
            ? ` Seitdem: ${report.previous.added} neu, ${report.previous.removed} nicht mehr enthalten. Ein neuer Export weicht deshalb vom Stand beim Amt ab.`
            : ' Der aktuelle Stand enthält dieselben Bewerbungen.'}
        </p>
      )}
    </>
  )
}

export default function ExportPanel({ period, setPeriod, report, previewError, exportState }) {
  const { exportNotice, exportError, busy, runExport } = exportState
  const rows = report?.rows || []
  return (
    <div className="panel">
      <div className="panel-header">
        <h2 className="panel-title">Zeitraum und Export</h2>
        <p className="panel-subtitle">Maßgeblich ist das Bewerbungsdatum. Geplante Bewerbungen werden nicht aufgeführt, archivierte schon.</p>
      </div>
      <PeriodFields period={period} setPeriod={setPeriod} />
      <ErrorMessage>{previewError}</ErrorMessage>
      <UndatedNotice applications={report?.undated} />
      <div className="form-actions">
        <button type="button" className="btn btn-primary" disabled={!rows.length || !!busy} onClick={() => runExport('pdf')}>
          {busy === 'pdf' ? 'Erstelle PDF…' : 'Als PDF exportieren'}
        </button>
        <button type="button" className="btn" disabled={!rows.length || !!busy} onClick={() => runExport('csv')}>
          {busy === 'csv' ? 'Erstelle CSV…' : 'Als CSV (Excel) exportieren'}
        </button>
      </div>
      {exportNotice && <p className="notice">{exportNotice}</p>}
      <ErrorMessage>{exportError}</ErrorMessage>
      <PreviousNotice report={report} />
    </div>
  )
}
