/**
 * AI System Type Definitions
 *
 * Types for AI image generation, prompts, and structured parameters.
 * IMPORTANT: Never send raw natural language to AI models.
 * Always build prompts from validated structured JSON.
 */

// ============================================================================
// Image Generation Core Types
// ============================================================================

/**
 * Supported AI providers
 */
export type AIProvider = 'gemini' | 'mock'

/**
 * Image generation model identifiers
 */
export type ImageModel = 'gemini-3-pro-image-preview' | 'mock-model'

/**
 * Image aspect ratios supported by Imagen 3
 */
export type AspectRatio = '1:1' | '3:4' | '4:3' | '9:16' | '16:9'

/**
 * Image output formats
 */
export type ImageFormat = 'png' | 'jpeg' | 'webp'

/**
 * Safety filter levels
 */
export type SafetyLevel = 'block_none' | 'block_few' | 'block_some' | 'block_most'

// ============================================================================
// Generator Configuration
// ============================================================================

/**
 * Configuration for the image generator
 */
export interface ImageGeneratorConfig {
  provider: AIProvider
  apiKey?: string
  model?: ImageModel
  defaultAspectRatio?: AspectRatio
  defaultFormat?: ImageFormat
  safetyLevel?: SafetyLevel
  maxRetries?: number
  timeoutMs?: number
}

/**
 * Capabilities of an image generator
 */
export interface GeneratorCapabilities {
  provider: AIProvider
  model: ImageModel
  supportedAspectRatios: AspectRatio[]
  supportedFormats: ImageFormat[]
  supportsNegativePrompt: boolean
  supportsSeed: boolean
  supportsGuidanceScale: boolean
  maxPromptLength: number
}

// ============================================================================
// Image Generation Request/Response
// ============================================================================

/**
 * Request for image generation
 */
export interface ImageGenerationRequest {
  prompt: string
  negativePrompt?: string
  aspectRatio?: AspectRatio
  format?: ImageFormat
  seed?: number
  guidanceScale?: number
  numberOfImages?: number
  safetyLevel?: SafetyLevel
}

/**
 * Result of image generation
 */
export interface ImageGenerationResult {
  success: boolean
  images: GeneratedImage[]
  metadata: GenerationMetadata
  error?: AIError
}

/**
 * A single generated image
 */
export interface GeneratedImage {
  data: Buffer
  mimeType: string
  width: number
  height: number
}

/**
 * Metadata about the generation process
 */
export interface GenerationMetadata {
  model: ImageModel
  seed: number
  generationTimeMs: number
  promptTokens?: number
  safetyFiltered: boolean
}

/**
 * AI-specific error information
 */
export interface AIError {
  code: AIErrorCode
  message: string
  details?: unknown
  retryable: boolean
}

export type AIErrorCode =
  | 'API_KEY_MISSING'
  | 'API_KEY_INVALID'
  | 'RATE_LIMITED'
  | 'QUOTA_EXCEEDED'
  | 'CONTENT_FILTERED'
  | 'INVALID_PROMPT'
  | 'MODEL_UNAVAILABLE'
  | 'TIMEOUT'
  | 'NETWORK_ERROR'
  | 'UNKNOWN_ERROR'

// ============================================================================
// Structured Prompt Types
// ============================================================================

/**
 * Base prompt parameters shared by all prompt types
 */
export interface BasePromptParams {
  style: ArtStyle
  qualityModifiers?: QualityModifier[]
  colorPalette?: ColorPalette
  lighting?: LightingStyle
}

/**
 * Art style presets
 */
export type ArtStyle =
  | 'anime'
  | 'manga'
  | 'visual_novel'
  | 'semi_realistic'
  | 'painterly'
  | 'cel_shaded'
  | 'watercolor'
  | 'line_art'

/**
 * Quality enhancement modifiers
 */
export type QualityModifier =
  | 'high_detail'
  | 'sharp_focus'
  | 'clean_lines'
  | 'smooth_shading'
  | 'vibrant_colors'
  | 'soft_lighting'

/**
 * Color palette options
 */
export type ColorPalette =
  | 'vibrant'
  | 'pastel'
  | 'muted'
  | 'warm'
  | 'cool'
  | 'monochrome'
  | 'sepia'
  | 'custom'

