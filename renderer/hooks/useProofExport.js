import { useState } from 'react'
import { userMessage } from '../../src/userMessage.mjs'
import { useDataActions } from '../DataStore.jsx'
import { proofsApi } from '../api/proofs.js'

export function useProofExport(period, onExported) {
  const [exportNotice, setExportNotice] = useState(null)
  const [exportError, setExportError] = useState(null)
  const [busy, setBusy] = useState(null) // 'pdf' | 'csv' | null
  const { changed } = useDataActions()

  async function runExport(format) {
    setExportError(null)
    setExportNotice(null)
    setBusy(format)
    try {
      const res = await proofsApi.exportProof({ ...period, format })
      if (res?.ok) {
        setExportNotice(`${res.count} ${res.count === 1 ? 'Bewerbung' : 'Bewerbungen'} gespeichert unter ${res.path}`)
        if (res.recorded === false) {
          setExportError('Die Datei wurde gespeichert, der Export konnte aber nicht in der Nachweis-Historie festgehalten werden.')
        }
        changed('proof')
        onExported()
      } else if (res?.reason === 'empty') {
        setExportError('Im gewählten Zeitraum gibt es keine Bewerbungen.')
      }
    } catch (err) {
      setExportError(userMessage(err))
    } finally {
      setBusy(null)
    }
  }

  return { exportNotice, exportError, busy, runExport }
}
