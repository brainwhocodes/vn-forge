/**
 * Character UI Flow E2E Test
 *
 * Tests the character generation flow through the UI.
 * Skipped by default - run with RUN_AI_TESTS=1 to enable.
 */

import { test, expect, createProject, type WindowWithAPI } from './fixtures'
import { mkdir } from 'fs/promises'
import { join, dirname } from 'path'
import { fileURLToPath } from 'url'

const __filename = fileURLToPath(import.meta.url)
const __dirname = dirname(__filename)

const runAiTests = process.env.RUN_AI_TESTS === '1' || process.env.RUN_AI_TESTS === 'true'

test.describe('Character UI Generation Flow', () => {
  test.skip(!runAiTests, 'Skipping AI tests - set RUN_AI_TESTS=1 to enable')

  test.beforeEach(async ({ page, tempDir }) => {
    await mkdir(join(__dirname, '../../test-results'), { recursive: true })
    await createProject(page, 'UI Test', tempDir)
    await page.waitForTimeout(500)
  })

  test('should generate character reference sheet via UI', async ({ page }) => {
    // Create character via API
    const character = await page.evaluate(async () => {
      const api = (window as WindowWithAPI).electronAPI
      return api.character.create('UI Test Character', 'Testing UI generation')
    })

    // Navigate to characters list
    await page.evaluate(() => {
      window.location.hash = '#/characters'
    })
    await page.waitForTimeout(500)

    // Click on the character to go to detail view
    await page.click('text=UI Test Character')
    await page.waitForTimeout(500)

    // Wait for Reference tab
    await page.waitForSelector('text=Reference Sheet Generator', { timeout: 10000 })

    // Scroll to see form fields
    await page.evaluate(() => {
      document.querySelector('.flex-1.overflow-auto')?.scrollTo(0, 500)
    })
    await page.waitForTimeout(300)

    // Fill required fields
    await page.fill('input[placeholder*="blonde"]', 'silver')
    await page.fill('input[placeholder*="long wavy"]', 'long flowing')
    await page.fill('input[placeholder*="blue, amber"]', 'emerald green')

    // Generate
    const generateButton = page.locator('button:has-text("Generate Reference Sheet")')
    await expect(generateButton).toBeEnabled()
    await generateButton.click()

    // Wait for generation
    await expect(page.locator('button:has-text("Generating...")')).toBeVisible({ timeout: 5000 })
    await expect(generateButton).toBeEnabled({ timeout: 120000 })

    // Verify success
    await page.waitForTimeout(2000)
    await expect(page.locator('text=This character already has a reference sheet')).toBeVisible({ timeout: 5000 })

    // Verify via API
    const updated = await page.evaluate(async (id) => {
      const api = (window as WindowWithAPI).electronAPI
      return api.character.get(id)
    }, character.id)

    expect(updated?.currentVersion?.asset?.path).toContain('assets/images')
  })
})
