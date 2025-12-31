/**
 * AI Image Generation E2E Tests
 *
 * Tests actual image generation using the Gemini API.
 * These tests are skipped by default - run with RUN_AI_TESTS=1 to enable.
 *
 * Generated images are saved to tests/e2e/output/ for inspection.
 */

import { test, expect, ElectronApplication, Page } from '@playwright/test'
import { _electron as electron } from '@playwright/test'
import { join, dirname } from 'path'
import { fileURLToPath } from 'url'
import { mkdtemp, rm, mkdir, writeFile } from 'fs/promises'
import { tmpdir } from 'os'

const __filename = fileURLToPath(import.meta.url)
const __dirname = dirname(__filename)

// Skip all tests in this file unless RUN_AI_TESTS is set
const runAiTests = process.env.RUN_AI_TESTS === '1' || process.env.RUN_AI_TESTS === 'true'

test.describe('AI Image Generation', () => {
  // Skip entire describe block if not running AI tests
  test.skip(!runAiTests, 'Skipping AI tests - set RUN_AI_TESTS=1 to enable')

  let app: ElectronApplication
  let page: Page
  let tempDir: string
  let outputDir: string

  test.beforeAll(async () => {
    tempDir = await mkdtemp(join(tmpdir(), 'vnforge-ai-test-'))
    outputDir = join(__dirname, 'output')

    // Create output directory for generated images
    await mkdir(outputDir, { recursive: true })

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

    // Create a project for testing
    await page.evaluate(async (parentPath) => {
      const api = (window as Window & { electronAPI: { project: { create: (req: { name: string; path: string }) => Promise<unknown> } } }).electronAPI
      await api.project.create({
        name: 'AI Test Project',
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

  test('should have AI service available with API key', async () => {
    const status = await page.evaluate(async () => {
      const api = (window as Window & { electronAPI: { ai: { getStatus: () => Promise<{ available: boolean; hasApiKey: boolean; provider: string }> } } }).electronAPI
      return await api.ai.getStatus()
    })

    console.log('AI Status:', status)
    expect(status.hasApiKey).toBe(true)
    expect(status.provider).toBe('gemini')
  })

  test('should generate character reference sheet and save image', async () => {
    // Create a character first
    const character = await page.evaluate(async () => {
      const api = (window as Window & { electronAPI: { character: { create: (name: string, description?: string) => Promise<{ id: string; name: string }> } } }).electronAPI
      return await api.character.create('Test Character', 'A test character for AI generation')
    })

    expect(character.id).toBeTruthy()

    // Build a prompt for reference sheet generation
    const promptParams = {
      type: 'character_reference' as const,
      style: 'anime' as const,
      qualityModifiers: ['high_detail', 'clean_lines'] as const,
      character: {
        name: 'Test Character',
        ageGroup: 'young_adult' as const,
        hairColor: 'blue',
        hairStyle: 'long straight hair',
        eyeColor: 'green',
        defaultOutfit: {
          name: 'casual',
          topwear: 'white t-shirt',
          bottomwear: 'blue jeans',
          style: 'casual' as const
        }
      },
      views: ['front'] as const
    }

    // Build the prompt
    const builtPrompt = await page.evaluate(async (params) => {
      const api = (window as Window & { electronAPI: { ai: { buildPrompt: (params: unknown) => Promise<{ prompt: string; negativePrompt: string }> } } }).electronAPI
      return await api.ai.buildPrompt(params)
    }, promptParams)

    console.log('Built Prompt:', builtPrompt.prompt.substring(0, 200) + '...')
    expect(builtPrompt.prompt).toBeTruthy()

    // Generate the image
    const result = await page.evaluate(async (prompt) => {
      const api = (window as Window & { electronAPI: { ai: { generateImage: (req: { prompt: string; negativePrompt?: string; aspectRatio?: string }) => Promise<{ success: boolean; images: Array<{ data: { type: string; data: number[] }; mimeType: string; width: number; height: number }>; error?: { message: string } }> } } }).electronAPI
      return await api.ai.generateImage({
        prompt: prompt.prompt,
        negativePrompt: prompt.negativePrompt,
        aspectRatio: '3:4'
      })
    }, builtPrompt)

    console.log('Generation result:', JSON.stringify({
      success: result.success,
      imageCount: result.images?.length,
      error: result.error
    }, null, 2))

    if (!result.success) {
      console.error('Generation failed:', result.error)
    }

    expect(result.success).toBe(true)
    expect(result.images.length).toBeGreaterThan(0)

    // Save the generated image to output directory
    const image = result.images[0]

    // Buffer is serialized as object with numeric keys over IPC
    // Convert it back to a proper Buffer
    const imageBuffer = Buffer.isBuffer(image.data)
      ? image.data
      : Buffer.from(Object.values(image.data) as number[])
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-')
    const outputPath = join(outputDir, `character-reference-${timestamp}.png`)

    await writeFile(outputPath, imageBuffer)
    console.log(`Image saved to: ${outputPath}`)
    console.log(`Image dimensions: ${image.width}x${image.height}`)

    // Verify image was saved
    const fs = await import('fs/promises')
    const stats = await fs.stat(outputPath)
    expect(stats.size).toBeGreaterThan(0)
  })

  test('should handle prompt validation', async () => {
    // Test with invalid params
    const invalidResult = await page.evaluate(async () => {
      const api = (window as Window & { electronAPI: { ai: { validatePrompt: (params: unknown) => Promise<{ valid: boolean; errors?: string[] }> } } }).electronAPI
      return await api.ai.validatePrompt({
        type: 'character_reference',
        // Missing required fields
      })
    })

    expect(invalidResult.valid).toBe(false)
    expect(invalidResult.errors).toBeDefined()

    // Test with valid params
    const validResult = await page.evaluate(async () => {
      const api = (window as Window & { electronAPI: { ai: { validatePrompt: (params: unknown) => Promise<{ valid: boolean; errors?: string[] }> } } }).electronAPI
      return await api.ai.validatePrompt({
        type: 'character_reference',
        style: 'anime',
        character: {
          name: 'Test',
          ageGroup: 'adult',
          hairColor: 'black',
          hairStyle: 'short',
          eyeColor: 'brown'
        }
      })
    })

    expect(validResult.valid).toBe(true)
  })
})

test.describe('AI Service Status (Always Run)', () => {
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

  test('should report AI service status', async () => {
    const status = await page.evaluate(async () => {
      const api = (window as Window & { electronAPI: { ai: { getStatus: () => Promise<{ available: boolean; hasApiKey: boolean; provider: string; model: string }> } } }).electronAPI
      return await api.ai.getStatus()
    })

    console.log('AI Service Status:', status)

    // These properties should always exist
    expect(status).toHaveProperty('available')
    expect(status).toHaveProperty('hasApiKey')
    expect(status).toHaveProperty('provider')
    expect(status).toHaveProperty('model')
  })
})
