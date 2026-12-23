import React from 'react'
import ApplicationRow from './ApplicationRow.jsx'

function TableHead({ sort, onSort, allSelected, someSelected, onToggleAll }) {
  const header = (key, label, className) => {
    const active = sort.key === key
    const arrow = active ? (sort.dir === 'asc' ? ' ▲' : ' ▼') : ''
    return (
      <th className={className} aria-sort={active ? (sort.dir === 'asc' ? 'ascending' : 'descending') : 'none'}>
        <button type="button" className="th-sort" onClick={() => onSort(key)}>
          {label}
          {arrow}
        </button>
      </th>
    )
  }
  return (
    <thead>
      <tr>
        <th className="col-select">
          <input
            type="checkbox"
            aria-label="Alle sichtbaren Bewerbungen auswählen"
            checked={allSelected}
            ref={el => {
              if (el) el.indeterminate = someSelected && !allSelected
            }}
            onChange={onToggleAll}
          />
        </th>
        {header('company', 'Unternehmen')}
        {header('role', 'Rolle')}
        {header('status', 'Status')}
        {header('applied_at', 'Beworben am')}
        {header('next_step', 'Nächster Schritt')}
        {header('source', 'Fundstelle', 'col-source')}
        <th>Aktionen</th>
      </tr>
    </thead>
  )
}

export default function ApplicationsTable({ apps, sort, onSort, selection, editId, nextSteps, ...rowProps }) {
  return (
    <div className="table-wrap">
      <table className="table applications-table">
        <TableHead
          sort={sort}
          onSort={onSort}
          allSelected={selection.allSelected}
          someSelected={selection.selected.length > 0}
          onToggleAll={selection.toggleAll}
        />
        <tbody>
          {apps.map(a => (
            <ApplicationRow
              key={a.id}
              a={a}
              nextStep={nextSteps[a.id]}
              selected={selection.selectedIds.has(a.id)}
              editing={editId === a.id}
              onToggle={selection.toggle}
              {...rowProps}
            />
          ))}
        </tbody>
      </table>
    </div>
  )
}
