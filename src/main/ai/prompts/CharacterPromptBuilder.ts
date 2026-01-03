/**
 * Character Prompt Builder
 *
 * Builds structured prompts for character reference sheet and full body generation.
 * Converts validated parameters into optimized prompts for image generation.
 */

import { createHash } from 'crypto'
import type {
  CharacterPromptParams,
  CharacterReferencePromptParams,
  CharacterFullBodyPromptParams,
  CharacterDescription,
  OutfitDescription,
  BuiltPrompt,
  AspectRatio,
  ArtStyle,
  Expression,
  CharacterView
} from '../../../shared/types'
import {
  validateCharacterPrompt,
  validateCharacterReferencePrompt,
  validateCharacterFullBodyPrompt,
  type ValidatedCharacterPromptParams,
  type ValidatedCharacterReferencePromptParams,
  type ValidatedCharacterFullBodyPromptParams
} from './PromptSchema'

// ============================================================================
// Style Mappings
// ============================================================================

const STYLE_PROMPTS: Record<ArtStyle, string> = {
  anime: 'anime art style, Japanese animation aesthetic',
  manga: 'manga art style, black and white ink drawing, hatching',
  visual_novel: 'visual novel art style, detailed character illustration',
  semi_realistic: 'semi-realistic art style, detailed features',
  painterly: 'painterly art style, visible brushstrokes, artistic',
  cel_shaded: 'cel-shaded art style, bold outlines, flat colors',
  watercolor: 'watercolor art style, soft edges, flowing colors',
  line_art: 'clean line art, detailed linework, no color fill'
}

const EXPRESSION_DESCRIPTIONS: Record<Expression, string> = {
  neutral: 'neutral expression, calm face',
  happy: 'happy expression, bright smile',
  sad: 'sad expression, downcast eyes',
  angry: 'angry expression, furrowed brows',
  surprised: 'surprised expression, wide eyes',
  embarrassed: 'embarrassed expression, blushing cheeks',
  fearful: 'fearful expression, worried look',
  disgusted: 'disgusted expression, wrinkled nose',
  smirking: 'smirking expression, knowing smile',
  crying: 'crying, tears streaming',
  laughing: 'laughing expression, open mouth smile',
  thinking: 'thinking expression, contemplative look',
  determined: 'determined expression, focused eyes',
  confused: 'confused expression, raised eyebrow'
}

const VIEW_DESCRIPTIONS: Record<CharacterView, string> = {
  front: 'front view, facing forward',
  three_quarter: 'three-quarter view, slight angle',
  side: 'side profile view',
  back: 'back view, facing away'
}

const POSE_DESCRIPTIONS: Record<string, string> = {
  standing: 'standing pose, upright posture, feet together',
  idle: 'relaxed idle pose, natural stance',
  action: 'dynamic action pose, movement implied'
}

const BACKGROUND_DESCRIPTIONS: Record<string, string> = {
  solid_white: 'pure white background, #FFFFFF, clean backdrop',
  solid_green: 'solid green screen background, #00FF00, chroma key ready',
  solid_blue: 'solid blue screen background, #0000FF, chroma key ready',
  gradient: 'simple gradient background, soft transition'
}

// ============================================================================
// Builder Class
// ============================================================================

/**
 * Builds prompts for character generation
 */
export class CharacterPromptBuilder {
  /**
   * Build a prompt from validated parameters
   */
  build(params: CharacterPromptParams): BuiltPrompt {
    // Validate first
    const validation = validateCharacterPrompt(params)
    if (!validation.success || !validation.data) {
      throw new Error(`Invalid parameters: ${validation.errors?.join(', ')}`)
    }

    const validated = validation.data

    // Route to appropriate builder based on type
    if (validated.type === 'character_full_body') {
      return this.buildFullBody(validated)
    }

    return this.buildReference(validated)
  }

  /**
   * Build a reference sheet prompt
   */
  private buildReference(params: ValidatedCharacterReferencePromptParams): BuiltPrompt {
    const prompt = this.buildReferencePrompt(params)
    const negativePrompt = this.buildNegativePrompt(params)
    const recommendedAspectRatio = this.recommendReferenceAspectRatio(params)
    const paramHash = this.hashParams(params)

    return {
      prompt,
      negativePrompt,
      recommendedAspectRatio,
      metadata: {
        promptType: 'character_reference',
        paramHash
      }
    }
  }

