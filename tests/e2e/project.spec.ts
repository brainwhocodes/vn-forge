/**
 * Project E2E Tests
 *
 * Tests project creation and opening user flows.
 */

import { test, expect, ElectronApplication, Page } from '@playwright/test'
import { _electron as electron } from '@playwright/test'
import { join, dirname } from 'path'
import { fileURLToPath } from 'url'
import { mkdtemp, rm, stat } from 'fs/promises'
import { tmpdir } from 'os'

const __filename = fileURLToPath(import.meta.url)
const __dirname = dirname(__filename)

test.describe('Project Creation Flow', () => {
  let app: ElectronApplication
  let page: Page
  let tempDir: string

  test.beforeAll(async () => {
    tempDir = await mkdtemp(join(tmpdir(), 'vnforge-test-'))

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

    try {
      await rm(tempDir, { recursive: true, force: true })
    } catch {
      // Ignore cleanup errors
    }
  })

  test('should create a new project via API', async () => {
    // Note: ProjectService.create expects parentPath, it creates a subfolder from the name
    // So passing tempDir as path will create project at tempDir/Test_Project/
    await page.evaluate(async (parentPath) => {
      const api = (window as Window & { electronAPI: { project: { create: (req: { name: string; path: string; description?: string }) => Promise<unknown> } } }).electronAPI
      await api.project.create({
        name: 'Test Project',
        path: parentPath,
        description: 'E2E test project'
      })
    }, tempDir)

    // The project folder will be created as tempDir/Test_Project (sanitized name)
    const projectFolder = join(tempDir, 'Test_Project')
    const markerPath = join(projectFolder, '.vnforge')
    const markerStat = await stat(markerPath).catch(() => null)
    expect(markerStat).not.toBeNull()
  })

  test('should add project to recent projects list', async () => {
    // Verify project is in recent projects via API
    const recentProjects = await page.evaluate(async () => {
      const api = (window as Window & { electronAPI: { project: { listRecent: () => Promise<Array<{ name: string }>> } } }).electronAPI
      return await api.project.listRecent()
    })

    expect(recentProjects.length).toBeGreaterThan(0)
    expect(recentProjects.some((p: { name: string }) => p.name === 'Test Project')).toBe(true)
  })
})

test.describe('Project Opening Flow', () => {
  let app: ElectronApplication
  let page: Page
  let tempDir: string
  let projectFolder: string

  test.beforeAll(async () => {
    tempDir = await mkdtemp(join(tmpdir(), 'vnforge-open-test-'))
    // Project will be created at tempDir/Reopen_Test_Project/
    projectFolder = join(tempDir, 'Reopen_Test_Project')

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

    try {
      await rm(tempDir, { recursive: true, force: true })
    } catch {
      // Ignore cleanup errors
    }
  })

  test('should create, close, and reopen a project', async () => {
    // Create a project first (pass parent path, not full path)
    await page.evaluate(async (parentPath) => {
      const api = (window as Window & { electronAPI: { project: { create: (req: { name: string; path: string }) => Promise<unknown> } } }).electronAPI
      await api.project.create({
        name: 'Reopen Test Project',
        path: parentPath
      })
    }, tempDir)

    await page.waitForTimeout(300)

    // Close the project
    await page.evaluate(async () => {
      const api = (window as Window & { electronAPI: { project: { close: () => Promise<void> } } }).electronAPI
      await api.project.close()
    })

    // Navigate to home
    await page.evaluate(() => {
      const app = (window as Window & { __vue_app__?: { config: { globalProperties: { $router: { push: (path: string) => void } } } } }).__vue_app__
      if (app) {
        app.config.globalProperties.$router.push('/')
      }
    })

    await page.waitForTimeout(300)

    // Reopen the project using the correct folder path
    await page.evaluate(async (path) => {
      const api = (window as Window & { electronAPI: { project: { open: (path: string) => Promise<unknown> } } }).electronAPI
      await api.project.open(path)
    }, projectFolder)

    await page.waitForTimeout(300)

    // Verify we can access the project
    const projectInfo = await page.evaluate(async () => {
      const api = (window as Window & { electronAPI: { project: { getInfo: () => Promise<{ name: string } | null> } } }).electronAPI
      return await api.project.getInfo()
    })

    expect(projectInfo).not.toBeNull()
    expect(projectInfo?.name).toBe('Reopen Test Project')
  })

  test('should close project and return to home', async () => {
    // Close the project
    await page.evaluate(async () => {
      const api = (window as Window & { electronAPI: { project: { close: () => Promise<void> } } }).electronAPI
      await api.project.close()
    })

    // Navigate to home
    await page.evaluate(() => {
      const app = (window as Window & { __vue_app__?: { config: { globalProperties: { $router: { push: (path: string) => void } } } } }).__vue_app__
      if (app) {
        app.config.globalProperties.$router.push('/')
      }
    })

    await page.waitForTimeout(300)

    // Should show home view
    const welcome = page.locator('text=Welcome to VN Forge')
    await expect(welcome).toBeVisible()
  })
})

test.describe('Project Form Validation', () => {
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

  test('should require both name and path to enable create button', async () => {
    const nameInput = page.locator('input[placeholder="My Visual Novel"]')
    const createBtn = page.locator('button:has-text("Create Project")')

    // Initially disabled
    await expect(createBtn).toBeDisabled()

    // With only name, still disabled
    await nameInput.fill('My Project')
    await expect(createBtn).toBeDisabled()

    // Clear for next test
    await nameInput.clear()
  })
})
