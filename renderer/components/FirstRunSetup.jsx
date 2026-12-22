import React, { useCallback, useEffect, useState } from 'react'
import { userMessage } from '../../src/userMessage.mjs'
import { systemApi } from '../api/system.js'
import { useSetupNeeded, useWindowVisible } from '../hooks/useSetupTrigger.js'
import { SetupHintDialog, WelcomeDialog } from './SetupDialogs.jsx'

// Willkommens-Dialog beim ersten Start (F10): Autostart und Tray direkt
// einstellen. Ob er schon gezeigt wurde, steht als setupDone in
// device-settings.json (nur dieser Rechner). Speichern und "Später entscheiden"
// setzen es beide. Nach "Später" erklärt ein kleiner Hinweis, wo die Schalter
// zu finden sind. Beim Start im Hintergrund (--hidden) erscheint der Dialog
// erst, wenn das Fenster zum ersten Mal sichtbar wird.
export { SETTINGS_LOCATION } from './SetupDialogs.jsx'

export default function FirstRunSetup({ toast = () => {}, onOpenSettings = () => {} }) {
  // null: noch unbekannt oder nicht nötig, 'setup': Willkommens-Dialog, 'hint': Hinweis
  const [step, setStep] = useState(null)
  const [needed, setNeeded] = useSetupNeeded()
  const visible = useWindowVisible()
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (needed && visible === true && step === null) setStep('setup')
  }, [needed, visible, step])

  // Merkt sich, dass der Dialog gesehen wurde; ein Speicherfehler hält niemanden fest.
  const finish = useCallback(
    async next => {
      setSaving(true)
      try {
        await systemApi.updateDeviceSettings?.({ setupDone: true })
      } catch (err) {
        toast(userMessage(err), 'error')
      }
      setSaving(false)
      setNeeded(false)
      setStep(next)
    },
    [toast, setNeeded],
  )

  if (step === 'setup') return <WelcomeDialog toast={toast} saving={saving} finish={finish} />
  if (step === 'hint') return <SetupHintDialog onClose={() => setStep(null)} onOpenSettings={onOpenSettings} />
  return null
}
