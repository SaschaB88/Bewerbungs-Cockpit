import { useState } from 'react'
import { userMessage } from '../../src/userMessage.mjs'
import { useDataActions } from '../DataStore.jsx'
import { csvImportApi } from '../api/csvImport.js'
import { plural } from '../lib/counts.js'

// CSV-Datei wählen, Vorschau holen und nach Bestätigung importieren.
export function useCsvImport({ toast, setBusy }) {
  const { changed } = useDataActions()
  const [csv, setCsv] = useState(null) // Vorschau aus dem Main-Prozess
  const [csvError, setCsvError] = useState(null)

  async function chooseCsv() {
    setCsvError(null)
    setCsv(null)
    setBusy('choose-csv')
    try {
      const res = await csvImportApi.chooseImportCsv()
      if (res?.ok) setCsv(res)
    } catch (err) {
      setCsvError(userMessage(err))
    } finally {
      setBusy(null)
    }
  }

  async function confirmCsv() {
    if (!csv) return
    setCsvError(null)
    setBusy('import')
    try {
      const res = await csvImportApi.importCsv(csv.token)
      setCsv(null)
      changed('application')
      toast(`${plural(res.imported, 'Bewerbung', 'Bewerbungen')} importiert`)
    } catch (err) {
      setCsv(null)
      setCsvError(userMessage(err))
    } finally {
      setBusy(null)
    }
  }

  return { csv, setCsv, csvError, chooseCsv, confirmCsv }
}
