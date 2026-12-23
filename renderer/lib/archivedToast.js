import { userMessage } from '../../src/userMessage.mjs'
import { applicationsApi } from '../api/applications.js'
import { plural } from './counts.js'
import { UNDO_DURATION_MS } from './undo.js'

// Meldung nach einem Statuswechsel, der zugleich archiviert hat (B2-10). Die
// Aktion nimmt nur das Archivieren zurück, der neue Status bleibt.
export function showArchivedToast({ ids, message, showToast, changed }) {
  const onClick = async () => {
    try {
      await applicationsApi.bulkUpdateApplications({ ids, change: { archived: false } })
      changed('application')
      showToast(`${plural(ids.length, 'Bewerbung', 'Bewerbungen')} wiederhergestellt`)
    } catch (e) {
      showToast(userMessage(e), 'error')
    }
  }
  showToast(message, 'success', { duration: UNDO_DURATION_MS, action: { label: 'Dearchivieren', onClick } })
}
