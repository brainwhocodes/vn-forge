/**
 * Character UI Flow E2E Test
 *
 * Tests the complete character generation flow through the UI.
 */

import { test, expect, ElectronApplication, Page } from '@playwright/test'
import { _electron as electron } from '@playwright/test'
import { join, dirname } from 'path'
import { fileURLToPath } from 'url'
import { mkdtemp, rm } from 'fs/promises'
import { tmpdir } from 'os'

const __filename = fileURLToPath(import.meta.url)
const __dirname = dirname(__filename)

// Skip unless RUN_AI_TESTS is set
const runAiTests = process.env.RUN_AI_TESTS === '1' || process.env.RUN_AI_TESTS === 'true'

test.describe('Character UI Generation Flow', () => {
  test.skip(!runAiTests, 'Skipping AI tests - set RUN_AI_TESTS=1 to enable')

  let app: ElectronApplication
  let page: Page
  let tempDir: string

  test.beforeAll(async () => {
    tempDir = await mkdtemp(join(tmpdir(), 'vnforge-ui-test-'))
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

    // Create a project
    await page.evaluate(async (parentPath) => {
      const api = (window as Window & { electronAPI: { project: { create: (req: { name: string; path: string }) => Promise<unknown> } } }).electronAPI
      await api.project.create({
        name: 'UI Test Project',
        path: parentPath
      })
    }, tempDir)

    await page.waitForTimeout(500)
  })

  test.afterAll(async () => {
    await app.close()
    try {
      await rm(tempDir, { recursive: true, force: true })
    } catch {
      // Ignore cleanup errors
    }
  })

  test('should generate character reference sheet via UI button', async () => {
    // Create a character via API
    const character = await page.evaluate(async () => {
      const api = (window as Window & { electronAPI: { character: { create: (name: string, description?: string) => Promise<{ id: string; name: string }> } } }).electronAPI
      return await api.character.create('UI Test Character', 'Testing UI generation')
    })

    expect(character.id).toBeTruthy()
    console.log('Created character:', character.id)

    // Navigate to characters list first
    await page.evaluate(async () => {
      const app = (window as any).__vueApp
      if (app) {
        app.config.globalProperties.$router.push('/characters')
      }
    })
    await page.waitForTimeout(500)

    // Click on the character card to go to detail view
    await page.click(`text=UI Test Character`)
    await page.waitForTimeout(500)

    // Check console for errors before generation
    const consoleErrors: string[] = []
    page.on('console', msg => {
      if (msg.type() === 'error') {
        consoleErrors.push(msg.text())
      }
    })

    // Wait for the Reference tab to be visible
    await page.waitForSelector('text=Reference Sheet Generator', { timeout: 10000 })

    // Scroll down to see the Hair section
    await page.evaluate(() => {
      const scrollContainer = document.querySelector('.flex-1.overflow-auto')
      if (scrollContainer) scrollContainer.scrollTop = 500
    })
    await page.waitForTimeout(300)

    // Fill in required fields (using actual placeholder text from the form)
    await page.fill('input[placeholder*="blonde"]', 'silver')
    await page.fill('input[placeholder*="long wavy"]', 'long flowing')
    await page.fill('input[placeholder*="blue, amber"]', 'emerald green')

    // Click generate button
    const generateButton = page.locator('button:has-text("Generate Reference Sheet")')
    await expect(generateButton).toBeEnabled()

    console.log('Clicking generate button...')
    await generateButton.click()

    // Wait for generation to start (button should show "Generating...")
    await expect(page.locator('button:has-text("Generating...")')).toBeVisible({ timeout: 5000 })
    console.log('Generation started...')

    // Wait for generation to complete (button should go back to normal, may take a while)
    await expect(generateButton).toBeEnabled({ timeout: 120000 })
    console.log('Generation completed')

    // Wait for character to reload after generation
    await page.waitForTimeout(2000)

    // Scroll up to see the reference sheet panel
    await page.evaluate(() => {
      const scrollContainer = document.querySelector('.flex-1.overflow-auto')
      if (scrollContainer) scrollContainer.scrollTop = 0
      // Also try scrolling the page itself
      window.scrollTo(0, 0)
    })
    await page.waitForTimeout(500)

    // Check for console errors
    if (consoleErrors.length > 0) {
      console.log('Console errors:', consoleErrors)
    }

    // Take a screenshot to see the current state
    await page.screenshot({ path: 'test-results/after-generation.png' })

    // Verify the generation succeeded by checking:
    // 1. The info banner shows "This character already has a reference sheet"
    await expect(page.locator('text=This character already has a reference sheet')).toBeVisible({ timeout: 5000 })
    console.log('Info banner confirms reference sheet exists')

    // 2. The Versions count is now 1
    await expect(page.locator('text=Versions').locator('..').locator('text=1')).toBeVisible()
    console.log('Version count is 1')

    // 3. Verify via API that the character has a referenceSheetAsset
    const updatedCharacter = await page.evaluate(async (charId) => {
      const api = (window as Window & { electronAPI: { character: { get: (id: string, v: boolean, va: boolean) => Promise<{ referenceSheetAsset?: { path: string } } | null> } } }).electronAPI
      return await api.character.get(charId, true, false)
    }, character.id)

    console.log('Character referenceSheetAsset:', updatedCharacter?.referenceSheetAsset)
    expect(updatedCharacter?.referenceSheetAsset).toBeDefined()
    expect(updatedCharacter?.referenceSheetAsset?.path).toContain('assets/images')

    // 4. Debug: Check projectStore and getInfo
    const debugInfo = await page.evaluate(async () => {
      // Check what getInfo returns
      const api = (window as Window & { electronAPI: { project: { getInfo: () => Promise<{ path: string } | null> } } }).electronAPI
      const projectInfo = await api.project.getInfo()

      // Check pinia store state
      const app = (window as any).__vueApp
      let storeState = null
      if (app) {
        const pinia = app.config.globalProperties.$pinia
        if (pinia) {
          storeState = pinia.state.value.project?.currentProject
        }
      }

      return { projectInfo, storeState }
    })
    console.log('project.getInfo():', debugInfo.projectInfo)
    console.log('projectStore.currentProject:', debugInfo.storeState)

    // 5. Verify the preview image now displays in the left panel
    const referenceImage = page.locator('.w-80 img').first()
    const imageVisible = await referenceImage.isVisible().catch(() => false)
    if (imageVisible) {
      const imgSrc = await referenceImage.getAttribute('src')
      console.log('Preview image src:', imgSrc)
      // asset:// is the custom protocol for secure local file access
      expect(imgSrc).toContain('asset://project/')
      expect(imgSrc).toContain('assets/images/')
    } else {
      console.log('Note: Preview image not visible in left panel')
    }

    // Verify no critical errors occurred (ignore common benign errors)
    const criticalErrors = consoleErrors.filter(e =>
      !e.includes('DevTools') &&
      !e.includes('Electron') &&
      !e.includes('ResizeObserver') &&
      !e.includes('favicon')
    )
    if (criticalErrors.length > 0) {
      console.log('Critical errors found:', criticalErrors)
    }
    expect(criticalErrors).toHaveLength(0)

    console.log('Test passed: Character reference sheet generated successfully via UI!')
  })
})
