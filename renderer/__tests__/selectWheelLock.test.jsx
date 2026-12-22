import React from 'react'
import { describe, it, expect } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import LockedSelect from '../components/LockedSelect.jsx'

function wheel() {
  const ev = new WheelEvent('wheel', { deltaY: 100, bubbles: true, cancelable: true })
  document.body.dispatchEvent(ev)
  return ev.defaultPrevented
}

describe('LockedSelect', () => {
  const setup = () =>
    render(
      <LockedSelect aria-label="Wahl" defaultValue="a">
        <option value="a">A</option>
        <option value="b">B</option>
      </LockedSelect>,
    )

  it('sperrt das Mausrad nur bei offenem Menü', () => {
    setup()
    const select = screen.getByLabelText('Wahl')
    expect(wheel()).toBe(false)
    fireEvent.mouseDown(select, { button: 0 })
    expect(wheel()).toBe(true)
    fireEvent.mouseDown(select, { button: 0 })
    expect(wheel()).toBe(false)
  })

  it('gibt das Mausrad nach Auswahl, Esc und Fokusverlust frei', () => {
    setup()
    const select = screen.getByLabelText('Wahl')
    fireEvent.mouseDown(select, { button: 0 })
    expect(wheel()).toBe(true)
    fireEvent.change(select, { target: { value: 'b' } })
    expect(wheel()).toBe(false)
    fireEvent.mouseDown(select, { button: 0 })
    fireEvent.keyDown(select, { key: 'Escape' })
    expect(wheel()).toBe(false)
    fireEvent.mouseDown(select, { button: 0 })
    fireEvent.blur(select)
    expect(wheel()).toBe(false)
  })

  it('entfernt die Sperre beim Entfernen der Komponente', () => {
    const { unmount } = setup()
    fireEvent.mouseDown(screen.getByLabelText('Wahl'), { button: 0 })
    unmount()
    expect(wheel()).toBe(false)
  })
})
