/**
 * App E2E Tests
 *
 * Tests core app startup and graceful degradation.
 */

import { test, expect, ElectronApplication, Page } from '@playwright/test'
import { _electron as electron } from '@playwright/test'
import { join, dirname } from 'path'
import { fileURLToPath } from 'url'

const __filename = fileURLToPath(import.meta.url)
const __dirname = dirname(__filename)

test.describe('App Startup', () => {
  let app: ElectronApplication
  let page: Page

  test.beforeAll(async () => {
    const mainPath = join(__dirname, '../../out/main/index.js')

    app = await electron.launch({
      args: [mainPath],
      env: {
        ...process.env,
        NODE_ENV: 'test'
      }
    })

    page = await app.firstWindow()
    await page.waitForSelector('[data-theme]', { timeout: 30000 })
  })

  test.afterAll(async () => {
    await app.close()
  })

  test('should launch and display home view', async () => {
    // App should launch with a window
    const windows = app.windows()
    expect(windows.length).toBeGreaterThan(0)

    // Should show home view
    const welcome = page.locator('text=Welcome to VN Forge')
    await expect(welcome).toBeVisible()

    // Should have correct title
    const title = await page.title()
    expect(title).toContain('VN Forge')
  })

  test('should display version and be ready for user interaction', async () => {
    // Version badge should show valid semver
    const badge = page.locator('.badge').first()
    const text = await badge.textContent()
    expect(text).toMatch(/^v\d+\.\d+\.\d+$/)

    // App should be ready for input (name field accessible)
    const nameInput = page.locator('input[placeholder="My Visual Novel"]')
    await expect(nameInput).toBeEnabled()
  })
})

test.describe('App without API Keys', () => {
  test('should start gracefully without .env file', async () => {
    // PRD requirement: "App runs with or without .env"
    const mainPath = join(__dirname, '../../out/main/index.js')

    const testApp = await electron.launch({
      args: [mainPath],
      env: {
        NODE_ENV: 'test',
        PATH: process.env.PATH
      }
    })

    const testPage = await testApp.firstWindow()
    await testPage.waitForSelector('[data-theme]', { timeout: 30000 })

    // App should work without API keys
    const welcome = testPage.locator('text=Welcome to VN Forge')
    await expect(welcome).toBeVisible()

    // No error dialogs should appear on startup
    const errorAlerts = testPage.locator('.alert-error')
    await expect(errorAlerts).toHaveCount(0)

    await testApp.close()
  })
})
