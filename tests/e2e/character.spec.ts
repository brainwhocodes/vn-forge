/**
 * Character E2E Tests
 *
 * Tests character CRUD operations via IPC.
 */

import { test, expect, createProject, navigateTo, type WindowWithAPI } from './fixtures'

test.describe('Character Management', () => {
  test.beforeEach(async ({ page, tempDir }) => {
    await createProject(page, 'Char Test', tempDir)
    await page.waitForTimeout(300)
  })

  test('should create and retrieve a character', async ({ page }) => {
    const character = await page.evaluate(async () => {
      const api = (window as WindowWithAPI).electronAPI
      return api.character.create('Alice', 'Main protagonist')
    })

    expect(character.name).toBe('Alice')
    expect(character.id).toBeTruthy()

    // Verify retrieval
    const retrieved = await page.evaluate(async (id) => {
      const api = (window as WindowWithAPI).electronAPI
      return api.character.get(id)
    }, character.id)

    expect(retrieved?.name).toBe('Alice')
  })

  test('should list characters after creation', async ({ page }) => {
    await page.evaluate(async () => {
      const api = (window as WindowWithAPI).electronAPI
      await api.character.create('Bob', 'Side character')
      await api.character.create('Carol', 'Another character')
    })

    const result = await page.evaluate(async () => {
      const api = (window as WindowWithAPI).electronAPI
      return api.character.list()
    })

    expect(result.characters.length).toBe(2)
    expect(result.characters.map(c => c.name)).toContain('Bob')
    expect(result.characters.map(c => c.name)).toContain('Carol')
  })

  test('should update character details', async ({ page }) => {
    const char = await page.evaluate(async () => {
      const api = (window as WindowWithAPI).electronAPI
      return api.character.create('Dave')
    })

    const updated = await page.evaluate(async (id) => {
      const api = (window as WindowWithAPI).electronAPI
      return api.character.update(id, { description: 'Updated description' })
    }, char.id)

    expect(updated?.name).toBe('Dave')
  })

  test('should delete character', async ({ page }) => {
    const char = await page.evaluate(async () => {
      const api = (window as WindowWithAPI).electronAPI
      return api.character.create('ToDelete')
    })

    const deleted = await page.evaluate(async (id) => {
      const api = (window as WindowWithAPI).electronAPI
      return api.character.delete(id)
    }, char.id)

    expect(deleted).toBe(true)

    const result = await page.evaluate(async (id) => {
      const api = (window as WindowWithAPI).electronAPI
      return api.character.get(id)
    }, char.id)

    expect(result == null).toBe(true) // Handles both null and undefined from IPC
  })

  test('should handle navigation to characters without project gracefully', async ({ page }) => {
    // Close project first
    await page.evaluate(async () => {
      const api = (window as WindowWithAPI).electronAPI
      await api.project.close()
    })

    await navigateTo(page, '/characters')

    // Should not crash
    expect((await page.evaluate(() => window.location.hash))).toBeTruthy()
  })
})
