import React from 'react'
import { describe, it, expect, vi } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import ApplicationForm from '../forms/ApplicationForm.jsx'
import { mockApi, renderForm } from './helpers.jsx'

const FIELD_OPTIONS = {
  channels: [],
  workModes: [],
  employmentTypes: [],
  results: [],
  sources: ['LinkedIn', 'Zeitung'],
}

async function openForm(item) {
  const api = mockApi({ getApplicationFieldOptions: vi.fn(async () => FIELD_OPTIONS) })
  const onSaved = vi.fn()
  const view = renderForm(<ApplicationForm item={item} onSaved={onSaved} />)
  await screen.findByRole('option', { name: 'Zeitung' })
  return { api, onSaved, ...view }
}

describe('Fundstelle mit „Sonstiges“', () => {
  it('ist eine Auswahlliste (kein datalist) mit Sonstiges am Ende', async () => {
    await openForm()
    const select = screen.getByLabelText('Fundstelle:')
    expect(select.tagName).toBe('SELECT')
    const labels = Array.from(select.querySelectorAll('option')).map(o => o.textContent)
    expect(labels).toEqual(['–', 'LinkedIn', 'Zeitung', 'Sonstiges …'])
    expect(document.querySelector('datalist[id$="sources"]')).toBeNull()
    expect(screen.queryByLabelText('Fundstelle (Sonstiges):')).toBeNull()
  })

  it('speichert eine Fundstelle aus der Liste', async () => {
    const { api, user, onSaved } = await openForm()
    await user.type(screen.getByLabelText('Unternehmen*:'), 'Acme')
    await user.selectOptions(screen.getByLabelText('Fundstelle:'), 'LinkedIn')
    await user.click(screen.getByRole('button', { name: 'Bewerbung speichern' }))
    await waitFor(() => expect(onSaved).toHaveBeenCalled())
    expect(api.createApplication.mock.calls[0][0].source).toBe('LinkedIn')
  })

  it('Sonstiges zeigt ein Textfeld mit Fokus und speichert den eigenen Text', async () => {
    const { api, user, onSaved } = await openForm()
    await user.type(screen.getByLabelText('Unternehmen*:'), 'Acme')
    await user.selectOptions(screen.getByLabelText('Fundstelle:'), 'Sonstiges …')
    const other = screen.getByLabelText('Fundstelle (Sonstiges):')
    expect(other).toHaveFocus()
    await user.type(other, 'Hamburger Abendblatt')
    await user.click(screen.getByRole('button', { name: 'Bewerbung speichern' }))
    await waitFor(() => expect(onSaved).toHaveBeenCalled())
    expect(api.createApplication.mock.calls[0][0].source).toBe('Hamburger Abendblatt')
  })

  it('Sonstiges ohne Text speichert „Sonstiges“', async () => {
    const { api, user, onSaved } = await openForm()
    await user.type(screen.getByLabelText('Unternehmen*:'), 'Acme')
    await user.selectOptions(screen.getByLabelText('Fundstelle:'), 'Sonstiges …')
    await user.click(screen.getByRole('button', { name: 'Bewerbung speichern' }))
    await waitFor(() => expect(onSaved).toHaveBeenCalled())
    expect(api.createApplication.mock.calls[0][0].source).toBe('Sonstiges')
  })

  it('ein bisher eigener Wert erscheint als Sonstiges mit Text; Wechsel auf die Liste ersetzt ihn', async () => {
    const { api, user, onSaved } = await openForm({ id: 7, company: 'Acme', status: 'applied', source: 'Aushang im Rathaus' })
    expect(screen.getByLabelText('Fundstelle:')).toHaveValue('__other__')
    expect(screen.getByLabelText('Fundstelle (Sonstiges):')).toHaveValue('Aushang im Rathaus')
    await user.selectOptions(screen.getByLabelText('Fundstelle:'), 'Zeitung')
    expect(screen.queryByLabelText('Fundstelle (Sonstiges):')).toBeNull()
    await user.click(screen.getByRole('button', { name: 'Änderungen speichern' }))
    await waitFor(() => expect(onSaved).toHaveBeenCalled())
    expect(api.updateApplication.mock.calls[0][0].source).toBe('Zeitung')
  })

  it('ein bekannter Wert aus der Liste bleibt ausgewählt', async () => {
    await openForm({ id: 8, company: 'Acme', status: 'applied', source: 'LinkedIn' })
    expect(screen.getByLabelText('Fundstelle:')).toHaveValue('LinkedIn')
    expect(screen.queryByLabelText('Fundstelle (Sonstiges):')).toBeNull()
  })
})
