import { test, expect, _electron as electron } from '@playwright/test'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { launchApp } from './app.mjs'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

// Startet die App erneut mit dem Profil des ersten Tests (nur nach Beenden der ersten Instanz).
function relaunch(userData, extraArgs = []) {
  return electron.launch({
    args: [root, ...extraArgs],
    cwd: root,
    env: { ...process.env, BEWERBUNGS_COCKPIT_USER_DATA: userData, ELECTRON_ENABLE_LOGGING: '0' },
  })
}

// F10: Autostart- und Tray-Schalter auf der Einstellungsseite, gerätebezogen
// in <userData>/device-settings.json (nicht in apptracker.json).
let ctx

test.beforeAll(async () => {
  ctx = await launchApp()
})
test.afterAll(async () => {
  await ctx?.app.close().catch(() => {})
  if (ctx) fs.rmSync(ctx.userData, { recursive: true, force: true })
})

// Nur die Schalter: die Fenstergeometrie (window) ändert sich je nach Bildschirm.
const readDevice = userData => {
  const file = path.join(userData, 'device-settings.json')
  if (!fs.existsSync(file)) return null
  const { window: _window, ...switches } = JSON.parse(fs.readFileSync(file, 'utf8'))
  return switches
}

test('Schalter: Standard aus, speichern gerätebezogen, Fenster-Schließen verhält sich danach', async () => {
  const { page, app, userData } = ctx
  await page.getByRole('navigation', { name: 'Hauptnavigation' }).getByRole('button', { name: 'Einstellungen' }).click()
  const autostart = page.getByLabel(/Mit Windows starten/)
  const toTray = page.getByLabel(/Schließen minimiert in den Tray/)
  await expect(autostart).not.toBeChecked()
  await expect(toTray).not.toBeChecked()

  // Tray-Schalter einschalten (Autostart bleibt im Test aus: er würde den
  // echten Autostart des Rechners berühren; im Entwicklungslauf passiert dort nichts).
  await toTray.click()
  await expect(page.getByText('Schließen minimiert jetzt in den Tray')).toBeVisible()
  expect(readDevice(userData)).toEqual({ autostart: false, closeToTray: true, setupDone: true, autoUpdate: true })
  // Nicht in der Datenbank
  expect(fs.readFileSync(path.join(userData, 'apptracker.json'), 'utf8')).not.toContain('closeToTray')

  // Autostart-Schalter wird gespeichert
  await expect(autostart).toBeEnabled()
  await autostart.click()
  await expect(page.getByText('Autostart eingeschaltet')).toBeVisible()
  expect(readDevice(userData)).toEqual({ autostart: true, closeToTray: true, setupDone: true, autoUpdate: true })
  await expect(autostart).toBeEnabled()
  await autostart.click()
  await expect(page.getByText('Autostart ausgeschaltet')).toBeVisible()
  expect(readDevice(userData)).toEqual({ autostart: false, closeToTray: true, setupDone: true, autoUpdate: true })

  // Schließen versteckt nur: App läuft, Fenster ist unsichtbar, aber vorhanden.
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].close())
  await expect
    .poll(() =>
      app.evaluate(({ BrowserWindow }) => {
        const w = BrowserWindow.getAllWindows()
        return { count: w.length, visible: w[0]?.isVisible() }
      }),
    )
    .toEqual({ count: 1, visible: false })

  // Ein zweiter Start (Single-Instance) holt es wieder hervor; der Tray-Klick
  // nutzt dieselbe Funktion. Hier direkt über das Ereignis prüfen.
  await app.evaluate(({ app: a }) => a.emit('second-instance'))
  await expect.poll(() => app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].isVisible())).toBe(true)

  // Schalter aus: Schließen beendet wieder wie bisher (Prüfung am Schluss).
  await expect(page.getByLabel(/Schließen minimiert in den Tray/)).toBeChecked()
  await expect(toTray).toBeEnabled()
  await toTray.click()
  await expect(page.getByText('Schließen beendet jetzt die App')).toBeVisible()
  expect(readDevice(userData)).toEqual({ autostart: false, closeToTray: false, setupDone: true, autoUpdate: true })
})

test('Einstellungen bleiben nach Neustart erhalten', async () => {
  const { app, userData } = ctx
  fs.writeFileSync(path.join(userData, 'device-settings.json'), JSON.stringify({ autostart: false, closeToTray: true, setupDone: true }), 'utf8')
  await app.close().catch(() => {})
  const app2 = await relaunch(userData)
  const page = await app2.firstWindow()
  await page.waitForLoadState('domcontentloaded')
  await page.getByRole('navigation', { name: 'Hauptnavigation' }).getByRole('button', { name: 'Einstellungen' }).click()
  await expect(page.getByLabel(/Schließen minimiert in den Tray/)).toBeChecked()
  await expect(page.getByLabel(/Mit Windows starten/)).not.toBeChecked()
  await app2.close()
})

test('Start mit --hidden und Autostart an: Fenster bleibt versteckt, Tray-Weg zurück', async () => {
  const { userData } = ctx
  fs.writeFileSync(path.join(userData, 'device-settings.json'), JSON.stringify({ autostart: true, closeToTray: false, setupDone: true }), 'utf8')
  const app3 = await relaunch(userData, ['--hidden'])
  try {
    await app3.firstWindow()
    expect(await app3.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].isVisible())).toBe(false)
    await app3.evaluate(({ app: a }) => a.emit('second-instance'))
    await expect.poll(() => app3.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].isVisible())).toBe(true)
  } finally {
    await app3.close().catch(() => {})
  }
})

// F14: Im Entwicklungslauf wird nie nach Updates gesucht; der Abschnitt erklärt das.
test('Updates: Entwicklungslauf sucht nicht und lässt den Schalter gesperrt', async () => {
  const own = await launchApp()
  try {
    const { page } = own
    await page.getByRole('navigation', { name: 'Hauptnavigation' }).getByRole('button', { name: 'Einstellungen' }).click()
    await expect(page.getByText(/Im Entwicklungslauf wird nicht nach Updates gesucht/)).toBeVisible()
    await expect(page.getByLabel(/Beim Start nach Updates suchen/)).toBeDisabled()
  } finally {
    await own.app.close().catch(() => {})
    fs.rmSync(own.userData, { recursive: true, force: true })
  }
})
