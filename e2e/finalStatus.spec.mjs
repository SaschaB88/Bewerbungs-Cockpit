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

// Entwicklungsläufe legen selbst eine Beispielbewerbung an, daher nach Firma suchen.
function stored(userData) {
  const db = JSON.parse(fs.readFileSync(path.join(userData, 'apptracker.json'), 'utf8'))
  const { status, archived } = db.applications.find(a => a.company === 'Endstand GmbH')
  return { status, archived }
}

test('Statuswechsel auf einen Endstand archiviert auf Wunsch mit (B2-10)', async () => {
  const { page, userData } = ctx
  const nav = page.getByRole('navigation', { name: 'Hauptnavigation' })
  await expect(page.getByRole('heading', { name: 'Dashboard', level: 1 })).toBeVisible()

  await page.keyboard.press('Control+n')
  const dialog = page.getByRole('dialog', { name: 'Neue Bewerbung' })
  await dialog.getByLabel('Unternehmen*:').fill('Endstand GmbH')
  await dialog.getByRole('button', { name: 'Bewerbung speichern' }).click()
  await expect(dialog).toBeHidden()

  await nav.getByRole('button', { name: 'Bewerbungen' }).click()
  const row = page.getByRole('main').getByRole('row', { name: /Endstand GmbH/ })
  await row.getByLabel('Status für Endstand GmbH ändern').selectOption('rejected')
  await row.getByRole('checkbox', { name: 'Archivieren', exact: true }).check()
  await row.getByRole('button', { name: 'Übernehmen' }).click()

  await expect(row).toHaveCount(0)
  await expect.poll(() => stored(userData)).toEqual({ status: 'rejected', archived: true })
  await page.locator('.toast', { hasText: 'archiviert' }).getByRole('button', { name: 'Dearchivieren' }).click()
  await expect(row).toBeVisible()
  await expect.poll(() => stored(userData)).toEqual({ status: 'rejected', archived: false })
})
