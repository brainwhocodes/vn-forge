/**
 * Scene E2E Tests
 *
 * Tests scene CRUD operations via IPC.
 */

import { test, expect, createProject, navigateTo, type WindowWithAPI } from './fixtures'

test.describe('Scene Management', () => {
  test.beforeEach(async ({ page, tempDir }) => {
    await createProject(page, 'Scene Test', tempDir)
    await page.waitForTimeout(300)
  })

  test('should create and retrieve a scene', async ({ page }) => {
    const scene = await page.evaluate(async () => {
      const api = (window as WindowWithAPI).electronAPI
      return api.scene.create('School Courtyard', 'A sunny courtyard')
    })

    expect(scene.name).toBe('School Courtyard')
    expect(scene.id).toBeTruthy()

    const retrieved = await page.evaluate(async (id) => {
      const api = (window as WindowWithAPI).electronAPI
      return api.scene.get(id)
    }, scene.id)

    expect(retrieved?.name).toBe('School Courtyard')
  })

  test('should list scenes after creation', async ({ page }) => {
    await page.evaluate(async () => {
      const api = (window as WindowWithAPI).electronAPI
      await api.scene.create('Beach')
      await api.scene.create('Forest')
    })

    const result = await page.evaluate(async () => {
      const api = (window as WindowWithAPI).electronAPI
      return api.scene.list()
    })

    expect(result.scenes.length).toBe(2)
    expect(result.scenes.map(s => s.name)).toContain('Beach')
  })

  test('should update scene details', async ({ page }) => {
    const scene = await page.evaluate(async () => {
      const api = (window as WindowWithAPI).electronAPI
      return api.scene.create('Mountain')
    })

    const updated = await page.evaluate(async (id) => {
      const api = (window as WindowWithAPI).electronAPI
      return api.scene.update(id, { description: 'Snow-capped peaks' })
    }, scene.id)

    expect(updated?.name).toBe('Mountain')
  })

  test('should delete scene', async ({ page }) => {
    const scene = await page.evaluate(async () => {
      const api = (window as WindowWithAPI).electronAPI
      return api.scene.create('ToDelete')
    })

    const deleted = await page.evaluate(async (id) => {
      const api = (window as WindowWithAPI).electronAPI
      return api.scene.delete(id)
    }, scene.id)

    expect(deleted).toBe(true)

    const result = await page.evaluate(async (id) => {
      const api = (window as WindowWithAPI).electronAPI
      return api.scene.get(id)
    }, scene.id)

    expect(result == null).toBe(true) // Handles both null and undefined from IPC
  })

  test('should paginate scenes', async ({ page }) => {
    await page.evaluate(async () => {
      const api = (window as WindowWithAPI).electronAPI
      await api.scene.create('Scene 1')
      await api.scene.create('Scene 2')
      await api.scene.create('Scene 3')
      await api.scene.create('Scene 4')
    })

    const page1 = await page.evaluate(async () => {
      const api = (window as WindowWithAPI).electronAPI
      return api.scene.list({}, 1, 2)
    })

    expect(page1.scenes.length).toBe(2)
    expect(page1.total).toBe(4)
    expect(page1.hasMore).toBe(true)
  })

  test('should filter scenes by search', async ({ page }) => {
    await page.evaluate(async () => {
      const api = (window as WindowWithAPI).electronAPI
      await api.scene.create('Forest Clearing')
      await api.scene.create('City Street')
    })

    const result = await page.evaluate(async () => {
      const api = (window as WindowWithAPI).electronAPI
      return api.scene.list({ search: 'Forest' })
    })

    expect(result.scenes.length).toBe(1)
    expect(result.scenes[0].name).toBe('Forest Clearing')
  })
})
