import React, { useEffect, useState } from 'react'
import { userMessage } from '../../src/userMessage.mjs'
import { DEFAULT_CHECKLIST, MAX_CHECKLIST_ITEMS, MAX_CHECKLIST_TEXT_LENGTH, MAX_PREP_TEXT_LENGTH } from '../../src/interviewPrep.mjs'
import { useDataActions, useResource } from '../DataStore.jsx'
import { useToast } from '../appContext.js'
import Modal from './Modal.jsx'
import { activitiesApi } from '../api/activities.js'

let rowCounter = 0
const row = (text, done = false) => ({ rowId: `prep-${++rowCounter}`, text, done })

function initialState(prep) {
  return {
    questions: prep?.questions || '',
    salary: prep?.salary || '',
    travel: prep?.travel || '',
    checklist: (prep?.checklist || []).map(item => row(item.text, item.done)),
  }
}

function PrepForm({ activity, onClose }) {
  const [form, setForm] = useState(() => initialState(activity.prep))
  const [error, setError] = useState(null)
  const [submitting, setSubmitting] = useState(false)
  const { changed } = useDataActions()
  const showToast = useToast()
  const idBase = React.useId()
  const fid = name => `${idBase}-prep-${name}`

  const setField = event => {
    const { name, value } = event.target
    setForm(prev => ({ ...prev, [name]: value }))
  }
  const setItem = (rowId, patch) =>
    setForm(prev => ({
      ...prev,
      checklist: prev.checklist.map(item => (item.rowId === rowId ? { ...item, ...patch } : item)),
    }))
  const removeItem = rowId => setForm(prev => ({ ...prev, checklist: prev.checklist.filter(item => item.rowId !== rowId) }))
  const addItem = (text = '') => setForm(prev => (prev.checklist.length >= MAX_CHECKLIST_ITEMS ? prev : { ...prev, checklist: [...prev.checklist, row(text)] }))
  const addDefaults = () =>
    setForm(prev => ({
      ...prev,
      checklist: [...prev.checklist, ...DEFAULT_CHECKLIST.map(text => row(text))].slice(0, MAX_CHECKLIST_ITEMS),
    }))

  async function onSubmit(event) {
    event.preventDefault()
    setError(null)
    const payload = {
      questions: form.questions,
      salary: form.salary,
      travel: form.travel,
      checklist: form.checklist.map(({ text, done }) => ({ text, done })),
    }
    try {
      setSubmitting(true)
      await activitiesApi.updateActivity({ id: activity.id, prep: payload })
      changed('activity')
      showToast('Gesprächsvorbereitung gespeichert')
      onClose()
    } catch (err) {
      setError(userMessage(err))
    } finally {
      setSubmitting(false)
    }
  }

  const done = form.checklist.filter(item => item.done).length
  return (
    <form onSubmit={onSubmit}>
      <div className="panel-header">
        <h2 className="panel-title">Gesprächsvorbereitung</h2>
        <p className="panel-subtitle">
          {activity.application_company}
          {activity.application_role ? ` (${activity.application_role})` : ''}
        </p>
      </div>
      <div className="form-grid">
        <div className="form-row full">
          <label htmlFor={fid('questions')}>Fragen an die Firma:</label>
          <textarea
            id={fid('questions')}
            name="questions"
            rows={4}
            value={form.questions}
            onChange={setField}
            maxLength={MAX_PREP_TEXT_LENGTH}
            placeholder="z. B. Wie sieht die Einarbeitung aus?"
            autoFocus
          />
        </div>
        <div className="form-row">
          <label htmlFor={fid('salary')}>Gehaltsvorstellung:</label>
          <textarea
            id={fid('salary')}
            name="salary"
            rows={3}
            value={form.salary}
            onChange={setField}
            maxLength={MAX_PREP_TEXT_LENGTH}
            placeholder="z. B. 52.000–56.000 € brutto/Jahr"
          />
        </div>
        <div className="form-row">
          <label htmlFor={fid('travel')}>Anfahrt:</label>
          <textarea
            id={fid('travel')}
            name="travel"
            rows={3}
            value={form.travel}
            onChange={setField}
            maxLength={MAX_PREP_TEXT_LENGTH}
            placeholder="z. B. S-Bahn bis Hauptbahnhof, 30 Minuten vorher losfahren"
          />
        </div>
        <fieldset className="form-row full prep-checklist">
          <legend>Checkliste{form.checklist.length ? ` (${done}/${form.checklist.length})` : ''}</legend>
          {form.checklist.length === 0 && <p className="panel-subtitle">Noch keine Punkte.</p>}
          <ul className="prep-checklist-list">
            {form.checklist.map((item, index) => (
              <li key={item.rowId} className="prep-checklist-item">
                <input
                  type="checkbox"
                  checked={item.done}
                  aria-label={`Punkt ${index + 1} erledigt`}
                  onChange={event => setItem(item.rowId, { done: event.target.checked })}
                />
                <input
                  type="text"
                  value={item.text}
                  aria-label={`Punkt ${index + 1}`}
                  maxLength={MAX_CHECKLIST_TEXT_LENGTH}
                  onChange={event => setItem(item.rowId, { text: event.target.value })}
                />
                <button type="button" className="btn btn-ghost btn-small" aria-label={`Punkt ${index + 1} entfernen`} onClick={() => removeItem(item.rowId)}>
                  Entfernen
                </button>
              </li>
            ))}
          </ul>
          <div className="actions">
            <button type="button" className="btn btn-ghost btn-small" onClick={() => addItem()} disabled={form.checklist.length >= MAX_CHECKLIST_ITEMS}>
              Punkt hinzufügen
            </button>
            {form.checklist.length === 0 && (
              <button type="button" className="btn btn-ghost btn-small" onClick={addDefaults}>
                Standardpunkte einfügen
              </button>
            )}
          </div>
        </fieldset>
      </div>
      <div className="form-actions">
        {error && <div className="form-error">{error}</div>}
        <button type="button" className="btn btn-ghost" onClick={onClose} disabled={submitting}>
          Abbrechen
        </button>
        <button className="btn btn-primary" type="submit" disabled={submitting}>
          {submitting ? 'Speichert…' : 'Vorbereitung speichern'}
        </button>
      </div>
    </form>
  )
}

// Dialog zur Gesprächsvorbereitung (Review 2, F12) einer Aktivität vom Typ
// Vorstellungsgespräch. Das Formular öffnet erst, wenn die Aktivitätenliste im
// Store aktuell ist: Ein veralteter Stand würde beim Speichern bereits
// Eingetragenes überschreiben. Danach bleibt der Stand fest, damit spätere
// Aktualisierungen keine Eingaben zurücksetzen.
export default function InterviewPrepModal({ activityId, onClose }) {
  const resource = useResource('activities')
  const [snapshot, setSnapshot] = useState(null)
  useEffect(() => {
    if (snapshot || !resource.fresh) return
    setSnapshot({ activity: (resource.data || []).find(a => a.id === activityId) || null })
  }, [snapshot, resource.fresh, resource.data, activityId])
  return (
    <Modal label="Gesprächsvorbereitung" onClose={onClose} wide>
      {snapshot?.activity ? (
        <PrepForm activity={snapshot.activity} onClose={onClose} />
      ) : (
        <>
          <p>{!snapshot ? resource.error || 'Lädt…' : 'Aktivität nicht gefunden.'}</p>
          <div className="modal-actions">
            <button type="button" className="btn btn-ghost" onClick={onClose}>
              Schließen
            </button>
          </div>
        </>
      )}
    </Modal>
  )
}
