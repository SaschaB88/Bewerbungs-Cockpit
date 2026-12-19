import { test, expect } from '@playwright/test'
import fs from 'node:fs'
import path from 'node:path'
import { launchApp } from './app.mjs'

let ctx

test.beforeAll(async () => { ctx = await launchApp() })
test.afterAll(async () => { await ctx?.close() })

function readDb(userData) {
  return JSON.parse(fs.readFileSync(path.join(userData, 'apptracker.json'), 'utf8'))
}

test('Fundstelle: Auswahl mit „Sonstiges“, eigener Text wird gespeichert und gefiltert', async () => {
  const { page, userData } = ctx
  const nav = page.getByRole('navigation', { name: 'Hauptnavigation' })
  const dialog = page.getByRole('dialog', { name: 'Neue Bewerbung' })
  await expect(page.getByRole('heading', { name: 'Dein Dashboard', level: 1 })).toBeVisible()

  await page.keyboard.press('Control+n')
  await dialog.getByLabel('Unternehmen*:').fill('Zeitungs GmbH')
  const source = dialog.getByLabel('Fundstelle:', { exact: true })
  await expect(source.locator('option', { hasText: 'Zeitung' })).toHaveCount(1)
  await expect(dialog.getByLabel('Fundstelle (Sonstiges):')).toHaveCount(0)
  await source.selectOption({ label: 'Sonstiges …' })
  const other = dialog.getByLabel('Fundstelle (Sonstiges):')
  await expect(other).toBeFocused()
  await other.fill('Hamburger Abendblatt')
  await dialog.getByRole('button', { name: 'Bewerbung speichern' }).click()
  await expect(dialog).toBeHidden()
  expect(readDb(userData).applications.find(a => a.company === 'Zeitungs GmbH').source).toBe('Hamburger Abendblatt')

  await nav.getByRole('button', { name: 'Deine Bewerbungen' }).click()
  const filter = page.getByLabel('Fundstelle', { exact: true })
  await expect(filter.locator('option', { hasText: 'Hamburger Abendblatt' })).toHaveCount(1)
})

test('Standard-Fenstergröße: keine Seite läuft waagerecht über', async () => {
  const { app, page } = ctx
  // Kleinste erlaubte Größe (minWidth in electron/main.js); größere sind unkritischer.
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].setSize(1100, 720))
  const nav = page.getByRole('navigation', { name: 'Hauptnavigation' })
  for (const name of ['Dashboard', 'Deine Bewerbungen', 'Firmen', 'Kontakte', 'Aktivitäten', 'Nachweis', 'Papierkorb', 'Datensicherung', 'Einstellungen']) {
    await nav.getByRole('button', { name }).click()
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
    expect(overflow, `waagerechter Überlauf auf „${name}“`).toBeLessThanOrEqual(0)
  }
  await nav.getByRole('button', { name: 'Deine Bewerbungen' }).click()
  const row = page.getByRole('main').getByRole('row', { name: /Zeitungs GmbH/ })
  await expect(row.getByRole('button', { name: 'Löschen', exact: true })).toBeInViewport()
})

test('Fundstelle: bei offenem Menü scrollt das Mausrad die Seite nicht', async () => {
  const { page } = ctx
  const nav = page.getByRole('navigation', { name: 'Hauptnavigation' })
  await nav.getByRole('button', { name: 'Dashboard' }).click()
  await page.keyboard.press('Control+n')
  const dialog = page.getByRole('dialog', { name: 'Neue Bewerbung' })
  const source = dialog.getByLabel('Fundstelle:', { exact: true })
  const wheelPrevented = () => page.evaluate(() => {
    const ev = new WheelEvent('wheel', { deltaY: 120, bubbles: true, cancelable: true })
    document.body.dispatchEvent(ev)
    return ev.defaultPrevented
  })
  expect(await wheelPrevented()).toBe(false)
  await source.dispatchEvent('mousedown', { button: 0 })
  expect(await wheelPrevented()).toBe(true)
  await source.press('Escape')
  expect(await wheelPrevented()).toBe(false)
  await expect(dialog).toBeVisible()
})
