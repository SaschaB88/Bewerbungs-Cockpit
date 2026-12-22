import React, { useEffect, useState } from 'react'
import {
  DEFAULT_FILTERS,
  DEFAULT_SORT,
  filterApplications,
  sortApplications,
  nextSort,
  hasActiveFilters,
  distinctSources,
} from '../../src/applicationFilter.mjs'
import { userMessage } from '../../src/userMessage.mjs'
import { formatDay } from '../../src/dateFormat.mjs'
import { useDataActions, useResource } from '../DataStore.jsx'
import { useDuplicateApplication, useNewApplication, useOpenDetail, useToast } from '../appContext.js'
import { useStatusOptions } from '../hooks/options.js'
import { useSessionState } from '../hooks/useSessionState.js'
import { applicationLabel } from '../lib/format.js'
import Icon from '../components/Icon.jsx'
import Modal from '../components/Modal.jsx'
import EmptyState from '../components/EmptyState.jsx'
import DateText from '../components/DateText.jsx'
import StatusQuickSelect from '../components/StatusQuickSelect.jsx'
import BulkActionBar from '../components/BulkActionBar.jsx'
import ApplicationForm from '../forms/ApplicationForm.jsx'
import { applicationsApi } from '../api/applications.js'
import { trashApi } from '../api/trash.js'

// So lange bietet der Toast nach dem Löschen "Rückgängig" an; der Papierkorb
// behält die Bewerbung TRASH_DAYS Tage (Review 2, F8).
const UNDO_DURATION_MS = 10000
const TRASH_DAYS = 30

