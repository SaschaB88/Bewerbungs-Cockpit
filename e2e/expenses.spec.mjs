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

test('Kosten erfassen und als PDF speichern (N2)', async () => {
  const { app, page, userData } = ctx
  await page.getByRole('navigation', { name: 'Hauptnavigation' }).getByRole('button', { name: 'Bewerbungskosten' }).click()
  await expect(page.getByRole('heading', { name: 'Bewerbungskosten', level: 1 })).toBeVisible()

  await page.getByRole('button', { name: 'Erste Kosten erfassen' }).click()
  const dialog = page.getByRole('dialog', { name: 'Kosten erfassen' })
  await dialog.getByLabel('Art*:').selectOption('photo')
  await dialog.getByLabel('Betrag in Euro*:').fill('24,90')
  await dialog.getByRole('button', { name: 'Kosten speichern' }).click()
  await expect(page.getByText('Summe: 24,90 €')).toBeVisible()

  const target = path.join(userData, 'kosten.pdf')
  await app.evaluate(({ dialog }, filePath) => {
    dialog.showSaveDialog = async () => ({ canceled: false, filePath })
  }, target)
  await page.getByRole('button', { name: 'Liste als PDF' }).click()
  await expect(page.getByText(/1 Eintrag gespeichert unter/)).toBeVisible()
  expect(fs.readFileSync(target).subarray(0, 5).toString()).toBe('%PDF-')
})
