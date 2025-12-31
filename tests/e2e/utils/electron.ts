/**
 * Electron E2E Test Utilities
 *
 * Provides helpers for launching and interacting with the Electron app.
 */

import { _electron as electron, ElectronApplication, Page } from '@playwright/test'
import { join } from 'path'

export interface ElectronTestContext {
  app: ElectronApplication
  page: Page
}

/**
 * Launch the Electron app for testing
 */
export async function launchElectronApp(): Promise<ElectronTestContext> {
  // Path to the built main process
  const mainPath = join(__dirname, '../../../out/main/index.js')

  const app = await electron.launch({
    args: [mainPath],
    env: {
      ...process.env,
      NODE_ENV: 'test'
    }
  })

  // Wait for the first window
  const page = await app.firstWindow()

  // Wait for the app to be ready (loading spinner to disappear)
  await page.waitForSelector('[data-theme]', { timeout: 30000 })

  return { app, page }
}

/**
 * Close the Electron app
 */
export async function closeElectronApp(app: ElectronApplication): Promise<void> {
  await app.close()
}

/**
 * Get the app version from the UI
 */
export async function getAppVersion(page: Page): Promise<string | null> {
  const badge = page.locator('.badge')
  const text = await badge.textContent()
  return text?.replace('v', '') ?? null
}

/**
 * Wait for navigation to complete
 */
export async function waitForNavigation(page: Page): Promise<void> {
  await page.waitForLoadState('domcontentloaded')
}

/**
 * Take a screenshot with a descriptive name
 */
export async function takeScreenshot(
  page: Page,
  name: string
): Promise<Buffer> {
  return page.screenshot({
    path: `playwright-report/screenshots/${name}.png`
  })
}
