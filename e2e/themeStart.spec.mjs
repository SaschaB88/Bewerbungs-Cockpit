import { test, expect } from '@playwright/test'
import fs from 'node:fs'
import path from 'node:path'
import { launchApp } from './app.mjs'

// B2-5: Das Design liegt in den Einstellungen der Datenbank. Beim nächsten
// Start stimmen Design, Fensterhintergrund und Menühäkchen sofort.
test('Helles Design überlebt den Neustart, Fenster startet nicht dunkel', async () => {
  const first = await launchApp()
  const { userData } = first
  try {
    await first.page.getByRole('navigation', { name: 'Hauptnavigation' }).getByRole('button', { name: 'Einstellungen', exact: true }).click()
    await first.page.getByLabel('Darstellung:').selectOption('light')
    await expect(first.page.locator('html')).toHaveAttribute('data-theme', 'light')
    const dbFile = path.join(userData, 'apptracker.json')
    await expect.poll(() => JSON.parse(fs.readFileSync(dbFile, 'utf8')).settings?.theme).toBe('light')
    const menuChecked = await first.app.evaluate(({ Menu }) =>
      Menu.getApplicationMenu()
        .items.find(i => i.label === 'Ansicht')
        .submenu.items.find(i => i.label === 'Design')
        .submenu.items.filter(i => i.checked)
        .map(i => i.label),
    )
    expect(menuChecked).toEqual(['Hell'])
    await first.close({ keep: true })

    // localStorage leeren, um zu zeigen, dass die Einstellung in der Datei maßgeblich ist, nicht der Zwischenspeicher.
    fs.rmSync(path.join(userData, 'Local Storage'), { recursive: true, force: true })
    const second = await launchApp({ userData })
    try {
      await expect(second.page.locator('html')).toHaveAttribute('data-theme', 'light')
      const bg = await second.app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].getBackgroundColor())
      expect(bg.toLowerCase()).toBe('#ffffff')
    } finally {
      await second.close({ keep: true })
    }
  } finally {
    fs.rmSync(userData, { recursive: true, force: true })
  }
})
