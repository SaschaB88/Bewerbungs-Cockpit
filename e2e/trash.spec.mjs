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

// Löschen geht über die Detailansicht, in der Listenzeile gibt es keinen Knopf (B2-2).
async function deleteViaDetail(page, company) {
  await page
    .getByRole('main')
    .getByRole('row', { name: new RegExp(company) })
    .getByRole('button', { name: /^Details zu / })
    .click()
  await page.locator('.drawer').getByRole('button', { name: 'Löschen', exact: true }).click()
}

test('Papierkorb: Rückgängig im Toast, Wiederherstellen und endgültig Löschen (F8)', async () => {
  const { page, userData } = ctx
  const nav = page.getByRole('navigation', { name: 'Hauptnavigation' })
  await expect(page.getByRole('heading', { name: 'Dashboard', level: 1 })).toBeVisible()

  // Zwei Bewerbungen anlegen
  const dialog = page.getByRole('dialog', { name: 'Neue Bewerbung' })
  for (const [company, role] of [
    ['Papier GmbH', 'Tester'],
    ['Korb AG', 'Entwicklerin'],
  ]) {
    await page.keyboard.press('Control+n')
    await dialog.getByLabel('Unternehmen*:').fill(company)
    await dialog.getByLabel('Rolle:').fill(role)
    await dialog.getByRole('button', { name: 'Bewerbung speichern' }).click()
    await expect(dialog).toBeHidden()
  }
  await nav.getByRole('button', { name: 'Bewerbungen' }).click()
  const main = page.getByRole('main')
  const badge = nav.getByRole('button', { name: 'Papierkorb' }).locator('.nav-count')
  await expect(main.getByRole('row', { name: /Papier GmbH/ })).toBeVisible()

  // 1. Löschen und sofort "Rückgängig" im Toast
  await deleteViaDetail(page, 'Papier GmbH')
  const confirm = page.getByRole('alertdialog', { name: 'Bewerbung löschen?' })
  await expect(confirm).toContainText('Papierkorb')
  await confirm.getByRole('button', { name: 'Löschen', exact: true }).click()
  await expect(confirm).toBeHidden()
  await expect(main.getByRole('row', { name: /Papier GmbH/ })).toHaveCount(0)
  await expect(page.getByText('Bewerbung „Papier GmbH“ gelöscht')).toBeVisible()
  await page.getByRole('button', { name: 'Rückgängig' }).click()
  await expect(page.getByText('Bewerbung „Papier GmbH“ wiederhergestellt')).toBeVisible()
  await expect(main.getByRole('row', { name: /Papier GmbH/ })).toBeVisible()
  expect(readDb(userData).trash).toHaveLength(0)
  await expect(badge).toHaveCount(0)

  // 2. Löschen ohne Rückgängig, danach aus dem Papierkorb wiederherstellen
  await deleteViaDetail(page, 'Papier GmbH')
  await confirm.getByRole('button', { name: 'Löschen', exact: true }).click()
  await expect(confirm).toBeHidden()
  await expect(main.getByRole('row', { name: /Papier GmbH/ })).toHaveCount(0)
  await expect.poll(() => readDb(userData).trash.length).toBe(1)
  await expect(badge).toHaveText('1')
  await page.getByRole('button', { name: 'Meldung schließen' }).first().click()

  await nav.getByRole('button', { name: 'Papierkorb' }).click()
  const trash = page.getByRole('region', { name: 'Papierkorb' })
  await expect(trash.getByText('Papier GmbH (Tester)')).toBeVisible()
  await expect(trash.getByText('noch 30 Tage')).toBeVisible()
  await trash.getByRole('button', { name: 'Papier GmbH (Tester) wiederherstellen' }).click()
  await expect(trash.getByText('Der Papierkorb ist leer.')).toBeVisible()
  await expect(badge).toHaveCount(0)
  await nav.getByRole('button', { name: 'Bewerbungen' }).click()
  await expect(main.getByRole('row', { name: /Papier GmbH/ })).toBeVisible()
  expect(readDb(userData).trash).toHaveLength(0)

  // 3. Endgültig löschen (mit Rückfrage)
  await deleteViaDetail(page, 'Korb AG')
  await confirm.getByRole('button', { name: 'Löschen', exact: true }).click()
  await expect(confirm).toBeHidden()
  await expect(main.getByRole('row', { name: /Korb AG/ })).toHaveCount(0)
  await nav.getByRole('button', { name: 'Papierkorb' }).click()
  await expect(badge).toHaveText('1')
  await trash.getByRole('button', { name: 'Korb AG (Entwicklerin) endgültig löschen' }).click()
  await expect(trash.getByText(/lässt sich nicht rückgängig machen/)).toBeVisible()
  await trash.getByRole('button', { name: 'Bewerbung Korb AG endgültig löschen' }).click()
  await expect(trash.getByText('Der Papierkorb ist leer.')).toBeVisible()
  await expect(badge).toHaveCount(0)
  expect(readDb(userData).trash).toHaveLength(0)
  await nav.getByRole('button', { name: 'Bewerbungen' }).click()
  await expect(main.getByRole('row', { name: /Korb AG/ })).toHaveCount(0)
  await expect(main.getByRole('row', { name: /Papier GmbH/ })).toBeVisible()
})
