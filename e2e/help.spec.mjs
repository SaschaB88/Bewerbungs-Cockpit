import { test, expect } from '@playwright/test'
import { launchApp } from './app.mjs'

let ctx

test.beforeAll(async () => {
  ctx = await launchApp()
})
test.afterAll(async () => {
  await ctx?.close()
})

test('Hilfe: Kurzanleitung springt zur Seite, "Fehler melden" öffnet GitHub im Browser (N10)', async () => {
  const { app, page } = ctx
  // Den Browser nicht wirklich öffnen, nur die Adressen festhalten.
  await app.evaluate(({ shell }) => {
    globalThis.openedUrls = []
    shell.openExternal = async url => {
      globalThis.openedUrls.push(url)
    }
  })
  const nav = page.getByRole('navigation', { name: 'Hauptnavigation' })
  await nav.getByRole('button', { name: 'Hilfe' }).click()
  await expect(page.getByRole('heading', { name: 'Hilfe', level: 1 })).toBeVisible()

  const version = await app.evaluate(({ app }) => app.getVersion())
  const link = page.getByRole('link', { name: 'Fehler melden' })
  await expect(link).toHaveAttribute('href', new RegExp(`version=${version.replaceAll('.', '\\.')}$`))
  await link.click()
  await expect
    .poll(() => app.evaluate(() => globalThis.openedUrls))
    .toEqual([`https://github.com/SaschaB88/Bewerbungs-Cockpit/issues/new?template=fehler.yml&version=${version}`])

  await page.getByRole('button', { name: 'Zum Nachweis' }).click()
  await expect(nav.getByRole('button', { name: 'Nachweis' })).toHaveAttribute('aria-current', 'page')
})
