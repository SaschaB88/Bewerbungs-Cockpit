import { test, expect } from '@playwright/test'
import { launchApp } from './app.mjs'

let ctx

test.beforeAll(async () => {
  ctx = await launchApp()
})
test.afterAll(async () => {
  await ctx?.close()
})

test('Rechtsklick in einem Textfeld öffnet das deutsche Menü', async () => {
  const { app, page } = ctx
  // Das native Menü würde den Lauf blockieren: nur die Einträge festhalten.
  await app.evaluate(({ Menu }) => {
    Menu.prototype.popup = function () {
      globalThis.__contextMenu = this.items.filter(i => i.type !== 'separator').map(i => i.label)
    }
  })

  await expect(page.getByRole('heading', { name: 'Dashboard', level: 1 })).toBeVisible()
  await page.keyboard.press('Control+f')
  const search = page.locator('#app-filter-query')
  await search.fill('Test')
  await search.click({ button: 'right' })

  await expect.poll(() => app.evaluate(() => globalThis.__contextMenu)).toEqual(expect.arrayContaining(['Ausschneiden', 'Kopieren', 'Einfügen']))
})
