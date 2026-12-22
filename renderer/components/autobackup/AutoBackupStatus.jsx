import React from 'react'
import { userMessage } from '../../../src/userMessage.mjs'
import { formatDateTime } from '../../../src/dateFormat.mjs'
import { plural } from '../../lib/counts.js'

// Letzte Sicherung, Warnungen und Fehler.
export default function AutoBackupStatus({ info, error }) {
  return (
    <>
      <p className="notice" role="status">
        {info.lastSuccessAt ? (
          <>
            Letzte erfolgreiche Sicherung: {formatDateTime(info.lastSuccessAt)}. Im Ordner liegen {plural(info.existing, 'Stand', 'Stände')}.
          </>
        ) : (
          'Noch keine automatische Sicherung erstellt.'
        )}
      </p>
      {info.lastWarning && !info.lastError && (
        <p className="form-error" role="alert">
          {info.lastWarning}
        </p>
      )}
      {info.lastError && (
        <p className="form-error" role="alert">
          Die letzte Sicherung ist fehlgeschlagen{info.lastAttemptAt ? ` (${formatDateTime(info.lastAttemptAt)})` : ''}: {userMessage(info.lastError)} Die App
          versucht es stündlich erneut, solange die Funktion eingeschaltet ist.
        </p>
      )}
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
    </>
  )
}
