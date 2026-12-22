import React from 'react'

function SearchField({ searchRef, query, setFilter }) {
  return (
    <div className="filter-field filter-search">
      <label htmlFor="app-filter-query">Suche</label>
      <input
        id="app-filter-query"
        ref={searchRef}
        type="search"
        placeholder="Firma, Rolle, Notizen, Tags … (Strg+F)"
        value={query}
        onChange={e => setFilter('query', e.target.value)}
        onKeyDown={e => {
          if (e.key === 'Escape' && query) {
            e.preventDefault()
            setFilter('query', '')
          }
        }}
      />
    </div>
  )
}

function SelectFilters({ filters, setFilter, statusOptions, sources, tags }) {
  return (
    <>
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
          {filters.source && !sources.some(x => x.toLowerCase() === filters.source.toLowerCase()) && <option value={filters.source}>{filters.source}</option>}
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
    </>
  )
}

export default function FilterBar({ searchRef, filters, setFilter, statusOptions, sources, tags, archivedCount }) {
  return (
    <div className="filter-bar" role="search">
      <SearchField searchRef={searchRef} query={filters.query} setFilter={setFilter} />
      <SelectFilters filters={filters} setFilter={setFilter} statusOptions={statusOptions} sources={sources} tags={tags} />
      <div className="filter-field filter-check">
        <label htmlFor="app-filter-archived">
          <input id="app-filter-archived" type="checkbox" checked={filters.hideArchived} onChange={e => setFilter('hideArchived', e.target.checked)} />
          Archivierte ausblenden{archivedCount ? ` (${archivedCount})` : ''}
        </label>
      </div>
    </div>
  )
}

export function FilterSummary({ shown, total, filtersActive, onReset }) {
  return (
    <div className="filter-summary">
      <span aria-live="polite">{shown === total ? `${total} Bewerbungen` : `${shown} von ${total} Bewerbungen`}</span>
      {filtersActive && (
        <button type="button" className="btn btn-ghost btn-small" onClick={onReset}>
          Filter zurücksetzen
        </button>
      )}
    </div>
  )
}
