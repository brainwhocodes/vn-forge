/**
 * Gemini API Client
 *
 * Client for Google's Gemini API using the official @google/genai SDK.
 * Uses chat-based image generation with responseModalities.
 */

import { GoogleGenAI } from '@google/genai'
import type {
  AspectRatio,
  SafetyLevel,
  AIError,
  AIErrorCode
} from '../../shared/types'

// ============================================================================
// Client Configuration
// ============================================================================

export interface GeminiClientConfig {
  apiKey: string
  model?: string
  timeoutMs?: number
  maxRetries?: number
}

const DEFAULT_CONFIG: Partial<GeminiClientConfig> = {
  model: 'gemini-3-pro-image-preview',
  timeoutMs: 120000,
  maxRetries: 3
}

// ============================================================================
// Gemini Client
// ============================================================================

/**
 * Client for Gemini API image generation using the official SDK
 */
export class GeminiClient {
  private config: Required<GeminiClientConfig>
  private ai: GoogleGenAI

  constructor(config: GeminiClientConfig) {
    this.config = {
      ...DEFAULT_CONFIG,
      ...config
    } as Required<GeminiClientConfig>

    this.ai = new GoogleGenAI({ apiKey: this.config.apiKey })
  }

  /**
   * Generate images using Gemini's chat-based image generation capability
   */
  async generateImages(options: {
    prompt: string
    negativePrompt?: string
    numberOfImages?: number
    aspectRatio?: AspectRatio
    seed?: number
    guidanceScale?: number
    safetyLevel?: SafetyLevel
  }): Promise<{
    images: Array<{ data: Buffer; mimeType: string }>
    seed: number
  }> {
    // Build the full prompt with any modifiers
    let fullPrompt = options.prompt
    if (options.negativePrompt) {
      fullPrompt += `\n\nAvoid: ${options.negativePrompt}`
    }
    if (options.aspectRatio) {
      fullPrompt += `\n\nAspect ratio: ${options.aspectRatio}`
    }

    console.log(`[GeminiClient] Generating image with prompt (first 200 chars): ${fullPrompt.substring(0, 200)}...`)

    let lastError: AIError | undefined
    let attempt = 0
    const maxRetries = this.config.maxRetries ?? 3

    while (attempt < maxRetries) {
      attempt++
      console.log(`[GeminiClient] Attempt ${attempt}/${maxRetries}`)

      try {
        // Use chat-based approach for image generation
        const chat = this.ai.chats.create({
          model: this.config.model,
          config: {
            responseModalities: ['TEXT', 'IMAGE']
          }
        })

        const response = await chat.sendMessage({ message: fullPrompt })

        const images: Array<{ data: Buffer; mimeType: string }> = []

        // Extract images from response parts
        if (response.candidates && response.candidates[0]?.content?.parts) {
          for (const part of response.candidates[0].content.parts) {
            if (part.inlineData) {
              const imageData = part.inlineData.data
              if (imageData) {
                images.push({
                  data: Buffer.from(imageData, 'base64'),
                  mimeType: part.inlineData.mimeType || 'image/png'
                })
              }
            }
          }
        }

        if (images.length === 0) {
          throw this.createError('CONTENT_FILTERED', 'No images were generated (content may have been filtered)')
        }

        console.log(`[GeminiClient] Generated ${images.length} image(s)`)

        return {
          images,
          seed: options.seed ?? Math.floor(Math.random() * 2147483647)
        }
      } catch (error) {
        console.error(`[GeminiClient] Error on attempt ${attempt}:`, error instanceof Error ? error.message : String(error))
        lastError = this.normalizeError(error)

        // Don't retry non-retryable errors
        if (!lastError.retryable) {
          throw lastError
        }

        // Exponential backoff
        if (attempt < maxRetries) {
          const delay = Math.pow(2, attempt) * 1000
          console.log(`[GeminiClient] Waiting ${delay}ms before retry...`)
          await this.delay(delay)
        }
      }
    }

    throw lastError ?? this.createError('UNKNOWN_ERROR', 'Failed after maximum retries')
  }

  /**
   * Check if the API is accessible
   */
  async checkAvailability(): Promise<boolean> {
    try {
      // Use a simple models list request to check API access
      const models = await this.ai.models.list()
      return models !== null
    } catch {
      return false
    }
  }

  /**
   * Normalize various error types to AIError
   */
  private normalizeError(error: unknown): AIError {
    if (this.isAIError(error)) {
      return error
    }

    if (error instanceof Error) {
      const message = error.message.toLowerCase()

      if (message.includes('api key') || message.includes('authentication') || message.includes('401') || message.includes('403')) {
        return this.createError('API_KEY_INVALID', error.message, false)
      }

      if (message.includes('rate') || message.includes('quota') || message.includes('429')) {
        return this.createError('RATE_LIMITED', error.message, true)
      }

      if (message.includes('safety') || message.includes('blocked') || message.includes('filtered')) {
        return this.createError('CONTENT_FILTERED', error.message, false)
      }

      if (message.includes('timeout') || message.includes('timed out')) {
        return this.createError('TIMEOUT', error.message, true)
      }

      if (message.includes('network') || message.includes('fetch') || message.includes('connect')) {
        return this.createError('NETWORK_ERROR', error.message, true)
      }

      return this.createError('UNKNOWN_ERROR', error.message, true)
    }

    return this.createError('UNKNOWN_ERROR', String(error), true)
  }

  /**
   * Type guard for AIError
   */
  private isAIError(error: unknown): error is AIError {
    return (
      typeof error === 'object' &&
      error !== null &&
      'code' in error &&
      'message' in error &&
      'retryable' in error
    )
  }

  /**
   * Create an AIError
   */
  private createError(code: AIErrorCode, message: string, retryable = true): AIError {
    return { code, message, retryable }
  }

  /**
   * Delay helper
   */
  private delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms))
  }

  /**
   * Get the configured model
   */
  get model(): string {
    return this.config.model
  }
}
