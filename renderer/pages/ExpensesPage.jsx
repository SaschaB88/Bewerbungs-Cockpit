import React, { useState } from 'react'
import { EXPENSE_KINDS, filterExpenses, formatAmount, optionText } from '../../src/expenses.mjs'
import { useResource } from '../DataStore.jsx'
import { useToast } from '../appContext.js'
import { useExpenseActions } from '../hooks/useExpenseActions.js'
import ConfirmDialog from '../components/ConfirmDialog.jsx'
import EmptyState from '../components/EmptyState.jsx'
import ErrorMessage from '../components/ErrorMessage.jsx'
import Modal from '../components/Modal.jsx'
import ExpenseFilter, { NO_FILTER } from '../components/expenses/ExpenseFilter.jsx'
import ExpensesTable from '../components/expenses/ExpensesTable.jsx'
import FundingNotice from '../components/expenses/FundingNotice.jsx'
import ExpenseForm from '../forms/ExpenseForm.jsx'

function ExpenseDialog({ item, applications, onClose }) {
  const showToast = useToast()
  return (
    <Modal label={item ? 'Kosten bearbeiten' : 'Kosten erfassen'} onClose={onClose}>
      <ExpenseForm
        applications={applications}
        item={item}
        onCancel={onClose}
        onSaved={() => {
          onClose()
          showToast(item ? 'Kosten aktualisiert' : 'Kosten gespeichert')
        }}
      />
    </Modal>
  )
}

function ExpensesPanel({ expenses, actions, onCreate, onEdit }) {
  const [filter, setFilter] = useState(NO_FILTER)
  if (!expenses.length) {
    return (
      <EmptyState title="Noch keine Kosten" text="Halte Porto, Bewerbungsfotos und Fahrten zum Gespräch fest. Die Liste kannst du als PDF speichern.">
        <button type="button" className="btn btn-primary" onClick={onCreate}>
          Erste Kosten erfassen
        </button>
      </EmptyState>
    )
  }
  const visible = filterExpenses(expenses, filter)
  return (
    <div className="panel">
      <ExpenseFilter filter={filter} setFilter={setFilter} visible={visible} exporting={actions.exporting} onExport={actions.exportPdf} />
      {visible.length ? (
        <ExpensesTable items={visible} onEdit={onEdit} onDelete={actions.setConfirmItem} onStatus={actions.setStatus} />
      ) : (
        <p>Keine Einträge für diese Auswahl.</p>
      )}
    </div>
  )
}

// Bewerbungskosten und ihre Erstattung (N2).
export default function ExpensesPage() {
  const resource = useResource('expenses')
  const applications = useResource('applications').data || []
  const actions = useExpenseActions()
  const [dialog, setDialog] = useState(null) // null | { item }
  const create = () => setDialog({ item: null })
  const { confirmItem } = actions

  return (
    <div>
      <header>
        <h1>Bewerbungskosten</h1>
        <p>Kosten erfassen und als Liste für das Jobcenter oder die Agentur für Arbeit speichern.</p>
        <div className="actions">
          <button type="button" className="btn btn-primary" onClick={create}>
            Kosten erfassen
          </button>
        </div>
      </header>
      <div className="expense-page">
        <FundingNotice />
        {resource.loading && <p>Lädt…</p>}
        <ErrorMessage>{resource.error || actions.error}</ErrorMessage>
        {resource.data && <ExpensesPanel expenses={resource.data} actions={actions} onCreate={create} onEdit={item => setDialog({ item })} />}
      </div>
      {dialog && <ExpenseDialog item={dialog.item} applications={applications} onClose={() => setDialog(null)} />}
      {confirmItem && (
        <ConfirmDialog title="Kosteneintrag löschen?" onClose={() => actions.setConfirmItem(null)} onConfirm={actions.confirmDelete}>
          <p>
            Möchtest du „{optionText(EXPENSE_KINDS, confirmItem.kind)}“ über {formatAmount(confirmItem.amount_cents)} wirklich löschen? Diese Aktion kann nicht
            rückgängig gemacht werden.
          </p>
        </ConfirmDialog>
      )}
    </div>
  )
}
