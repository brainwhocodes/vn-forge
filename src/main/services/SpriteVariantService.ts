/**
 * Sprite Variant Service
 *
 * Handles sprite variant generation (outfits, emotions, actions) using the AI system.
 * Builds prompts that reference the character's appearance from their reference sheet.
 */

import type { Kysely } from 'kysely'
import type { Database } from '@shared/types/database'
import type {
  SpriteVariantPromptParams,
  ImageGenerationRequest,
  GenerationParams,
  SpriteVariant,
  SpriteVariantType,
  Expression
} from '@shared/types'
import { CharacterService } from './CharacterService'
import { getImageGenerator, validateSpriteVariantPrompt } from '../ai'

/**
 * Input for generating a sprite variant
 */
export interface SpriteVariantGenerationInput {
  /** Character version ID (determines which reference sheet to use) */
  characterVersionId: string
  /** Type of variant */
  variantType: SpriteVariantType
  /** Display name */
  name: string
  /** Prompt parameters */
  promptParams: SpriteVariantPromptParams
  /** Optional generation settings override */
  generationSettings?: Partial<ImageGenerationRequest>
}

/**
 * Result of sprite variant generation
 */
export interface SpriteVariantGenerationResult {
  /** Whether generation succeeded */
  success: boolean
  /** Created variant ID */
  variantId?: string
  /** Generation metadata */
  generationParams?: GenerationParams
  /** Error if failed */
  error?: string
}

/**
 * Service for generating sprite variants
 */
