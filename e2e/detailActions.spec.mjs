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
const isArchived = userData => readDb(userData).applications.find(a => a.company === 'Detail GmbH').archived

test('Detailansicht: Bearbeiten, Archivieren und Löschen (B2-1)', async () => {
  const { page, userData } = ctx
  const nav = page.getByRole('navigation', { name: 'Hauptnavigation' })
  await expect(page.getByRole('heading', { name: 'Dashboard', level: 1 })).toBeVisible()

  await page.keyboard.press('Control+n')
  const dialog = page.getByRole('dialog', { name: 'Neue Bewerbung' })
  await dialog.getByLabel('Unternehmen*:').fill('Detail GmbH')
  await dialog.getByLabel('Rolle:').fill('Tester')
  await dialog.getByRole('button', { name: 'Bewerbung speichern' }).click()
  await expect(dialog).toBeHidden()

  await nav.getByRole('button', { name: 'Bewerbungen' }).click()
  await page.getByRole('button', { name: /Details zu Detail GmbH/ }).click()
  const drawer = page.getByRole('dialog', { name: 'Detail GmbH' })

  // 1. Bearbeiten: Esc schließt nur den Dialog, Speichern ändert die Daten
  const edit = page.getByRole('dialog', { name: 'Bewerbung bearbeiten' })
  await drawer.getByRole('button', { name: 'Bearbeiten', exact: true }).click()
  await expect(edit).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(edit).toBeHidden()
  await expect(drawer).toBeVisible()
  await drawer.getByRole('button', { name: 'Bearbeiten', exact: true }).click()
  await edit.getByLabel('Rolle:').fill('Testleitung')
  await edit.getByRole('button', { name: 'Änderungen speichern' }).click()
  await expect(edit).toBeHidden()
  await expect(drawer.getByText('Testleitung').first()).toBeVisible()

  // 2. Archivieren und wieder zurück
  await drawer.getByRole('button', { name: 'Archivieren', exact: true }).click()
  await expect(page.getByText('1 Bewerbung archiviert')).toBeVisible()
  await expect.poll(() => isArchived(userData)).toBe(true)
  await drawer.getByRole('button', { name: 'Dearchivieren', exact: true }).click()
  await expect.poll(() => isArchived(userData)).toBe(false)

  // Nicht gespeicherte Eingaben: Esc, Duplizieren, Schließen und Strg+F fragen nach
  await drawer.getByRole('button', { name: 'Kontakt hinzufügen' }).click()
  await drawer.getByLabel(/^Name/).fill('Erika')
  const warning = page.getByRole('alertdialog', { name: 'Eingaben verwerfen?' })
  for (const trigger of [
    () => page.keyboard.press('Escape'),
    () => drawer.getByRole('button', { name: 'Duplizieren', exact: true }).click(),
    () => drawer.getByRole('button', { name: 'Detailansicht schließen' }).click(),
    () => page.keyboard.press('Control+f'),
  ]) {
    await trigger()
    await expect(warning).toBeVisible()
    await warning.getByRole('button', { name: 'Weiter bearbeiten' }).click()
    await expect(warning).toBeHidden()
    await expect(drawer.getByLabel(/^Name/)).toHaveValue('Erika')
  }
  await page.keyboard.press('Escape')
  await warning.getByRole('button', { name: 'Verwerfen' }).click()
  await expect(drawer.getByLabel(/^Name/)).toHaveCount(0)
  await expect(drawer).toBeVisible()

  // 3. Löschen: Panel schließt, "Rückgängig" holt die Bewerbung zurück
  await drawer.getByRole('button', { name: 'Löschen', exact: true }).click()
  const confirm = page.getByRole('alertdialog', { name: 'Bewerbung löschen?' })
  await confirm.getByRole('button', { name: 'Löschen', exact: true }).click()
  await expect(drawer).toBeHidden()
  await expect.poll(() => readDb(userData).trash.length).toBe(1)
  await page.locator('.toast', { hasText: 'gelöscht' }).getByRole('button', { name: 'Rückgängig' }).click()
  await expect(page.getByRole('main').getByRole('row', { name: /Detail GmbH/ })).toBeVisible()
  await expect.poll(() => readDb(userData).trash.length).toBe(0)
})
