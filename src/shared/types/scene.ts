/**
 * Scene System Type Definitions
 *
 * Application-level types for scene management and generation.
 * These extend the database types with richer domain concepts.
 */

import type {
  Scene as DbScene,
  SceneVersion as DbSceneVersion,
  SceneObject as DbSceneObject,
  Asset
} from './database'
import type {
  ScenePromptParams,
  SceneObjectPromptParams,
  ImageGenerationRequest,
  LocationType,
  TimeOfDay,
  Weather,
  SceneMood
} from './ai'

// Re-export useful AI types for convenience
export type { LocationType, TimeOfDay, Weather, SceneMood }

// ============================================================================
// Scene Domain Types
// ============================================================================

/**
 * Parameters used for AI generation
 */
export interface SceneGenerationParams {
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

/**
 * Scene with parsed metadata and relations
 */
export interface SceneWithDetails extends DbScene {
  /** Current version details */
  currentVersion?: SceneVersionWithDetails
  /** All versions of this scene */
  versions?: SceneVersionWithDetails[]
  /** Count of compositions using this scene */
  compositionCount?: number
}

/**
 * Scene version with parsed prompt params
 */
export interface SceneVersionWithDetails extends DbSceneVersion {
  /** Parsed prompt parameters */
  parsedPromptParams: ScenePromptParams
  /** Parsed generation parameters */
  parsedGenerationParams?: SceneGenerationParams
  /** Generated asset */
  asset?: Asset
  /** Scene objects on this version */
  objects?: SceneObjectWithDetails[]
}

// ============================================================================
// Scene Object Domain Types
// ============================================================================

/**
 * Scene object with parsed data and asset
 */
export interface SceneObjectWithDetails extends DbSceneObject {
  /** Parsed tags array */
  parsedTags: string[]
  /** Parsed prompt parameters */
  parsedPromptParams?: SceneObjectPromptParams
  /** Generated asset */
  asset?: Asset
}

/**
 * Input for creating a scene object
 */
export interface CreateSceneObjectInput {
  /** Scene version to add object to */
  sceneVersionId: string
  /** Object name */
  name: string
  /** Object description */
  description?: string
  /** Tags for categorization */
  tags?: string[]
  /** X position (0-1 normalized) */
  positionX?: number
  /** Y position (0-1 normalized) */
  positionY?: number
  /** Scale factor */
  scale?: number
  /** Tooltip text shown on click */
  tooltipText?: string
}

/**
 * Input for generating a scene object
 */
export interface GenerateSceneObjectInput {
  /** Scene version ID */
  sceneVersionId: string
  /** Prompt parameters for generation */
  promptParams: SceneObjectPromptParams
  /** Initial position X (0-1) */
  positionX?: number
  /** Initial position Y (0-1) */
  positionY?: number
  /** Optional generation settings */
  generationSettings?: Partial<ImageGenerationRequest>
}

/**
 * Input for updating a scene object
 */
export interface UpdateSceneObjectInput {
  /** Object name */
  name?: string
  /** Object description */
  description?: string
  /** Tags for categorization */
  tags?: string[]
  /** X position (0-1 normalized) */
  positionX?: number
  /** Y position (0-1 normalized) */
  positionY?: number
  /** Scale factor */
  scale?: number
  /** Z-index for layering */
  zIndex?: number
  /** Tooltip text shown on click */
  tooltipText?: string
}

// ============================================================================
// Scene Creation/Update Types
// ============================================================================

/**
 * Input for creating a new scene
 */
export interface CreateSceneInput {
  /** Scene name */
  name: string
  /** Optional description */
  description?: string
}

/**
 * Input for updating scene metadata
 */
export interface UpdateSceneInput {
  /** New name */
  name?: string
  /** New description */
  description?: string
}

/**
 * Input for generating a new scene version
 */
export interface GenerateSceneInput {
  /** Scene ID */
  sceneId: string
  /** Prompt parameters */
  promptParams: ScenePromptParams
  /** Optional generation settings */
  generationSettings?: Partial<ImageGenerationRequest>
}

// ============================================================================
// Scene List/Filter Types
// ============================================================================

/**
 * Filter options for scene list
 */
export interface SceneListFilter {
  /** Search by name */
  search?: string
  /** Filter by location type */
  locationType?: LocationType
  /** Filter by having generated image */
  hasImage?: boolean
  /** Sort field */
  sortBy?: 'name' | 'created_at' | 'updated_at'
  /** Sort direction */
  sortOrder?: 'asc' | 'desc'
}

/**
 * Paginated scene list result
 */
export interface SceneListResult {
  /** Scenes in this page */
  scenes: SceneWithDetails[]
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
// Scene Generation Job Types
// ============================================================================

/**
 * Input for scene generation job
 */
export interface SceneGenerateJobInput {
  /** Scene ID */
  sceneId: string
  /** Prompt parameters */
  promptParams: ScenePromptParams
  /** Generation settings */
  generationSettings?: Partial<ImageGenerationRequest>
}

/**
 * Output from scene generation job
 */
export interface SceneGenerateJobOutput {
  /** Created version ID */
  versionId: string
  /** Created asset ID */
  assetId: string
  /** Generation metadata */
  generationParams: SceneGenerationParams
}

// ============================================================================
// Scene Events
// ============================================================================

/**
 * Events emitted by the scene system
 */
export type SceneEventType =
  | 'scene:created'
  | 'scene:updated'
  | 'scene:deleted'
  | 'scene:version_created'
  | 'scene:version_deleted'
  | 'scene:generated'

/**
 * Scene event payload
 */
export interface SceneEvent<T = unknown> {
  type: SceneEventType
  sceneId: string
  projectId: string
  data: T
  timestamp: string
}
