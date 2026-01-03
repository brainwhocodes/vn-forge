/**
 * Prompt Schema and Validators
 *
 * Zod schemas for validating structured prompt parameters.
 * IMPORTANT: All prompts must be built from validated structured data,
 * never from raw user input.
 */

import { z } from 'zod'

// ============================================================================
// Base Schemas
// ============================================================================

export const ArtStyleSchema = z.enum([
  'anime',
  'manga',
  'visual_novel',
  'semi_realistic',
  'painterly',
  'cel_shaded',
  'watercolor',
  'line_art'
])

export const QualityModifierSchema = z.enum([
  'high_detail',
  'sharp_focus',
  'clean_lines',
  'smooth_shading',
  'vibrant_colors',
  'soft_lighting'
])

export const ColorPaletteSchema = z.enum([
  'vibrant',
  'pastel',
  'muted',
  'warm',
  'cool',
  'monochrome',
  'sepia',
  'custom'
])

export const LightingStyleSchema = z.enum([
  'natural',
  'dramatic',
  'soft',
  'backlit',
  'rim_light',
  'ambient',
  'golden_hour',
  'night'
])

export const BasePromptParamsSchema = z.object({
  style: ArtStyleSchema,
  qualityModifiers: z.array(QualityModifierSchema).optional(),
  colorPalette: ColorPaletteSchema.optional(),
  lighting: LightingStyleSchema.optional()
})

// ============================================================================
// Character Schemas
// ============================================================================

export const GenderSchema = z.enum(['male', 'female', 'non_binary', 'other'])

export const AgeGroupSchema = z.enum([
  'child',
  'teen',
  'young_adult',
  'adult',
  'middle_aged',
  'elderly'
])

export const BodyTypeSchema = z.enum([
  'slim',
  'average',
  'athletic',
  'muscular',
  'heavyset'
])

export const HeightSchema = z.enum(['short', 'average', 'tall'])

export const HairLengthSchema = z.enum([
  'bald',
  'very_short',
  'short',
  'medium',
  'long',
  'very_long'
])

export const OutfitStyleSchema = z.enum([
  'casual',
  'formal',
  'school',
  'fantasy',
  'sci_fi',
  'historical',
  'custom'
])

export const OutfitDescriptionSchema = z.object({
  name: z.string().min(1).max(100),
  topwear: z.string().max(200).optional(),
  bottomwear: z.string().max(200).optional(),
  footwear: z.string().max(100).optional(),
  accessories: z.array(z.string().max(100)).max(10).optional(),
  colors: z.array(z.string().max(50)).max(5).optional(),
  style: OutfitStyleSchema.optional()
})

export const CharacterDescriptionSchema = z.object({
  name: z.string().min(1).max(100),
  gender: GenderSchema.optional(),
  ageGroup: AgeGroupSchema,
  bodyType: BodyTypeSchema.optional(),
  height: HeightSchema.optional(),
  hairColor: z.string().min(1).max(50),
  hairStyle: z.string().min(1).max(100),
  hairLength: HairLengthSchema.optional(),
  eyeColor: z.string().min(1).max(50),
  skinTone: z.string().max(50).optional(),
  distinguishingFeatures: z.array(z.string().max(100)).max(10).optional(),
  accessories: z.array(z.string().max(100)).max(10).optional(),
  defaultOutfit: OutfitDescriptionSchema.optional()
})

export const CharacterViewSchema = z.enum(['front', 'three_quarter', 'side', 'back'])

export const ExpressionSchema = z.enum([
  'neutral',
  'happy',
  'sad',
  'angry',
  'surprised',
  'embarrassed',
  'fearful',
  'disgusted',
  'smirking',
  'crying',
  'laughing',
  'thinking',
  'determined',
  'confused'
])

export const CharacterReferencePromptParamsSchema = BasePromptParamsSchema.extend({
  type: z.literal('character_reference'),
  character: CharacterDescriptionSchema,
  views: z.array(CharacterViewSchema).optional(),
  expressions: z.array(ExpressionSchema).optional()
})

export const CharacterPoseSchema = z.enum(['standing', 'idle', 'action'])
export const BackgroundTypeSchema = z.enum(['solid_white', 'solid_green', 'solid_blue', 'gradient'])

export const CharacterFullBodyPromptParamsSchema = BasePromptParamsSchema.extend({
  type: z.literal('character_full_body'),
  character: CharacterDescriptionSchema,
  pose: CharacterPoseSchema.optional(),
  expression: ExpressionSchema.optional(),
  backgroundType: BackgroundTypeSchema.optional()
})

// Union for both character prompt types
export const CharacterPromptParamsSchema = z.discriminatedUnion('type', [
  CharacterReferencePromptParamsSchema,
  CharacterFullBodyPromptParamsSchema
])

