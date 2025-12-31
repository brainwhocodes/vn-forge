/**
 * Scene Prompt Builder
 *
 * Builds structured prompts for scene/background generation.
 * Converts validated parameters into optimized prompts for image generation.
 */

import { createHash } from 'crypto'
import type {
  ScenePromptParams,
  SceneDescription,
  BuiltPrompt,
  AspectRatio,
  ArtStyle,
  LocationType,
  TimeOfDay,
  Weather,
  SceneMood
} from '../../../shared/types'
import {
  validateScenePrompt,
  type ValidatedScenePromptParams
} from './PromptSchema'

// ============================================================================
// Style Mappings
// ============================================================================

const STYLE_PROMPTS: Record<ArtStyle, string> = {
  anime: 'anime art style, Japanese animation background',
  manga: 'manga art style, detailed black and white illustration',
  visual_novel: 'visual novel background, detailed environment illustration',
  semi_realistic: 'semi-realistic art style, detailed scenery',
  painterly: 'painterly art style, expressive brushwork, artistic',
  cel_shaded: 'cel-shaded art style, bold colors, stylized',
  watercolor: 'watercolor art style, soft washes, atmospheric',
  line_art: 'architectural line art, detailed linework'
}

const LOCATION_DESCRIPTIONS: Record<LocationType, string> = {
  interior_home: 'interior home scene, cozy room',
  interior_school: 'interior school scene, classroom or hallway',
  interior_office: 'interior office scene, modern workspace',
  interior_shop: 'interior shop scene, retail environment',
  interior_restaurant: 'interior restaurant or cafe scene',
  interior_fantasy: 'interior fantasy location, magical setting',
  exterior_urban: 'exterior urban cityscape, buildings and streets',
  exterior_suburban: 'exterior suburban neighborhood, residential area',
  exterior_rural: 'exterior rural scene, countryside',
  exterior_nature: 'exterior natural landscape, scenic nature',
  exterior_fantasy: 'exterior fantasy landscape, magical world',
  abstract: 'abstract background, non-representational'
}

const TIME_OF_DAY_DESCRIPTIONS: Record<TimeOfDay, string> = {
  dawn: 'dawn lighting, early morning, purple and pink sky',
  morning: 'morning light, bright and fresh, clear sky',
  noon: 'midday lighting, bright direct sunlight',
  afternoon: 'afternoon light, warm and golden',
  sunset: 'sunset lighting, orange and red sky, dramatic',
  dusk: 'dusk lighting, deep blue sky, early stars',
  evening: 'evening lighting, city lights, warm indoor glow',
  night: 'night scene, dark sky, moonlight',
  midnight: 'midnight scene, deep darkness, minimal light'
}

const WEATHER_DESCRIPTIONS: Record<Weather, string> = {
  clear: 'clear sky, sunny',
  cloudy: 'partly cloudy sky',
  overcast: 'overcast sky, grey clouds',
  rainy: 'rainy weather, rain drops, wet surfaces',
  stormy: 'stormy weather, dark clouds, lightning',
  snowy: 'snowy weather, snow falling, winter scene',
  foggy: 'foggy atmosphere, misty, low visibility',
  windy: 'windy conditions, movement in air'
}

const MOOD_DESCRIPTIONS: Record<SceneMood, string> = {
  peaceful: 'peaceful atmosphere, calm and serene',
  cheerful: 'cheerful atmosphere, bright and happy',
  romantic: 'romantic atmosphere, intimate and warm',
  melancholic: 'melancholic atmosphere, wistful and sad',
  tense: 'tense atmosphere, suspenseful',
  mysterious: 'mysterious atmosphere, enigmatic',
  ominous: 'ominous atmosphere, foreboding',
  energetic: 'energetic atmosphere, dynamic and lively',
  nostalgic: 'nostalgic atmosphere, wistful memories'
}

// ============================================================================
// Builder Class
// ============================================================================

/**
 * Builds prompts for scene/background generation
 */
