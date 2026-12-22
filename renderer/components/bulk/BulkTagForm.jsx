import React, { useState } from 'react'
import { plural } from '../../lib/counts.js'

export default function BulkTagForm({ selected, tagOptions, busy, run }) {
  const [tag, setTag] = useState('')

  const applyTag = e => {
    e.preventDefault()
    const name = tag.trim()
    if (!name) return
    run(
      { add_tag: name },
      selected.map(a => a.id),
      () => `Tag „${name}“ zu ${plural(selected.length, 'Bewerbung', 'Bewerbungen')} hinzugefügt`,
    )
    setTag('')
  }

  return (
    <form className="bulk-group" onSubmit={applyTag}>
      <label htmlFor="bulk-tag" className="sr-only">
        Tag für die Auswahl
      </label>
      <input id="bulk-tag" list="bulk-tag-options" value={tag} maxLength={40} placeholder="Tag …" onChange={e => setTag(e.target.value)} disabled={busy} />
      <datalist id="bulk-tag-options">
        {tagOptions.map(t => (
          <option key={t.id} value={t.name} />
        ))}
      </datalist>
      <button type="submit" className="btn btn-small" disabled={busy || !tag.trim()}>
        Tag hinzufügen
      </button>
    </form>
  )
}
