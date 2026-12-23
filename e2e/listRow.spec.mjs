import { test, expect } from '@playwright/test'
import fs from 'node:fs'
import path from 'node:path'
import { launchApp } from './app.mjs'

let ctx

test.beforeAll(async () => {
  ctx = await launchApp()
})
test.afterAll(async () => {
  await ctx?.close()
})

function readDb(userData) {
  return JSON.parse(fs.readFileSync(path.join(userData, 'apptracker.json'), 'utf8'))
}

// Entwicklungsläufe legen selbst eine Beispielbewerbung an, daher nach Firma suchen.
const isArchived = userData => readDb(userData).applications.find(a => a.company === 'Zeilen GmbH').archived

test('Tabellenzeile: Link-Symbol, neue Spalten und Archivieren statt Löschen (B2-2)', async () => {
  const { page, userData } = ctx
  const nav = page.getByRole('navigation', { name: 'Hauptnavigation' })
  await expect(page.getByRole('heading', { name: 'Dashboard', level: 1 })).toBeVisible()

  await page.keyboard.press('Control+n')
  const dialog = page.getByRole('dialog', { name: 'Neue Bewerbung' })
  await dialog.getByLabel('Unternehmen*:').fill('Zeilen GmbH')
  await dialog.getByLabel('URL:').fill('https://example.com/job')
  await dialog.getByRole('button', { name: 'Bewerbung speichern' }).click()
  await expect(dialog).toBeHidden()

  await nav.getByRole('button', { name: 'Bewerbungen' }).click()
  const main = page.getByRole('main')
  await expect(main.getByRole('button', { name: /Nächster Schritt/ })).toBeVisible()
  await expect(main.getByRole('button', { name: /Fundstelle/ })).toBeVisible()
  const row = main.getByRole('row', { name: /Zeilen GmbH/ })
  await expect(row.getByRole('link', { name: /Anzeige zu Zeilen GmbH/ })).toBeVisible()
  await expect(row.getByRole('button', { name: 'Löschen', exact: true })).toHaveCount(0)

  await row.getByRole('button', { name: /archivieren$/ }).click()
  await expect(row).toHaveCount(0)
  await expect.poll(() => isArchived(userData)).toBe(true)
  await page.locator('.toast', { hasText: 'archiviert' }).getByRole('button', { name: 'Rückgängig' }).click()
  await expect(row).toBeVisible()
  await expect.poll(() => isArchived(userData)).toBe(false)
})
