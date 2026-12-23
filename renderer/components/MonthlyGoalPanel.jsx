import React from 'react'
import { useResource } from '../DataStore.jsx'
import { useGoalEdit } from '../hooks/useGoalEdit.js'
import ErrorMessage from './ErrorMessage.jsx'

function GoalBar({ progress }) {
  return (
    <div
      className={`goal-bar${progress.reached ? ' reached' : ''}`}
      role="progressbar"
      aria-label={`Monatsziel ${progress.monthLabel}`}
      aria-valuemin={0}
      aria-valuemax={progress.goal}
      aria-valuenow={Math.min(progress.count, progress.goal)}
      aria-valuetext={progress.text}
    >
      <div className="goal-bar-fill" style={{ width: `${progress.percent}%` }} />
    </div>
  )
}

function GoalForm({ draft, setDraft, save, setEditing }) {
  return (
    <form className="goal-form" onSubmit={save}>
      <label htmlFor="monthly-goal-input">Bewerbungen pro Monat:</label>
      <input
        id="monthly-goal-input"
        type="number"
        min="0"
        max="999"
        step="1"
        value={draft}
        onChange={e => setDraft(e.target.value)}
        placeholder="z. B. 5"
        autoFocus
      />
      <button type="submit" className="btn btn-primary">
        Speichern
      </button>
      <button type="button" className="btn btn-ghost" onClick={() => setEditing(false)}>
        Abbrechen
      </button>
      <span className="goal-hint">Leer oder 0 entfernt das Ziel.</span>
    </form>
  )
}

// Monatsziel (Review Punkt 7): Fortschrittsbalken für die Mindestzahl an
// Bewerbungen im laufenden Monat. Zählung und Text kommen aus
// src/monthlyGoal.js im Main-Prozess.
export default function MonthlyGoalPanel() {
  const progress = useResource('goal').data
  const { editing, setEditing, draft, setDraft, error, startEdit, save } = useGoalEdit(progress?.goal)

  if (!progress) return null
  const hasGoal = progress.goal !== null

  return (
    <section className="panel goal-panel">
      <div className="goal-header">
        <div>
          <h2 className="panel-title">Monatsziel</h2>
          <p className="panel-subtitle">{progress.text}</p>
        </div>
        {!editing && (
          <button type="button" className="btn btn-ghost" onClick={startEdit}>
            {hasGoal ? 'Ziel ändern' : 'Ziel festlegen'}
          </button>
        )}
      </div>
      {hasGoal && <GoalBar progress={progress} />}
      {editing && <GoalForm draft={draft} setDraft={setDraft} save={save} setEditing={setEditing} />}
      <ErrorMessage>{error}</ErrorMessage>
    </section>
  )
}
