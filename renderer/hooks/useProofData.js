import { useEffect, useState } from 'react'
import { userMessage } from '../../src/userMessage.mjs'
import { settingsApi } from '../api/settings.js'
import { proofsApi } from '../api/proofs.js'

const EMPTY_SETTINGS = { applicant_name: '', customer_number: '', bg_number: '' }

function settingsFormValues(s) {
  const out = { ...EMPTY_SETTINGS }
  for (const key of Object.keys(EMPTY_SETTINGS)) out[key] = (s && s[key]) || ''
  return out
}

// Name, Kundennummer und BG-Nummer für die Anzeige.
export function useProofSettings() {
  const [settings, setSettings] = useState(EMPTY_SETTINGS)

  useEffect(() => {
    let alive = true
    Promise.resolve(settingsApi.getSettings?.())
      .then(s => {
        if (alive && s) setSettings(settingsFormValues(s))
      })
      .catch(() => {})
    return () => {
      alive = false
    }
  }, [])

  return settings
}

// Vorschau des Zeitraums; reloadKey erzwingt ein Neuladen nach einem Export
// oder einer Änderung.
export function useProofPreview(period, reloadKey) {
  const [report, setReport] = useState(null)
  const [previewError, setPreviewError] = useState(null)

  useEffect(() => {
    let alive = true
    setPreviewError(null)
    if (!period.from || !period.to) {
      setReport(null)
      return
    }
    Promise.resolve(proofsApi.getProofPreview?.(period))
      .then(r => {
        if (alive) setReport(r || null)
      })
      .catch(err => {
        if (alive) {
          setReport(null)
          setPreviewError(userMessage(err))
        }
      })
    return () => {
      alive = false
    }
  }, [period.from, period.to, reloadKey])

  return { report, previewError }
}
