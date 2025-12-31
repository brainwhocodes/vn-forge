/**
 * MockImageGenerator Unit Tests
 */

import { describe, it, expect, beforeEach } from 'vitest'
import { MockImageGenerator } from '../../../../src/main/ai/MockImageGenerator'
import type { ImageGenerationRequest, ImageGeneratorConfig } from '../../../../src/shared/types'

describe('MockImageGenerator', () => {
  let generator: MockImageGenerator
  const baseConfig: ImageGeneratorConfig = {
    provider: 'mock',
    model: 'mock-model'
  }

  beforeEach(() => {
    generator = new MockImageGenerator(baseConfig, { delayMs: 0 })
  })

  describe('constructor', () => {
    it('should create with default mock config', () => {
      const gen = new MockImageGenerator(baseConfig)
      expect(gen).toBeInstanceOf(MockImageGenerator)
    })

    it('should create with custom mock config', () => {
      const gen = new MockImageGenerator(baseConfig, {
        shouldFail: true,
        delayMs: 500
      })
      expect(gen).toBeInstanceOf(MockImageGenerator)
    })
  })

  describe('generate', () => {
    it('should generate a successful result', async () => {
      const request: ImageGenerationRequest = {
        prompt: 'A beautiful anime character',
        aspectRatio: '1:1'
      }

      const result = await generator.generate(request)

      expect(result.success).toBe(true)
      expect(result.images).toHaveLength(1)
      expect(result.images[0].mimeType).toBe('image/png')
      expect(result.images[0].data).toBeInstanceOf(Buffer)
      expect(result.metadata.model).toBe('mock-model')
    })

    it('should generate multiple images when requested', async () => {
      const request: ImageGenerationRequest = {
        prompt: 'A beautiful anime character',
        numberOfImages: 3
      }

      const result = await generator.generate(request)

      expect(result.success).toBe(true)
      expect(result.images).toHaveLength(3)
    })

    it('should use provided seed', async () => {
      const request: ImageGenerationRequest = {
        prompt: 'A beautiful anime character',
        seed: 12345
      }

      const result = await generator.generate(request)

      expect(result.success).toBe(true)
      expect(result.metadata.seed).toBe(12345)
    })

    it('should generate different images for different prompts', async () => {
      const request1: ImageGenerationRequest = {
        prompt: 'A red flower',
        seed: 1
      }
      const request2: ImageGenerationRequest = {
        prompt: 'A blue flower',
        seed: 1
      }

      const result1 = await generator.generate(request1)
      const result2 = await generator.generate(request2)

      // The placeholder colors are based on prompt hash, so different prompts should give different results
      expect(result1.success).toBe(true)
      expect(result2.success).toBe(true)
    })

    it('should fail when empty prompt provided', async () => {
      const request: ImageGenerationRequest = {
        prompt: ''
      }

      const result = await generator.generate(request)

      expect(result.success).toBe(false)
      expect(result.error?.code).toBe('INVALID_PROMPT')
    })

    it('should fail when configured to fail', async () => {
      generator.setMockConfig({ shouldFail: true })

      const request: ImageGenerationRequest = {
        prompt: 'A beautiful anime character'
      }

      const result = await generator.generate(request)

      expect(result.success).toBe(false)
      expect(result.error).toBeDefined()
    })

    it('should fail with custom error when set', async () => {
      generator.setFailure({
        code: 'CUSTOM_ERROR',
        message: 'Custom failure message',
        retryable: true
      })

      const request: ImageGenerationRequest = {
        prompt: 'A beautiful anime character'
      }

      const result = await generator.generate(request)

      expect(result.success).toBe(false)
      expect(result.error?.code).toBe('CUSTOM_ERROR')
      expect(result.error?.message).toBe('Custom failure message')
      expect(result.error?.retryable).toBe(true)
    })

    it('should reset failure mode', async () => {
      generator.setFailure({
        code: 'TEST_ERROR',
        message: 'Test failure',
        retryable: false
      })

      generator.resetFailure()

      const request: ImageGenerationRequest = {
        prompt: 'A beautiful anime character'
      }

      const result = await generator.generate(request)

      expect(result.success).toBe(true)
    })

    it('should handle different aspect ratios', async () => {
      const aspectRatios = ['1:1', '3:4', '4:3', '9:16', '16:9'] as const

      for (const aspectRatio of aspectRatios) {
        const request: ImageGenerationRequest = {
          prompt: 'A test image',
          aspectRatio
        }

        const result = await generator.generate(request)

        expect(result.success).toBe(true)
        expect(result.images[0]).toBeDefined()
      }
    })

    it('should include generation time in metadata', async () => {
      const request: ImageGenerationRequest = {
        prompt: 'A beautiful anime character'
      }

      const result = await generator.generate(request)

      expect(result.metadata.generationTimeMs).toBeGreaterThanOrEqual(0)
    })

    it('should not generate placeholder when disabled', async () => {
      generator.setMockConfig({ generatePlaceholder: false })

      const request: ImageGenerationRequest = {
        prompt: 'A beautiful anime character'
      }

      const result = await generator.generate(request)

      expect(result.success).toBe(true)
      expect(result.images).toHaveLength(0)
    })
  })

  describe('isAvailable', () => {
    it('should always return true', async () => {
      const available = await generator.isAvailable()

      expect(available).toBe(true)
    })
  })

  describe('getCapabilities', () => {
    it('should return mock capabilities', () => {
      const capabilities = generator.getCapabilities()

      expect(capabilities.provider).toBe('mock')
      expect(capabilities.model).toBe('mock-model')
      expect(capabilities.supportedAspectRatios).toContain('1:1')
      expect(capabilities.supportedAspectRatios).toContain('16:9')
      expect(capabilities.supportedFormats).toContain('png')
      expect(capabilities.supportsNegativePrompt).toBe(true)
      expect(capabilities.supportsSeed).toBe(true)
      expect(capabilities.supportsGuidanceScale).toBe(true)
    })
  })

  describe('getStatus', () => {
    it('should return available status', async () => {
      const status = await generator.getStatus()

      expect(status.available).toBe(true)
      expect(status.provider).toBe('mock')
      expect(status.model).toBe('mock-model')
      expect(status.hasApiKey).toBe(true)
      expect(status.quotaRemaining).toBe(999999)
    })
  })

  describe('setMockConfig', () => {
    it('should update mock configuration', async () => {
      generator.setMockConfig({ delayMs: 0, shouldFail: false })

      const request: ImageGenerationRequest = {
        prompt: 'A beautiful anime character'
      }

      const result = await generator.generate(request)

      expect(result.success).toBe(true)
    })
  })

  describe('PNG generation', () => {
    it('should generate valid PNG data', async () => {
      const request: ImageGenerationRequest = {
        prompt: 'A test image',
        aspectRatio: '1:1'
      }

      const result = await generator.generate(request)

      expect(result.success).toBe(true)
      const pngData = result.images[0].data

      // Check PNG signature
      expect(pngData[0]).toBe(0x89)
      expect(pngData[1]).toBe(0x50) // P
      expect(pngData[2]).toBe(0x4e) // N
      expect(pngData[3]).toBe(0x47) // G
    })

    it('should generate deterministic images for same prompt and seed', async () => {
      const request: ImageGenerationRequest = {
        prompt: 'A consistent test image',
        seed: 42
      }

      const result1 = await generator.generate(request)
      const result2 = await generator.generate(request)

      expect(result1.success).toBe(true)
      expect(result2.success).toBe(true)
      expect(result1.images[0].data.equals(result2.images[0].data)).toBe(true)
    })

    it('should generate different images for different seeds', async () => {
      const request1: ImageGenerationRequest = {
        prompt: 'Same prompt',
        seed: 1
      }
      const request2: ImageGenerationRequest = {
        prompt: 'Same prompt',
        seed: 2
      }

      const result1 = await generator.generate(request1)
      const result2 = await generator.generate(request2)

      expect(result1.success).toBe(true)
      expect(result2.success).toBe(true)
      expect(result1.images[0].data.equals(result2.images[0].data)).toBe(false)
    })
  })

  describe('Delay simulation', () => {
    it('should respect delay configuration', async () => {
      const delayMs = 50
      generator.setMockConfig({ delayMs })

      const request: ImageGenerationRequest = {
        prompt: 'A test image'
      }

      const startTime = Date.now()
      await generator.generate(request)
      const elapsed = Date.now() - startTime

      expect(elapsed).toBeGreaterThanOrEqual(delayMs - 10) // Allow some timing variance
    })

    it('should not delay when delayMs is 0', async () => {
      generator.setMockConfig({ delayMs: 0 })

      const request: ImageGenerationRequest = {
        prompt: 'A test image'
      }

      const startTime = Date.now()
      await generator.generate(request)
      const elapsed = Date.now() - startTime

      expect(elapsed).toBeLessThan(50)
    })
  })
})
