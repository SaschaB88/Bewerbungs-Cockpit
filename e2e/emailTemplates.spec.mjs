import { test, expect } from '@playwright/test'
import { launchApp } from './app.mjs'

let ctx

test.beforeAll(async () => {
  ctx = await launchApp()
})
test.afterAll(async () => {
  await ctx?.close()
})

test('E-Mail-Vorlage auswählen und in die Zwischenablage kopieren (N5)', async () => {
  const { app, page } = ctx
  const clipboard = () => app.evaluate(({ clipboard }) => clipboard.readText())
  await page.getByRole('navigation', { name: 'Hauptnavigation' }).getByRole('button', { name: 'E-Mail-Vorlagen' }).click()
  await expect(page.getByRole('heading', { name: 'E-Mail-Vorlagen', level: 1 })).toBeVisible()

  await page.getByRole('button', { name: 'Für das Gespräch danken' }).click()
  await page.getByRole('button', { name: 'Betreff kopieren' }).click()
  await expect(page.getByText('Betreff kopiert')).toBeVisible()
  expect(await clipboard()).toBe('Vielen Dank für das Gespräch am [Datum]')

  await page.getByRole('button', { name: 'Text kopieren' }).click()
  await expect(page.getByText('Text kopiert')).toBeVisible()
  expect(await clipboard()).toContain('vielen Dank für das freundliche und informative Gespräch')
})
