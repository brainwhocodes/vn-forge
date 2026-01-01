/**
 * Shared E2E Test Fixtures
 *
 * Provides reusable setup/teardown functions and type definitions
 * for Electron E2E tests.
 */

import { test as base, ElectronApplication, Page } from '@playwright/test'
import { _electron as electron } from '@playwright/test'
import { join, dirname } from 'path'
import { fileURLToPath } from 'url'
import { mkdtemp, rm } from 'fs/promises'
import { tmpdir } from 'os'

const __filename = fileURLToPath(import.meta.url)
const __dirname = dirname(__filename)

/** Get the path to the built Electron main process */
export function getMainPath(): string {
  return join(__dirname, '../../out/main/index.js')
}

/** Standard Electron launch options */
export function getLaunchOptions(extraEnv: Record<string, string> = {}) {
  return {
    args: [getMainPath()],
    env: {
      ...process.env,
      NODE_ENV: 'test',
      ...extraEnv
    }
  }
}

/** Create a temporary directory for test data */
export async function createTempDir(prefix: string): Promise<string> {
  return mkdtemp(join(tmpdir(), `vnforge-${prefix}-`))
}

/** Clean up a temporary directory */
export async function cleanupTempDir(dir: string): Promise<void> {
  try {
    await rm(dir, { recursive: true, force: true })
  } catch {
    // Ignore cleanup errors
  }
}

/** Wait for app to be ready (theme loaded) */
export async function waitForAppReady(page: Page, timeout = 30000): Promise<void> {
  await page.waitForSelector('[data-theme]', { timeout })
}

/** Create a project via IPC */
export async function createProject(
  page: Page,
  name: string,
  parentPath: string
): Promise<{ name: string; path: string }> {
  return page.evaluate(
    async ({ name, parentPath }) => {
      const api = (window as Window & {
        electronAPI: {
          project: {
            create: (req: { name: string; path: string }) => Promise<{ name: string; path: string }>
          }
        }
      }).electronAPI
      return api.project.create({ name, path: parentPath })
    },
    { name, parentPath }
  )
}

/** Navigate to a route */
export async function navigateTo(page: Page, path: string): Promise<void> {
  await page.evaluate((routePath) => {
    const app = (window as Window & {
      __vue_app__?: {
        config: { globalProperties: { $router: { push: (path: string) => void } } }
      }
    }).__vue_app__
    if (app) {
      app.config.globalProperties.$router.push(routePath)
    }
  }, path)
  await page.waitForTimeout(300)
}

/** ElectronAPI type helper for page.evaluate */
export interface ElectronAPI {
  project: {
    create: (req: { name: string; path: string; description?: string }) => Promise<unknown>
    open: (path: string) => Promise<unknown>
    close: () => Promise<void>
    getInfo: () => Promise<{ name: string } | null>
    listRecent: () => Promise<Array<{ name: string; path: string }>>
  }
  character: {
    create: (name: string, description?: string) => Promise<{ id: string; name: string }>
    get: (id: string) => Promise<{ id: string; name: string; description?: string; currentVersion?: { id: string; asset?: { path: string } } } | null>
    list: () => Promise<{ characters: Array<{ id: string; name: string; currentVersion?: { id: string } }> }>
    update: (id: string, update: { name?: string; description?: string }) => Promise<{ name: string } | null>
    delete: (id: string) => Promise<boolean>
    generateReference: (id: string, params: unknown, settings?: unknown) => Promise<{ versionId: string; success: boolean; error?: string }>
  }
  scene: {
    create: (name: string, description?: string) => Promise<{ id: string; name: string }>
    get: (id: string, includeVersions?: boolean) => Promise<{ id: string; name: string; currentVersion?: { id: string; asset?: { path: string } } } | null>
    list: (filter?: unknown, page?: number, pageSize?: number) => Promise<{ scenes: Array<{ id: string; name: string }>; total: number; hasMore: boolean }>
    update: (id: string, update: { name?: string; description?: string }) => Promise<{ name: string } | null>
    delete: (id: string) => Promise<boolean>
    generate: (id: string, params: unknown, settings?: unknown) => Promise<{ versionId: string; success: boolean; error?: string }>
  }
  variant: {
    generate: (versionId: string, type: string, name: string, params: unknown, settings?: unknown) => Promise<{ variantId: string; success: boolean; error?: string }>
  }
  ai: {
    getStatus: () => Promise<{ available: boolean; hasApiKey: boolean; provider: string; model: string }>
    validatePrompt: (params: unknown) => Promise<{ valid: boolean; errors?: string[] }>
  }
}

/** Type-safe window with electronAPI */
export type WindowWithAPI = Window & { electronAPI: ElectronAPI }

/**
 * Extended test fixture with Electron app and page
 */
export interface ElectronTestFixture {
  app: ElectronApplication
  page: Page
  tempDir: string
}

/**
 * Create a custom test with Electron fixtures
 */
export const test = base.extend<ElectronTestFixture>({
  app: async ({}, use) => {
    const app = await electron.launch(getLaunchOptions())
    await use(app)
    await app.close()
  },
  page: async ({ app }, use) => {
    const page = await app.firstWindow()
    await waitForAppReady(page)
    await use(page)
  },
  tempDir: async ({}, use) => {
    const dir = await createTempDir('test')
    await use(dir)
    await cleanupTempDir(dir)
  }
})

export { expect } from '@playwright/test'
