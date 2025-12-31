/**
 * Character System Type Definitions
 *
 * Application-level types for character management, generation, and variants.
 * These extend the database types with richer domain concepts.
 */

import type {
  Character as DbCharacter,
  CharacterVersion as DbCharacterVersion,
  SpriteVariant as DbSpriteVariant,
  Asset
} from './database'
import type {
  CharacterPromptParams,
  SpriteVariantPromptParams,
  ImageGenerationRequest,
  ArtStyle,
  Expression
} from './ai'

// ============================================================================
// Character Domain Types
// ============================================================================

/**
 * Character with parsed metadata and relations
 */
export interface CharacterWithDetails extends DbCharacter {
  /** Current version details */
  currentVersion?: CharacterVersionWithDetails
  /** Reference sheet asset */
  referenceSheetAsset?: Asset
  /** All versions of this character */
  versions?: CharacterVersionWithDetails[]
  /** Count of sprite variants across all versions */
  variantCount?: number
}

/**
 * Character version with parsed prompt params
 */
export interface CharacterVersionWithDetails extends DbCharacterVersion {
  /** Parsed prompt parameters */
  parsedPromptParams: CharacterPromptParams
  /** Parsed generation parameters */
  parsedGenerationParams?: GenerationParams
  /** Generated asset */
  asset?: Asset
  /** Sprite variants for this version */
  variants?: SpriteVariantWithDetails[]
}

/**
 * Sprite variant with parsed prompt params
 */
export interface SpriteVariantWithDetails extends DbSpriteVariant {
  /** Parsed prompt parameters */
  parsedPromptParams: SpriteVariantPromptParams
  /** Generated asset */
  asset?: Asset
}

/**
 * Parameters used for AI generation
 */
export interface GenerationParams {
  /** Model used */
  model: string
  /** Seed for reproducibility */
  seed: number
  /** Guidance scale if applicable */
  guidanceScale?: number
  /** Aspect ratio used */
  aspectRatio: string
  /** Generation timestamp */
  generatedAt: string
  /** Generation duration in ms */
  generationTimeMs?: number
}

// ============================================================================
// Character Creation/Update Types
// ============================================================================

/**
 * Input for creating a new character
 */
export interface CreateCharacterInput {
  /** Project ID */
  projectId: string
  /** Character name */
  name: string
  /** Optional description */
  description?: string
  /** Initial prompt parameters for reference sheet */
  promptParams: CharacterPromptParams
  /** Art style to use */
  style: ArtStyle
}

/**
 * Input for updating character metadata
 */
export interface UpdateCharacterInput {
  /** New name */
  name?: string
  /** New description */
  description?: string
}

/**
 * Input for generating a new character version
 */
export interface GenerateCharacterVersionInput {
  /** Character ID */
  characterId: string
  /** Prompt parameters */
  promptParams: CharacterPromptParams
  /** Optional generation settings */
  generationSettings?: Partial<ImageGenerationRequest>
}

/**
 * Input for creating a sprite variant
 */
export interface CreateSpriteVariantInput {
  /** Character version ID */
  characterVersionId: string
  /** Type of variant */
  variantType: SpriteVariantType
  /** Display name */
  name: string
  /** Prompt parameters */
  promptParams: SpriteVariantPromptParams
  /** Optional generation settings */
  generationSettings?: Partial<ImageGenerationRequest>
}

// ============================================================================
// Sprite Variant Types
// ============================================================================

/**
 * Types of sprite variants
 */
export type SpriteVariantType = 'outfit' | 'emotion' | 'action'

/**
 * Predefined outfit categories
 */
export type OutfitCategory =
  | 'casual'
  | 'formal'
  | 'school'
  | 'work'
  | 'athletic'
  | 'sleepwear'
  | 'swimwear'
  | 'fantasy'
  | 'historical'
  | 'custom'

/**
 * Emotion intensity levels
 */
export type EmotionIntensity = 'subtle' | 'moderate' | 'intense'

/**
 * Action types for action variants
 */
export type ActionType =
  | 'idle'
  | 'walking'
  | 'running'
  | 'sitting'
  | 'standing'
  | 'fighting'
  | 'casting'
  | 'gesturing'
  | 'custom'

/**
 * Outfit variant configuration
 */
export interface OutfitVariantConfig {
  type: 'outfit'
  category: OutfitCategory
  topwear?: string
  bottomwear?: string
  footwear?: string
  accessories?: string[]
  colors?: string[]
  description?: string
}

/**
 * Emotion variant configuration
 */
