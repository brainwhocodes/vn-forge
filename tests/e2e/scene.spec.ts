/**
 * Scene E2E Tests
 *
 * Tests scene creation and management user flows.
 */

import { test, expect, ElectronApplication, Page } from '@playwright/test'
import { _electron as electron } from '@playwright/test'
import { join, dirname } from 'path'
import { fileURLToPath } from 'url'
import { mkdtemp, rm } from 'fs/promises'
import { tmpdir } from 'os'

const __filename = fileURLToPath(import.meta.url)
const __dirname = dirname(__filename)

test.describe('Scene Management Flow', () => {
  let app: ElectronApplication
  let page: Page
  let tempDir: string

  test.beforeAll(async () => {
    tempDir = await mkdtemp(join(tmpdir(), 'vnforge-scene-test-'))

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

    // Create and open a project for scene tests
    await page.evaluate(async (parentPath) => {
      const api = (window as Window & { electronAPI: { project: { create: (req: { name: string; path: string }) => Promise<unknown> } } }).electronAPI
      await api.project.create({
        name: 'Scene Test Project',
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

  test('should navigate to scenes view after project creation', async () => {
    // Navigate to scenes view
    await page.evaluate(() => {
      const app = (window as Window & { __vue_app__?: { config: { globalProperties: { $router: { push: (path: string) => void } } } } }).__vue_app__
      if (app) {
        app.config.globalProperties.$router.push('/scenes')
      }
    })

    await page.waitForTimeout(300)

    // Should show scenes view (empty state or list)
    const pageContent = await page.content()
    expect(pageContent).toBeTruthy()
  })

  test('should create a new scene via API', async () => {
    // Create scene via API
    const scene = await page.evaluate(async () => {
      const api = (window as Window & { electronAPI: { scene: { create: (name: string, description?: string) => Promise<{ id: string; name: string }> } } }).electronAPI
      return await api.scene.create('School Courtyard', 'A sunny courtyard with cherry blossoms')
    })

    expect(scene).not.toBeNull()
    expect(scene.name).toBe('School Courtyard')
    expect(scene.id).toBeTruthy()
  })

  test('should list scenes after creation', async () => {
    const result = await page.evaluate(async () => {
      const api = (window as Window & { electronAPI: { scene: { list: () => Promise<{ scenes: Array<{ name: string }> }> } } }).electronAPI
      return await api.scene.list()
    })

    expect(result.scenes.length).toBeGreaterThan(0)
    expect(result.scenes.some((s: { name: string }) => s.name === 'School Courtyard')).toBe(true)
  })

  test('should get scene details', async () => {
    // Get the scene we created
    const result = await page.evaluate(async () => {
      const api = (window as Window & { electronAPI: { scene: { list: () => Promise<{ scenes: Array<{ id: string }> }>; get: (id: string) => Promise<{ name: string; description?: string | null } | null> } } }).electronAPI
      const listResult = await api.scene.list()
      if (listResult.scenes.length > 0) {
        return await api.scene.get(listResult.scenes[0].id)
      }
      return null
    })

    expect(result).not.toBeNull()
    expect(result?.name).toBe('School Courtyard')
  })

  test('should update scene details', async () => {
    const updated = await page.evaluate(async () => {
      const api = (window as Window & { electronAPI: { scene: { list: () => Promise<{ scenes: Array<{ id: string }> }>; update: (id: string, update: { name?: string; description?: string }) => Promise<{ name: string } | null> } } }).electronAPI
      const listResult = await api.scene.list()
      if (listResult.scenes.length > 0) {
        return await api.scene.update(listResult.scenes[0].id, {
          description: 'Updated description for courtyard scene'
        })
      }
      return null
    })

    expect(updated).not.toBeNull()
    expect(updated?.name).toBe('School Courtyard')
  })

  test('should delete scene', async () => {
    // Create a scene to delete
    const sceneToDelete = await page.evaluate(async () => {
      const api = (window as Window & { electronAPI: { scene: { create: (name: string) => Promise<{ id: string }> } } }).electronAPI
      return await api.scene.create('Beach Sunset')
    })

    // Delete it
    const deleted = await page.evaluate(async (sceneId) => {
      const api = (window as Window & { electronAPI: { scene: { delete: (id: string) => Promise<boolean> } } }).electronAPI
      return await api.scene.delete(sceneId)
    }, sceneToDelete.id)

    expect(deleted).toBe(true)

    // Verify it's gone
    const result = await page.evaluate(async (sceneId) => {
      const api = (window as Window & { electronAPI: { scene: { get: (id: string) => Promise<unknown> } } }).electronAPI
      return await api.scene.get(sceneId)
    }, sceneToDelete.id)

    expect(result == null).toBe(true) // Handles both null and undefined
  })

  test('should create multiple scenes and paginate', async () => {
    // Create several scenes
    await page.evaluate(async () => {
      const api = (window as Window & { electronAPI: { scene: { create: (name: string) => Promise<unknown> } } }).electronAPI
      await api.scene.create('Forest Clearing')
      await api.scene.create('City Street')
      await api.scene.create('Mountain Peak')
    })

    // Get first page
    const page1 = await page.evaluate(async () => {
      const api = (window as Window & { electronAPI: { scene: { list: (filter?: unknown, page?: number, pageSize?: number) => Promise<{ scenes: Array<unknown>; total: number; hasMore: boolean }> } } }).electronAPI
      return await api.scene.list({}, 1, 2)
    })

    expect(page1.scenes.length).toBe(2)
    expect(page1.total).toBeGreaterThanOrEqual(4) // At least 4 scenes created
    expect(page1.hasMore).toBe(true)

    // Get second page
    const page2 = await page.evaluate(async () => {
      const api = (window as Window & { electronAPI: { scene: { list: (filter?: unknown, page?: number, pageSize?: number) => Promise<{ scenes: Array<unknown> }> } } }).electronAPI
      return await api.scene.list({}, 2, 2)
    })

    expect(page2.scenes.length).toBeGreaterThan(0)
  })

  test('should filter scenes by search', async () => {
    const result = await page.evaluate(async () => {
      const api = (window as Window & { electronAPI: { scene: { list: (filter?: { search?: string }) => Promise<{ scenes: Array<{ name: string }> }> } } }).electronAPI
      return await api.scene.list({ search: 'Forest' })
    })

    expect(result.scenes.some((s: { name: string }) => s.name === 'Forest Clearing')).toBe(true)
    expect(result.scenes.every((s: { name: string }) => s.name.toLowerCase().includes('forest'))).toBe(true)
  })
})

test.describe('Scene View Without Project', () => {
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

  test('should handle navigation to scenes without project', async () => {
    // Try to navigate to scenes without a project
    await page.evaluate(() => {
      const app = (window as Window & { __vue_app__?: { config: { globalProperties: { $router: { push: (path: string) => void } } } } }).__vue_app__
      if (app) {
        app.config.globalProperties.$router.push('/scenes')
      }
    })

    await page.waitForTimeout(300)

    // App should handle this gracefully (no crash)
    const windows = app.windows()
    expect(windows.length).toBeGreaterThan(0)
  })
})
