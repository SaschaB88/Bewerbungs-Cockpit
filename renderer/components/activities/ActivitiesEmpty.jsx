import React from 'react'
import { useNewApplication } from '../../appContext.js'
import EmptyState from '../EmptyState.jsx'

export default function ActivitiesEmpty({ hasApplications, onCreate }) {
  const openNewApplication = useNewApplication()
  if (hasApplications) {
    return (
      <EmptyState
        title="Noch keine Aktivitäten"
        text="Halte Telefonate, Vorstellungsgespräche und Nachfassen fest. Termine in der Zukunft erscheinen auf dem Dashboard unter „Als Nächstes“."
      >
        <button type="button" className="btn btn-primary" onClick={onCreate}>
          Erste Aktivität erfassen
        </button>
      </EmptyState>
    )
  }
  return (
    <EmptyState title="Noch keine Bewerbungen" text="Aktivitäten gehören immer zu einer Bewerbung. Lege zuerst eine Bewerbung an.">
      <button type="button" className="btn btn-primary" onClick={openNewApplication}>
        Erste Bewerbung eintragen
      </button>
    </EmptyState>
  )
}
