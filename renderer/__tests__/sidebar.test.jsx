import React from 'react'
import { describe, it, expect, beforeEach, vi } from 'vitest'
import { screen, cleanup } from '@testing-library/react'
import { mockApi, renderForm } from './helpers.jsx'
import Sidebar from '../components/Sidebar.jsx'
import { SIDEBAR_STORAGE_KEY } from '../hooks/useSidebarCollapsed.js'

const render = () => renderForm(<Sidebar page="dashboard" onNavigate={vi.fn()} />)

describe('Seitenleiste einklappen (B2-3)', () => {
  beforeEach(() => {
    window.localStorage.clear()
    mockApi()
  })

  it('ist standardmäßig offen und lässt sich per Tastatur ein- und ausklappen', async () => {
    const { user } = render()
    const toggle = screen.getByRole('button', { name: 'Seitenleiste einklappen' })
    expect(toggle.getAttribute('aria-expanded')).toBe('true')
    toggle.focus()
    await user.keyboard('{Enter}')
    expect(screen.getByRole('button', { name: 'Seitenleiste ausklappen' }).getAttribute('aria-expanded')).toBe('false')
    // Eingeklappt behalten die Navigationspunkte ihren Namen.
    expect(screen.getByRole('button', { name: 'Bewerbungen' }).getAttribute('title')).toBe('Bewerbungen')
    await user.keyboard('{Enter}')
    expect(window.localStorage.getItem(SIDEBAR_STORAGE_KEY)).toBe('0')
  })

  it('merkt sich die Wahl', async () => {
    const { user } = render()
    await user.click(screen.getByRole('button', { name: 'Seitenleiste einklappen' }))
    cleanup()
    render()
    expect(screen.getByRole('button', { name: 'Seitenleiste ausklappen' })).toBeTruthy()
  })
})
