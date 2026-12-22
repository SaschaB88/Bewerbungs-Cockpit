import React from 'react'
import { hasActiveFilters, distinctSources } from '../../../src/applicationFilter.mjs'
import { useDuplicateApplication, useOpenDetail } from '../../appContext.js'
import EmptyState from '../EmptyState.jsx'
import BulkActionBar from '../BulkActionBar.jsx'
import FilterBar, { FilterSummary } from './FilterBar.jsx'
import ApplicationsTable from './ApplicationsTable.jsx'

export default function ApplicationList({ apps, view, selection, searchRef, statusOptions, tags, editId, onEdit, onDelete }) {
  const openDetail = useOpenDetail()
  const duplicateApplication = useDuplicateApplication()
  const { filters, sort, visible, setFilter, resetFilters, onSort } = view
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
          onDelete={onDelete}
        />
      )}
    </div>
  )
}
