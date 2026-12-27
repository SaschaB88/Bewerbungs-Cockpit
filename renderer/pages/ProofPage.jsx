import React, { useState } from 'react'
import { useDetailVersion } from '../DataStore.jsx'
import { useProofPreview, useProofSettings } from '../hooks/useProofData.js'
import { useProofExport } from '../hooks/useProofExport.js'
import { monthPeriodOf } from '../lib/period.js'
import ProofDetails from '../components/proof/ProofDetails.jsx'
import ExportPanel from '../components/proof/ExportPanel.jsx'
import ProofHistory from '../components/proof/ProofHistory.jsx'
import ProofPreview from '../components/proof/ProofPreview.jsx'

// Nachweis-Export (Review Punkt 6).
// Vorschau, PDF und CSV kommen alle aus src/proofExport.js im Main-Prozess,
// damit die Seite genau das zeigt, was auch exportiert wird.

export default function ProofPage({ initialPeriod, onOpenSettings }) {
  const settings = useProofSettings()
  const [period, setPeriod] = useState(() => (initialPeriod ? { from: initialPeriod.from, to: initialPeriod.to } : monthPeriodOf(0)))
  const [reloadKey, setReloadKey] = useState(0)
  // Auch nach Änderungen auf der Detailseite neu laden, etwa nach dem
  // Nachtragen eines Datums.
  const detailVersion = useDetailVersion()
  const { report, previewError } = useProofPreview(period, `${reloadKey}:${detailVersion}`)
  const exportState = useProofExport(period, () => setReloadKey(k => k + 1))

  return (
    <div>
      <header>
        <h1>Nachweis über Eigenbemühungen</h1>
        <p>Bewerbungen eines Zeitraums für das Jobcenter oder die Agentur für Arbeit exportieren.</p>
      </header>

      <ProofDetails settings={settings} onOpenSettings={onOpenSettings} />
      <ExportPanel period={period} setPeriod={setPeriod} report={report} previewError={previewError} exportState={exportState} />
      <ProofHistory />
      {report && <ProofPreview report={report} />}
    </div>
  )
}
