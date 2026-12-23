import { test, expect, _electron as electron } from '@playwright/test'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { launchApp } from './app.mjs'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const bounds = app => app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].getBounds())
const savedWindow = userData => JSON.parse(fs.readFileSync(path.join(userData, 'device-settings.json'), 'utf8')).window

test('Fenstergröße und Seitenleiste bleiben nach einem Neustart erhalten (B2-3)', async () => {
  const ctx = await launchApp()
  let second
  try {
    const { app, page, userData } = ctx
    const minimum = await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].getMinimumSize())
    expect(minimum[0]).toBeLessThanOrEqual(900)
    await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].setSize(950, 600))
    await expect.poll(() => savedWindow(userData)?.width).toBe(950)
    await page.getByRole('button', { name: 'Seitenleiste einklappen' }).click()
    await app.close()

    second = await electron.launch({
      args: process.env.CI && process.platform === 'linux' ? ['--no-sandbox', root] : [root],
      cwd: root,
      env: { ...process.env, BEWERBUNGS_COCKPIT_USER_DATA: userData, ELECTRON_ENABLE_LOGGING: '0' },
    })
    const restarted = await second.firstWindow()
    await restarted.waitForLoadState('domcontentloaded')
    expect((await bounds(second)).width).toBe(950)
    await expect(restarted.getByRole('button', { name: 'Seitenleiste ausklappen' })).toBeVisible()
  } finally {
    await second?.close().catch(() => {})
    await ctx.app.close().catch(() => {})
    fs.rmSync(ctx.userData, { recursive: true, force: true })
  }
})
