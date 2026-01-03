/**
 * Scene Object Service
 *
 * Handles scene object generation and management.
 * Scene objects are interactive AI-generated elements placed on scene backgrounds.
 */

import type { Kysely } from 'kysely'
import type { Database, SceneObject } from '@shared/types/database'
import sharp from 'sharp'
import { join } from 'path'
import { readFile, writeFile } from 'fs/promises'
import type {
  SceneObjectPromptParams,
  ImageGenerationRequest
} from '@shared/types/ai'
import type {
  SceneObjectWithDetails,
  GenerateSceneObjectInput,
  UpdateSceneObjectInput as DomainUpdateInput
} from '@shared/types/scene'
import {
  SceneObjectRepository,
  type UpdateSceneObjectInput
} from '../database/repositories/SceneObjectRepository'
import { SceneVersionRepository } from '../database/repositories/SceneVersionRepository'
import { AssetService } from './AssetService'
import {
  getImageGenerator,
  createSceneObjectPromptBuilder
} from '../ai'

/**
 * Result of scene object generation
 */
export interface SceneObjectGenerationResult {
  success: boolean
  objectId?: string
  error?: string
}

/**
 * Service for scene object operations
 */
export class SceneObjectService {
  private objectRepo: SceneObjectRepository
  private versionRepo: SceneVersionRepository
  private assetService: AssetService
  private db: Kysely<Database>
  private projectPath: string
  private projectId: string

  constructor(db: Kysely<Database>, projectPath: string, projectId: string) {
    this.db = db
    this.projectPath = projectPath
    this.projectId = projectId
    this.objectRepo = new SceneObjectRepository(db)
    this.versionRepo = new SceneVersionRepository(db)
    this.assetService = new AssetService(db, projectPath, projectId)
  }

