import { test, expect, _electron as electron } from '@playwright/test'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { launchApp } from './app.mjs'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

// F10: Willkommens-Dialog beim ersten Start. Jede App wird im Test sicher
// beendet; Autostart wird nie angefasst (nur der Tray-Schalter).

// Zweiter Start mit demselben Profil (erst nach Beenden der ersten Instanz).
function relaunch(userData, extraArgs = []) {
  return electron.launch({
    args: [root, ...extraArgs], cwd: root,
    env: { ...process.env, BEWERBUNGS_COCKPIT_USER_DATA: userData, ELECTRON_ENABLE_LOGGING: '0' },
  })
}

const readDevice = (userData) => JSON.parse(fs.readFileSync(path.join(userData, 'device-settings.json'), 'utf8'))
const welcome = (page) => page.getByRole('dialog', { name: 'Willkommen: Start und Schließen' })
const hint = (page) => page.getByRole('dialog', { name: 'Hinweis: Einstellungen' })

const profiles = []
test.afterAll(() => { for (const dir of profiles) fs.rmSync(dir, { recursive: true, force: true }) })

// Erststart-Profil: ohne device-settings.json, wie bei einer frischen Installation.
async function firstStart() {
  const ctx = await launchApp({ firstRun: true })
  profiles.push(ctx.userData)
  return ctx
}

test('Speichern: Dialog erscheint, Schalter gelten, kein Hinweis, beim zweiten Start nicht mehr', async () => {
  const ctx = await firstStart()
  const { page, app, userData } = ctx
  try {
    const dialog = welcome(page)
    await expect(dialog).toBeVisible()
    await expect(dialog.getByLabel(/Mit Windows starten/)).not.toBeChecked()
    await expect(dialog.getByLabel(/Schließen minimiert in den Tray/)).not.toBeChecked()

    await dialog.getByLabel(/Schließen minimiert in den Tray/).click()
    await expect(page.getByText('Schließen minimiert jetzt in den Tray')).toBeVisible()
    await dialog.getByRole('button', { name: 'Speichern' }).click()
    await expect(dialog).toBeHidden()
    await expect(hint(page)).toBeHidden()
    expect(readDevice(userData)).toEqual({ autostart: false, closeToTray: true, setupDone: true, autoUpdate: true })
  } finally {
    await app.close().catch(() => {})
  }

  const app2 = await relaunch(userData)
  try {
    const page2 = await app2.firstWindow()
    await page2.waitForLoadState('domcontentloaded')
    await expect(page2.getByRole('navigation', { name: 'Hauptnavigation' })).toBeVisible()
    await page2.waitForTimeout(500)
    await expect(welcome(page2)).toHaveCount(0)
  } finally {
    await app2.close().catch(() => {})
  }
})

test('Später entscheiden: Hinweis mit Fundort, Sprung in die Einstellungen, danach nie wieder', async () => {
  const ctx = await firstStart()
  const { page, app, userData } = ctx
  try {
    await welcome(page).getByRole('button', { name: 'Später entscheiden' }).click()
    await expect(welcome(page)).toBeHidden()
    const note = hint(page)
    await expect(note).toBeVisible()
    await expect(note).toContainText('Einstellungen → Start und Schließen')
    expect(readDevice(userData)).toEqual({ autostart: false, closeToTray: false, setupDone: true, autoUpdate: true })

    await note.getByRole('button', { name: 'Einstellungen öffnen' }).click()
    await expect(note).toBeHidden()
    await expect(page.getByRole('heading', { name: 'Start und Schließen' })).toBeVisible()
  } finally {
    await app.close().catch(() => {})
  }

  const app2 = await relaunch(userData)
  try {
    const page2 = await app2.firstWindow()
    await page2.waitForLoadState('domcontentloaded')
    await expect(page2.getByRole('navigation', { name: 'Hauptnavigation' })).toBeVisible()
    await page2.waitForTimeout(500)
    await expect(welcome(page2)).toHaveCount(0)
    await expect(hint(page2)).toHaveCount(0)
  } finally {
    await app2.close().catch(() => {})
  }
})

test('Esc zählt wie "Später entscheiden", "Verstanden" schließt den Hinweis', async () => {
  const ctx = await firstStart()
  const { page, app, userData } = ctx
  try {
    await expect(welcome(page)).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(hint(page)).toBeVisible()
    await hint(page).getByRole('button', { name: 'Verstanden' }).click()
    await expect(hint(page)).toBeHidden()
    expect(readDevice(userData).setupDone).toBe(true)
  } finally {
    await app.close().catch(() => {})
  }
})

test('Start im Hintergrund (--hidden): Dialog erst, wenn das Fenster sichtbar wird', async () => {
  const userData = fs.mkdtempSync(path.join(fs.realpathSync(process.env.TEMP || process.env.TMPDIR || '/tmp'), 'bewerbungs-cockpit-e2e-'))
  profiles.push(userData)
  // Bestandsnutzer mit eingeschaltetem Autostart, Dialog noch nicht gesehen.
  fs.writeFileSync(path.join(userData, 'device-settings.json'), JSON.stringify({ autostart: true }), 'utf8')
  const app = await relaunch(userData, ['--hidden'])
  try {
    const page = await app.firstWindow()
    await page.waitForLoadState('domcontentloaded')
    expect(await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].isVisible())).toBe(false)
    await page.waitForTimeout(500)
    await expect(welcome(page)).toHaveCount(0)
    await app.evaluate(({ app: a }) => a.emit('second-instance'))
    await expect(welcome(page)).toBeVisible()
  } finally {
    await app.close().catch(() => {})
  }
})
