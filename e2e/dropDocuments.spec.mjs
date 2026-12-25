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

const documents = userData => JSON.parse(fs.readFileSync(path.join(userData, 'apptracker.json'), 'utf8')).documents

// Löst dragover oder drop mit den Dateien eines Hilfsfelds aus: Nur echte
// Dateien (setInputFiles) haben einen Pfad, den der Preload lesen kann.
const drag = (drawer, type) =>
  drawer.evaluate((el, eventType) => {
    const dataTransfer = new DataTransfer()
    for (const file of document.getElementById('e2e-files').files) dataTransfer.items.add(file)
    // Im Browser erzeugt, also ohne Pfad (wie ein Bild aus einer Webseite).
    dataTransfer.items.add(new File(['x'], 'ohne-pfad.png'))
    el.dispatchEvent(new DragEvent(eventType, { bubbles: true, cancelable: true, dataTransfer }))
  }, type)

test('Dateien in die Detailansicht ziehen (N3)', async () => {
  const { page, userData } = ctx
  const nav = page.getByRole('navigation', { name: 'Hauptnavigation' })
  await expect(page.getByRole('heading', { name: 'Dashboard', level: 1 })).toBeVisible()

  await page.keyboard.press('Control+n')
  const dialog = page.getByRole('dialog', { name: 'Neue Bewerbung' })
  await dialog.getByLabel('Unternehmen*:').fill('Drop GmbH')
  await dialog.getByLabel('Rolle:').fill('Tester')
  await dialog.getByRole('button', { name: 'Bewerbung speichern' }).click()
  await expect(dialog).toBeHidden()
  await nav.getByRole('button', { name: 'Bewerbungen' }).click()
  await page.getByRole('button', { name: /Details zu Drop GmbH/ }).click()
  const drawer = page.getByRole('dialog', { name: 'Drop GmbH' })
  await drawer.getByLabel('Art:').selectOption('cv')

  const source = path.join(userData, 'Mein Lebenslauf.pdf')
  fs.writeFileSync(source, 'PDF-INHALT')
  await page.evaluate(() => {
    const input = document.createElement('input')
    Object.assign(input, { type: 'file', id: 'e2e-files', multiple: true })
    document.body.append(input)
  })
  await page.locator('#e2e-files').setInputFiles([source])

  const hint = drawer.getByText('Loslassen, um Dateien anzuhängen')
  await drag(drawer, 'dragover')
  await expect(hint).toBeVisible()
  await drag(drawer, 'drop')
  await expect(hint).toBeHidden()

  await expect(drawer.getByText('Mein Lebenslauf.pdf', { exact: true })).toBeVisible()
  await expect(drawer.getByText(/^ohne-pfad\.png: Die Datei liegt nicht auf diesem Computer/)).toBeVisible()
  const [doc, ...rest] = documents(userData)
  expect(rest).toEqual([])
  expect(doc).toMatchObject({ kind: 'cv', original_name: 'Mein Lebenslauf.pdf' })
  expect(fs.readFileSync(path.join(userData, 'documents', String(doc.application_id), doc.stored_name), 'utf8')).toBe('PDF-INHALT')
})
