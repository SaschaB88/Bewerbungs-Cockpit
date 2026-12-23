import React from 'react'
import ActivityForm from '../../forms/ActivityForm.jsx'
import ContactForm from '../../forms/ContactForm.jsx'
import LinkContactForm from '../../forms/LinkContactForm.jsx'

const BUTTONS = [
  ['activity', 'Aktivität hinzufügen'],
  ['contact', 'Kontakt hinzufügen'],
  ['link', 'Vorhandenen Kontakt verknüpfen'],
]

// Merkt sich am Formular, dass etwas eingegeben wurde (Rückfrage beim Löschen).
const markUnsaved = e => {
  e.currentTarget.dataset.unsaved = 'true'
}

// Knöpfe und das jeweils offene Formular. saved(meldung) schließt es.
export default function DetailForms({ a, contacts, form, setForm, saved }) {
  return (
    <>
      <div className="detail-actions">
        {BUTTONS.map(([key, text]) => (
          <button
            key={key}
            type="button"
            className={`btn ${form === key ? 'btn-primary' : ''}`}
            aria-expanded={form === key}
            onClick={() => setForm(f => (f === key ? null : key))}
          >
            {text}
          </button>
        ))}
      </div>
      {/* Die Formulare bekommen nur diese Bewerbung zur Auswahl, sie ist damit vorausgewählt. */}
      {form === 'activity' && (
        <div className="panel detail-form" onInput={markUnsaved}>
          <ActivityForm applications={[a]} onSaved={() => saved('Aktivität gespeichert')} />
        </div>
      )}
      {form === 'contact' && (
        <div className="panel detail-form" onInput={markUnsaved}>
          <ContactForm fixedApplication={a} onCancel={() => setForm(null)} onSaved={() => saved('Kontakt gespeichert')} />
        </div>
      )}
      {form === 'link' && (
        <div className="panel detail-form" onInput={markUnsaved}>
          <LinkContactForm application={a} linkedIds={contacts.map(c => c.id)} onCancel={() => setForm(null)} onLinked={name => saved(`${name} verknüpft`)} />
        </div>
      )}
    </>
  )
}
