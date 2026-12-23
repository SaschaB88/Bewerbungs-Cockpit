import React from 'react'
import { useBulkActions } from '../hooks/useBulkActions.js'
import { plural } from '../lib/counts.js'
import BulkStatusForm from './bulk/BulkStatusForm.jsx'
import BulkTagForm from './bulk/BulkTagForm.jsx'
import ErrorMessage from './ErrorMessage.jsx'

// Sammelaktionen für die in der Liste angehakten Bewerbungen (Review 2, F9):
// Archivieren/Dearchivieren, Status setzen (mit Datum des Wechsels) und Tag
// hinzufügen. Jede Aktion läuft im Hauptprozess als eine Transaktion: Gelingt
// sie nicht für alle, ändert sich nichts.
export default function BulkActionBar({ selected, statusOptions, tagOptions = [], onClear }) {
  const { busy, error, allArchived, run, archive, setStatusAndArchive } = useBulkActions(selected, onClear)

  return (
    <div className="bulk-bar" role="region" aria-label="Sammelaktionen">
      <strong aria-live="polite">{plural(selected.length, 'Bewerbung', 'Bewerbungen')} ausgewählt</strong>
      <button type="button" className="btn btn-small" disabled={busy} onClick={archive}>
        {allArchived ? 'Dearchivieren' : 'Archivieren'}
      </button>
      <BulkStatusForm
        selected={selected}
        statusOptions={statusOptions}
        busy={busy}
        run={run}
        allArchived={allArchived}
        setStatusAndArchive={setStatusAndArchive}
      />
      <BulkTagForm selected={selected} tagOptions={tagOptions} busy={busy} run={run} />
      <button type="button" className="btn btn-ghost btn-small" disabled={busy} onClick={onClear}>
        Auswahl aufheben
      </button>
      <ErrorMessage as="div">{error}</ErrorMessage>
    </div>
  )
}
