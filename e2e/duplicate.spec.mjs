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

test('Bewerbung duplizieren aus Liste und Detailansicht (F7)', async () => {
  const { page, userData } = ctx
  const nav = page.getByRole('navigation', { name: 'Hauptnavigation' })

  await expect(page.getByRole('heading', { name: 'Dashboard', level: 1 })).toBeVisible()

  // Vorlage anlegen
  await page.keyboard.press('Control+n')
  const dialog = page.getByRole('dialog', { name: 'Neue Bewerbung' })
  await dialog.getByLabel('Unternehmen*:').fill('Dupli GmbH')
  await dialog.getByLabel('Rolle:').fill('Tester')
  await dialog.getByLabel('Status*:').selectOption({ label: 'Beworben' })
  await dialog.getByLabel('URL:').fill('https://example.com/job')
  await dialog.getByLabel('Notizen:').fill('Nur im Original')
  await dialog.getByRole('button', { name: 'Bewerbung speichern' }).click()
  await expect(dialog).toBeHidden()

  // 1. Duplizieren aus der Liste: vorbefüllt, Status Geplant, URL und Notizen leer
  await nav.getByRole('button', { name: 'Bewerbungen' }).click()
  await page.getByRole('button', { name: /Dupli GmbH.*duplizieren/ }).click()
  await expect(dialog).toBeVisible()
  await expect(dialog.getByLabel('Unternehmen*:')).toHaveValue('Dupli GmbH')
  await expect(dialog.getByLabel('Rolle:')).toHaveValue('Tester')
  await expect(dialog.getByLabel('Status*:')).toHaveValue('planned')
  await expect(dialog.getByLabel('URL:')).toHaveValue('')
  await expect(dialog.getByLabel('Notizen:')).toHaveValue('')
  await expect(dialog.getByRole('status')).toContainText('gibt es schon eine Bewerbung')
  await dialog.getByLabel('Rolle:').fill('Tester (Kopie 1)')
  await dialog.getByRole('button', { name: 'Bewerbung speichern' }).click()
  await expect(dialog).toBeHidden()
  await expect(page.getByText('Bewerbung erstellt')).toBeVisible()
  await expect(page.getByRole('main').getByText('Tester (Kopie 1)')).toBeVisible()

  // 2. Duplizieren aus der Detailansicht
  await page
    .getByRole('button', { name: /Details zu Dupli GmbH/ })
    .first()
    .click()
  await page.getByRole('button', { name: 'Duplizieren', exact: true }).click()
  await expect(dialog).toBeVisible()
  await expect(dialog.getByLabel('Unternehmen*:')).toHaveValue('Dupli GmbH')
  await dialog.getByRole('button', { name: 'Abbrechen' }).click()
  await expect(dialog).toBeHidden()

  // Abbrechen speichert nichts: genau zwei Bewerbungen mit Rolle „Tester…“ im Testprofil
  const dbFile = path.join(userData, 'apptracker.json')
  await expect.poll(() => fs.existsSync(dbFile) && fs.readFileSync(dbFile, 'utf8').includes('Tester (Kopie 1)')).toBe(true)
  const saved = JSON.parse(fs.readFileSync(dbFile, 'utf8'))
  const apps = (saved.applications || []).filter(a => String(a.role || '').startsWith('Tester'))
  expect(apps).toHaveLength(2)
})
