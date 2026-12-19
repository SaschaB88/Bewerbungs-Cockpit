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

// yyyy-MM-ddTHH:mm in Ortszeit, morgen 10:00
function tomorrowLocal() {
  const d = new Date()
  d.setDate(d.getDate() + 1)
  const pad = n => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T10:00`
}

test('Gesprächsvorbereitung aus „Als Nächstes“ ausfüllen und speichern (F12)', async () => {
  const { page, userData } = ctx
  const nav = page.getByRole('navigation', { name: 'Hauptnavigation' })
  await expect(page.getByRole('heading', { name: 'Dein Dashboard', level: 1 })).toBeVisible()

  await page.keyboard.press('Control+n')
  const dialog = page.getByRole('dialog', { name: 'Neue Bewerbung' })
  await dialog.getByLabel('Unternehmen*:').fill('Prep GmbH')
  await dialog.getByLabel('Rolle:').fill('Tester')
  await dialog.getByRole('button', { name: 'Bewerbung speichern' }).click()
  await expect(dialog).toBeHidden()

  await nav.getByRole('button', { name: 'Aktivitäten' }).click()
  await page.getByRole('button', { name: 'Aktivität erfassen' }).click()
  const form = page.getByRole('dialog', { name: 'Neue Aktivität' })
  await form.getByLabel('Art*:').selectOption({ label: 'Vorstellungsgespräch' })
  await form.getByLabel('Datum:').fill(tomorrowLocal())
  await form.getByRole('button', { name: 'Aktivität speichern' }).click()
  await expect(form).toBeHidden()

  // aus „Als Nächstes“ öffnen
  await nav.getByRole('button', { name: 'Dashboard' }).click()
  const nextUp = page.getByRole('region', { name: 'Als Nächstes' }).or(page.locator('.next-up-panel'))
  await nextUp.getByRole('button', { name: 'Gesprächsvorbereitung für Prep GmbH' }).click()
  const prep = page.getByRole('dialog', { name: 'Gesprächsvorbereitung' })
  await prep.getByLabel('Fragen an die Firma:').fill('Wie groß ist das Team?')
  await prep.getByLabel('Gehaltsvorstellung:').fill('55.000 €')
  await prep.getByLabel('Anfahrt:').fill('S-Bahn')
  await prep.getByRole('button', { name: 'Standardpunkte einfügen' }).click()
  await prep.getByLabel('Punkt 1 erledigt').check()
  await prep.getByRole('button', { name: 'Vorbereitung speichern' }).click()
  await expect(prep).toBeHidden()
  await expect(page.getByText('Gesprächsvorbereitung gespeichert')).toBeVisible()

  // Stand an der Schaltfläche und in der Datei
  await expect(nextUp.getByRole('button', { name: 'Gesprächsvorbereitung für Prep GmbH' })).toContainText('(1/5)')
  await expect.poll(() => JSON.stringify(readDb(userData).activities)).toContain('55.000')
  // (das Testprofil enthält Beispieldaten; die Aktivität mit prep ist die neue)
  const saved = readDb(userData).activities.find(a => a.prep).prep
  expect(saved.questions).toBe('Wie groß ist das Team?')
  expect(saved.checklist).toHaveLength(5)
  expect(saved.checklist[0].done).toBe(true)

  // erneut öffnen: Werte sind da
  await nextUp.getByRole('button', { name: 'Gesprächsvorbereitung für Prep GmbH' }).click()
  await expect(prep.getByLabel('Anfahrt:')).toHaveValue('S-Bahn')
  await expect(prep.getByLabel('Punkt 1 erledigt')).toBeChecked()
  await prep.getByRole('button', { name: 'Abbrechen' }).click()
  await expect(prep).toBeHidden()
})
