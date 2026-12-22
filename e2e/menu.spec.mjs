import { test, expect } from '@playwright/test'
import { launchApp } from './app.mjs'

let ctx

test.beforeAll(async () => {
  ctx = await launchApp()
})
test.afterAll(async () => {
  await ctx?.close()
})

// Klickt einen Menüeintrag im Hauptprozess (wie ein Klick im Menü).
function clickMenuItem(app, path) {
  return app.evaluate(({ Menu }, labels) => {
    let items = Menu.getApplicationMenu().items
    let item = null
    for (const label of labels) {
      item = items.find(i => i.label === label)
      if (!item) throw new Error(`Menüeintrag fehlt: ${label}`)
      items = item.submenu ? item.submenu.items : []
    }
    item.click()
  }, path)
}

test('Menü ist deutsch', async () => {
  const labels = await ctx.app.evaluate(({ Menu }) => Menu.getApplicationMenu().items.map(i => i.label))
  expect(labels).toEqual(['Datei', 'Bearbeiten', 'Ansicht', 'Fenster', 'Hilfe'])
  const viewLabels = await ctx.app.evaluate(({ Menu }) =>
    Menu.getApplicationMenu()
      .items.find(i => i.label === 'Ansicht')
      .submenu.items.map(i => i.label),
  )
  expect(viewLabels).toContain('Design')
  expect(viewLabels).toContain('Vergrößern')
})

test('Menüeinträge steuern die Oberfläche: Seiten, Dialog und Design', async () => {
  const { app, page } = ctx
  await expect(page.getByRole('heading', { name: 'Dashboard', level: 1 })).toBeVisible()

  await clickMenuItem(app, ['Datei', 'Datensicherung …'])
  await expect(page.getByRole('button', { name: 'Datensicherung', exact: true })).toHaveAttribute('aria-current', 'page')

  await clickMenuItem(app, ['Datei', 'Einstellungen'])
  await expect(page.getByRole('button', { name: 'Einstellungen', exact: true })).toHaveAttribute('aria-current', 'page')

  await clickMenuItem(app, ['Datei', 'Neue Bewerbung'])
  const dialog = page.getByRole('dialog', { name: 'Neue Bewerbung' })
  await expect(dialog).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(dialog).toBeHidden()

  await clickMenuItem(app, ['Ansicht', 'Design', 'Hell'])
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')
  await clickMenuItem(app, ['Ansicht', 'Design', 'Dunkel'])
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
})
