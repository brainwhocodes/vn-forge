import { defineConfig } from '@playwright/test'

/**
 * Playwright E2E Test Configuration for Electron
 *
 * Note: Electron tests require sequential execution (workers: 1) to avoid
 * resource contention issues. Each test gets its own Electron instance via
 * the custom fixtures in tests/e2e/fixtures.ts.
 */
export default defineConfig({
  testDir: './tests/e2e',

  // Run tests within files in parallel (each gets its own Electron instance)
  fullyParallel: true,

  // Single worker for Electron stability
  // Multiple workers cause resource contention and process termination
  workers: 1,

  // Fail fast in CI
  forbidOnly: !!process.env.CI,

  // Retry on CI for flaky tests
  retries: process.env.CI ? 2 : 0,

  // Reporter configuration
  reporter: [
    ['html', { outputFolder: 'playwright-report', open: 'never' }],
    ['list']
  ],

  // Timeouts
  timeout: 60000,
  expect: {
    timeout: 10000
  },

  use: {
    // Collect trace on failure for debugging
    trace: 'on-first-retry',
    screenshot: 'only-on-failure'
  },

  // Output directory for test artifacts
  outputDir: 'test-results'
})
