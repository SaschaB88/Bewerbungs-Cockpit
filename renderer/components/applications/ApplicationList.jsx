import React from 'react'
import { hasActiveFilters, distinctSources } from '../../../src/applicationFilter.mjs'
import { useDuplicateApplication, useOpenDetail } from '../../appContext.js'
import { useBulkActions } from '../../hooks/useBulkActions.js'
import EmptyState from '../EmptyState.jsx'
import BulkActionBar from '../BulkActionBar.jsx'
import FilterBar, { FilterSummary } from './FilterBar.jsx'
import ApplicationsTable from './ApplicationsTable.jsx'
import ErrorMessage from '../ErrorMessage.jsx'

export default function ApplicationList({ apps, view, selection, searchRef, statusOptions, tags, editId, onEdit }) {
  const openDetail = useOpenDetail()
  const duplicateApplication = useDuplicateApplication()
  const { filters, sort, visible, nextSteps, setFilter, resetFilters, onSort } = view
  // Archivieren direkt in der Zeile (B2-2); die Auswahl bleibt dabei stehen.
  const rowArchive = useBulkActions([], () => {})
  return (
    <div className="panel">
      <FilterBar
        searchRef={searchRef}
        filters={filters}
        setFilter={setFilter}
        statusOptions={statusOptions}
        sources={distinctSources(apps)}
        tags={tags}
        archivedCount={apps.filter(a => a.archived === true).length}
      />
      <FilterSummary shown={visible.length} total={apps.length} filtersActive={hasActiveFilters(filters)} onReset={resetFilters} />
      {selection.selected.length > 0 && (
        <BulkActionBar selected={selection.selected} statusOptions={statusOptions} tagOptions={tags} onClear={selection.clear} />
      )}
      <ErrorMessage>{rowArchive.error}</ErrorMessage>
      {visible.length === 0 ? (
        <EmptyState title="Keine Treffer" text="Keine Bewerbung passt zu Suche und Filtern.">
          <button type="button" className="btn" onClick={resetFilters}>
            Filter zurücksetzen
          </button>
        </EmptyState>
      ) : (
        <ApplicationsTable
          apps={visible}
          sort={sort}
          onSort={onSort}
          selection={selection}
          editId={editId}
          statusOptions={statusOptions}
          openDetail={openDetail}
          onTag={t => setFilter('tag', t)}
          onEdit={onEdit}
          onDuplicate={a => duplicateApplication(a)}
          nextSteps={nextSteps}
          archiveBusy={rowArchive.busy}
          onArchive={a => rowArchive.archiveItems([a])}
        />
      )}
    </div>
  )
}