// ============================================================================
// Sprite Variant Schemas
// ============================================================================

export const BodyFramingSchema = z.enum(['full_body', 'half_body', 'face_only'])

export const ActionTypeSchema = z.enum([
  'idle',
  'walking',
  'running',
  'sitting',
  'standing',
  'jumping',
  'fighting',
  'casting',
  'pointing',
  'waving',
  'thinking',
  'reading',
  'writing',
  'eating',
  'sleeping',
  'custom'
])

export const CustomPromptSchema = z.string().max(500).optional()

export const OutfitVariantSchema = z.object({
  type: z.literal('outfit'),
  outfit: OutfitDescriptionSchema,
  pose: z.string().max(200).optional(),
  bodyFraming: BodyFramingSchema.optional(),
  customPrompt: CustomPromptSchema
})

export const EmotionIntensitySchema = z.enum(['subtle', 'normal', 'intense'])

export const EmotionVariantSchema = z.object({
  type: z.literal('emotion'),
  expression: ExpressionSchema,
  intensity: EmotionIntensitySchema.optional(),
  bodyLanguage: z.string().max(200).optional(),
  bodyFraming: BodyFramingSchema.optional(),
  customPrompt: CustomPromptSchema
})

export const MotionSchema = z.enum(['static', 'dynamic'])

export const ActionVariantSchema = z.object({
  type: z.literal('action'),
  actionType: ActionTypeSchema,
  actionDescription: z.string().max(200).optional(),
  pose: z.string().max(200).optional(),
  motion: MotionSchema.optional(),
  bodyFraming: BodyFramingSchema.optional(),
  customPrompt: CustomPromptSchema
})

export const VariantSchema = z.discriminatedUnion('type', [
  OutfitVariantSchema,
  EmotionVariantSchema,
  ActionVariantSchema
])

export const SpriteVariantPromptParamsSchema = BasePromptParamsSchema.extend({
  type: z.literal('sprite_variant'),
  variantType: z.enum(['outfit', 'emotion', 'action']),
  referenceDescription: z.string().min(1).max(1000),
  variant: VariantSchema
})

// ============================================================================
// Scene Schemas
// ============================================================================

export const LocationTypeSchema = z.enum([
  'interior_home',
  'interior_school',
  'interior_office',
  'interior_shop',
  'interior_restaurant',
  'interior_fantasy',
  'exterior_urban',
  'exterior_suburban',
  'exterior_rural',
  'exterior_nature',
  'exterior_fantasy',
  'abstract'
])

export const PerspectiveSchema = z.enum([
  'eye_level',
  'low_angle',
  'high_angle',
  'bird_eye',
  'worm_eye'
])

export const DepthSchema = z.enum(['shallow', 'medium', 'deep'])

export const SceneDescriptionSchema = z.object({
  name: z.string().min(1).max(100),
  locationType: LocationTypeSchema,
  setting: z.string().min(1).max(500),
  elements: z.array(z.string().max(100)).max(20).optional(),
  perspective: PerspectiveSchema.optional(),
  depth: DepthSchema.optional()
})

export const TimeOfDaySchema = z.enum([
  'dawn',
  'morning',
  'noon',
  'afternoon',
  'sunset',
  'dusk',
  'evening',
  'night',
  'midnight'
])

export const WeatherSchema = z.enum([
  'clear',
  'cloudy',
  'overcast',
  'rainy',
  'stormy',
  'snowy',
  'foggy',
  'windy'
])

export const SceneMoodSchema = z.enum([
  'peaceful',
  'cheerful',
  'romantic',
  'melancholic',
  'tense',
  'mysterious',
  'ominous',
  'energetic',
  'nostalgic'
])

export const ScenePromptParamsSchema = BasePromptParamsSchema.extend({
  type: z.literal('scene'),
  scene: SceneDescriptionSchema,
  timeOfDay: TimeOfDaySchema.optional(),
  weather: WeatherSchema.optional(),
  mood: SceneMoodSchema.optional()
})

// ============================================================================
// Scene Object Schemas
// ============================================================================

export const ObjectCategorySchema = z.enum([
  'furniture',
  'prop',
  'item',
  'nature',
  'technology',
  'decoration',
  'food',
  'vehicle',
  'custom'
])

export const ObjectDescriptionSchema = z.object({
  name: z.string().min(1).max(100),
  category: ObjectCategorySchema,
  description: z.string().min(1).max(500),
  material: z.string().max(100).optional(),
  relativeSize: z.enum(['small', 'medium', 'large']).optional(),
  styleModifiers: z.array(z.string().max(50)).max(10).optional()
})

export const SceneObjectBackgroundTypeSchema = z.enum(['solid_white', 'solid_green', 'transparent'])

