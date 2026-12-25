import { useState } from 'react'
import { userMessage } from '../../src/userMessage.mjs'
import { useDataActions } from '../DataStore.jsx'
import { documentsApi } from '../api/documents.js'

// Anhängen, Art ändern und Entfernen. done() meldet eine Änderung, run() leitet
// Fehler an die Detailseite weiter.
export function useDocumentActions({ application, kind, onChanged, onError }) {
  const [busy, setBusy] = useState(false)
  const [problems, setProblems] = useState([])
  const { changed } = useDataActions()
  const fail = err => onError(userMessage(err))
  // Dokumente und Anzeigentext betreffen nur die Detailseite.
  const done = message => {
    changed('document')
    onChanged(message)
  }

  async function run(action) {
    try {
      await action()
    } catch (err) {
      fail(err)
    }
  }

  async function attachWith(call) {
    setBusy(true)
    setProblems([])
    try {
      const res = await call()
      if (res?.reason === 'canceled') return
      setProblems(Array.isArray(res?.errors) ? res.errors : [])
      const count = Array.isArray(res?.added) ? res.added.length : 0
      if (count > 0) done(count === 1 ? 'Dokument angehängt' : `${count} Dokumente angehängt`)
    } catch (err) {
      fail(err)
    } finally {
      setBusy(false)
    }
  }

  // Dateien aus dem Dialog bzw. ins Fenster gezogene Dateien.
  const attach = () => attachWith(() => documentsApi.attachDocuments(application.id, kind))
  const attachFiles = files => attachWith(() => documentsApi.attachDroppedDocuments(application.id, kind, files))

  async function changeKind(doc, value) {
    await run(async () => {
      await documentsApi.updateDocument({ id: doc.id, kind: value })
      done('Art geändert')
    })
  }

  async function remove(doc) {
    await run(async () => {
      await documentsApi.deleteDocument(doc.id)
      done(`„${doc.original_name}“ entfernt`)
    })
  }

  return { busy, problems, done, run, attach, attachFiles, changeKind, remove }
}