export interface EmotionVariantConfig {
  type: 'emotion'
  expression: Expression
  intensity: EmotionIntensity
  bodyLanguage?: string
  eyeState?: 'open' | 'closed' | 'half_closed' | 'looking_away'
  mouthState?: 'open' | 'closed' | 'smiling' | 'frowning'
}

/**
 * Action variant configuration
 */
export interface ActionVariantConfig {
  type: 'action'
  actionType: ActionType
  pose?: string
  motion?: 'static' | 'dynamic'
  direction?: 'left' | 'right' | 'forward' | 'backward'
  props?: string[]
}

/**
 * Union type for variant configurations
 */
export type VariantConfig = OutfitVariantConfig | EmotionVariantConfig | ActionVariantConfig

// ============================================================================
// Character List/Filter Types
// ============================================================================

/**
 * Filter options for character list
 */
export interface CharacterListFilter {
  /** Search by name */
  search?: string
  /** Filter by having reference sheet */
  hasReferenceSheet?: boolean
  /** Filter by having variants */
  hasVariants?: boolean
  /** Sort field */
  sortBy?: 'name' | 'created_at' | 'updated_at'
  /** Sort direction */
  sortOrder?: 'asc' | 'desc'
}

/**
 * Paginated character list result
 */
export interface CharacterListResult {
  /** Characters in this page */
  characters: CharacterWithDetails[]
  /** Total count */
  total: number
  /** Current page */
  page: number
  /** Items per page */
  pageSize: number
  /** Has more pages */
  hasMore: boolean
}

// ============================================================================
// Character Generation Job Types
// ============================================================================

/**
 * Input for character reference generation job
 */
export interface CharacterReferenceJobInput {
  /** Character ID */
  characterId: string
  /** Prompt parameters */
  promptParams: CharacterPromptParams
  /** Generation settings */
  generationSettings?: Partial<ImageGenerationRequest>
}

/**
 * Output from character reference generation job
 */
export interface CharacterReferenceJobOutput {
  /** Created version ID */
  versionId: string
  /** Created asset ID */
  assetId: string
  /** Generation metadata */
  generationParams: GenerationParams
}

/**
 * Input for sprite variant generation job
 */
export interface SpriteVariantJobInput {
  /** Character version ID */
  characterVersionId: string
  /** Variant type */
  variantType: SpriteVariantType
  /** Display name */
  name: string
  /** Prompt parameters */
  promptParams: SpriteVariantPromptParams
  /** Generation settings */
  generationSettings?: Partial<ImageGenerationRequest>
}

/**
 * Output from sprite variant generation job
 */
export interface SpriteVariantJobOutput {
  /** Created variant ID */
  variantId: string
  /** Created asset ID */
  assetId: string
  /** Generation metadata */
  generationParams: GenerationParams
}

// ============================================================================
// Character Events
// ============================================================================

/**
 * Events emitted by the character system
 */
export type CharacterEventType =
  | 'character:created'
  | 'character:updated'
  | 'character:deleted'
  | 'character:version_created'
  | 'character:version_deleted'
  | 'character:variant_created'
  | 'character:variant_deleted'
  | 'character:reference_generated'

/**
 * Character event payload
 */
export interface CharacterEvent<T = unknown> {
  type: CharacterEventType
  characterId: string
  projectId: string
  data: T
  timestamp: string
}

// ============================================================================
// IPC Request/Response Types
// ============================================================================

/**
 * Request to list characters
 */
export interface ListCharactersRequest {
  projectId: string
  filter?: CharacterListFilter
  page?: number
  pageSize?: number
}

/**
 * Request to get character by ID
 */
export interface GetCharacterRequest {
  characterId: string
  includeVersions?: boolean
  includeVariants?: boolean
}

/**
 * Request to create a character
 */
export interface CreateCharacterRequest {
  projectId: string
  name: string
  description?: string
}

/**
 * Request to generate character reference
 */
export interface GenerateReferenceRequest {
  characterId: string
  promptParams: CharacterPromptParams
  generationSettings?: Partial<ImageGenerationRequest>
}

/**
 * Request to generate sprite variant
 */
export interface GenerateVariantRequest {
  characterVersionId: string
  variantType: SpriteVariantType
  name: string
  promptParams: SpriteVariantPromptParams
  generationSettings?: Partial<ImageGenerationRequest>
}

/**
 * Request to delete character
 */
export interface DeleteCharacterRequest {
  characterId: string
}

/**
 * Request to delete variant
 */
export interface DeleteVariantRequest {
  variantId: string
}
