/**
 * Gemini Image Generator
 *
 * Implementation of ImageGenerator using Google's Gemini API with Imagen 3.
 */

import { BaseImageGenerator } from './ImageGenerator'
import { GeminiClient } from './GeminiClient'
import type {
  ImageGenerationRequest,
  ImageGenerationResult,
  GeneratorCapabilities,
  ImageGeneratorConfig,
  AIServiceStatus,
  GeneratedImage,
  AspectRatio
} from '../../shared/types'

/**
 * Image generator implementation using Gemini API
 */
export class GeminiImageGenerator extends BaseImageGenerator {
  private client: GeminiClient | null = null
  private lastError: { code: string; message: string } | null = null

  constructor(config: ImageGeneratorConfig) {
    super({
      ...config,
      provider: 'gemini',
      model: config.model ?? 'gemini-3-pro-image-preview'
    })
  }

  /**
   * Initialize the client (lazy initialization)
   */
  private getClient(): GeminiClient {
    if (!this.client) {
      if (!this.config.apiKey) {
        throw {
          code: 'API_KEY_MISSING',
          message: 'Gemini API key is not configured',
          retryable: false
        }
      }

      this.client = new GeminiClient({
        apiKey: this.config.apiKey,
        model: this.config.model,
        timeoutMs: this.config.timeoutMs,
        maxRetries: this.config.maxRetries
      })
    }

    return this.client
  }

  /**
   * Generate images from a request
   */
  async generate(request: ImageGenerationRequest): Promise<ImageGenerationResult> {
    const startTime = Date.now()

    // Validate the prompt
    const validation = this.validatePrompt(request.prompt)
    if (!validation.valid) {
      return {
        success: false,
        images: [],
        metadata: {
          model: this.config.model ?? 'gemini-3-pro-image-preview',
          seed: request.seed ?? 0,
          generationTimeMs: 0,
          safetyFiltered: false
        },
        error: {
          code: 'INVALID_PROMPT',
          message: validation.errors.join('; '),
          retryable: false
        }
      }
    }

    // Apply defaults
    const normalizedRequest = this.applyDefaults(request)
    const seed = this.ensureSeed(normalizedRequest)

    try {
      const client = this.getClient()
      const result = await client.generateImages({
        prompt: normalizedRequest.prompt,
        negativePrompt: normalizedRequest.negativePrompt,
        numberOfImages: normalizedRequest.numberOfImages,
        aspectRatio: normalizedRequest.aspectRatio,
        seed,
        guidanceScale: normalizedRequest.guidanceScale,
        safetyLevel: normalizedRequest.safetyLevel
      })

      // Convert to GeneratedImage format
      const images: GeneratedImage[] = result.images.map(img => {
        const dimensions = this.getImageDimensions(normalizedRequest.aspectRatio ?? '1:1')
        return {
          data: img.data,
          mimeType: img.mimeType,
          width: dimensions.width,
          height: dimensions.height
        }
      })

      this.lastError = null

      return {
        success: true,
        images,
        metadata: {
          model: this.config.model ?? 'gemini-3-pro-image-preview',
          seed: result.seed,
          generationTimeMs: Date.now() - startTime,
          safetyFiltered: false
        }
      }
    } catch (error) {
      const aiError = this.normalizeError(error)
      this.lastError = { code: aiError.code, message: aiError.message }

      return {
        success: false,
        images: [],
        metadata: {
          model: this.config.model ?? 'gemini-3-pro-image-preview',
          seed,
          generationTimeMs: Date.now() - startTime,
          safetyFiltered: aiError.code === 'CONTENT_FILTERED'
        },
        error: aiError
      }
    }
  }

  /**
   * Check if the generator is available
   */
  async isAvailable(): Promise<boolean> {
    if (!this.config.apiKey) {
      return false
    }

    try {
      const client = this.getClient()
      return await client.checkAvailability()
    } catch {
      return false
    }
  }

  /**
   * Get the capabilities of this generator
   */
  getCapabilities(): GeneratorCapabilities {
    return {
      provider: 'gemini',
      model: this.config.model ?? 'gemini-3-pro-image-preview',
      supportedAspectRatios: ['1:1', '3:4', '4:3', '9:16', '16:9'],
      supportedFormats: ['png', 'jpeg', 'webp'],
      supportsNegativePrompt: true,
      supportsSeed: true,
      supportsGuidanceScale: true,
      maxPromptLength: 4096
    }
  }

  /**
   * Get the current status
   */
  async getStatus(): Promise<AIServiceStatus> {
    const hasApiKey = !!this.config.apiKey
    const available = hasApiKey ? await this.isAvailable() : false

    return {
      available,
      provider: 'gemini',
      model: this.config.model ?? 'gemini-3-pro-image-preview',
      hasApiKey,
      lastError: this.lastError
        ? {
            code: this.lastError.code as any,
            message: this.lastError.message,
            retryable: false
          }
        : undefined
    }
  }

  /**
   * Get image dimensions for an aspect ratio
   */
  private getImageDimensions(aspectRatio: AspectRatio): { width: number; height: number } {
    // Imagen 3 generates at these dimensions
    const dimensions: Record<AspectRatio, { width: number; height: number }> = {
      '1:1': { width: 1024, height: 1024 },
      '3:4': { width: 896, height: 1152 },
      '4:3': { width: 1152, height: 896 },
      '9:16': { width: 768, height: 1344 },
      '16:9': { width: 1344, height: 768 }
    }

    return dimensions[aspectRatio] ?? dimensions['1:1']
  }

  /**
   * Normalize error to AIError format
   */
  private normalizeError(error: unknown): {
    code: string
    message: string
    retryable: boolean
  } {
    if (
      typeof error === 'object' &&
      error !== null &&
      'code' in error &&
      'message' in error
    ) {
      return error as { code: string; message: string; retryable: boolean }
    }

    if (error instanceof Error) {
      return {
        code: 'UNKNOWN_ERROR',
        message: error.message,
        retryable: true
      }
    }

    return {
      code: 'UNKNOWN_ERROR',
      message: String(error),
      retryable: true
    }
  }
}