/**
 * Lighting style options
 */
export type LightingStyle =
  | 'natural'
  | 'dramatic'
  | 'soft'
  | 'backlit'
  | 'rim_light'
  | 'ambient'
  | 'golden_hour'
  | 'night'

// ============================================================================
// Character Prompt Types
// ============================================================================

/**
 * Parameters for character reference sheet generation
 */
export interface CharacterReferencePromptParams extends BasePromptParams {
  type: 'character_reference'
  character: CharacterDescription
  views?: CharacterView[]
  expressions?: Expression[]
}

/**
 * Parameters for character full body sprite generation
 * Generates a single full body shot with solid background for transparency processing
 */
export interface CharacterFullBodyPromptParams extends BasePromptParams {
  type: 'character_full_body'
  character: CharacterDescription
  pose?: 'standing' | 'idle' | 'action'
  expression?: Expression
  /** Background color for easy removal (default: solid color) */
  backgroundType?: 'solid_white' | 'solid_green' | 'solid_blue' | 'gradient'
}

/**
 * Union type for all character prompt params
 */
export type CharacterPromptParams = CharacterReferencePromptParams | CharacterFullBodyPromptParams

/**
 * Character physical description
 */
export interface CharacterDescription {
  name: string
  gender?: 'male' | 'female' | 'non_binary' | 'other'
  ageGroup: 'child' | 'teen' | 'young_adult' | 'adult' | 'middle_aged' | 'elderly'
  bodyType?: 'slim' | 'average' | 'athletic' | 'muscular' | 'heavyset'
  height?: 'short' | 'average' | 'tall'
  hairColor: string
  hairStyle: string
  hairLength?: 'bald' | 'very_short' | 'short' | 'medium' | 'long' | 'very_long'
  eyeColor: string
  skinTone?: string
  distinguishingFeatures?: string[]
  accessories?: string[]
  defaultOutfit?: OutfitDescription
}

/**
 * Outfit/clothing description
 */
export interface OutfitDescription {
  name: string
  topwear?: string
  bottomwear?: string
  footwear?: string
  accessories?: string[]
  colors?: string[]
  style?: 'casual' | 'formal' | 'school' | 'fantasy' | 'sci_fi' | 'historical' | 'custom'
}

/**
 * Character view angles
 */
export type CharacterView = 'front' | 'three_quarter' | 'side' | 'back'

/**
 * Facial expressions
 */
export type Expression =
  | 'neutral'
  | 'happy'
  | 'sad'
  | 'angry'
  | 'surprised'
  | 'embarrassed'
  | 'fearful'
  | 'disgusted'
  | 'smirking'
  | 'crying'
  | 'laughing'
  | 'thinking'
  | 'determined'
  | 'confused'

// ============================================================================
// Sprite Variant Prompt Types
// ============================================================================

/**
 * Body framing options for sprite variants
 */
export type BodyFraming = 'full_body' | 'half_body' | 'face_only'

/**
 * Predefined action types for action variants
 */
export type ActionType =
  | 'idle'
  | 'walking'
  | 'running'
  | 'sitting'
  | 'standing'
  | 'jumping'
  | 'fighting'
  | 'casting'
  | 'pointing'
  | 'waving'
  | 'thinking'
  | 'reading'
  | 'writing'
  | 'eating'
  | 'sleeping'
  | 'custom'

/**
 * Parameters for sprite variant generation
 */
export interface SpriteVariantPromptParams extends BasePromptParams {
  type: 'sprite_variant'
  variantType: 'outfit' | 'emotion' | 'action'
  referenceDescription: string // Description of the reference character
  variant: OutfitVariant | EmotionVariant | ActionVariant
}

export interface OutfitVariant {
  type: 'outfit'
  outfit: OutfitDescription
  pose?: string
  bodyFraming?: BodyFraming
  customPrompt?: string
}

export interface EmotionVariant {
  type: 'emotion'
  expression: Expression
  intensity?: 'subtle' | 'normal' | 'intense'
  bodyLanguage?: string
  bodyFraming?: BodyFraming
  customPrompt?: string
}

