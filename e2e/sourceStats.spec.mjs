import { test, expect } from '@playwright/test'
import { launchApp } from './app.mjs'

let ctx

test.beforeAll(async () => {
  ctx = await launchApp()
})
test.afterAll(async () => {
  await ctx?.close()
})

test('Dashboard: Auswertung nach Fundstelle, Art und Verlauf (F11)', async () => {
  const { page } = ctx
  const nav = page.getByRole('navigation', { name: 'Hauptnavigation' })
  await expect(page.getByRole('heading', { name: 'Dashboard', level: 1 })).toBeVisible()
  // Das Testprofil enthält Beispieldaten: Zähler vorher merken, eigene Fundstellen sind eindeutig.
  const panel = page.getByRole('region', { name: 'Auswertung nach Fundstelle und Art' })
  const num = async loc => ((await loc.count()) ? Number(await loc.first().innerText()) : 0)
  await panel.getByRole('button', { name: 'Art' }).click()
  const emailBefore = await num(
    panel
      .getByRole('row', { name: /E-Mail/ })
      .getByRole('cell')
      .first(),
  )
  await panel.getByRole('button', { name: 'Fundstelle' }).click()
  const weekBefore = await num(panel.getByRole('list', { name: 'Bewerbungen pro Woche' }).getByRole('listitem').last().locator('.bar-value'))

  const dialog = page.getByRole('dialog', { name: 'Neue Bewerbung' })
  for (const [company, source] of [
    ['Quelle Eins GmbH', 'E2E-Portal'],
    ['Quelle Zwei AG', 'E2E-Portal'],
    ['Quelle Drei KG', 'E2E-Zeitung'],
  ]) {
    await page.keyboard.press('Control+n')
    await dialog.getByLabel('Unternehmen*:').fill(company)
    await dialog.getByLabel('Fundstelle:', { exact: true }).selectOption({ label: 'Sonstiges …' })
    await dialog.getByLabel('Fundstelle (Sonstiges):').fill(source)
    await dialog.getByLabel('Status*:').selectOption({ label: 'Beworben' })
    await dialog.getByLabel('Art der Bewerbung:').selectOption({ label: 'E-Mail' })
    await dialog.getByRole('button', { name: 'Bewerbung speichern' }).click()
    await expect(dialog).toBeHidden()
  }

  await nav.getByRole('button', { name: 'Dashboard' }).click()
  await expect(panel.getByRole('heading', { name: 'Nach Fundstelle' })).toBeVisible()
  await expect(
    panel
      .getByRole('row', { name: /E2E-Portal/ })
      .getByRole('cell')
      .first(),
  ).toHaveText('2')
  await expect(
    panel
      .getByRole('row', { name: /E2E-Zeitung/ })
      .getByRole('cell')
      .first(),
  ).toHaveText('1')

  await panel.getByRole('button', { name: 'Art' }).click()
  await expect(panel.getByRole('heading', { name: 'Nach Art der Bewerbung' })).toBeVisible()
  await expect(
    panel
      .getByRole('row', { name: /E-Mail/ })
      .getByRole('cell')
      .first(),
  ).toHaveText(String(emailBefore + 3))

  // Verlauf: 12 Wochen, in der aktuellen sind die 3 neuen; dann Monate
  const weekly = panel.getByRole('list', { name: 'Bewerbungen pro Woche' })
  await expect(weekly.getByRole('listitem')).toHaveCount(12)
  await expect(weekly.getByRole('listitem').last().locator('.bar-value')).toHaveText(String(weekBefore + 3))
  await panel.getByRole('button', { name: 'Monat' }).click()
  const monthly = panel.getByRole('list', { name: 'Bewerbungen pro Monat' })
  await expect(monthly.getByRole('listitem')).toHaveCount(12)
  expect(await num(monthly.getByRole('listitem').last().locator('.bar-value'))).toBeGreaterThanOrEqual(3)
})
