/**
 * Project E2E Tests
 *
 * Tests project creation, opening, and management flows.
 */

import { test, expect, createProject, navigateTo, type WindowWithAPI } from './fixtures'
import { join } from 'path'
import { stat } from 'fs/promises'

test.describe('Project Management', () => {
  test('should create a new project with correct structure', async ({ page, tempDir }) => {
    await createProject(page, 'Test Project', tempDir)

    // Verify project folder structure
    const projectFolder = join(tempDir, 'Test_Project')
    const markerStat = await stat(join(projectFolder, '.vnforge')).catch(() => null)
    expect(markerStat).not.toBeNull()
  })

  test('should add project to recent projects list', async ({ page, tempDir }) => {
    await createProject(page, 'Recent Test', tempDir)

    const recentProjects = await page.evaluate(async () => {
      const api = (window as WindowWithAPI).electronAPI
      return api.project.listRecent()
    })

    expect(recentProjects.some(p => p.name === 'Recent Test')).toBe(true)
  })

  test('should create, close, and reopen a project', async ({ page, tempDir }) => {
    await createProject(page, 'Reopen Test', tempDir)
    await page.waitForTimeout(300)

    // Close project
    await page.evaluate(async () => {
      const api = (window as WindowWithAPI).electronAPI
      await api.project.close()
    })

    await navigateTo(page, '/')

    // Reopen
    const projectFolder = join(tempDir, 'Reopen_Test')
    await page.evaluate(async (path) => {
      const api = (window as WindowWithAPI).electronAPI
      await api.project.open(path)
    }, projectFolder)

    await page.waitForTimeout(300)

    // Verify project info
    const projectInfo = await page.evaluate(async () => {
      const api = (window as WindowWithAPI).electronAPI
      return api.project.getInfo()
    })

    expect(projectInfo?.name).toBe('Reopen Test')
  })

  test('should show new project button on home screen', async ({ page }) => {
    // Navigate to home
    await page.evaluate(() => {
      window.location.hash = '#/'
    })
    await page.waitForTimeout(300)

    // New Project button should be visible
    await expect(page.locator('button:has-text("New Project")')).toBeVisible()
    await expect(page.locator('button:has-text("Open Project")')).toBeVisible()
  })
})
