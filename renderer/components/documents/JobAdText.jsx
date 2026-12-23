import React, { useEffect, useState } from 'react'
import { applicationsApi } from '../../api/applications.js'

// Text der Stellenanzeige, zum Aufbewahren.
export default function JobAdText({ application, actions }) {
  const [adText, setAdText] = useState(application.job_ad_text || '')
  const [adOpen, setAdOpen] = useState(!!application.job_ad_text)

  useEffect(() => {
    setAdText(application.job_ad_text || '')
  }, [application.id, application.job_ad_text])

  async function saveAdText(e) {
    e.preventDefault()
    await actions.run(async () => {
      await applicationsApi.updateApplication({ id: application.id, job_ad_text: adText })
      actions.done('Anzeigentext gespeichert')
    })
  }

  const adChanged = adText.trim() !== (application.job_ad_text || '').trim()

  return (
    <>
      <h4 className="detail-subtitle" data-unsaved={adChanged || undefined}>
        <button type="button" className="link link-button" aria-expanded={adOpen} onClick={() => setAdOpen(o => !o)}>
          {adOpen ? '▾' : '▸'} Anzeigentext{application.job_ad_text ? '' : ' (leer)'}
        </button>
      </h4>
      {adOpen && (
        <form onSubmit={saveAdText} className="document-ad-text">
          <textarea
            aria-label="Anzeigentext"
            value={adText}
            onChange={e => setAdText(e.target.value)}
            rows={8}
            maxLength={50000}
            placeholder="Text der Stellenanzeige hier hineinkopieren, falls die Anzeige offline geht."
          />
          <div className="detail-document-actions">
            <button type="submit" className="btn btn-primary btn-small" disabled={!adChanged}>
              Anzeigentext speichern
            </button>
            {adChanged && (
              <button type="button" className="btn btn-ghost btn-small" onClick={() => setAdText(application.job_ad_text || '')}>
                Verwerfen
              </button>
            )}
          </div>
        </form>
      )}
    </>
  )
}
