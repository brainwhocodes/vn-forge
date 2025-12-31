/**
 * Mock Image Generator
 *
 * Test implementation of ImageGenerator that generates placeholder images.
 * Used for testing and development without API calls.
 */

import { BaseImageGenerator } from './ImageGenerator'
import type {
  ImageGenerationRequest,
  ImageGenerationResult,
  GeneratorCapabilities,
  ImageGeneratorConfig,
  AIServiceStatus,
  GeneratedImage,
  AspectRatio,
  AIError
} from '../../shared/types'

/**
 * Configuration for mock behavior
 */
export interface MockConfig {
  shouldFail?: boolean
  failureError?: AIError
  delayMs?: number
  generatePlaceholder?: boolean
}

/**
 * Mock image generator for testing
 */
export class MockImageGenerator extends BaseImageGenerator {
  private mockConfig: MockConfig

  constructor(config: ImageGeneratorConfig, mockConfig: MockConfig = {}) {
    super({
      ...config,
      provider: 'mock',
      model: 'mock-model'
    })
    this.mockConfig = {
      shouldFail: false,
      delayMs: 100,
      generatePlaceholder: true,
      ...mockConfig
    }
  }

  /**
   * Generate mock images
   */
  async generate(request: ImageGenerationRequest): Promise<ImageGenerationResult> {
    const startTime = Date.now()

    // Simulate network delay
    if (this.mockConfig.delayMs) {
      await this.delay(this.mockConfig.delayMs)
    }

    // Validate the prompt
    const validation = this.validatePrompt(request.prompt)
    if (!validation.valid) {
      return {
        success: false,
        images: [],
        metadata: {
          model: 'mock-model',
          seed: request.seed ?? 0,
          generationTimeMs: Date.now() - startTime,
          safetyFiltered: false
        },
        error: {
          code: 'INVALID_PROMPT',
          message: validation.errors.join('; '),
          retryable: false
        }
      }
    }

    // Check if configured to fail
    if (this.mockConfig.shouldFail) {
      return {
        success: false,
        images: [],
        metadata: {
          model: 'mock-model',
          seed: request.seed ?? 0,
          generationTimeMs: Date.now() - startTime,
          safetyFiltered: false
        },
        error: this.mockConfig.failureError ?? {
          code: 'UNKNOWN_ERROR',
          message: 'Mock generator configured to fail',
          retryable: false
        }
      }
    }

    // Apply defaults
    const normalizedRequest = this.applyDefaults(request)
    const seed = this.ensureSeed(normalizedRequest)
    const numberOfImages = normalizedRequest.numberOfImages ?? 1

    // Generate placeholder images
    const images: GeneratedImage[] = []

    if (this.mockConfig.generatePlaceholder) {
      for (let i = 0; i < numberOfImages; i++) {
        const dimensions = this.getImageDimensions(normalizedRequest.aspectRatio ?? '1:1')
        const placeholder = this.generatePlaceholderImage(
          dimensions.width,
          dimensions.height,
          normalizedRequest.prompt,
          seed + i
        )

        images.push({
          data: placeholder,
          mimeType: 'image/png',
          width: dimensions.width,
          height: dimensions.height
        })
      }
    }

    return {
      success: true,
      images,
      metadata: {
        model: 'mock-model',
        seed,
        generationTimeMs: Date.now() - startTime,
        safetyFiltered: false
      }
    }
  }

  /**
   * Always available in mock mode
   */
  async isAvailable(): Promise<boolean> {
    return true
  }

  /**
   * Get mock capabilities
   */
  getCapabilities(): GeneratorCapabilities {
    return {
      provider: 'mock',
      model: 'mock-model',
      supportedAspectRatios: ['1:1', '3:4', '4:3', '9:16', '16:9'],
      supportedFormats: ['png', 'jpeg', 'webp'],
      supportsNegativePrompt: true,
      supportsSeed: true,
      supportsGuidanceScale: true,
      maxPromptLength: 10000
    }
  }

  /**
   * Get mock status
   */
  async getStatus(): Promise<AIServiceStatus> {
    return {
      available: true,
      provider: 'mock',
      model: 'mock-model',
      hasApiKey: true,
      quotaRemaining: 999999
    }
  }

  /**
   * Configure mock behavior
   */
  setMockConfig(config: Partial<MockConfig>): void {
    this.mockConfig = { ...this.mockConfig, ...config }
  }

  /**
   * Configure to fail with specific error
   */
  setFailure(error: AIError): void {
    this.mockConfig.shouldFail = true
    this.mockConfig.failureError = error
  }

  /**
   * Reset to success mode
   */
  resetFailure(): void {
    this.mockConfig.shouldFail = false
    this.mockConfig.failureError = undefined
  }

  /**
   * Get image dimensions for an aspect ratio
   */
  private getImageDimensions(aspectRatio: AspectRatio): { width: number; height: number } {
    const dimensions: Record<AspectRatio, { width: number; height: number }> = {
      '1:1': { width: 512, height: 512 },
      '3:4': { width: 384, height: 512 },
      '4:3': { width: 512, height: 384 },
      '9:16': { width: 288, height: 512 },
      '16:9': { width: 512, height: 288 }
    }

    return dimensions[aspectRatio] ?? dimensions['1:1']
  }