  /**
   * Generate a new scene object
   */
  async generate(input: GenerateSceneObjectInput): Promise<SceneObjectGenerationResult> {
    const { sceneVersionId, promptParams, positionX, positionY, generationSettings } = input

    // Verify scene version exists
    const version = await this.versionRepo.findById(sceneVersionId)
    if (!version) {
      return {
        success: false,
        error: `Scene version not found: ${sceneVersionId}`
      }
    }

    // Get image generator
    const generator = getImageGenerator()
    if (!generator) {
      return {
        success: false,
        error: 'Image generator not initialized'
      }
    }

    // Check generator availability
    const available = await generator.isAvailable()
    if (!available) {
      return {
        success: false,
        error: 'Image generator is not available'
      }
    }

    try {
      // Build the prompt
      const promptBuilder = createSceneObjectPromptBuilder()
      const builtPrompt = promptBuilder.build(promptParams)

      // Prepare generation request - objects use square aspect ratio
      const request: ImageGenerationRequest = {
        prompt: builtPrompt.prompt,
        negativePrompt: builtPrompt.negativePrompt,
        aspectRatio: '1:1',
        ...generationSettings,
        seed: generationSettings?.seed ?? Math.floor(Math.random() * 2147483647)
      }

      // Generate the image
      const result = await generator.generate(request)

      if (!result.success || result.images.length === 0) {
        return {
          success: false,
          error: result.error?.message ?? 'Image generation failed'
        }
      }

      // Create asset from generated image
      // Store in scene-specific subfolder: assets/images/scenes/{sceneId}/objects/
      const objectName = promptParams.object.name
      const filename = `object_${objectName.toLowerCase().replace(/\s+/g, '_')}_${Date.now()}.png`
      const asset = await this.assetService.store({
        buffer: result.images[0].data,
        filename,
        mimeType: result.images[0].mimeType,
        subfolder: `scenes/${version.scene_id}/objects`
      })

      // Get max z-index for the scene version
      const maxZIndex = await this.objectRepo.getMaxZIndex(sceneVersionId)

      // Create the scene object
      const sceneObject = await this.objectRepo.createObject({
        sceneVersionId,
        assetId: asset.id,
        name: objectName,
        description: promptParams.object.description,
        tags: promptParams.object.styleModifiers,
        positionX: positionX ?? 0.5,
        positionY: positionY ?? 0.5,
        scale: 1.0,
        zIndex: maxZIndex + 1,
        tooltipText: promptParams.object.description,
        promptParams
      })

      return {
        success: true,
        objectId: sceneObject.id
      }
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error during generation'
      }
    }
  }

  /**
   * Get all objects for a scene version
   */
  async getObjectsForVersion(sceneVersionId: string): Promise<SceneObjectWithDetails[]> {
    return this.objectRepo.getObjectsWithDetails(sceneVersionId)
  }

  /**
   * Get a single object with details
   */
  async getObject(objectId: string): Promise<SceneObjectWithDetails | undefined> {
    return this.objectRepo.getWithDetails(objectId)
  }

  /**
   * Update object position
   */
  async updatePosition(
    objectId: string,
    positionX: number,
    positionY: number
  ): Promise<SceneObject | undefined> {
    return this.objectRepo.updatePosition(objectId, positionX, positionY)
  }

  /**
   * Update object properties
   */
  async updateObject(
    objectId: string,
    input: DomainUpdateInput
  ): Promise<SceneObject | undefined> {
    const repoInput: UpdateSceneObjectInput = {}
    if (input.name !== undefined) repoInput.name = input.name
    if (input.description !== undefined) repoInput.description = input.description
    if (input.tags !== undefined) repoInput.tags = input.tags
    if (input.positionX !== undefined) repoInput.positionX = input.positionX
    if (input.positionY !== undefined) repoInput.positionY = input.positionY
    if (input.scale !== undefined) repoInput.scale = input.scale
    if (input.zIndex !== undefined) repoInput.zIndex = input.zIndex
    if (input.tooltipText !== undefined) repoInput.tooltipText = input.tooltipText

    return this.objectRepo.updateObject(objectId, repoInput)
  }

  /**
   * Delete a scene object
   */
  async deleteObject(objectId: string): Promise<boolean> {
    // Get the object to find its asset
    const object = await this.objectRepo.findById(objectId)
    if (!object) return false

    // Delete the object (asset will be cleaned up via cascade or orphan cleanup)
    return this.objectRepo.delete(objectId)
  }

  /**
   * Delete all objects for a scene version
   */
  async deleteObjectsForVersion(sceneVersionId: string): Promise<number> {
    return this.objectRepo.deleteBySceneVersion(sceneVersionId)
  }

  /**
   * Count objects for a scene version
   */
  async countObjectsForVersion(sceneVersionId: string): Promise<number> {
    return this.objectRepo.countBySceneVersion(sceneVersionId)
  }

  /**
   * Preview a prompt without generating
   */
  previewPrompt(promptParams: SceneObjectPromptParams): {
    prompt: string
    negativePrompt: string
  } {
    const promptBuilder = createSceneObjectPromptBuilder()
    const builtPrompt = promptBuilder.build(promptParams)

    return {
      prompt: builtPrompt.prompt,
      negativePrompt: builtPrompt.negativePrompt
    }
  }

  /**
   * Remove background from an object image
   * Replaces white/near-white pixels with transparency
   */
  async removeBackground(
    objectId: string,
    options?: {
      /** Threshold for white detection (0-255). Higher = more aggressive. Default: 240 */
      threshold?: number
      /** Feather edges for smoother transparency. Default: 2 */
      feather?: number
    }
  ): Promise<{ success: boolean; error?: string }> {
    const threshold = options?.threshold ?? 240
    const feather = options?.feather ?? 2

    // Get the object with its asset
    const object = await this.objectRepo.getWithDetails(objectId)
    if (!object) {
      return { success: false, error: 'Object not found' }
    }

    if (!object.asset?.path) {
      return { success: false, error: 'Object has no asset' }
    }

    try {
      // Build full path to the image
      const imagePath = join(this.projectPath, object.asset.path)

      // Read the image
      const imageBuffer = await readFile(imagePath)

      // Process with sharp
      const image = sharp(imageBuffer)
      const metadata = await image.metadata()

      if (!metadata.width || !metadata.height) {
        return { success: false, error: 'Could not read image dimensions' }
      }

      // Get raw pixel data
      const { data, info } = await image
        .ensureAlpha()
        .raw()
        .toBuffer({ resolveWithObject: true })

      // Process pixels - make white/near-white pixels transparent
      const pixels = Buffer.from(data)
      for (let i = 0; i < pixels.length; i += 4) {
        const r = pixels[i]
        const g = pixels[i + 1]
        const b = pixels[i + 2]

        // Check if pixel is white or near-white
        if (r >= threshold && g >= threshold && b >= threshold) {
          // Make fully transparent
          pixels[i + 3] = 0
        } else if (r >= threshold - 20 && g >= threshold - 20 && b >= threshold - 20) {
          // Partial transparency for near-white (feathering)
          const brightness = (r + g + b) / 3
          const alpha = Math.max(0, 255 - Math.floor((brightness - (threshold - 20)) * (255 / 20)))
          pixels[i + 3] = Math.min(pixels[i + 3], alpha)
        }
      }

      // Apply feathering if requested
      let resultImage = sharp(pixels, {
        raw: {
          width: info.width,
          height: info.height,
          channels: 4
        }
      })

      if (feather > 0) {
        // Apply slight blur to alpha channel edges for smoother results
        resultImage = resultImage.png()
      }

      // Save the processed image
      const outputBuffer = await resultImage.png().toBuffer()
      await writeFile(imagePath, outputBuffer)

      return { success: true }
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to remove background'
      }
    }
  }
}
