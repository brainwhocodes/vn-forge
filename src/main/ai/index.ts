/**
 * AI Module
 *
 * Exports all AI-related components for image generation.
 */

export * from './ImageGenerator'
export * from './GeminiClient'
export * from './GeminiImageGenerator'
export * from './MockImageGenerator'
export * from './prompts'

import type { ImageGenerator, ImageGeneratorConfig } from './ImageGenerator'
import { GeminiImageGenerator } from './GeminiImageGenerator'
import { MockImageGenerator } from './MockImageGenerator'
import type { AIProvider } from '../../shared/types'

/**
 * Create an image generator based on provider
 */
export function createImageGenerator(config: ImageGeneratorConfig): ImageGenerator {
  switch (config.provider) {
    case 'gemini':
      return new GeminiImageGenerator(config)
    case 'mock':
      return new MockImageGenerator(config)
    default:
      throw new Error(`Unknown AI provider: ${config.provider}`)
  }
}

// Singleton instance for the app
let imageGeneratorInstance: ImageGenerator | null = null

/**
 * Get the image generator instance
 */
export function getImageGenerator(): ImageGenerator | null {
  return imageGeneratorInstance
}

/**
 * Initialize the image generator
 */
export function initializeImageGenerator(config: ImageGeneratorConfig): ImageGenerator {
  imageGeneratorInstance = createImageGenerator(config)
  return imageGeneratorInstance
}

/**
 * Destroy the image generator instance
 */
export function destroyImageGenerator(): void {
  imageGeneratorInstance = null
}