export interface ActionVariant {
  type: 'action'
  actionType: ActionType
  actionDescription?: string // For 'custom' type or additional details
  pose?: string
  motion?: 'static' | 'dynamic'
  bodyFraming?: BodyFraming
  customPrompt?: string
}

// ============================================================================
// Scene Prompt Types
// ============================================================================

/**
 * Parameters for scene/background generation
 */
export interface ScenePromptParams extends BasePromptParams {
  type: 'scene'
  scene: SceneDescription
  timeOfDay?: TimeOfDay
  weather?: Weather
  mood?: SceneMood
}

/**
 * Scene/environment description
 */
export interface SceneDescription {
  name: string
  locationType: LocationType
  setting: string // Detailed description of the location
  elements?: string[] // Objects/features in the scene
  perspective?: 'eye_level' | 'low_angle' | 'high_angle' | 'bird_eye' | 'worm_eye'
  depth?: 'shallow' | 'medium' | 'deep'
}

/**
 * Location type categories
 */
export type LocationType =
  | 'interior_home'
  | 'interior_school'
  | 'interior_office'
  | 'interior_shop'
  | 'interior_restaurant'
  | 'interior_fantasy'
  | 'exterior_urban'
  | 'exterior_suburban'
  | 'exterior_rural'
  | 'exterior_nature'
  | 'exterior_fantasy'
  | 'abstract'

/**
 * Time of day options
 */
export type TimeOfDay =
  | 'dawn'
  | 'morning'
  | 'noon'
  | 'afternoon'
  | 'sunset'
  | 'dusk'
  | 'evening'
  | 'night'
  | 'midnight'

/**
 * Weather conditions
 */
export type Weather =
  | 'clear'
  | 'cloudy'
  | 'overcast'
  | 'rainy'
  | 'stormy'
  | 'snowy'
  | 'foggy'
  | 'windy'

/**
 * Scene mood/atmosphere
 */
export type SceneMood =
  | 'peaceful'
  | 'cheerful'
  | 'romantic'
  | 'melancholic'
  | 'tense'
  | 'mysterious'
  | 'ominous'
  | 'energetic'
  | 'nostalgic'

// ============================================================================
// Scene Object Prompt Types
// ============================================================================

/**
 * Object categories for scene objects
 */
export type ObjectCategory =
  | 'furniture'
  | 'prop'
  | 'item'
  | 'nature'
  | 'technology'
  | 'decoration'
  | 'food'
  | 'vehicle'
  | 'custom'

/**
 * Object description for scene object generation
 */
export interface ObjectDescription {
  /** Object name */
  name: string
  /** Category */
  category: ObjectCategory
  /** Detailed description */
  description: string
  /** Material/texture hints */
  material?: string
  /** Size relative to scene (small, medium, large) */
  relativeSize?: 'small' | 'medium' | 'large'
  /** Additional style modifiers */
  styleModifiers?: string[]
}

/**
 * Parameters for scene object generation
 */
export interface SceneObjectPromptParams extends BasePromptParams {
  type: 'scene_object'
  /** Object description */
  object: ObjectDescription
  /** Match scene's style if available */
  sceneStyle?: ArtStyle
  /** Background type for transparency processing */
  backgroundType?: 'solid_white' | 'solid_green' | 'transparent'
}

// ============================================================================
// Prompt Union Type
// ============================================================================

/**
 * Union of all prompt parameter types
 */
export type PromptParams =
  | CharacterPromptParams
  | SpriteVariantPromptParams
  | ScenePromptParams
  | SceneObjectPromptParams

// ============================================================================
// Prompt Builder Output
// ============================================================================

/**
 * Output from a prompt builder
 */
export interface BuiltPrompt {
  prompt: string
  negativePrompt: string
  recommendedAspectRatio: AspectRatio
  metadata: {
    promptType: PromptParams['type']
    paramHash: string // Hash of input params for reproducibility
  }
}

// ============================================================================
// AI Service Status
// ============================================================================

/**
 * Status of the AI service
 */
export interface AIServiceStatus {
  available: boolean
  provider: AIProvider
  model: ImageModel
  hasApiKey: boolean
  quotaRemaining?: number
  lastError?: AIError
}
