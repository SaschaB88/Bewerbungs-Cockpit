import { userMessage } from '../../src/userMessage.mjs'
import { useDataActions } from '../DataStore.jsx'
import { useToast } from '../appContext.js'
import { applicationsApi } from '../api/applications.js'
import { contactsApi } from '../api/contacts.js'

// Aktionen der Detailseite. saved(meldung) schließt das offene Formular.
export function useDetailActions({ a, setForm, setError }) {
  const showToast = useToast()
  const { changed } = useDataActions()

  // Die Formulare melden ihre Änderung selbst an den Store; der lädt dieses
  // Panel und die betroffenen Listen neu.
  const saved = message => {
    setForm(null)
    showToast(message)
  }

  // Korrigiert das Datum eines Statuswechsels; true bei Erfolg.
  async function editStatusDate(index, day) {
    try {
      await applicationsApi.updateStatusHistoryEntry({ id: a.id, index, at: day })
      changed('application')
      showToast('Datum des Statuswechsels geändert')
      return true
    } catch (err) {
      setError(userMessage(err))
      return false
    }
  }

  async function unlinkContact(contact) {
    try {
      await contactsApi.unlinkContact(contact.id, a.id)
      changed('contact')
      saved(`Verknüpfung mit ${contact.name} gelöst`)
    } catch (err) {
      setError(userMessage(err))
    }
  }

  return { saved, editStatusDate, unlinkContact }
}
