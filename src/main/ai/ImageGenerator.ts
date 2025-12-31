/**
 * ImageGenerator Abstract Interface
 *
 * Defines the contract for all image generation implementations.
 * Implementations include GeminiImageGenerator and MockImageGenerator.
 */

import type {
  ImageGenerationRequest,
  ImageGenerationResult,
  GeneratorCapabilities,
  ImageGeneratorConfig,
  AIServiceStatus
} from '../../shared/types'

/**
 * Abstract interface for image generators
 */
export interface ImageGenerator {
  /**
   * Generate images from a request
   */
  generate(request: ImageGenerationRequest): Promise<ImageGenerationResult>

  /**
   * Check if the generator is available and configured
   */
  isAvailable(): Promise<boolean>

  /**
   * Get the capabilities of this generator
   */
  getCapabilities(): GeneratorCapabilities

  /**
   * Get the current status of the generator
   */
  getStatus(): Promise<AIServiceStatus>

  /**
   * Validate a prompt before sending
   */
  validatePrompt(prompt: string): { valid: boolean; errors: string[] }

  /**
   * Get the provider name
   */
  readonly provider: string

  /**
   * Get the model name
   */
  readonly model: string
}

/**
 * Base class with common functionality for image generators
 */
export abstract class BaseImageGenerator implements ImageGenerator {
  protected config: ImageGeneratorConfig

  constructor(config: ImageGeneratorConfig) {
    this.config = config
  }

  abstract generate(request: ImageGenerationRequest): Promise<ImageGenerationResult>
  abstract isAvailable(): Promise<boolean>
  abstract getCapabilities(): GeneratorCapabilities
  abstract getStatus(): Promise<AIServiceStatus>

  get provider(): string {
    return this.config.provider
  }

  get model(): string {
    return this.config.model ?? 'unknown'
  }

  /**
   * Validate a prompt
   */
  validatePrompt(prompt: string): { valid: boolean; errors: string[] } {
    const errors: string[] = []
    const capabilities = this.getCapabilities()

    if (!prompt || prompt.trim().length === 0) {
      errors.push('Prompt cannot be empty')
    }

    if (prompt.length > capabilities.maxPromptLength) {
      errors.push(`Prompt exceeds maximum length of ${capabilities.maxPromptLength} characters`)
    }

    // Check for potentially problematic content patterns
    const problematicPatterns = [
      /\b(real|photo|photograph|realistic)\s+(person|human|child|kid|minor)\b/i
    ]

    for (const pattern of problematicPatterns) {
      if (pattern.test(prompt)) {
        errors.push('Prompt may contain content that could be filtered')
      }
    }

    return {
      valid: errors.length === 0,
      errors
    }
  }

  /**
   * Apply default values to a request
   */
  protected applyDefaults(request: ImageGenerationRequest): ImageGenerationRequest {
    return {
      ...request,
      aspectRatio: request.aspectRatio ?? this.config.defaultAspectRatio ?? '1:1',
      format: request.format ?? this.config.defaultFormat ?? 'png',
      numberOfImages: request.numberOfImages ?? 1,
      safetyLevel: request.safetyLevel ?? this.config.safetyLevel ?? 'block_some'
    }
  }

  /**
   * Generate a deterministic seed if none provided
   */
  protected ensureSeed(request: ImageGenerationRequest): number {
    if (request.seed !== undefined) {
      return request.seed
    }

    // Generate a random seed for reproducibility tracking
    return Math.floor(Math.random() * 2147483647)
  }
}

/**
 * Factory function to create an image generator
 */
export type ImageGeneratorFactory = (config: ImageGeneratorConfig) => ImageGenerator
