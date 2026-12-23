import React from 'react'
import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import ErrorMessage from '../components/ErrorMessage.jsx'
import ActivitiesPage from '../pages/ActivitiesPage.jsx'
import ApplicationsPage from '../pages/ApplicationsPage.jsx'
import CompaniesPage from '../pages/CompaniesPage.jsx'
import ContactsPage from '../pages/ContactsPage.jsx'
import FormActions from '../forms/fields/FormActions.jsx'
import { mockApi, renderForm } from './helpers.jsx'

describe('ErrorMessage', () => {
  it('zeigt die Meldung als Alert mit der Fehlerklasse', () => {
    render(<ErrorMessage>Kaputt</ErrorMessage>)
    const alert = screen.getByRole('alert')
    expect(alert).toHaveTextContent('Kaputt')
    expect(alert).toHaveClass('form-error')
    expect(alert.tagName).toBe('P')
  })

  it('rendert ohne Meldung nichts', () => {
    const { container } = render(<ErrorMessage>{null}</ErrorMessage>)
    expect(container).toBeEmptyDOMElement()
  })

  it('gilt auch in der Fußzeile der Formulare', () => {
    render(<FormActions error="Name ist erforderlich">Speichern</FormActions>)
    expect(screen.getByRole('alert')).toHaveTextContent('Name ist erforderlich')
  })
})

describe('Ladefehler der Listenseiten', () => {
  const failing = vi.fn(async () => {
    throw new Error('Laden fehlgeschlagen')
  })

  it.each([
    ['Bewerbungen', ApplicationsPage, 'listApplications'],
    ['Aktivitäten', ActivitiesPage, 'listActivities'],
    ['Firmen', CompaniesPage, 'listCompanies'],
    ['Kontakte', ContactsPage, 'listContacts'],
  ])('%s zeigt die einheitliche Fehleranzeige', async (_name, Page, method) => {
    mockApi({ [method]: failing })
    renderForm(<Page />)
    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent('Laden fehlgeschlagen')
    expect(alert).toHaveClass('form-error')
  })
})