  /**
   * Generate a simple placeholder PNG
   * Creates a minimal valid PNG with a solid color based on prompt hash
   */
  private generatePlaceholderImage(
    width: number,
    height: number,
    prompt: string,
    seed: number
  ): Buffer {
    // Generate a color based on the prompt and seed
    const hash = this.hashString(prompt + seed.toString())
    const r = (hash & 0xff0000) >> 16
    const g = (hash & 0x00ff00) >> 8
    const b = hash & 0x0000ff

    // Create a minimal PNG
    // This is a simplified placeholder - in production, you'd use a proper image library
    return this.createMinimalPNG(width, height, r, g, b)
  }

  /**
   * Create a minimal valid PNG file
   */
  private createMinimalPNG(
    width: number,
    height: number,
    r: number,
    g: number,
    b: number
  ): Buffer {
    // PNG signature
    const signature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])

    // For simplicity, we'll create a 1x1 PNG and note the intended dimensions
    // A proper implementation would use a PNG library
    const w = 1
    const h = 1

    // IHDR chunk
    const ihdr = this.createIHDRChunk(w, h)

    // IDAT chunk (single pixel, RGB)
    const idat = this.createIDATChunk(r, g, b)

    // IEND chunk
    const iend = this.createIENDChunk()

    // Combine all parts
    return Buffer.concat([signature, ihdr, idat, iend])
  }

  /**
   * Create IHDR chunk
   */
  private createIHDRChunk(width: number, height: number): Buffer {
    const data = Buffer.alloc(13)
    data.writeUInt32BE(width, 0)
    data.writeUInt32BE(height, 4)
    data.writeUInt8(8, 8) // bit depth
    data.writeUInt8(2, 9) // color type (RGB)
    data.writeUInt8(0, 10) // compression
    data.writeUInt8(0, 11) // filter
    data.writeUInt8(0, 12) // interlace

    return this.createChunk('IHDR', data)
  }

  /**
   * Create IDAT chunk with a single RGB pixel
   */
  private createIDATChunk(r: number, g: number, b: number): Buffer {
    // Raw image data: filter byte + RGB
    const rawData = Buffer.from([0, r, g, b])

    // Compress with zlib (deflate)
    // For a minimal implementation, we'll use a simple uncompressed deflate block
    const compressed = this.deflateUncompressed(rawData)

    return this.createChunk('IDAT', compressed)
  }

  /**
   * Create IEND chunk
   */
  private createIENDChunk(): Buffer {
    return this.createChunk('IEND', Buffer.alloc(0))
  }

  /**
   * Create a PNG chunk with CRC
   */
  private createChunk(type: string, data: Buffer): Buffer {
    const length = Buffer.alloc(4)
    length.writeUInt32BE(data.length, 0)

    const typeBuffer = Buffer.from(type, 'ascii')
    const crcData = Buffer.concat([typeBuffer, data])
    const crc = this.calculateCRC32(crcData)

    const crcBuffer = Buffer.alloc(4)
    crcBuffer.writeUInt32BE(crc >>> 0, 0)

    return Buffer.concat([length, typeBuffer, data, crcBuffer])
  }

  /**
   * Create uncompressed deflate block
   */
  private deflateUncompressed(data: Buffer): Buffer {
    const len = data.length
    // zlib header (no compression) + block header + data + Adler-32
    const result = Buffer.alloc(2 + 5 + len + 4)

    // zlib header
    result[0] = 0x78 // CMF
    result[1] = 0x01 // FLG

    // Uncompressed block header
    result[2] = 0x01 // BFINAL=1, BTYPE=00
    result.writeUInt16LE(len, 3)
    result.writeUInt16LE(len ^ 0xffff, 5)

    // Data
    data.copy(result, 7)

    // Adler-32 checksum
    const adler = this.adler32(data)
    result.writeUInt32BE(adler, 7 + len)

    return result
  }

  /**
   * Calculate CRC-32 (PNG uses this)
   */
  private calculateCRC32(data: Buffer): number {
    let crc = 0xffffffff
    for (let i = 0; i < data.length; i++) {
      crc ^= data[i]
      for (let j = 0; j < 8; j++) {
        crc = crc & 1 ? (crc >>> 1) ^ 0xedb88320 : crc >>> 1
      }
    }
    return crc ^ 0xffffffff
  }

  /**
   * Calculate Adler-32 checksum
   */
  private adler32(data: Buffer): number {
    let a = 1
    let b = 0
    for (let i = 0; i < data.length; i++) {
      a = (a + data[i]) % 65521
      b = (b + a) % 65521
    }
    return (b << 16) | a
  }

  /**
   * Simple string hash
   */
  private hashString(str: string): number {
    let hash = 0
    for (let i = 0; i < str.length; i++) {
      const char = str.charCodeAt(i)
      hash = (hash << 5) - hash + char
      hash = hash & hash
    }
    return Math.abs(hash)
  }

  /**
   * Delay helper
   */
  private delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms))
  }
}