  /**
   * Build a full body sprite prompt
   */
  private buildFullBody(params: ValidatedCharacterFullBodyPromptParams): BuiltPrompt {
    const prompt = this.buildFullBodyPrompt(params)
    const negativePrompt = this.buildFullBodyNegativePrompt(params)
    const paramHash = this.hashParams(params)

    return {
      prompt,
      negativePrompt,
      recommendedAspectRatio: '3:4', // Portrait for full body
      metadata: {
        promptType: 'character_full_body',
        paramHash
      }
    }
  }

  /**
   * Build a prompt from unvalidated input (validates internally)
   */
  buildFromInput(input: unknown): BuiltPrompt {
    const validation = validateCharacterPrompt(input)
    if (!validation.success || !validation.data) {
      throw new Error(`Invalid parameters: ${validation.errors?.join(', ')}`)
    }

    return this.build(validation.data as CharacterPromptParams)
  }

  /**
   * Build the reference sheet prompt
   */
  private buildReferencePrompt(params: ValidatedCharacterReferencePromptParams): string {
    const parts: string[] = []

    // Style prefix
    parts.push(STYLE_PROMPTS[params.style])

    // Quality modifiers
    if (params.qualityModifiers?.length) {
      parts.push(params.qualityModifiers.join(', '))
    }

    // Character reference sheet context
    parts.push('character reference sheet, multiple views, character design')

    // Character description
    parts.push(this.buildCharacterDescription(params.character))

    // Views
    if (params.views?.length) {
      const viewDescs = params.views.map(v => VIEW_DESCRIPTIONS[v])
      parts.push(`showing ${viewDescs.join(', ')}`)
    }

    // Expressions
    if (params.expressions?.length) {
      const exprDescs = params.expressions.map(e => EXPRESSION_DESCRIPTIONS[e])
      parts.push(`with expressions: ${exprDescs.join(', ')}`)
    }

    // Lighting
    if (params.lighting) {
      parts.push(`${params.lighting} lighting`)
    }

    // Color palette
    if (params.colorPalette) {
      parts.push(`${params.colorPalette} color palette`)
    }

    // Final quality boosters
    parts.push('high quality, detailed, professional illustration')

    return parts.join(', ')
  }

  /**
   * Build the full body sprite prompt
   */
  private buildFullBodyPrompt(params: ValidatedCharacterFullBodyPromptParams): string {
    const parts: string[] = []

    // Style prefix
    parts.push(STYLE_PROMPTS[params.style])

    // Quality modifiers
    if (params.qualityModifiers?.length) {
      parts.push(params.qualityModifiers.join(', '))
    }

    // Full body sprite context
    parts.push('full body character sprite, single character, visual novel sprite')
    parts.push('complete figure from head to toe, centered composition')

    // Character description
    parts.push(this.buildCharacterDescription(params.character))

    // Pose
    const pose = params.pose || 'standing'
    parts.push(POSE_DESCRIPTIONS[pose])

    // Expression
    if (params.expression) {
      parts.push(EXPRESSION_DESCRIPTIONS[params.expression])
    } else {
      parts.push(EXPRESSION_DESCRIPTIONS.neutral)
    }

    // Background for transparency processing
    const bgType = params.backgroundType || 'solid_white'
    parts.push(BACKGROUND_DESCRIPTIONS[bgType])

    // Lighting
    if (params.lighting) {
      parts.push(`${params.lighting} lighting`)
    }

    // Color palette
    if (params.colorPalette) {
      parts.push(`${params.colorPalette} color palette`)
    }

    // Final quality boosters specific to sprites
    parts.push('high quality, clean edges, well-defined silhouette, professional illustration')

    return parts.join(', ')
  }