export class SpriteVariantService {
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
   * Generate a sprite variant
   */
  async generate(
    input: SpriteVariantGenerationInput
  ): Promise<SpriteVariantGenerationResult> {
    const { characterVersionId, variantType, name, promptParams, generationSettings } = input

    // Verify version exists and get character details
    const version = await this.characterService.getVersionWithDetails(characterVersionId)
    if (!version) {
      return {
        success: false,
        error: `Character version not found: ${characterVersionId}`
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
      // Build the sprite variant prompt
      const prompt = this.buildVariantPrompt(version.parsedPromptParams.character, promptParams)

      // Prepare generation request
      const request: ImageGenerationRequest = {
        prompt: prompt.main,
        negativePrompt: prompt.negative,
        aspectRatio: '3:4', // Portrait for character sprites
        ...generationSettings,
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

      // Create variant with the generated image
      const variant = await this.characterService.createVariant(
        characterVersionId,
        variantType,
        name,
        promptParams,
        result.images[0].data
      )

      return {
        success: true,
        variantId: variant.id,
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
   * Generate multiple emotion variants at once
   */
  async generateEmotionSet(
    characterVersionId: string,
    expressions: Expression[]
  ): Promise<SpriteVariantGenerationResult[]> {
    const results: SpriteVariantGenerationResult[] = []

    for (const expression of expressions) {
      const result = await this.generate({
        characterVersionId,
        variantType: 'emotion',
        name: expression,
        promptParams: {
          type: 'sprite_variant',
          style: 'anime', // Will be overridden from character style
          variantType: 'emotion',
          referenceDescription: '', // Will be filled from character
          variant: {
            type: 'emotion',
            expression,
            intensity: 'normal'
          }
        }
      })
      results.push(result)
    }

    return results
  }

  /**
   * Regenerate a variant with a new seed
   */
  async regenerate(
    variantId: string,
    newSeed?: number
  ): Promise<SpriteVariantGenerationResult> {
    const variant = await this.characterService.getVariantWithDetails(variantId)
    if (!variant) {
      return {
        success: false,
        error: `Variant not found: ${variantId}`
      }
    }

    return this.generate({
      characterVersionId: variant.character_version_id,
      variantType: variant.variant_type,
      name: variant.name,
      promptParams: variant.parsedPromptParams,
      generationSettings: {
        seed: newSeed ?? Math.floor(Math.random() * 2147483647)
      }
    })
  }

  /**
   * Preview a variant prompt without generating
   */
  async previewPrompt(
    characterVersionId: string,
    promptParams: SpriteVariantPromptParams
  ): Promise<{ prompt: string; negativePrompt: string } | null> {
    const version = await this.characterService.getVersionWithDetails(characterVersionId)
    if (!version) return null

    const prompt = this.buildVariantPrompt(version.parsedPromptParams.character, promptParams)

    return {
      prompt: prompt.main,
      negativePrompt: prompt.negative
    }
  }

  /**
   * Validate variant prompt parameters
   */
  validatePromptParams(
    promptParams: unknown
  ): { valid: boolean; errors?: string[] } {
    const result = validateSpriteVariantPrompt(promptParams)
    return {
      valid: result.success,
      errors: result.errors
    }
  }

  /**
   * Get variant statistics for a character version
   */
  async getStats(
    characterVersionId: string
  ): Promise<Record<SpriteVariantType, number>> {
    return this.characterService.getVariantStats(characterVersionId)
  }

  /**
   * Build a prompt for a sprite variant
   */
  private buildVariantPrompt(
    characterDescription: Record<string, unknown>,
    promptParams: SpriteVariantPromptParams
  ): { main: string; negative: string } {
    const parts: string[] = []

    // Style prefix
    parts.push(`${promptParams.style} art style`)

    // Character reference
    parts.push('single character portrait, same character as reference')

    // Character physical description (from reference sheet)
    const charDesc = this.buildCharacterDescriptionFromReference(characterDescription)
    parts.push(charDesc)

    // Variant-specific content
    const variantDesc = this.buildVariantDescription(promptParams.variant)
    parts.push(variantDesc)

    // Quality modifiers
    parts.push('high quality, detailed, professional illustration, consistent character design')

    // Build negative prompt
    const negatives = [
      'low quality',
      'blurry',
      'distorted',
      'deformed',
      'inconsistent character',
      'wrong proportions',
      'bad anatomy',
      'watermark',
      'signature'
    ]

    return {
      main: parts.join(', '),
      negative: negatives.join(', ')
    }
  }

  /**
   * Build character description from reference params
   */
  private buildCharacterDescriptionFromReference(
    character: Record<string, unknown>
  ): string {
    const parts: string[] = []

    if (character.gender) {
      parts.push(String(character.gender))
    }
    if (character.ageGroup) {
      parts.push(`${character.ageGroup} character`)
    }
    if (character.hairColor && character.hairStyle) {
      parts.push(`${character.hairColor} ${character.hairStyle} hair`)
    }
    if (character.eyeColor) {
      parts.push(`${character.eyeColor} eyes`)
    }
    if (character.skinTone) {
      parts.push(`${character.skinTone} skin`)
    }

    return parts.join(', ')
  }

  /**
   * Build variant-specific description
   */
  private buildVariantDescription(
    variant: SpriteVariantPromptParams['variant']
  ): string {
    const parts: string[] = []

    // Body framing (applies to all variant types)
    if ('bodyFraming' in variant && variant.bodyFraming) {
      switch (variant.bodyFraming) {
        case 'face_only':
          parts.push('close-up portrait, focus on face, head and shoulders')
          break
        case 'half_body':
          parts.push('half-body portrait, waist-up view')
          break
        case 'full_body':
        default:
          parts.push('full-body standing portrait')
          break
      }
    }

    switch (variant.type) {
      case 'outfit': {
        if (variant.outfit) {
          if (variant.outfit.style) {
            parts.push(`${variant.outfit.style} style clothing`)
          }
          if (variant.outfit.topwear) {
            parts.push(variant.outfit.topwear)
          }
          if (variant.outfit.bottomwear) {
            parts.push(variant.outfit.bottomwear)
          }
          if (variant.outfit.footwear) {
            parts.push(variant.outfit.footwear)
          }
          if (variant.outfit.accessories?.length) {
            parts.push(variant.outfit.accessories.join(', '))
          }
        }
        if (variant.pose) {
          parts.push(variant.pose)
        }
        break
      }

      case 'emotion': {
        parts.push(`${variant.expression} expression`)
        if (variant.intensity) {
          parts.push(`${variant.intensity} intensity`)
        }
        if (variant.bodyLanguage) {
          parts.push(variant.bodyLanguage)
        }
        break
      }

      case 'action': {
        // Use predefined action type descriptions
        const actionDescriptions: Record<string, string> = {
          idle: 'standing idle, relaxed pose',
          walking: 'walking pose, mid-stride',
          running: 'running pose, dynamic movement',
          sitting: 'sitting down, seated pose',
          standing: 'standing upright, neutral pose',
          jumping: 'jumping in the air, dynamic leap',
          fighting: 'combat stance, fighting pose',
          casting: 'casting magic, magical gesture',
          pointing: 'pointing gesture, arm extended',
          waving: 'waving hand, friendly gesture',
          thinking: 'thinking pose, hand on chin',
          reading: 'reading a book, focused on text',
          writing: 'writing, pen in hand',
          eating: 'eating, holding food',
          sleeping: 'sleeping, eyes closed, peaceful'
        }

        if (variant.actionType === 'custom' && variant.actionDescription) {
          parts.push(variant.actionDescription)
        } else if (variant.actionType && actionDescriptions[variant.actionType]) {
          parts.push(actionDescriptions[variant.actionType])
        }

        if (variant.pose) {
          parts.push(variant.pose)
        }
        if (variant.motion) {
          parts.push(`${variant.motion} motion`)
        }
        break
      }
    }

    // Custom prompt (applies to all variant types)
    if ('customPrompt' in variant && variant.customPrompt) {
      parts.push(variant.customPrompt)
    }

    return parts.join(', ')
  }

  /**
   * Get the character service for direct character operations
   */
  getCharacterService(): CharacterService {
    return this.characterService
  }
}