export const SceneObjectPromptParamsSchema = BasePromptParamsSchema.extend({
  type: z.literal('scene_object'),
  object: ObjectDescriptionSchema,
  sceneStyle: ArtStyleSchema.optional(),
  backgroundType: SceneObjectBackgroundTypeSchema.optional()
})

// ============================================================================
// Union Schema
// ============================================================================

export const PromptParamsSchema = z.discriminatedUnion('type', [
  CharacterReferencePromptParamsSchema,
  CharacterFullBodyPromptParamsSchema,
  SpriteVariantPromptParamsSchema,
  ScenePromptParamsSchema,
  SceneObjectPromptParamsSchema
])

// ============================================================================
// Type Exports
// ============================================================================

export type ValidatedCharacterReferencePromptParams = z.infer<typeof CharacterReferencePromptParamsSchema>
export type ValidatedCharacterFullBodyPromptParams = z.infer<typeof CharacterFullBodyPromptParamsSchema>
export type ValidatedCharacterPromptParams = z.infer<typeof CharacterPromptParamsSchema>
export type ValidatedSpriteVariantPromptParams = z.infer<typeof SpriteVariantPromptParamsSchema>
export type ValidatedScenePromptParams = z.infer<typeof ScenePromptParamsSchema>
export type ValidatedSceneObjectPromptParams = z.infer<typeof SceneObjectPromptParamsSchema>
export type ValidatedPromptParams = z.infer<typeof PromptParamsSchema>

// ============================================================================
// Validation Functions
// ============================================================================

/**
 * Validate character reference prompt parameters
 */
export function validateCharacterReferencePrompt(params: unknown): {
  success: boolean
  data?: ValidatedCharacterReferencePromptParams
  errors?: string[]
} {
  const result = CharacterReferencePromptParamsSchema.safeParse(params)

  if (result.success) {
    return { success: true, data: result.data }
  }

  return {
    success: false,
    errors: result.error.errors.map(e => `${e.path.join('.')}: ${e.message}`)
  }
}

/**
 * Validate character full body prompt parameters
 */
export function validateCharacterFullBodyPrompt(params: unknown): {
  success: boolean
  data?: ValidatedCharacterFullBodyPromptParams
  errors?: string[]
} {
  const result = CharacterFullBodyPromptParamsSchema.safeParse(params)

  if (result.success) {
    return { success: true, data: result.data }
  }

  return {
    success: false,
    errors: result.error.errors.map(e => `${e.path.join('.')}: ${e.message}`)
  }
}

/**
 * Validate any character prompt parameters (reference or full body)
 */
export function validateCharacterPrompt(params: unknown): {
  success: boolean
  data?: ValidatedCharacterPromptParams
  errors?: string[]
} {
  const result = CharacterPromptParamsSchema.safeParse(params)

  if (result.success) {
    return { success: true, data: result.data }
  }

  return {
    success: false,
    errors: result.error.errors.map(e => `${e.path.join('.')}: ${e.message}`)
  }
}

/**
 * Validate sprite variant prompt parameters
 */
export function validateSpriteVariantPrompt(params: unknown): {
  success: boolean
  data?: ValidatedSpriteVariantPromptParams
  errors?: string[]
} {
  const result = SpriteVariantPromptParamsSchema.safeParse(params)

  if (result.success) {
    return { success: true, data: result.data }
  }

  return {
    success: false,
    errors: result.error.errors.map(e => `${e.path.join('.')}: ${e.message}`)
  }
}

/**
 * Validate scene prompt parameters
 */
export function validateScenePrompt(params: unknown): {
  success: boolean
  data?: ValidatedScenePromptParams
  errors?: string[]
} {
  const result = ScenePromptParamsSchema.safeParse(params)

  if (result.success) {
    return { success: true, data: result.data }
  }

  return {
    success: false,
    errors: result.error.errors.map(e => `${e.path.join('.')}: ${e.message}`)
  }
}

/**
 * Validate scene object prompt parameters
 */
export function validateSceneObjectPrompt(params: unknown): {
  success: boolean
  data?: ValidatedSceneObjectPromptParams
  errors?: string[]
} {
  const result = SceneObjectPromptParamsSchema.safeParse(params)

  if (result.success) {
    return { success: true, data: result.data }
  }

  return {
    success: false,
    errors: result.error.errors.map(e => `${e.path.join('.')}: ${e.message}`)
  }
}

/**
 * Validate any prompt parameters
 */
export function validatePromptParams(params: unknown): {
  success: boolean
  data?: ValidatedPromptParams
  errors?: string[]
} {
  const result = PromptParamsSchema.safeParse(params)

  if (result.success) {
    return { success: true, data: result.data }
  }

  return {
    success: false,
    errors: result.error.errors.map(e => `${e.path.join('.')}: ${e.message}`)
  }
}
