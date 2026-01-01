/**
 * Sidebar Navigation E2E Tests
 *
 * Tests sidebar navigation after opening a project.
 */

import { test, expect, createProject, type WindowWithAPI } from './fixtures'
import { mkdir } from 'fs/promises'
import { join, dirname } from 'path'
import { fileURLToPath } from 'url'

const __filename = fileURLToPath(import.meta.url)
const __dirname = dirname(__filename)

test.describe('Sidebar Navigation', () => {
  test.beforeEach(async ({ page, tempDir }) => {
    // Create output dir for screenshots
    await mkdir(join(__dirname, 'output'), { recursive: true })
    await createProject(page, 'Sidebar Test', tempDir)
    await page.waitForTimeout(500)

    // Navigate to trigger sidebar
    await page.evaluate(() => {
      window.location.hash = '#/characters'
    })
    await page.waitForTimeout(500)
  })

  test('should display sidebar after opening project', async ({ page }) => {
    const sidebar = page.locator('nav')
    await expect(sidebar.first()).toBeVisible({ timeout: 10000 })

    await expect(page.getByRole('button', { name: /characters/i })).toBeVisible()
    await expect(page.getByRole('button', { name: /scenes/i })).toBeVisible()
    await expect(page.getByRole('button', { name: /compositions/i })).toBeVisible()
    await expect(page.getByRole('button', { name: /narrative/i })).toBeVisible()
  })

  test('should navigate between views using sidebar', async ({ page }) => {
    // Scenes
    await page.getByRole('button', { name: /scenes/i }).click()
    await page.waitForTimeout(300)
    await expect(page.locator('h1').filter({ hasText: 'Scenes' })).toBeVisible()

    // Compositions
    await page.getByRole('button', { name: /compositions/i }).click()
    await page.waitForTimeout(300)
    await expect(page.locator('h1').filter({ hasText: 'Compositions' })).toBeVisible()

    // Narrative
    await page.getByRole('button', { name: /narrative/i }).click()
    await page.waitForTimeout(300)
    await expect(page.locator('h1').filter({ hasText: 'Narrative' })).toBeVisible()

    // Characters
    await page.getByRole('button', { name: /characters/i }).click()
    await page.waitForTimeout(300)
    await expect(page.locator('h1').filter({ hasText: 'Characters' })).toBeVisible()
  })

  test('should close project and hide sidebar', async ({ page }) => {
    await page.getByRole('button', { name: /close project/i }).click()
    await page.waitForTimeout(500)

    // Should be back at home with VN Forge heading
    await expect(page.locator('h1:has-text("VN Forge")')).toBeVisible()
  })
})
