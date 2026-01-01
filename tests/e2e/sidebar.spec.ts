import { test, expect } from '@playwright/test'
import { _electron as electron, ElectronApplication, Page } from 'playwright'
import * as path from 'path'
import * as fs from 'fs'
import * as os from 'os'

test.describe('Sidebar Navigation', () => {
  let app: ElectronApplication
  let page: Page
  let testDir: string

  test.beforeAll(async () => {
    testDir = fs.mkdtempSync(path.join(os.tmpdir(), 'vnforge-sidebar-'))
    app = await electron.launch({
      args: [path.join(process.cwd(), 'out/main/index.js')]
    })
    page = await app.firstWindow()
    await page.waitForLoadState('domcontentloaded')
    await page.waitForTimeout(500)
  })

  test.afterAll(async () => {
    if (app) await app.close()
    if (testDir) fs.rmSync(testDir, { recursive: true, force: true })
  })

  test('should display sidebar after opening project', async () => {
    const projectPath = path.join(testDir, 'test-sidebar')

    // Create project via API
    const result = await page.evaluate(async (parentPath) => {
      const api = (window as Window & { electronAPI: { project: { create: (req: { name: string; path: string }) => Promise<unknown> } } }).electronAPI
      return await api.project.create({
        name: 'Sidebar Test',
        path: parentPath
      })
    }, projectPath)

    expect(result).toHaveProperty('name', 'Sidebar Test')

    // Navigate to characters view (route with requiresProject: true)
    // The projectStore needs to sync with backend - navigating will trigger fetchCurrentProject
    await page.evaluate(() => {
      window.location.hash = '#/characters'
    })

    // Wait for the store to sync
    await page.waitForTimeout(1000)

    // Screenshot to verify sidebar appears
    await page.screenshot({ path: 'tests/e2e/output/sidebar-visible.png' })

    // Verify sidebar navigation elements - use more flexible selectors
    const sidebar = page.locator('nav')
    await expect(sidebar.first()).toBeVisible({ timeout: 10000 })

    // Check for navigation buttons by text content (MainLayout uses buttons, not links)
    await expect(page.getByRole('button', { name: /characters/i })).toBeVisible()
    await expect(page.getByRole('button', { name: /scenes/i })).toBeVisible()
    await expect(page.getByRole('button', { name: /compositions/i })).toBeVisible()
    await expect(page.getByRole('button', { name: /narrative/i })).toBeVisible()
  })

  test('should navigate between views using sidebar', async () => {
    // Click Scenes button in sidebar
    await page.getByRole('button', { name: /scenes/i }).click()
    await page.waitForTimeout(300)
    await expect(page.locator('h1').filter({ hasText: 'Scenes' })).toBeVisible()
    await page.screenshot({ path: 'tests/e2e/output/scenes-view.png' })

    // Click Compositions
    await page.getByRole('button', { name: /compositions/i }).click()
    await page.waitForTimeout(300)
    await expect(page.locator('h1').filter({ hasText: 'Compositions' })).toBeVisible()
    await page.screenshot({ path: 'tests/e2e/output/compositions-view.png' })

    // Click Narrative
    await page.getByRole('button', { name: /narrative/i }).click()
    await page.waitForTimeout(300)
    await expect(page.locator('h1').filter({ hasText: 'Narrative' })).toBeVisible()
    await page.screenshot({ path: 'tests/e2e/output/narrative-view.png' })

    // Click Characters
    await page.getByRole('button', { name: /characters/i }).click()
    await page.waitForTimeout(300)
    await expect(page.locator('h1').filter({ hasText: 'Characters' })).toBeVisible()
    await page.screenshot({ path: 'tests/e2e/output/characters-sidebar.png' })
  })

  test('should close project and hide sidebar', async () => {
    // Click the Close Project button in sidebar (this also navigates to home)
    await page.getByRole('button', { name: /close project/i }).click()

    await page.waitForTimeout(500)

    // Should be back at home without sidebar
    await expect(page.locator('text=Welcome to VN Forge')).toBeVisible()
    await page.screenshot({ path: 'tests/e2e/output/home-no-sidebar.png' })
  })
})
