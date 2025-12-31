import { defineConfig } from '@playwright/test'

/**
 * Playwright E2E Test Configuration for Electron
 * @see https://playwright.dev/docs/test-configuration
 */
export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: false, // Electron tests should run sequentially
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: 1, // Single worker for Electron
  reporter: [['html', { outputFolder: 'playwright-report' }], ['list']],
  timeout: 60000, // Longer timeout for Electron startup

  use: {
    trace: 'on-first-retry',
    screenshot: 'only-on-failure'
  }

  // No webServer needed - we launch Electron directly in tests
})
