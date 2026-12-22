import React from 'react'
import { formatDay } from '../../../src/dateFormat.mjs'
import { findDuplicateApplications } from '../../../src/duplicateCheck.mjs'
import { useResource } from '../../DataStore.jsx'
import { useOpenDetail } from '../../appContext.js'

export function DraftNotice({ onDiscard }) {
  return (
    <p className="notice notice-info" role="status">
      Entwurf wiederhergestellt.{' '}
      <button type="button" className="link link-button" onClick={onDiscard}>
        Verwerfen
      </button>
    </p>
  )
}

// Dubletten-Hinweis (F6): nur beim Anlegen, blockiert das Speichern nicht.
export function DuplicateNotice({ isEdit, form, onLeave }) {
  const existing = useResource('applications').data
  const openDetail = useOpenDetail()
  const duplicates = isEdit ? [] : findDuplicateApplications(existing, form.company, form.role)
  if (!(duplicates.length > 0)) return null
  return (
    <p className="notice notice-warning" role="status">
      Bei {duplicates[0].company_name || form.company.trim()} gibt es schon {duplicates.length === 1 ? 'eine Bewerbung' : `${duplicates.length} Bewerbungen`}
      {duplicates[0].role ? ` als ${duplicates[0].role}` : ' (ohne Stelle)'}
      {duplicates[0].applied_at ? ` (beworben am ${formatDay(duplicates[0].applied_at)})` : ' (noch nicht beworben)'}.{' '}
      <button
        type="button"
        className="link link-button"
        onClick={() => {
          openDetail(duplicates[0].id)
          onLeave && onLeave()
        }}
      >
        Zur Bewerbung
      </button>{' '}
      Speichern ist trotzdem möglich.
    </p>
  )
}

export function ProofDateNotice({ proofs, item, proofAck }) {
  return (
    <p className="notice notice-warning" role="alert">
      Diese Bewerbung steht schon im Nachweis vom {formatDay(proofs[0].day)}
      {proofs.length > 1 ? ` (und ${proofs.length - 1} weiteren)` : ''}. Das neue Bewerbungsdatum erscheint dort nicht; der Nachweis beim Amt zeigt weiter{' '}
      {formatDay(item.applied_at)}.{proofAck ? ' Klicke noch einmal auf „Trotzdem speichern“, wenn die Änderung gewollt ist.' : ''}
    </p>
  )
}