  /**
   * Build negative prompt for full body sprites
   */
  private buildFullBodyNegativePrompt(_params: ValidatedCharacterFullBodyPromptParams): string {
    const negatives: string[] = [
      'low quality',
      'blurry',
      'distorted',
      'deformed',
      'bad anatomy',
      'wrong proportions',
      'extra limbs',
      'missing limbs',
      'disfigured',
      'ugly',
      'cropped',
      'cut off',
      'partial body',
      'missing feet',
      'missing head',
      'out of frame',
      'watermark',
      'signature',
      'text',
      'busy background',
      'complex background',
      'multiple characters'
    ]

    return negatives.join(', ')
  }

  /**
   * Build character description portion
   */
  private buildCharacterDescription(char: CharacterDescription): string {
    const parts: string[] = []

    // Basic info
    if (char.gender) {
      parts.push(char.gender)
    }
    parts.push(`${char.ageGroup} character`)

    // Physical attributes
    if (char.bodyType) {
      parts.push(`${char.bodyType} build`)
    }
    if (char.height) {
      parts.push(`${char.height} height`)
    }

    // Hair
    const hairParts: string[] = []
    if (char.hairLength) {
      hairParts.push(char.hairLength)
    }
    hairParts.push(char.hairColor)
    hairParts.push(char.hairStyle)
    parts.push(`${hairParts.join(' ')} hair`)

    // Eyes
    parts.push(`${char.eyeColor} eyes`)

    // Skin
    if (char.skinTone) {
      parts.push(`${char.skinTone} skin`)
    }

    // Distinguishing features
    if (char.distinguishingFeatures?.length) {
      parts.push(char.distinguishingFeatures.join(', '))
    }

    // Accessories
    if (char.accessories?.length) {
      parts.push(`wearing ${char.accessories.join(', ')}`)
    }

    // Outfit
    if (char.defaultOutfit) {
      parts.push(this.buildOutfitDescription(char.defaultOutfit))
    }

    return parts.join(', ')
  }

  /**
   * Build outfit description
   */
  private buildOutfitDescription(outfit: OutfitDescription): string {
    const parts: string[] = []

    if (outfit.style) {
      parts.push(`${outfit.style} style clothing`)
    }

    if (outfit.topwear) {
      parts.push(outfit.topwear)
    }

    if (outfit.bottomwear) {
      parts.push(outfit.bottomwear)
    }

    if (outfit.footwear) {
      parts.push(outfit.footwear)
    }

    if (outfit.accessories?.length) {
      parts.push(outfit.accessories.join(', '))
    }

    if (outfit.colors?.length) {
      parts.push(`in ${outfit.colors.join(' and ')} colors`)
    }

    return parts.join(', ')
  }

  /**
   * Build negative prompt for reference sheets
   */
  private buildNegativePrompt(_params: ValidatedCharacterReferencePromptParams): string {
    const negatives: string[] = [
      'low quality',
      'blurry',
      'distorted',
      'deformed',
      'bad anatomy',
      'wrong proportions',
      'extra limbs',
      'missing limbs',
      'disfigured',
      'ugly',
      'duplicate',
      'morbid',
      'mutilated',
      'out of frame',
      'watermark',
      'signature',
      'text'
    ]

    return negatives.join(', ')
  }

  /**
   * Recommend aspect ratio for reference sheets based on content
   */
  private recommendReferenceAspectRatio(params: ValidatedCharacterReferencePromptParams): AspectRatio {
    // Character reference sheets work best in wider formats
    const viewCount = params.views?.length ?? 0
    const expressionCount = params.expressions?.length ?? 0

    if (viewCount >= 3 || expressionCount >= 4) {
      return '16:9' // Wide for many items
    }

    if (viewCount >= 2 || expressionCount >= 2) {
      return '4:3' // Medium wide
    }

    return '3:4' // Portrait for single character
  }

  /**
   * Create hash of parameters for reproducibility
   */
  private hashParams(params: ValidatedCharacterPromptParams): string {
    const json = JSON.stringify(params)
    return createHash('sha256').update(json).digest('hex').substring(0, 16)
  }
}

/**
 * Create a new character prompt builder
 */
export function createCharacterPromptBuilder(): CharacterPromptBuilder {
  return new CharacterPromptBuilder()
}
