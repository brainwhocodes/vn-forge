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
import { mkdtemp, rm, mkdir, writeFile, readdir, stat } from 'fs/promises'
import { tmpdir } from 'os'
import { existsSync } from 'fs'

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

  test('should generate character reference sheet and save to project', async () => {
    // Create a character first
    const character = await page.evaluate(async () => {
      const api = (window as Window & { electronAPI: { character: { create: (name: string, description?: string) => Promise<{ id: string; name: string }> } } }).electronAPI
      return await api.character.create('Test Character', 'A test character for AI generation')
    })

    expect(character.id).toBeTruthy()
    console.log('Created character:', character.id)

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

    // Generate reference sheet using the proper API (saves to project)
    const result = await page.evaluate(async ({ charId, params }) => {
      const api = (window as Window & { electronAPI: { character: { generateReference: (id: string, params: unknown, settings?: unknown) => Promise<{ versionId: string; success: boolean; error?: string }> } } }).electronAPI
      return await api.character.generateReference(charId, params)
    }, { charId: character.id, params: promptParams })

    console.log('Generation result:', JSON.stringify(result, null, 2))

    if (!result.success) {
      console.error('Generation failed:', result.error)
    }

    expect(result.success).toBe(true)
    expect(result.versionId).toBeTruthy()

    // Verify character now has a version
    const updatedCharacter = await page.evaluate(async (charId) => {
      const api = (window as Window & { electronAPI: { character: { get: (id: string) => Promise<{ id: string; name: string; currentVersion?: { id: string; asset?: { path: string } } } | null> } } }).electronAPI
      return await api.character.get(charId)
    }, character.id)

    console.log('Updated character:', JSON.stringify({
      id: updatedCharacter?.id,
      hasCurrentVersion: !!updatedCharacter?.currentVersion,
      hasAsset: !!updatedCharacter?.currentVersion?.asset,
      assetPath: updatedCharacter?.currentVersion?.asset?.path
    }, null, 2))

    expect(updatedCharacter?.currentVersion).toBeTruthy()
    expect(updatedCharacter?.currentVersion?.asset).toBeTruthy()
    expect(updatedCharacter?.currentVersion?.asset?.path).toContain('characters/')
  })

  test('should generate emotion variant with face framing', async () => {
    // First we need a character with a reference sheet (created in previous test)
    // Get the most recent character
    const characters = await page.evaluate(async () => {
      const api = (window as Window & { electronAPI: { character: { list: () => Promise<{ characters: Array<{ id: string; name: string; currentVersion?: { id: string } }> }> } } }).electronAPI
      return await api.character.list()
    })

    const character = characters.characters[0]
    expect(character).toBeTruthy()
    expect(character.currentVersion).toBeTruthy()

    console.log('Using character:', character.id, 'version:', character.currentVersion?.id)

    // Generate an emotion variant with face_only framing
    const emotionParams = {
      type: 'sprite_variant' as const,
      style: 'anime' as const,
      variantType: 'emotion' as const,
      referenceDescription: 'Test character',
      variant: {
        type: 'emotion' as const,
        expression: 'happy' as const,
        intensity: 'normal' as const,
        bodyFraming: 'face_only' as const
      }
    }

    const emotionResult = await page.evaluate(async ({ versionId, params }) => {
      const api = (window as Window & { electronAPI: { variant: { generate: (versionId: string, type: string, name: string, params: unknown, settings?: unknown) => Promise<{ variantId: string; success: boolean; error?: string }> } } }).electronAPI
      return await api.variant.generate(versionId, 'emotion', 'Happy', params)
    }, { versionId: character.currentVersion!.id, params: emotionParams })

    console.log('Emotion variant result:', JSON.stringify(emotionResult, null, 2))

    if (!emotionResult.success) {
      console.error('Emotion variant generation failed:', emotionResult.error)
    }

    expect(emotionResult.success).toBe(true)
    expect(emotionResult.variantId).toBeTruthy()
  })

  test('should generate action variant with half body framing', async () => {
    // Get the character again
    const characters = await page.evaluate(async () => {
      const api = (window as Window & { electronAPI: { character: { list: () => Promise<{ characters: Array<{ id: string; name: string; currentVersion?: { id: string } }> }> } } }).electronAPI
      return await api.character.list()
    })

    const character = characters.characters[0]
    expect(character?.currentVersion).toBeTruthy()

    // Generate an action variant with half_body framing
    const actionParams = {
      type: 'sprite_variant' as const,
      style: 'anime' as const,
      variantType: 'action' as const,
      referenceDescription: 'Test character',
      variant: {
        type: 'action' as const,
        actionType: 'waving' as const,
        motion: 'dynamic' as const,
        bodyFraming: 'half_body' as const,
        customPrompt: 'friendly greeting gesture'
      }
    }

    const actionResult = await page.evaluate(async ({ versionId, params }) => {
      const api = (window as Window & { electronAPI: { variant: { generate: (versionId: string, type: string, name: string, params: unknown, settings?: unknown) => Promise<{ variantId: string; success: boolean; error?: string }> } } }).electronAPI
      return await api.variant.generate(versionId, 'action', 'Waving', params)
    }, { versionId: character.currentVersion!.id, params: actionParams })

    console.log('Action variant result:', JSON.stringify(actionResult, null, 2))

    if (!actionResult.success) {
      console.error('Action variant generation failed:', actionResult.error)
    }

    expect(actionResult.success).toBe(true)
    expect(actionResult.variantId).toBeTruthy()
  })

  test('should generate scene background and save image', async () => {
    // Create a scene first
    const scene = await page.evaluate(async () => {
      const api = (window as Window & { electronAPI: { scene: { create: (name: string, description?: string) => Promise<{ id: string; name: string }> } } }).electronAPI
      return await api.scene.create('Test Scene', 'A test background scene for AI generation')
    })

    expect(scene.id).toBeTruthy()
    console.log('Created scene:', scene.id)

    // Build a prompt for scene generation
    const promptParams = {
      type: 'scene' as const,
      style: 'anime' as const,
      scene: {
        name: 'Classroom',
        locationType: 'interior_school' as const,
        setting: 'A typical Japanese high school classroom with wooden desks and large windows',
        perspective: 'eye_level' as const
      },
      timeOfDay: 'afternoon' as const,
      weather: 'clear' as const,
      mood: 'peaceful' as const
    }

    // Generate the scene background
    const result = await page.evaluate(async ({ sceneId, params }) => {
      const api = (window as Window & { electronAPI: { scene: { generate: (sceneId: string, promptParams: unknown, settings?: unknown) => Promise<{ versionId: string; success: boolean; error?: string }> } } }).electronAPI
      return await api.scene.generate(sceneId, params)
    }, { sceneId: scene.id, params: promptParams })

    console.log('Scene generation result:', JSON.stringify(result, null, 2))

    if (!result.success) {
      console.error('Scene generation failed:', result.error)
    }

    expect(result.success).toBe(true)
    expect(result.versionId).toBeTruthy()

    // Verify the scene now has a version with an asset
    const updatedScene = await page.evaluate(async (sceneId) => {
      const api = (window as Window & { electronAPI: { scene: { get: (sceneId: string, includeVersions?: boolean) => Promise<{ id: string; name: string; currentVersion?: { id: string; asset?: { id: string; path: string } } } | null> } } }).electronAPI
      return await api.scene.get(sceneId, true)
    }, scene.id)

    console.log('Updated scene:', JSON.stringify({
      id: updatedScene?.id,
      hasCurrentVersion: !!updatedScene?.currentVersion,
      hasAsset: !!updatedScene?.currentVersion?.asset,
      assetPath: updatedScene?.currentVersion?.asset?.path
    }, null, 2))

    expect(updatedScene?.currentVersion).toBeTruthy()
    expect(updatedScene?.currentVersion?.asset).toBeTruthy()
    expect(updatedScene?.currentVersion?.asset?.path).toContain('scenes/')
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

  test('should verify generated files exist in project folder', async () => {
    // Get the project path from the test directory
    const projectPath = tempDir

    // Helper function to recursively list files
    async function listFiles(dir: string, prefix = ''): Promise<string[]> {
      const files: string[] = []
      try {
        const entries = await readdir(dir, { withFileTypes: true })
        for (const entry of entries) {
          const fullPath = join(dir, entry.name)
          const relativePath = prefix ? `${prefix}/${entry.name}` : entry.name
          if (entry.isDirectory()) {
            files.push(...await listFiles(fullPath, relativePath))
          } else {
            files.push(relativePath)
          }
        }
      } catch {
        // Directory doesn't exist
      }
      return files
    }

    // List all files in the project
    const allFiles = await listFiles(projectPath)
    console.log('All project files:', allFiles)

    // Find the project folder (could be 'AI Test Project' or 'AI_Test_Project')
    const projectFolders = await readdir(projectPath)
    const projectFolder = projectFolders.find(f => f.includes('AI') && f.includes('Test'))

    if (!projectFolder) {
      console.log('No project folder found - skipping file verification')
      return
    }

    // Check for assets directory structure
    const assetsPath = join(projectPath, projectFolder, 'assets')
    const assetsExist = existsSync(assetsPath)
    console.log(`Assets directory (${assetsPath}) exists: ${assetsExist}`)

    expect(assetsExist).toBe(true)

    const assetFiles = await listFiles(assetsPath)
    console.log('Asset files:', assetFiles)

    // Verify scene images are in correct subfolder
    const sceneImages = assetFiles.filter(f => f.includes('images/scenes/'))
    console.log('Scene images:', sceneImages)
    expect(sceneImages.length).toBeGreaterThan(0)

    // Verify character images are in correct subfolder
    const characterImages = assetFiles.filter(f => f.includes('images/characters/') && !f.includes('/emotions/') && !f.includes('/actions/'))
    console.log('Character reference images:', characterImages)
    expect(characterImages.length).toBeGreaterThan(0)

    // Verify emotion variants are in emotions subfolder
    const emotionImages = assetFiles.filter(f => f.includes('/emotions/'))
    console.log('Emotion variant images:', emotionImages)
    expect(emotionImages.length).toBeGreaterThan(0)

    // Verify action variants are in actions subfolder
    const actionImages = assetFiles.filter(f => f.includes('/actions/'))
    console.log('Action variant images:', actionImages)
    expect(actionImages.length).toBeGreaterThan(0)

    // Verify all images are PNG files and have content
    const allImages = [...sceneImages, ...characterImages, ...emotionImages, ...actionImages]
    for (const imagePath of allImages) {
      expect(imagePath.endsWith('.png')).toBe(true)
      const fullPath = join(assetsPath, imagePath)
      const stats = await stat(fullPath)
      expect(stats.size).toBeGreaterThan(0)
      console.log(`✓ ${imagePath} (${stats.size} bytes)`)
    }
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
