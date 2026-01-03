/**
 * Scene Object Prompt Builder
 *
 * Builds structured prompts for scene object generation.
 * Generates isolated objects on solid backgrounds for transparency processing.
 */

import { createHash } from 'crypto'
import type {
  SceneObjectPromptParams,
  ObjectDescription,
  BuiltPrompt,
  AspectRatio,
  ArtStyle,
  ObjectCategory
} from '../../../shared/types'
import {
  validateSceneObjectPrompt,
  type ValidatedSceneObjectPromptParams
} from './PromptSchema'

// ============================================================================
// Style Mappings
// ============================================================================

const STYLE_PROMPTS: Record<ArtStyle, string> = {
  anime: 'anime art style, Japanese animation aesthetic',
  manga: 'manga art style, black and white ink drawing',
  visual_novel: 'visual novel art style, detailed illustration',
  semi_realistic: 'semi-realistic art style, detailed features',
  painterly: 'painterly art style, visible brushstrokes, artistic',
  cel_shaded: 'cel-shaded art style, bold outlines, flat colors',
  watercolor: 'watercolor art style, soft edges, flowing colors',
  line_art: 'clean line art, detailed linework, no color fill'
}

const CATEGORY_PROMPTS: Record<ObjectCategory, string> = {
  furniture: 'furniture, interior design element',
  prop: 'prop, stage item, theatrical object',
  item: 'item, object, thing',
  nature: 'natural element, organic, plant or natural object',
  technology: 'technology, electronic device, modern gadget',
  decoration: 'decorative element, ornament, aesthetic object',
  food: 'food item, edible, culinary',
  vehicle: 'vehicle, transportation, mobile object',
  custom: 'object'
}

const SIZE_MODIFIERS: Record<string, string> = {
  small: 'small, compact, miniature',
  medium: 'medium sized, standard proportions',
  large: 'large, prominent, substantial'
}

const BACKGROUND_PROMPTS: Record<string, string> = {
  solid_white: 'pure white background, #FFFFFF, clean isolated object',
  solid_green: 'solid green screen background, #00FF00, chroma key ready',
  transparent: 'transparent background, PNG ready, isolated object'
}

// ============================================================================
// Builder Class
// ============================================================================

/**
 * Builds prompts for scene object generation
 */
export class SceneObjectPromptBuilder {
  /**
   * Build a prompt from validated parameters
   */
  build(params: SceneObjectPromptParams): BuiltPrompt {
    // Validate first
    const validation = validateSceneObjectPrompt(params)
    if (!validation.success || !validation.data) {
      throw new Error(`Invalid parameters: ${validation.errors?.join(', ')}`)
    }

    const validated = validation.data
    const prompt = this.buildPrompt(validated)
    const negativePrompt = this.buildNegativePrompt()
    const paramHash = this.hashParams(validated)

    return {
      prompt,
      negativePrompt,
      recommendedAspectRatio: '1:1', // Square for objects
      metadata: {
        promptType: 'scene_object',
        paramHash
      }
    }
  }

  /**
   * Build a prompt from unvalidated input
   */
  buildFromInput(input: unknown): BuiltPrompt {
    const validation = validateSceneObjectPrompt(input)
    if (!validation.success || !validation.data) {
      throw new Error(`Invalid parameters: ${validation.errors?.join(', ')}`)
    }

    return this.build(validation.data as SceneObjectPromptParams)
  }

  /**
   * Build the main prompt
   */
  private buildPrompt(params: ValidatedSceneObjectPromptParams): string {
    const parts: string[] = []

    // Style prefix (use scene style if provided, otherwise use params style)
    const style = params.sceneStyle || params.style
    parts.push(STYLE_PROMPTS[style])

    // Quality modifiers
    if (params.qualityModifiers?.length) {
      parts.push(params.qualityModifiers.join(', '))
    }

    // Object context
    parts.push('isolated object, single item, product shot style')

    // Object description
    parts.push(this.buildObjectDescription(params.object))

    // Background for transparency processing
    const bgType = params.backgroundType || 'solid_white'
    parts.push(BACKGROUND_PROMPTS[bgType])

    // Lighting and color
    if (params.lighting) {
      parts.push(`${params.lighting} lighting`)
    }

    if (params.colorPalette) {
      parts.push(`${params.colorPalette} color palette`)
    }

    // Final quality boosters
    parts.push('high quality, clean edges, well-defined silhouette, no shadows on background')

    return parts.join(', ')
  }

  /**
   * Build object description portion
   */
  private buildObjectDescription(obj: ObjectDescription): string {
    const parts: string[] = []

    // Category context
    parts.push(CATEGORY_PROMPTS[obj.category])

    // Name and description
    parts.push(obj.name)
    parts.push(obj.description)

    // Material
    if (obj.material) {
      parts.push(`${obj.material} material`)
    }

    // Size
    if (obj.relativeSize) {
      parts.push(SIZE_MODIFIERS[obj.relativeSize])
    }

    // Style modifiers
    if (obj.styleModifiers?.length) {
      parts.push(obj.styleModifiers.join(', '))
    }

    return parts.join(', ')
  }

  /**
   * Build negative prompt
   */
  private buildNegativePrompt(): string {
    const negatives: string[] = [
      'low quality',
      'blurry',
      'distorted',
      'deformed',
      'multiple objects',
      'scene',
      'background elements',
      'people',
      'characters',
      'hands',
      'complex background',
      'shadows on background',
      'gradient background',
      'watermark',
      'signature',
      'text',
      'logo',
      'cropped',
      'cut off',
      'out of frame'
    ]

    return negatives.join(', ')
  }

  /**
   * Create hash of parameters for reproducibility
   */
  private hashParams(params: ValidatedSceneObjectPromptParams): string {
    const json = JSON.stringify(params)
    return createHash('sha256').update(json).digest('hex').substring(0, 16)
  }
}

/**
 * Create a new scene object prompt builder
 */
export function createSceneObjectPromptBuilder(): SceneObjectPromptBuilder {
  return new SceneObjectPromptBuilder()
}
