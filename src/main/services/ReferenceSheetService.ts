/**
 * Reference Sheet Service
 *
 * Handles character reference sheet generation using the AI system.
 * Builds prompts from structured parameters and manages generation workflow.
 */

import type { Kysely } from 'kysely'
import type { Database } from '@shared/types/database'
import type {
  CharacterPromptParams,
  ImageGenerationRequest,
  ImageGenerationResult,
  GenerationParams,
  CharacterVersion
} from '@shared/types'
import { CharacterService } from './CharacterService'
import {
  getImageGenerator,
  createCharacterPromptBuilder
} from '../ai'

/**
 * Input for generating a reference sheet
 */
export interface ReferenceSheetGenerationInput {
  /** Character ID */
  characterId: string
  /** Prompt parameters */
  promptParams: CharacterPromptParams
  /** Optional generation settings override */
  generationSettings?: Partial<ImageGenerationRequest>
}

/**
 * Result of reference sheet generation
 */
export interface ReferenceSheetGenerationResult {
  /** Whether generation succeeded */
  success: boolean
  /** Created version ID */
  versionId?: string
  /** Generation metadata */
  generationParams?: GenerationParams
  /** Error if failed */
  error?: string
}

/**
 * Service for generating character reference sheets
 */
export class ReferenceSheetService {
  private characterService: CharacterService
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
    this.characterService = new CharacterService(db, projectPath, projectId)
  }

  /**
   * Generate a reference sheet for a character
   */
  async generate(
    input: ReferenceSheetGenerationInput
  ): Promise<ReferenceSheetGenerationResult> {
    const { characterId, promptParams, generationSettings } = input

    // Verify character exists
    const character = await this.characterService.getCharacter(characterId)
    if (!character) {
      return {
        success: false,
        error: `Character not found: ${characterId}`
      }
    }

    // Verify character belongs to this project
    if (character.project_id !== this.projectId) {
      return {
        success: false,
        error: 'Character does not belong to this project'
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
      const promptBuilder = createCharacterPromptBuilder()
      const builtPrompt = promptBuilder.build(promptParams)

      // Prepare generation request
      const request: ImageGenerationRequest = {
        prompt: builtPrompt.prompt,
        negativePrompt: builtPrompt.negativePrompt,
        aspectRatio: builtPrompt.recommendedAspectRatio,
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
      const generationParams: GenerationParams = {
        model: result.metadata.model,
        seed: result.metadata.seed,
        guidanceScale: request.guidanceScale,
        aspectRatio: request.aspectRatio ?? '3:4',
        generatedAt: new Date().toISOString(),
        generationTimeMs
      }

      // Create version with the generated image
      const version = await this.characterService.createVersion(
        characterId,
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
   * Regenerate a reference sheet using existing version's parameters
   */
  async regenerate(
    versionId: string,
    newSeed?: number
  ): Promise<ReferenceSheetGenerationResult> {
    const version = await this.characterService.getVersionWithDetails(versionId)
    if (!version) {
      return {
        success: false,
        error: `Version not found: ${versionId}`
      }
    }

    // Use the same prompt params but optionally a new seed
    return this.generate({
      characterId: version.character_id,
      promptParams: version.parsedPromptParams,
      generationSettings: {
        seed: newSeed ?? Math.floor(Math.random() * 2147483647)
      }
    })
  }

  /**
   * Generate variations of an existing reference sheet
   */
  async generateVariations(
    versionId: string,
    count: number = 3
  ): Promise<ReferenceSheetGenerationResult[]> {
    const version = await this.characterService.getVersionWithDetails(versionId)
    if (!version) {
      return [{
        success: false,
        error: `Version not found: ${versionId}`
      }]
    }

    const results: ReferenceSheetGenerationResult[] = []

    for (let i = 0; i < count; i++) {
      const result = await this.generate({
        characterId: version.character_id,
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
  previewPrompt(promptParams: CharacterPromptParams): {
    prompt: string
    negativePrompt: string
    aspectRatio: string
  } {
    const promptBuilder = createCharacterPromptBuilder()
    const builtPrompt = promptBuilder.build(promptParams)

    return {
      prompt: builtPrompt.prompt,
      negativePrompt: builtPrompt.negativePrompt,
      aspectRatio: builtPrompt.recommendedAspectRatio
    }
  }

  /**
   * Validate prompt parameters before generation
   */
  validatePromptParams(
    promptParams: unknown
  ): { valid: boolean; errors?: string[] } {
    try {
      const promptBuilder = createCharacterPromptBuilder()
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
   * Get the character service for direct character operations
   */
  getCharacterService(): CharacterService {
    return this.characterService
  }
}
