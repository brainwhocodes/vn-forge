/**
 * Scene Generation Service
 *
 * Handles scene background generation using the AI system.
 * Builds prompts from structured parameters and manages generation workflow.
 */

import type { Kysely } from 'kysely'
import type { Database } from '@shared/types/database'
import type {
  SceneGenerationParams,
  SceneVersion
} from '@shared/types'
import type {
  ScenePromptParams,
  ImageGenerationRequest
} from '@shared/types/ai'
import { SceneService } from './SceneService'
import {
  getImageGenerator,
  createScenePromptBuilder
} from '../ai'

/**
 * Input for generating a scene background
 */
export interface SceneGenerationInput {
  /** Scene ID */
  sceneId: string
  /** Prompt parameters */
  promptParams: ScenePromptParams
  /** Optional generation settings override */
  generationSettings?: Partial<ImageGenerationRequest>
}

/**
 * Result of scene generation
 */
export interface SceneGenerationResult {
  /** Whether generation succeeded */
  success: boolean
  /** Created version ID */
  versionId?: string
  /** Generation metadata */
  generationParams?: SceneGenerationParams
  /** Error if failed */
  error?: string
}

/**
 * Service for generating scene backgrounds
 */
export class SceneGenerationService {
  private sceneService: SceneService
  private db: Kysely<Database>
  private projectPath: string
  private projectId: string

  constructor(
    db: Kysely<Database>,
    projectPath: string,
    projectId: string
  ) {
    this.db = db
    this.projectPath = projectPath
    this.projectId = projectId
    this.sceneService = new SceneService(db, projectPath, projectId)
  }

  /**
   * Generate a background for a scene
   */
  async generate(input: SceneGenerationInput): Promise<SceneGenerationResult> {
    const { sceneId, promptParams, generationSettings } = input

    // Verify scene exists
    const scene = await this.sceneService.getScene(sceneId)
    if (!scene) {
      return {
        success: false,
        error: `Scene not found: ${sceneId}`
      }
    }

    // Verify scene belongs to this project
    if (scene.project_id !== this.projectId) {
      return {
        success: false,
        error: 'Scene does not belong to this project'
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
      const promptBuilder = createScenePromptBuilder()
      const builtPrompt = promptBuilder.build(promptParams)

      // Prepare generation request - scenes typically use landscape aspect ratio
      const request: ImageGenerationRequest = {
        prompt: builtPrompt.prompt,
        negativePrompt: builtPrompt.negativePrompt,
        aspectRatio: builtPrompt.recommendedAspectRatio ?? '16:9',
        ...generationSettings,
        // Ensure we have a seed for reproducibility
        seed: generationSettings?.seed ?? Math.floor(Math.random() * 2147483647)
      }

      // Generate the image
      const startTime = Date.now()
      const result = await generator.generate(request)
      const generationTimeMs = Date.now() - startTime

      if (!result.success || result.images.length === 0) {
        return {
          success: false,
          error: result.error?.message ?? 'Image generation failed'
        }
      }

      // Prepare generation params
      const generationParams: SceneGenerationParams = {
        model: result.metadata.model,
        seed: result.metadata.seed,
        guidanceScale: request.guidanceScale,
        aspectRatio: request.aspectRatio ?? '16:9',
        generatedAt: new Date().toISOString(),
        generationTimeMs
      }

      // Create version with the generated image
      const version = await this.sceneService.createVersion(
        sceneId,
        promptParams,
        generationParams,
        result.images[0].data
      )

      return {
        success: true,
        versionId: version.id,
        generationParams
      }
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error during generation'
      }
    }
  }

  /**
   * Regenerate a scene using existing version's parameters
   */
  async regenerate(
    versionId: string,
    newSeed?: number
  ): Promise<SceneGenerationResult> {
    const version = await this.sceneService.getVersionWithDetails(versionId)
    if (!version) {
      return {
        success: false,
        error: `Version not found: ${versionId}`
      }
    }

    // Use the same prompt params but optionally a new seed
    return this.generate({
      sceneId: version.scene_id,
      promptParams: version.parsedPromptParams,
      generationSettings: {
        seed: newSeed ?? Math.floor(Math.random() * 2147483647)
      }
    })
  }

  /**
   * Generate variations of an existing scene
   */
  async generateVariations(
    versionId: string,
    count: number = 3
  ): Promise<SceneGenerationResult[]> {
    const version = await this.sceneService.getVersionWithDetails(versionId)
    if (!version) {
      return [{
        success: false,
        error: `Version not found: ${versionId}`
      }]
    }

    const results: SceneGenerationResult[] = []

    for (let i = 0; i < count; i++) {
      const result = await this.generate({
        sceneId: version.scene_id,
        promptParams: version.parsedPromptParams,
        generationSettings: {
          seed: Math.floor(Math.random() * 2147483647)
        }
      })
      results.push(result)
    }

    return results
  }

  /**
   * Preview a prompt without generating
   */
  previewPrompt(promptParams: ScenePromptParams): {
    prompt: string
    negativePrompt: string
    aspectRatio: string
  } {
    const promptBuilder = createScenePromptBuilder()
    const builtPrompt = promptBuilder.build(promptParams)

    return {
      prompt: builtPrompt.prompt,
      negativePrompt: builtPrompt.negativePrompt,
      aspectRatio: builtPrompt.recommendedAspectRatio ?? '16:9'
    }
  }

  /**
   * Validate prompt parameters before generation
   */
  validatePromptParams(
    promptParams: unknown
  ): { valid: boolean; errors?: string[] } {
    try {
      const promptBuilder = createScenePromptBuilder()
      promptBuilder.buildFromInput(promptParams)
      return { valid: true }
    } catch (error) {
      return {
        valid: false,
        errors: [error instanceof Error ? error.message : 'Invalid parameters']
      }
    }
  }

  /**
   * Get the scene service for direct scene operations
   */
  getSceneService(): SceneService {
    return this.sceneService
  }
}
