/**
 * App E2E Tests
 *
 * Tests core app startup and graceful degradation.
 * These tests run in parallel with other test files.
 */

import { test, expect, getLaunchOptions, waitForAppReady } from './fixtures'
import { _electron as electron } from '@playwright/test'

test.describe('App Startup', () => {
  test('should launch and display home view', async ({ app, page }) => {
    // App should launch with a window
    expect(app.windows().length).toBeGreaterThan(0)

    // Should show home view with VN Forge heading
    await expect(page.locator('h1:has-text("VN Forge")')).toBeVisible()

    // Should have correct title
    expect(await page.title()).toContain('VN Forge')
  })

  test('should display version and be ready for interaction', async ({ page }) => {
    // Version should be shown somewhere on the page
    await expect(page.locator('text=/v\\d+\\.\\d+\\.\\d+/').first()).toBeVisible()

    // App should be ready for input (New Project button accessible)
    await expect(page.locator('button:has-text("New Project")')).toBeEnabled()
  })

  test('should start gracefully without API keys', async () => {
    // PRD requirement: "App runs with or without .env"
    const testApp = await electron.launch({
      ...getLaunchOptions(),
      env: { NODE_ENV: 'test', PATH: process.env.PATH }
    })

    try {
      const testPage = await testApp.firstWindow()
      await waitForAppReady(testPage)

      // App should work without API keys - shows VN Forge heading
      await expect(testPage.locator('h1:has-text("VN Forge")')).toBeVisible()

      // No error dialogs on startup
      await expect(testPage.locator('.alert-error')).toHaveCount(0)
    } finally {
      await testApp.close()
    }
  })
})