export class ScenePromptBuilder {
  /**
   * Build a prompt from validated parameters
   */
  build(params: ScenePromptParams): BuiltPrompt {
    // Validate first
    const validation = validateScenePrompt(params)
    if (!validation.success || !validation.data) {
      throw new Error(`Invalid parameters: ${validation.errors?.join(', ')}`)
    }

    const validated = validation.data

    // Build the main prompt
    const prompt = this.buildMainPrompt(validated)

    // Build negative prompt
    const negativePrompt = this.buildNegativePrompt(validated)

    // Determine aspect ratio
    const recommendedAspectRatio = this.recommendAspectRatio(validated)

    // Create hash for reproducibility
    const paramHash = this.hashParams(validated)

    return {
      prompt,
      negativePrompt,
      recommendedAspectRatio,
      metadata: {
        promptType: 'scene',
        paramHash
      }
    }
  }

  /**
   * Build a prompt from unvalidated input (validates internally)
   */
  buildFromInput(input: unknown): BuiltPrompt {
    const validation = validateScenePrompt(input)
    if (!validation.success || !validation.data) {
      throw new Error(`Invalid parameters: ${validation.errors?.join(', ')}`)
    }

    return this.build(validation.data as ScenePromptParams)
  }

  /**
   * Build the main prompt
   */
  private buildMainPrompt(params: ValidatedScenePromptParams): string {
    const parts: string[] = []

    // Style prefix
    parts.push(STYLE_PROMPTS[params.style])

    // Quality modifiers
    if (params.qualityModifiers?.length) {
      parts.push(params.qualityModifiers.join(', '))
    }

    // Scene context
    parts.push('background illustration, no characters, environment art')

    // Location type
    parts.push(LOCATION_DESCRIPTIONS[params.scene.locationType])

    // Scene setting description
    parts.push(params.scene.setting)

    // Perspective
    if (params.scene.perspective) {
      const perspectiveDescs: Record<string, string> = {
        eye_level: 'eye level perspective',
        low_angle: 'low angle perspective, looking up',
        high_angle: 'high angle perspective, looking down',
        bird_eye: "bird's eye view, overhead perspective",
        worm_eye: 'extreme low angle, worm eye view'
      }
      parts.push(perspectiveDescs[params.scene.perspective])
    }

    // Depth
    if (params.scene.depth) {
      const depthDescs: Record<string, string> = {
        shallow: 'shallow depth of field, focused foreground',
        medium: 'medium depth, balanced focus',
        deep: 'deep depth of field, everything in focus'
      }
      parts.push(depthDescs[params.scene.depth])
    }

    // Scene elements
    if (params.scene.elements?.length) {
      parts.push(`featuring ${params.scene.elements.join(', ')}`)
    }

    // Time of day
    if (params.timeOfDay) {
      parts.push(TIME_OF_DAY_DESCRIPTIONS[params.timeOfDay])
    }

    // Weather
    if (params.weather) {
      parts.push(WEATHER_DESCRIPTIONS[params.weather])
    }

    // Mood
    if (params.mood) {
      parts.push(MOOD_DESCRIPTIONS[params.mood])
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
    parts.push('high quality, detailed environment, professional illustration')

    return parts.join(', ')
  }

  /**
   * Build negative prompt
   */
  private buildNegativePrompt(_params: ValidatedScenePromptParams): string {
    const negatives: string[] = [
      'characters',
      'people',
      'humans',
      'animals',
      'low quality',
      'blurry',
      'distorted',
      'warped perspective',
      'bad composition',
      'watermark',
      'signature',
      'text',
      'ugly',
      'deformed',
      'noisy',
      'grainy'
    ]

    return negatives.join(', ')
  }

  /**
   * Recommend aspect ratio based on scene type
   */
  private recommendAspectRatio(params: ValidatedScenePromptParams): AspectRatio {
    const locationType = params.scene.locationType

    // Interior scenes often work well in wider formats
    if (locationType.startsWith('interior_')) {
      return '16:9'
    }

    // Exterior landscapes are great in wide format
    if (locationType.startsWith('exterior_')) {
      // Tall buildings or looking up might work better in portrait
      if (params.scene.perspective === 'worm_eye') {
        return '9:16'
      }
      return '16:9'
    }

    // Abstract can be anything, default to square
    if (locationType === 'abstract') {
      return '1:1'
    }

    // Default to wide format for backgrounds
    return '16:9'
  }

  /**
   * Create hash of parameters for reproducibility
   */
  private hashParams(params: ValidatedScenePromptParams): string {
    const json = JSON.stringify(params)
    return createHash('sha256').update(json).digest('hex').substring(0, 16)
  }
}

/**
 * Create a new scene prompt builder
 */
export function createScenePromptBuilder(): ScenePromptBuilder {
  return new ScenePromptBuilder()
}
