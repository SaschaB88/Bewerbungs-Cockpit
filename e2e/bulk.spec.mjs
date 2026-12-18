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

test('Sammelaktionen: Status setzen, Tag hinzufügen, Archivieren (F9)', async () => {
  const { page, userData } = ctx
  const nav = page.getByRole('navigation', { name: 'Hauptnavigation' })
  await expect(page.getByRole('heading', { name: 'Dein Dashboard', level: 1 })).toBeVisible()

  const dialog = page.getByRole('dialog', { name: 'Neue Bewerbung' })
  for (const company of ['Sammel Eins', 'Sammel Zwei', 'Sammel Drei']) {
    await page.keyboard.press('Control+n')
    await dialog.getByLabel('Unternehmen*:').fill(company)
    await dialog.getByLabel('Status*:').selectOption({ label: 'Beworben' })
    await dialog.getByRole('button', { name: 'Bewerbung speichern' }).click()
    await expect(dialog).toBeHidden()
  }
  await nav.getByRole('button', { name: 'Deine Bewerbungen' }).click()
  const main = page.getByRole('main')
  await expect(main.getByText('Sammel Drei')).toBeVisible()
  const bar = main.getByRole('region', { name: 'Sammelaktionen' })
  await expect(bar).toBeHidden()

  // 1. Zwei Bewerbungen wählen, Status "Keine Rückmeldung" setzen
  await main.getByRole('checkbox', { name: /Sammel Eins.*auswählen/ }).check()
  await main.getByRole('checkbox', { name: /Sammel Zwei.*auswählen/ }).check()
  await expect(bar).toContainText('2 Bewerbungen ausgewählt')
  await bar.getByLabel('Neuer Status für die Auswahl').selectOption({ label: 'Keine Rückmeldung' })
  await bar.getByRole('button', { name: 'Status setzen' }).click()
  await expect(page.getByText(/Status von 2 Bewerbungen auf „Keine Rückmeldung“ gesetzt/)).toBeVisible()
  await expect(bar).toBeHidden()
  await expect(main.getByRole('row', { name: /Sammel Eins/ }).getByRole('combobox')).toHaveValue('no_response')
  await expect(main.getByRole('row', { name: /Sammel Drei/ }).getByRole('combobox')).toHaveValue('applied')

  // 2. Alle auswählen und Tag hinzufügen
  await main.getByLabel('Suche').fill('Sammel')
  await expect(main.getByText('3 von')).toBeVisible()
  await main.getByRole('checkbox', { name: 'Alle sichtbaren Bewerbungen auswählen' }).check()
  await expect(bar).toContainText('3 Bewerbungen ausgewählt')
  await bar.getByLabel('Tag für die Auswahl').fill('Sammeltag')
  await bar.getByRole('button', { name: 'Tag hinzufügen' }).click()
  await expect(page.getByText(/Tag „Sammeltag“ zu 3 Bewerbungen hinzugefügt/)).toBeVisible()
  await expect(main.getByRole('row', { name: /Sammel Zwei/ }).getByRole('button', { name: 'Sammeltag' })).toBeVisible()

  // 3. Archivieren, dann Rückgängig im Toast
  await main.getByRole('checkbox', { name: /Sammel Zwei.*auswählen/ }).check()
  await main.getByRole('checkbox', { name: /Sammel Drei.*auswählen/ }).check()
  await bar.getByRole('button', { name: 'Archivieren' }).click()
  await expect(page.getByText('2 Bewerbungen archiviert')).toBeVisible()
  await expect(main.getByText('Sammel Zwei')).toBeHidden()
  await expect(main.getByText('Sammel Drei')).toBeHidden()
  await expect(main.getByText('Sammel Eins')).toBeVisible()
  await page.getByRole('button', { name: 'Rückgängig' }).click()
  await expect(main.getByText('Sammel Zwei')).toBeVisible()
  await expect(main.getByText('Sammel Drei')).toBeVisible()

  // 4. Gespeicherter Stand: Historie, Tags, Archiv-Flag
  await expect.poll(() => readDb(userData).applications.filter(a => a.archived === true).length).toBe(0)
  const saved = readDb(userData)
  const byName = Object.fromEntries(saved.applications.map(a => [a.company, a]))
  for (const name of ['Sammel Eins', 'Sammel Zwei']) {
    expect(byName[name].status).toBe('no_response')
    expect(byName[name].status_history.map(h => h.to)).toEqual(expect.arrayContaining(['applied', 'no_response']))
  }
  expect(byName['Sammel Drei'].status).toBe('applied')
  expect(byName['Sammel Drei'].status_history).toHaveLength(1)
  const tag = saved.tags.find(t => t.name === 'Sammeltag')
  expect(saved.applicationTags.filter(l => l.tag_id === tag.id)).toHaveLength(3)
})
