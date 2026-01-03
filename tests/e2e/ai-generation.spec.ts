/**
 * AI Image Generation E2E Tests
 *
 * Tests actual image generation using the Gemini API.
 * Skipped by default - run with RUN_AI_TESTS=1 to enable.
 * Each test is independent and sets up its own data.
 */

import { test, expect, createProject, type WindowWithAPI } from './fixtures'
import { join, dirname } from 'path'
import { fileURLToPath } from 'url'
import { mkdir, readdir, stat } from 'fs/promises'
import { existsSync } from 'fs'

const __filename = fileURLToPath(import.meta.url)
const __dirname = dirname(__filename)

const runAiTests = process.env.RUN_AI_TESTS === '1' || process.env.RUN_AI_TESTS === 'true'

test.describe('AI Image Generation', () => {
  test.skip(!runAiTests, 'Skipping AI tests - set RUN_AI_TESTS=1 to enable')

  test.beforeEach(async ({ page, tempDir }) => {
    await mkdir(join(__dirname, 'output'), { recursive: true })
    await createProject(page, 'AI Test', tempDir)
    await page.waitForTimeout(300)
  })

  test('should have AI service available with API key', async ({ page }) => {
    const status = await page.evaluate(async () => {
      const api = (window as WindowWithAPI).electronAPI
      return api.ai.getStatus()
    })

    expect(status.hasApiKey).toBe(true)
    expect(status.provider).toBe('gemini')
  })

  test('should generate character reference sheet', async ({ page }) => {
    // Create character
    const character = await page.evaluate(async () => {
      const api = (window as WindowWithAPI).electronAPI
      return api.character.create('Test Character', 'AI generation test')
    })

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

    const result = await page.evaluate(async ({ charId, params }) => {
      const api = (window as WindowWithAPI).electronAPI
      return api.character.generateReference(charId, params)
    }, { charId: character.id, params: promptParams })

    expect(result.success).toBe(true)
    expect(result.versionId).toBeTruthy()

    // Verify asset was created
    const updated = await page.evaluate(async (id) => {
      const api = (window as WindowWithAPI).electronAPI
      return api.character.get(id)
    }, character.id)

    expect(updated?.currentVersion?.asset?.path).toContain('characters/')
  })

  test('should generate character full body sprite', async ({ page }) => {
    // Create character
    const character = await page.evaluate(async () => {
      const api = (window as WindowWithAPI).electronAPI
      return api.character.create('Full Body Character', 'Full body sprite test')
    })

    const promptParams = {
      type: 'character_full_body' as const,
      style: 'anime' as const,
      qualityModifiers: ['high_detail', 'clean_lines'] as const,
      character: {
        name: 'Full Body Character',
        ageGroup: 'young_adult' as const,
        hairColor: 'purple',
        hairStyle: 'short wavy hair',
        eyeColor: 'amber',
        defaultOutfit: {
          name: 'casual',
          topwear: 'black sweater',
          bottomwear: 'grey skirt',
          style: 'casual' as const
        }
      },
      pose: 'standing' as const,
      expression: 'neutral' as const,
      backgroundType: 'solid_white' as const
    }

    const result = await page.evaluate(async ({ charId, params }) => {
      const api = (window as WindowWithAPI).electronAPI
      return api.character.generateReference(charId, params)
    }, { charId: character.id, params: promptParams })

    expect(result.success).toBe(true)
    expect(result.versionId).toBeTruthy()

    // Verify asset was created
    const updated = await page.evaluate(async (id) => {
      const api = (window as WindowWithAPI).electronAPI
      return api.character.get(id)
    }, character.id)

    expect(updated?.currentVersion?.asset?.path).toContain('characters/')

    // Verify the prompt params contain full body type
    const version = updated?.currentVersion
    expect(version?.parsedPromptParams?.type).toBe('character_full_body')
  })

  test('should generate both reference and full body for same character', async ({ page }) => {
    // Create character
    const character = await page.evaluate(async () => {
      const api = (window as WindowWithAPI).electronAPI
      return api.character.create('Multi-Type Character', 'Test both generation types')
    })

    // Shared character description
    const characterDesc = {
      name: 'Multi-Type Character',
      ageGroup: 'young_adult' as const,
      hairColor: 'silver',
      hairStyle: 'long ponytail',
      eyeColor: 'violet',
      defaultOutfit: {
        name: 'school uniform',
        topwear: 'white blouse with blazer',
        bottomwear: 'plaid skirt',
        style: 'school' as const
      }
    }

    // Generate reference sheet first
    const referenceParams = {
      type: 'character_reference' as const,
      style: 'anime' as const,
      qualityModifiers: ['high_detail', 'clean_lines'] as const,
      character: characterDesc,
      views: ['front', 'side'] as const,
      expressions: ['neutral', 'happy'] as const
    }

    console.log('Generating reference sheet...')
    const refResult = await page.evaluate(async ({ charId, params }) => {
      const api = (window as WindowWithAPI).electronAPI
      return api.character.generateReference(charId, params)
    }, { charId: character.id, params: referenceParams })

    expect(refResult.success).toBe(true)
    expect(refResult.versionId).toBeTruthy()
    console.log('Reference sheet generated:', refResult.versionId)

    // Verify reference was created correctly
    let updated = await page.evaluate(async (id) => {
      const api = (window as WindowWithAPI).electronAPI
      return api.character.get(id)
    }, character.id)

    expect(updated?.currentVersion?.parsedPromptParams?.type).toBe('character_reference')
    const refVersionId = updated?.currentVersion?.id

    // Now generate full body using same character attributes
    const fullBodyParams = {
      type: 'character_full_body' as const,
      style: 'anime' as const,
      qualityModifiers: ['high_detail', 'clean_lines'] as const,
      character: characterDesc,
      pose: 'standing' as const,
      expression: 'neutral' as const,
      backgroundType: 'solid_white' as const
    }

    console.log('Generating full body sprite...')
    const fbResult = await page.evaluate(async ({ charId, params }) => {
      const api = (window as WindowWithAPI).electronAPI
      return api.character.generateReference(charId, params)
    }, { charId: character.id, params: fullBodyParams })

    expect(fbResult.success).toBe(true)
    expect(fbResult.versionId).toBeTruthy()
    console.log('Full body sprite generated:', fbResult.versionId)

    // Verify full body was created correctly
    updated = await page.evaluate(async (id) => {
      const api = (window as WindowWithAPI).electronAPI
      return api.character.get(id)
    }, character.id)

    expect(updated?.currentVersion?.parsedPromptParams?.type).toBe('character_full_body')
    const fbVersionId = updated?.currentVersion?.id

    // Verify both versions exist and are different
    expect(fbVersionId).not.toBe(refVersionId)

    // Verify we now have 2 versions
    const versions = await page.evaluate(async (id) => {
      const api = (window as WindowWithAPI).electronAPI
      return api.character.getVersions(id)
    }, character.id)

    expect(versions.length).toBe(2)

    // Verify each version has the correct type
    const types = versions.map(v => v.parsedPromptParams?.type)
    expect(types).toContain('character_reference')
    expect(types).toContain('character_full_body')

    console.log('Both generation types verified successfully')
  })

  test('should verify full body prompt is built correctly', async ({ page }) => {
    // Create character
    const character = await page.evaluate(async () => {
      const api = (window as WindowWithAPI).electronAPI
      return api.character.create('Prompt Test Character', 'Test prompt building')
    })

    // Test full body params with all options
    const fullBodyParams = {
      type: 'character_full_body' as const,
      style: 'anime' as const,
      qualityModifiers: ['high_detail', 'sharp_focus'] as const,
      character: {
        name: 'Prompt Test Character',
        ageGroup: 'teen' as const,
        gender: 'female' as const,
        bodyType: 'slim' as const,
        height: 'average' as const,
        hairColor: 'pink',
        hairStyle: 'long twintails',
        hairLength: 'very_long' as const,
        eyeColor: 'red',
        skinTone: 'fair',
        distinguishingFeatures: ['ribbon in hair', 'small fangs'],
        accessories: ['choker necklace'],
        defaultOutfit: {
          name: 'gothic lolita',
          topwear: 'black frilly blouse',
          bottomwear: 'puffy black skirt',
          footwear: 'platform boots',
          style: 'fantasy' as const
        }
      },
      pose: 'idle' as const,
      expression: 'smirking' as const,
      backgroundType: 'solid_green' as const
    }

    console.log('Testing full body generation with all params...')
    const result = await page.evaluate(async ({ charId, params }) => {
      const api = (window as WindowWithAPI).electronAPI
      return api.character.generateReference(charId, params)
    }, { charId: character.id, params: fullBodyParams })

    console.log('Generation result:', result)
    expect(result.success).toBe(true)
    expect(result.versionId).toBeTruthy()

    // Verify the stored params match what we sent
    const updated = await page.evaluate(async (id) => {
      const api = (window as WindowWithAPI).electronAPI
      return api.character.get(id)
    }, character.id)

    const storedParams = updated?.currentVersion?.parsedPromptParams
    expect(storedParams?.type).toBe('character_full_body')
    expect(storedParams?.style).toBe('anime')
    expect(storedParams?.character?.hairColor).toBe('pink')
    expect(storedParams?.pose).toBe('idle')
    expect(storedParams?.expression).toBe('smirking')
    expect(storedParams?.backgroundType).toBe('solid_green')

    console.log('Full body params stored correctly')
  })

  test('should generate emotion variant with face framing', async ({ page }) => {
    // Setup: create character with reference
    const character = await page.evaluate(async () => {
      const api = (window as WindowWithAPI).electronAPI
      const char = await api.character.create('Emotion Test Char')
      await api.character.generateReference(char.id, {
        type: 'character_reference',
        style: 'anime',
        character: {
          name: 'Emotion Test Char',
          ageGroup: 'young_adult',
          hairColor: 'red',
          hairStyle: 'short',
          eyeColor: 'blue'
        }
      })
      return api.character.get(char.id)
    })

    expect(character?.currentVersion?.id).toBeTruthy()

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

    const result = await page.evaluate(async ({ versionId, params }) => {
      const api = (window as WindowWithAPI).electronAPI
      return api.variant.generate(versionId, 'emotion', 'Happy', params)
    }, { versionId: character!.currentVersion!.id, params: emotionParams })

    expect(result.success).toBe(true)
    expect(result.variantId).toBeTruthy()
  })

  test('should generate action variant with half body framing', async ({ page }) => {
    // Setup: create character with reference
    const character = await page.evaluate(async () => {
      const api = (window as WindowWithAPI).electronAPI
      const char = await api.character.create('Action Test Char')
      await api.character.generateReference(char.id, {
        type: 'character_reference',
        style: 'anime',
        character: {
          name: 'Action Test Char',
          ageGroup: 'adult',
          hairColor: 'black',
          hairStyle: 'ponytail',
          eyeColor: 'brown'
        }
      })
      return api.character.get(char.id)
    })

    expect(character?.currentVersion?.id).toBeTruthy()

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

    const result = await page.evaluate(async ({ versionId, params }) => {
      const api = (window as WindowWithAPI).electronAPI
      return api.variant.generate(versionId, 'action', 'Waving', params)
    }, { versionId: character!.currentVersion!.id, params: actionParams })

    expect(result.success).toBe(true)
    expect(result.variantId).toBeTruthy()
  })

  test('should generate scene background', async ({ page }) => {
    const scene = await page.evaluate(async () => {
      const api = (window as WindowWithAPI).electronAPI
      return api.scene.create('Test Scene', 'AI generation test')
    })

    const promptParams = {
      type: 'scene' as const,
      style: 'anime' as const,
      scene: {
        name: 'Classroom',
        locationType: 'interior_school' as const,
        setting: 'A typical Japanese high school classroom',
        perspective: 'eye_level' as const
      },
      timeOfDay: 'afternoon' as const,
      weather: 'clear' as const,
      mood: 'peaceful' as const
    }

    const result = await page.evaluate(async ({ sceneId, params }) => {
      const api = (window as WindowWithAPI).electronAPI
      return api.scene.generate(sceneId, params)
    }, { sceneId: scene.id, params: promptParams })

    expect(result.success).toBe(true)
    expect(result.versionId).toBeTruthy()

    const updated = await page.evaluate(async (id) => {
      const api = (window as WindowWithAPI).electronAPI
      return api.scene.get(id, true)
    }, scene.id)

    expect(updated?.currentVersion?.asset?.path).toContain('scenes/')
  })

  test('should validate prompt parameters', async ({ page }) => {
    const invalid = await page.evaluate(async () => {
      const api = (window as WindowWithAPI).electronAPI
      return api.ai.validatePrompt({ type: 'character_reference' })
    })

    expect(invalid.valid).toBe(false)
    expect(invalid.errors).toBeDefined()

    const valid = await page.evaluate(async () => {
      const api = (window as WindowWithAPI).electronAPI
      return api.ai.validatePrompt({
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

    expect(valid.valid).toBe(true)
  })

  test('should organize generated files in correct folders', async ({ page, tempDir }) => {
    // Generate character, variants, and scene
    await page.evaluate(async () => {
      const api = (window as WindowWithAPI).electronAPI

      // Character with reference
      const char = await api.character.create('Folder Test Char')
      const genResult = await api.character.generateReference(char.id, {
        type: 'character_reference',
        style: 'anime',
        character: {
          name: 'Folder Test',
          ageGroup: 'adult',
          hairColor: 'silver',
          hairStyle: 'long',
          eyeColor: 'purple'
        }
      })

      const updated = await api.character.get(char.id)
      const versionId = updated?.currentVersion?.id

      if (versionId) {
        // Emotion variant
        await api.variant.generate(versionId, 'emotion', 'Sad', {
          type: 'sprite_variant',
          style: 'anime',
          variantType: 'emotion',
          referenceDescription: 'test',
          variant: { type: 'emotion', expression: 'sad', bodyFraming: 'face_only' }
        })

        // Action variant
        await api.variant.generate(versionId, 'action', 'Run', {
          type: 'sprite_variant',
          style: 'anime',
          variantType: 'action',
          referenceDescription: 'test',
          variant: { type: 'action', actionType: 'running', motion: 'dynamic', bodyFraming: 'full_body' }
        })
      }

      // Scene
      const scene = await api.scene.create('Folder Test Scene')
      await api.scene.generate(scene.id, {
        type: 'scene',
        style: 'anime',
        scene: { name: 'Test', locationType: 'exterior_nature', setting: 'Forest' }
      })
    })

    // Helper to list files recursively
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
      } catch { /* empty */ }
      return files
    }

    // Find project folder
    const folders = await readdir(tempDir)
    const projectFolder = folders.find(f => f.includes('AI') && f.includes('Test'))
    expect(projectFolder).toBeTruthy()

    const assetsPath = join(tempDir, projectFolder!, 'assets')
    expect(existsSync(assetsPath)).toBe(true)

    const files = await listFiles(assetsPath)

    // Verify folder structure
    const sceneImages = files.filter(f => f.includes('images/scenes/'))
    const characterImages = files.filter(f => f.includes('images/characters/') && !f.includes('/emotions/') && !f.includes('/actions/'))
    const emotionImages = files.filter(f => f.includes('/emotions/'))
    const actionImages = files.filter(f => f.includes('/actions/'))

    expect(sceneImages.length).toBeGreaterThan(0)
    expect(characterImages.length).toBeGreaterThan(0)
    expect(emotionImages.length).toBeGreaterThan(0)
    expect(actionImages.length).toBeGreaterThan(0)

    // All images should be PNGs with content
    for (const file of [...sceneImages, ...characterImages, ...emotionImages, ...actionImages]) {
      expect(file.endsWith('.png')).toBe(true)
      const stats = await stat(join(assetsPath, file))
      expect(stats.size).toBeGreaterThan(0)
    }
  })
})

test.describe('AI Service Status', () => {
  test('should report AI service status', async ({ page }) => {
    const status = await page.evaluate(async () => {
      const api = (window as WindowWithAPI).electronAPI
      return api.ai.getStatus()
    })

    expect(status).toHaveProperty('available')
    expect(status).toHaveProperty('hasApiKey')
    expect(status).toHaveProperty('provider')
    expect(status).toHaveProperty('model')
  })
})

test.describe('Scene Generation with SQL and File Verification', () => {
  test.skip(!runAiTests, 'Skipping AI tests - set RUN_AI_TESTS=1 to enable')

  test.beforeEach(async ({ page, tempDir }) => {
    await mkdir(join(__dirname, 'output'), { recursive: true })
    await createProject(page, 'Scene SQL Test', tempDir)
    await page.waitForTimeout(300)
  })

  test('should generate scene and verify database records and file assets', async ({ page, tempDir }) => {
    // Step 1: Create a scene
    const scene = await page.evaluate(async () => {
      const api = (window as WindowWithAPI).electronAPI
      return api.scene.create('Test Background', 'A classroom scene for testing')
    })

    expect(scene.id).toBeTruthy()
    expect(scene.name).toBe('Test Background')
    console.log(`Created scene with ID: ${scene.id}`)

    // Step 2: Generate the scene background using Gemini API
    const promptParams = {
      type: 'scene' as const,
      style: 'anime' as const,
      scene: {
        name: 'Classroom',
        locationType: 'interior_school' as const,
        setting: 'A typical Japanese high school classroom with desks, blackboard, and windows',
        perspective: 'eye_level' as const
      },
      timeOfDay: 'afternoon' as const,
      weather: 'clear' as const,
      mood: 'peaceful' as const
    }

    console.log('Generating scene background via Gemini API...')
    const result = await page.evaluate(async ({ sceneId, params }) => {
      const api = (window as WindowWithAPI).electronAPI
      return api.scene.generate(sceneId, params)
    }, { sceneId: scene.id, params: promptParams })

    console.log('Generation result:', result)
    expect(result.success).toBe(true)
    expect(result.versionId).toBeTruthy()

    // Step 3: Verify database records by fetching the scene with versions
    const updatedScene = await page.evaluate(async (id) => {
      const api = (window as WindowWithAPI).electronAPI
      return api.scene.get(id, true)
    }, scene.id)

    console.log('Updated scene from database:', JSON.stringify(updatedScene, null, 2))

    expect(updatedScene).not.toBeNull()
    expect(updatedScene?.currentVersion).toBeTruthy()
    expect(updatedScene?.currentVersion?.id).toBe(result.versionId)
    expect(updatedScene?.currentVersion?.asset).toBeTruthy()
    expect(updatedScene?.currentVersion?.asset?.path).toContain('scenes/')
    expect(updatedScene?.currentVersion?.asset?.path).toContain('.png')

    // Step 4: Verify file exists on disk
    const folders = await readdir(tempDir)
    const projectFolder = folders.find(f => f.includes('Scene') && f.includes('SQL'))
    expect(projectFolder).toBeTruthy()

    const assetsPath = join(tempDir, projectFolder!, 'assets')
    expect(existsSync(assetsPath)).toBe(true)

    // Find scene image files
    async function findFiles(dir: string, pattern: string): Promise<string[]> {
      const files: string[] = []
      try {
        const entries = await readdir(dir, { withFileTypes: true })
        for (const entry of entries) {
          const fullPath = join(dir, entry.name)
          if (entry.isDirectory()) {
            files.push(...await findFiles(fullPath, pattern))
          } else if (entry.name.includes(pattern) || fullPath.includes(pattern)) {
            files.push(fullPath)
          }
        }
      } catch { /* ignore */ }
      return files
    }

    const sceneFiles = await findFiles(assetsPath, 'scenes')
    console.log('Found scene files:', sceneFiles)
    expect(sceneFiles.length).toBeGreaterThan(0)

    // Verify file has content (not empty)
    for (const file of sceneFiles) {
      if (file.endsWith('.png')) {
        const stats = await stat(file)
        console.log(`File ${file} size: ${stats.size} bytes`)
        expect(stats.size).toBeGreaterThan(1000) // Should be at least 1KB for a real image
      }
    }

    console.log('✓ Scene generation verified: API returned image, database updated, file saved to disk')
  })
})