export default function ApplicationsPage({ searchRequest = 0 }) {
  const openDetail = useOpenDetail()
  const showToast = useToast()
  const openNewApplication = useNewApplication()
  const duplicateApplication = useDuplicateApplication()
  const { changed, removeItem } = useDataActions()
  const appsResource = useResource('applications')
  const apps = appsResource.data || []
  const { loading, error: loadError } = appsResource
  const statusOptions = useStatusOptions()
  const tags = useResource('tags').data || []
  // Suche, Filter und Sortierung (Review Punkt 11) bleiben für die Sitzung
  // erhalten, auch wenn man zwischendurch eine andere Seite öffnet.
  const [filters, setFilters] = useSessionState('applications.filters', DEFAULT_FILTERS)
  const [sort, setSort] = useSessionState('applications.sort', DEFAULT_SORT)
  const searchRef = React.useRef(null)
  const statusOrder = statusOptions.map(o => o.value)
  const visibleApps = sortApplications(filterApplications(apps, filters), sort, statusOrder)
  const sources = distinctSources(apps)
  const archivedCount = apps.filter(a => a.archived === true).length
  const filtersActive = hasActiveFilters(filters)
  const setFilter = (name, value) => setFilters(prev => ({ ...prev, [name]: value }))

  // Auswahl für Sammelaktionen (F9). Es zählen nur Zeilen, die gerade sichtbar
  // sind: Wer den Filter ändert, soll nichts Verstecktes mitändern.
  const [selectedIds, setSelectedIds] = useState(() => new Set())
  const selectedApps = visibleApps.filter(a => selectedIds.has(a.id))
  const allSelected = visibleApps.length > 0 && selectedApps.length === visibleApps.length
  const toggleSelected = id =>
    setSelectedIds(prev => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  const toggleAll = () => setSelectedIds(allSelected ? new Set() : new Set(visibleApps.map(a => a.id)))
  const clearSelection = () => setSelectedIds(new Set())

  const [actionError, setError] = useState(null)
  const error = loadError || actionError
  const [editItem, setEditItem] = useState(null)
  const [confirmItem, setConfirmItem] = useState(null)
  // { id, loading, message } – what else gets deleted together with confirmItem
  const [deleteImpact, setDeleteImpact] = useState(null)

  const askDelete = async item => {
    setConfirmItem(item)
    setDeleteImpact({ id: item.id, loading: true, message: null })
    let message
    try {
      const impact = await applicationsApi.getApplicationDeleteImpact(item.id)
      message = impact ? impact.message : null
    } catch {
      // Counts unavailable: still warn that dependent records go with it.
      message = 'Zugehörige Aktivitäten und Dokumente werden dabei ebenfalls gelöscht. Kontakte bleiben erhalten.'
    }
    setDeleteImpact(prev => (prev && prev.id === item.id ? { ...prev, loading: false, message } : prev))
  }

  // "Rückgängig" im Toast nach dem Löschen: holt die Bewerbung aus dem Papierkorb.
  const undoDelete = async item => {
    try {
      const res = await trashApi.restoreApplication(item.id)
      changed('application')
      showToast(
        res && res.changes ? `Bewerbung „${item.company}“ wiederhergestellt` : 'Die Bewerbung ist nicht mehr im Papierkorb.',
        res && res.changes ? 'success' : 'error',
      )
    } catch (e) {
      showToast(userMessage(e), 'error')
    }
  }

  const closeDeleteDialog = () => {
    setConfirmItem(null)
    setDeleteImpact(null)
  }

  // Strg+F (in App ausgewertet) springt in die Suche, auch direkt nach dem
  // Seitenwechsel, sobald die Liste geladen ist.
  useEffect(() => {
    if (!searchRequest || loading) return
    try {
      searchRef.current?.focus()
      searchRef.current?.select()
    } catch {}
  }, [searchRequest, loading])

  const sortHeader = (key, label) => {
    const active = sort.key === key
    const arrow = active ? (sort.dir === 'asc' ? ' ▲' : ' ▼') : ''
    return (
      <th aria-sort={active ? (sort.dir === 'asc' ? 'ascending' : 'descending') : 'none'}>
        <button type="button" className="th-sort" onClick={() => setSort(prev => nextSort(prev, key))}>
          {label}
          {arrow}
        </button>
      </th>
    )
  }

  return (
    <div>
      <header>
        <h1>Bewerbungen</h1>
        {!loading && !error && <p>{apps.length === 1 ? '1 Eintrag' : `${apps.length} Einträge`}</p>}
        <div className="actions">
          <button className="btn btn-primary" onClick={openNewApplication} title="Strg+N">
            Bewerbung eintragen
          </button>
        </div>
      </header>
      {loading && <p>Lädt…</p>}
      {error && <p style={{ color: 'crimson' }}>{error}</p>}
      {!loading &&
        !error &&
        (apps.length === 0 ? (
          <EmptyState title="Noch keine Bewerbungen" text="Hier erscheinen alle Bewerbungen mit Status, Fristen und Nachweis-Angaben.">
            <button type="button" className="btn btn-primary" onClick={openNewApplication}>
              Erste Bewerbung eintragen
            </button>
          </EmptyState>
        ) : (
          <div className="panel">
            <div className="filter-bar" role="search">
              <div className="filter-field filter-search">
                <label htmlFor="app-filter-query">Suche</label>
                <input
                  id="app-filter-query"
                  ref={searchRef}
                  type="search"
                  placeholder="Firma, Rolle, Notizen, Tags … (Strg+F)"
                  value={filters.query}
                  onChange={e => setFilter('query', e.target.value)}
                  onKeyDown={e => {
                    if (e.key === 'Escape' && filters.query) {
                      e.preventDefault()
                      setFilter('query', '')
                    }
                  }}
                />
              </div>
              <div className="filter-field">
                <label htmlFor="app-filter-status">Status</label>
                <select id="app-filter-status" value={filters.status} onChange={e => setFilter('status', e.target.value)}>
                  <option value="">Alle</option>
                  {statusOptions.map(o => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="filter-field">
                <label htmlFor="app-filter-from">Beworben von</label>
                <input id="app-filter-from" type="date" value={filters.from} max={filters.to || undefined} onChange={e => setFilter('from', e.target.value)} />
              </div>
              <div className="filter-field">
                <label htmlFor="app-filter-to">bis</label>
                <input id="app-filter-to" type="date" value={filters.to} min={filters.from || undefined} onChange={e => setFilter('to', e.target.value)} />
              </div>
              <div className="filter-field">
                <label htmlFor="app-filter-source">Fundstelle</label>
                <select id="app-filter-source" value={filters.source} onChange={e => setFilter('source', e.target.value)}>
                  <option value="">Alle</option>
                  {filters.source && !sources.some(x => x.toLowerCase() === filters.source.toLowerCase()) && (
                    <option value={filters.source}>{filters.source}</option>
                  )}
                  {sources.map(x => (
                    <option key={x} value={x}>
                      {x}
                    </option>
                  ))}
                </select>
              </div>
              <div className="filter-field">
                <label htmlFor="app-filter-tag">Tag</label>
                <select id="app-filter-tag" value={filters.tag} onChange={e => setFilter('tag', e.target.value)}>
                  <option value="">Alle</option>
                  {filters.tag && !tags.some(t => t.name.toLowerCase() === filters.tag.toLowerCase()) && <option value={filters.tag}>{filters.tag}</option>}
                  {tags.map(t => (
                    <option key={t.id} value={t.name}>
                      {t.name} ({t.count})
                    </option>
                  ))}
                </select>
              </div>
              <div className="filter-field filter-check">
                <label htmlFor="app-filter-archived">
                  <input id="app-filter-archived" type="checkbox" checked={filters.hideArchived} onChange={e => setFilter('hideArchived', e.target.checked)} />
                  Archivierte ausblenden{archivedCount ? ` (${archivedCount})` : ''}
                </label>
              </div>
            </div>
            <div className="filter-summary">
              <span aria-live="polite">
                {visibleApps.length === apps.length ? `${apps.length} Bewerbungen` : `${visibleApps.length} von ${apps.length} Bewerbungen`}
              </span>
              {filtersActive && (
                <button type="button" className="btn btn-ghost btn-small" onClick={() => setFilters({ ...DEFAULT_FILTERS })}>
                  Filter zurücksetzen
                </button>
              )}
            </div>
            {selectedApps.length > 0 && <BulkActionBar selected={selectedApps} statusOptions={statusOptions} tagOptions={tags} onClear={clearSelection} />}
            {visibleApps.length === 0 ? (
              <EmptyState title="Keine Treffer" text="Keine Bewerbung passt zu Suche und Filtern.">
                <button type="button" className="btn" onClick={() => setFilters({ ...DEFAULT_FILTERS })}>
                  Filter zurücksetzen
                </button>
              </EmptyState>
            ) : (
              <div className="table-wrap">
                <table className="table">
                  <thead>
                    <tr>
                      <th className="col-select">
                        <input
                          type="checkbox"
                          aria-label="Alle sichtbaren Bewerbungen auswählen"
                          checked={allSelected}
                          ref={el => {
                            if (el) el.indeterminate = selectedApps.length > 0 && !allSelected
                          }}
                          onChange={toggleAll}
                        />
                      </th>
                      {sortHeader('company', 'Unternehmen')}
                      {sortHeader('role', 'Rolle / Link')}
                      {sortHeader('status', 'Status')}
                      {sortHeader('applied_at', 'Beworben am')}
                      {sortHeader('created_at', 'Erstellt')}
                      <th>Aktionen</th>
                    </tr>
                  </thead>
                  <tbody>
                    {visibleApps.map(a => {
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
                        <tr key={a.id} {...rowProps} aria-selected={selectedIds.has(a.id) || undefined}>
                          <td className="col-select" onClick={e => e.stopPropagation()}>
                            <input
                              type="checkbox"
                              aria-label={`${applicationLabel(a)} auswählen`}
                              checked={selectedIds.has(a.id)}
                              onChange={() => toggleSelected(a.id)}
                            />
                          </td>
                          <td>
                            {/* Per Tastatur erreichbar; der Klick auf die Zeile bleibt für die Maus. */}
                            <button
                              type="button"
                              className="link link-button row-link"
                              onClick={() => openDetail(a.id)}
                              aria-label={`Details zu ${applicationLabel(a)} öffnen`}
                            >
                              {a.company}
                            </button>
                            {a.archived && (
                              <>
                                {' '}
                                <span className="badge">Archiviert</span>
                              </>
                            )}
                            {a.proof_submissions?.length > 0 && (
                              <>
                                {' '}
                                <span
                                  className="badge badge-proof"
                                  title={`In ${a.proof_submissions.length === 1 ? 'einem Nachweis' : `${a.proof_submissions.length} Nachweisen`} enthalten`}
                                >
                                  Im Nachweis vom {formatDay(a.proof_submissions[0].day)}
                                </span>
                              </>
                            )}
                            {Array.isArray(a.tags) && a.tags.length > 0 && (
                              <div className="tag-list">
                                {a.tags.map(t => (
                                  <button
                                    key={t}
                                    type="button"
                                    className="tag"
                                    title={`Nur Bewerbungen mit Tag „${t}“ zeigen`}
                                    onClick={e => {
                                      e.stopPropagation()
                                      setFilter('tag', t)
                                    }}
                                  >
                                    {t}
                                  </button>
                                ))}
                              </div>
                            )}
                          </td>
                          <td>
                            {a.role || ''}
                            {a.url && (
                              <div>
                                <a className="link" href={a.url} target="_blank" rel="noreferrer" aria-label={`Anzeige zu ${applicationLabel(a)} öffnen`}>
                                  Link
                                </a>
                              </div>
                            )}
                          </td>
                          <td>
                            <StatusQuickSelect app={a} options={statusOptions} disabled={editItem?.id === a.id} />
                          </td>
                          <td>
                            <DateText value={a.applied_at} />
                          </td>
                          <td>
                            <DateText value={a.created_at} primary="relative" />
                          </td>
                          <td>
                            <div className="actions">
                              <button
                                className="icon-btn"
                                onClick={e => {
                                  e.stopPropagation()
                                  setEditItem(a)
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
                                  duplicateApplication(a)
                                }}
                                aria-label={`${applicationLabel(a)} duplizieren`}
                                title="Duplizieren"
                              >
                                <Icon name="copy" />
                              </button>
                              <button
                                className="icon-btn icon-btn-danger"
                                onClick={e => {
                                  e.stopPropagation()
                                  askDelete(a)
                                }}
                                aria-label="Löschen"
                                title="Löschen"
                              >
                                <Icon name="trash" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        ))}
      {editItem && (
        <Modal label="Bewerbung bearbeiten" onClose={() => setEditItem(null)} wide>
          <ApplicationForm
            item={editItem}
            tagOptions={tags}
            onCancel={() => setEditItem(null)}
            onSaved={() => {
              setEditItem(null)
              showToast('Bewerbung aktualisiert')
            }}
          />
        </Modal>
      )}

      {confirmItem && (
        <Modal label="Bewerbung löschen?" role="alertdialog" onClose={closeDeleteDialog}>
          <h2>Bewerbung löschen?</h2>
          <p>
            Möchtest du die Bewerbung „{confirmItem.company}“ wirklich löschen? Sie landet im Papierkorb und lässt sich dort {TRASH_DAYS} Tage lang
            wiederherstellen.
          </p>
          {deleteImpact?.loading && <p>Prüfe zugehörige Aktivitäten und Kontakte…</p>}
          {deleteImpact && !deleteImpact.loading && deleteImpact.message && (
            <p>
              <strong>{deleteImpact.message}</strong>
            </p>
          )}
          <div className="modal-actions">
            <button className="btn btn-ghost" onClick={closeDeleteDialog}>
              Abbrechen
            </button>
            <button
              className="btn btn-danger"
              disabled={!!deleteImpact?.loading}
              onClick={async () => {
                try {
                  await applicationsApi.deleteApplication(confirmItem.id)
                  closeDeleteDialog()
                  removeItem('applications', confirmItem.id)
                  changed('application')
                  showToast(`Bewerbung „${confirmItem.company}“ gelöscht`, 'info', {
                    duration: UNDO_DURATION_MS,
                    action: { label: 'Rückgängig', onClick: () => undoDelete(confirmItem) },
                  })
                } catch (e) {
                  setError(userMessage(e))
                }
              }}
            >
              Löschen
            </button>
          </div>
        </Modal>
      )}
    </div>
  )
}
