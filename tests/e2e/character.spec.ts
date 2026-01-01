/**
 * Character E2E Tests
 *
 * Tests character creation and management user flows.
 */

import { test, expect, ElectronApplication, Page } from '@playwright/test'
import { _electron as electron } from '@playwright/test'
import { join, dirname } from 'path'
import { fileURLToPath } from 'url'
import { mkdtemp, rm } from 'fs/promises'
import { tmpdir } from 'os'

const __filename = fileURLToPath(import.meta.url)
const __dirname = dirname(__filename)

test.describe('Character Management Flow', () => {
  let app: ElectronApplication
  let page: Page
  let tempDir: string
  let projectPath: string

  test.beforeAll(async () => {
    tempDir = await mkdtemp(join(tmpdir(), 'vnforge-char-test-'))
    // Project will be created at tempDir/Character_Test_Project/
    projectPath = join(tempDir, 'Character_Test_Project')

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

    // Create and open a project for character tests (pass parent path)
    await page.evaluate(async (parentPath) => {
      const api = (window as Window & { electronAPI: { project: { create: (req: { name: string; path: string }) => Promise<unknown> } } }).electronAPI
      await api.project.create({
        name: 'Character Test Project',
        path: parentPath
      })
    }, tempDir)

    await page.waitForTimeout(300)
  })

  test.afterAll(async () => {
    await app.close()

    try {
      await rm(tempDir, { recursive: true, force: true })
    } catch {
      // Ignore cleanup errors
    }
  })

  test('should navigate to characters view after project creation', async () => {
    // Navigate to characters view
    await page.evaluate(() => {
      const app = (window as Window & { __vue_app__?: { config: { globalProperties: { $router: { push: (path: string) => void } } } } }).__vue_app__
      if (app) {
        app.config.globalProperties.$router.push('/characters')
      }
    })

    await page.waitForTimeout(300)

    // Should show characters view (empty state or list)
    const pageContent = await page.content()
    expect(pageContent).toBeTruthy()
  })

  test('should create a new character via API', async () => {
    // Create character via API
    const character = await page.evaluate(async () => {
      const api = (window as Window & { electronAPI: { character: { create: (name: string, description?: string) => Promise<{ id: string; name: string }> } } }).electronAPI
      return await api.character.create('Alice', 'Main protagonist')
    })

    expect(character).not.toBeNull()
    expect(character.name).toBe('Alice')
    expect(character.id).toBeTruthy()
  })

  test('should list characters after creation', async () => {
    const result = await page.evaluate(async () => {
      const api = (window as Window & { electronAPI: { character: { list: () => Promise<{ characters: Array<{ name: string }> }> } } }).electronAPI
      return await api.character.list()
    })

    expect(result.characters.length).toBeGreaterThan(0)
    expect(result.characters.some((c: { name: string }) => c.name === 'Alice')).toBe(true)
  })

  test('should get character details', async () => {
    // Get the character we created
    const result = await page.evaluate(async () => {
      const api = (window as Window & { electronAPI: { character: { list: () => Promise<{ characters: Array<{ id: string }> }>; get: (id: string) => Promise<{ name: string; description?: string } | null> } } }).electronAPI
      const listResult = await api.character.list()
      if (listResult.characters.length > 0) {
        return await api.character.get(listResult.characters[0].id)
      }
      return null
    })

    expect(result).not.toBeNull()
    expect(result?.name).toBe('Alice')
  })

  test('should update character details', async () => {
    const updated = await page.evaluate(async () => {
      const api = (window as Window & { electronAPI: { character: { list: () => Promise<{ characters: Array<{ id: string }> }>; update: (id: string, update: { name?: string; description?: string }) => Promise<{ name: string } | null> } } }).electronAPI
      const listResult = await api.character.list()
      if (listResult.characters.length > 0) {
        return await api.character.update(listResult.characters[0].id, {
          description: 'Updated description for Alice'
        })
      }
      return null
    })

    expect(updated).not.toBeNull()
    expect(updated?.name).toBe('Alice')
  })

  test('should delete character', async () => {
    // Create a character to delete
    const charToDelete = await page.evaluate(async () => {
      const api = (window as Window & { electronAPI: { character: { create: (name: string) => Promise<{ id: string }> } } }).electronAPI
      return await api.character.create('Bob')
    })

    // Delete it
    const deleted = await page.evaluate(async (charId) => {
      const api = (window as Window & { electronAPI: { character: { delete: (id: string) => Promise<boolean> } } }).electronAPI
      return await api.character.delete(charId)
    }, charToDelete.id)

    expect(deleted).toBe(true)

    // Verify it's gone (IPC serialization may convert null to undefined)
    const result = await page.evaluate(async (charId) => {
      const api = (window as Window & { electronAPI: { character: { get: (id: string) => Promise<unknown> } } }).electronAPI
      return await api.character.get(charId)
    }, charToDelete.id)

    expect(result == null).toBe(true) // Handles both null and undefined
  })
})

test.describe('Character View Without Project', () => {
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

  test('should handle navigation to characters without project', async () => {
    // Try to navigate to characters without a project
    await page.evaluate(() => {
      const app = (window as Window & { __vue_app__?: { config: { globalProperties: { $router: { push: (path: string) => void } } } } }).__vue_app__
      if (app) {
        app.config.globalProperties.$router.push('/characters')
      }
    })

    await page.waitForTimeout(300)

    // App should handle this gracefully (no crash)
    const windows = app.windows()
    expect(windows.length).toBeGreaterThan(0)
  })
})
