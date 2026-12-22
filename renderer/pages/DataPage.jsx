import React, { useEffect, useState } from 'react'
import { csvImportApi } from '../api/csvImport.js'
import BackupSection from '../components/data/BackupSection.jsx'
import AutoBackupHint from '../components/data/AutoBackupHint.jsx'
import RestoreSection from '../components/data/RestoreSection.jsx'
import CsvImportSection from '../components/data/CsvImportSection.jsx'

// Datensicherung (Review: Backup, Import und Export).
// Sicherung als JSON mit allen Dokumenten, Wiederherstellen daraus und
// CSV-Import aus einer Excel-Liste. Dateien wählt der Main-Prozess im Dialog;
// die Seite bestätigt eine geprüfte Auswahl nur über ein Token.

export default function DataPage({ toast = () => {}, onOpenSettings }) {
  const [busy, setBusy] = useState(null) // 'backup' | 'choose-restore' | 'restore' | 'choose-csv' | 'import' | null

  // Eine offene Auswahl verfällt beim Verlassen der Seite.
  useEffect(
    () => () => {
      csvImportApi.cancelPendingImport?.()
    },
    [],
  )

  // Verwirft die Auswahl im Main-Prozess und auf der Seite.
  const cancelPending = reset => {
    csvImportApi.cancelPendingImport?.()
    reset()
  }
  const shared = { toast, busy, setBusy }

  return (
    <div>
      <header>
        <h1>Datensicherung</h1>
        <p>Alle Daten sichern, eine Sicherung zurückspielen oder Bewerbungen aus einer Excel-Liste übernehmen.</p>
      </header>

      <BackupSection {...shared} />
      <AutoBackupHint onOpenSettings={onOpenSettings} />
      <RestoreSection {...shared} onCancel={cancelPending} />
      <CsvImportSection {...shared} onCancel={cancelPending} />
    </div>
  )
}
