import React from 'react'
import { MAX_CHECKLIST_ITEMS, MAX_CHECKLIST_TEXT_LENGTH } from '../../../src/interviewPrep.mjs'

function ChecklistItem({ item, index, onChange, onRemove }) {
  return (
    <li className="prep-checklist-item">
      <input
        type="checkbox"
        checked={item.done}
        aria-label={`Punkt ${index + 1} erledigt`}
        onChange={event => onChange(item.rowId, { done: event.target.checked })}
      />
      <input
        type="text"
        value={item.text}
        aria-label={`Punkt ${index + 1}`}
        maxLength={MAX_CHECKLIST_TEXT_LENGTH}
        onChange={event => onChange(item.rowId, { text: event.target.value })}
      />
      <button type="button" className="btn btn-ghost btn-small" aria-label={`Punkt ${index + 1} entfernen`} onClick={() => onRemove(item.rowId)}>
        Entfernen
      </button>
    </li>
  )
}

export default function PrepChecklist({ items, checklist }) {
  const { setItem, removeItem, addItem, addDefaults } = checklist
  const done = items.filter(item => item.done).length
  return (
    <fieldset className="form-row full prep-checklist">
      <legend>Checkliste{items.length ? ` (${done}/${items.length})` : ''}</legend>
      {items.length === 0 && <p className="panel-subtitle">Noch keine Punkte.</p>}
      <ul className="prep-checklist-list">
        {items.map((item, index) => (
          <ChecklistItem key={item.rowId} item={item} index={index} onChange={setItem} onRemove={removeItem} />
        ))}
      </ul>
      <div className="actions">
        <button type="button" className="btn btn-ghost btn-small" onClick={() => addItem()} disabled={items.length >= MAX_CHECKLIST_ITEMS}>
          Punkt hinzufügen
        </button>
        {items.length === 0 && (
          <button type="button" className="btn btn-ghost btn-small" onClick={addDefaults}>
            Standardpunkte einfügen
          </button>
        )}
      </div>
    </fieldset>
  )
}
