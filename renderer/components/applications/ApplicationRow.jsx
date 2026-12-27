import React from 'react'
import { formatDay } from '../../../src/dateFormat.mjs'
import { isMissingApplicationDate } from '../../../src/statusRules.mjs'
import { applicationLabel } from '../../lib/format.js'
import Icon from '../Icon.jsx'
import DateText from '../DateText.jsx'
import StatusQuickSelect from '../StatusQuickSelect.jsx'

function ProofBadge({ submissions }) {
  if (!(submissions?.length > 0)) return null
  return (
    <>
      {' '}
      <span className="badge badge-proof" title={`In ${submissions.length === 1 ? 'einem Nachweis' : `${submissions.length} Nachweisen`} enthalten`}>
        Im Nachweis vom {formatDay(submissions[0].day)}
      </span>
    </>
  )
}

function Tags({ tags, onTag }) {
  if (!(Array.isArray(tags) && tags.length > 0)) return null
  return (
    <div className="tag-list">
      {tags.map(t => (
        <button
          key={t}
          type="button"
          className="tag"
          title={`Nur Bewerbungen mit Tag „${t}“ zeigen`}
          onClick={e => {
            e.stopPropagation()
            onTag(t)
          }}
        >
          {t}
        </button>
      ))}
    </div>
  )
}

function CompanyCell({ a, openDetail, onTag }) {
  return (
    <td>
      {/* Per Tastatur erreichbar; der Klick auf die Zeile bleibt für die Maus. */}
      <button type="button" className="link link-button row-link" onClick={() => openDetail(a.id)} aria-label={`Details zu ${applicationLabel(a)} öffnen`}>
        {a.company}
      </button>
      {a.url && (
        <a
          className="link posting-link"
          href={a.url}
          target="_blank"
          rel="noreferrer"
          aria-label={`Anzeige zu ${applicationLabel(a)} öffnen`}
          title="Anzeige öffnen"
        >
          <Icon name="external" size={14} />
        </a>
      )}
      {a.archived && (
        <>
          {' '}
          <span className="badge">Archiviert</span>
        </>
      )}
      <ProofBadge submissions={a.proof_submissions} />
      <Tags tags={a.tags} onTag={onTag} />
    </td>
  )
}

// Frist, Termin oder Nachfass-Hinweis aus den Erinnerungen (B2-2).
function NextStepCell({ step }) {
  if (!step) return <td />
  return (
    <td>
      <div className={`next-step next-step-${step.bucket}`} title={step.day ? formatDay(step.day) : undefined}>
        <span className="next-step-label">{step.kind === 'appointment' ? step.title : step.label}</span>
        <span className="next-step-when">{step.when}</span>
      </div>
    </td>
  )
}

// Löschen steht bewusst nicht in der Zeile, sondern in der Detailansicht (B2-2).
function RowActions({ a, archiveBusy, onEdit, onDuplicate, onArchive }) {
  const archiveText = a.archived ? 'Dearchivieren' : 'Archivieren'
  return (
    <td>
      <div className="actions">
        <button
          className="icon-btn"
          onClick={e => {
            e.stopPropagation()
            onEdit(a)
          }}
          aria-label="Bearbeiten"
          title="Bearbeiten"
        >
          <Icon name="edit" />
        </button>
        <button
          className="icon-btn"
          onClick={e => {
            e.stopPropagation()
            onDuplicate(a)
          }}
          aria-label={`${applicationLabel(a)} duplizieren`}
          title="Duplizieren"
        >
          <Icon name="copy" />
        </button>
        <button
          className="icon-btn"
          onClick={e => {
            e.stopPropagation()
            onArchive(a)
          }}
          disabled={archiveBusy}
          aria-label={`${applicationLabel(a)} ${archiveText.toLowerCase()}`}
          title={archiveText}
        >
          <Icon name={a.archived ? 'unarchive' : 'archive'} />
        </button>
      </div>
    </td>
  )
}

export default function ApplicationRow({
  a,
  nextStep,
  selected,
  editing,
  statusOptions,
  openDetail,
  onToggle,
  onTag,
  archiveBusy,
  onEdit,
  onDuplicate,
  onArchive,
}) {
  const rowProps = {
    className: 'row-clickable',
    onClick: e => {
      const tag = e.target.tagName.toLowerCase()
      if (
        tag === 'button' ||
        tag === 'a' ||
        tag === 'input' ||
        tag === 'select' ||
        tag === 'option' ||
        e.target.closest('button') ||
        e.target.closest('a') ||
        e.target.closest('select')
      )
        return
      openDetail(a.id)
    },
  }
  return (
    <tr {...rowProps} aria-selected={selected || undefined}>
      <td className="col-select" onClick={e => e.stopPropagation()}>
        <input type="checkbox" aria-label={`${applicationLabel(a)} auswählen`} checked={selected} onChange={() => onToggle(a.id)} />
      </td>
      <CompanyCell a={a} openDetail={openDetail} onTag={onTag} />
      {/* data-sub: bei wenig Platz steht die Fundstelle unter der Rolle (B2-3). */}
      <td data-sub={a.source || undefined}>{a.role || ''}</td>
      <td>
        <StatusQuickSelect app={a} options={statusOptions} disabled={editing} />
      </td>
      <td>
        {isMissingApplicationDate(a) ? (
          <span className="date-missing" title="Ohne „Beworben am“ fehlt die Bewerbung im Nachweis">
            Datum fehlt
          </span>
        ) : (
          <DateText value={a.applied_at} stacked />
        )}
      </td>
      <NextStepCell step={nextStep} />
      <td className="col-source">{a.source || ''}</td>
      <RowActions a={a} archiveBusy={archiveBusy} onEdit={onEdit} onDuplicate={onDuplicate} onArchive={onArchive} />
    </tr>
  )
}
