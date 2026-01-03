/**
 * Database Table Type Definitions
 * Used by Kysely for type-safe queries
 */

import type { Generated, Insertable, Selectable, Updateable } from 'kysely'

// ============================================================================
// Database Schema Interface
// ============================================================================

export interface Database {
  projects: ProjectTable
  characters: CharacterTable
  character_versions: CharacterVersionTable
  sprite_variants: SpriteVariantTable
  scenes: SceneTable
  scene_versions: SceneVersionTable
  scene_objects: SceneObjectTable
  compositions: CompositionTable
  composition_layers: CompositionLayerTable
  narrative_passages: NarrativePassageTable
  narrative_bindings: NarrativeBindingTable
  assets: AssetTable
  settings: SettingTable
  jobs: JobTable
  logs: LogTable
}

// ============================================================================
// Project Table
// ============================================================================

export interface ProjectTable {
  id: string
  name: string
  description: string | null
  created_at: Generated<string>
  updated_at: Generated<string>
  metadata: string | null // JSON
}

export type Project = Selectable<ProjectTable>
export type NewProject = Insertable<ProjectTable>
export type ProjectUpdate = Updateable<ProjectTable>

// ============================================================================
// Character Tables
// ============================================================================

export interface CharacterTable {
  id: string
  project_id: string
  name: string
  description: string | null
  reference_sheet_asset_id: string | null
  current_version_id: string | null
  created_at: Generated<string>
  updated_at: Generated<string>
}

export type Character = Selectable<CharacterTable>
export type NewCharacter = Insertable<CharacterTable>
export type CharacterUpdate = Updateable<CharacterTable>

export interface CharacterVersionTable {
  id: string
  character_id: string
  version_number: number
  prompt_params: string // JSON - structured prompt data
  generation_params: string | null // JSON - model settings, seed, etc.
  asset_id: string | null
  created_at: Generated<string>
}

export type CharacterVersion = Selectable<CharacterVersionTable>
export type NewCharacterVersion = Insertable<CharacterVersionTable>
export type CharacterVersionUpdate = Updateable<CharacterVersionTable>

export interface SpriteVariantTable {
  id: string
  character_version_id: string
  variant_type: 'outfit' | 'emotion' | 'action'
  name: string
  prompt_params: string // JSON
  asset_id: string | null
  created_at: Generated<string>
}

export type SpriteVariant = Selectable<SpriteVariantTable>
export type NewSpriteVariant = Insertable<SpriteVariantTable>
export type SpriteVariantUpdate = Updateable<SpriteVariantTable>

// ============================================================================
// Scene Tables
// ============================================================================

export interface SceneTable {
  id: string
  project_id: string
  name: string
  description: string | null
  current_version_id: string | null
  created_at: Generated<string>
  updated_at: Generated<string>
}

export type Scene = Selectable<SceneTable>
export type NewScene = Insertable<SceneTable>
export type SceneUpdate = Updateable<SceneTable>

export interface SceneVersionTable {
  id: string
  scene_id: string
  version_number: number
  prompt_params: string // JSON
  generation_params: string | null // JSON
  asset_id: string | null
  created_at: Generated<string>
}

export type SceneVersion = Selectable<SceneVersionTable>
export type NewSceneVersion = Insertable<SceneVersionTable>
export type SceneVersionUpdate = Updateable<SceneVersionTable>

export interface SceneObjectTable {
  id: string
  scene_version_id: string
  asset_id: string
  name: string
  description: string | null
  tags: string | null // JSON array
  position_x: Generated<number> // 0-1 normalized
  position_y: Generated<number>
  scale: Generated<number>
  z_index: Generated<number>
  tooltip_text: string | null
  interaction_data: string | null // JSON for future VN engine
  prompt_params: string | null // JSON - generation params
  created_at: Generated<string>
  updated_at: Generated<string>
}

export type SceneObject = Selectable<SceneObjectTable>
export type NewSceneObject = Insertable<SceneObjectTable>
export type SceneObjectUpdate = Updateable<SceneObjectTable>

// ============================================================================
// Composition Tables
// ============================================================================

export interface CompositionTable {
  id: string
  project_id: string
  name: string
  description: string | null
  width: number
  height: number
  background_color: string
  scene_version_id: string | null
  created_at: Generated<string>
  updated_at: Generated<string>
}

export type Composition = Selectable<CompositionTable>
export type NewComposition = Insertable<CompositionTable>
export type CompositionUpdate = Updateable<CompositionTable>

export interface CompositionLayerTable {
  id: string
  composition_id: string
  layer_order: number
  layer_type: 'background' | 'character' | 'effect' | 'text'
  name: string
  visible: Generated<number> // SQLite boolean (0/1)
  locked: Generated<number>
  opacity: Generated<number>
  blend_mode: Generated<string>
  // Transform properties
  transform_x: Generated<number>
  transform_y: Generated<number>
  transform_scale_x: Generated<number>
  transform_scale_y: Generated<number>
  transform_rotation: Generated<number>
  transform_anchor_x: Generated<number>
  transform_anchor_y: Generated<number>
  // Source reference
  source_type: 'asset' | 'character_variant' | 'scene_version'
  source_id: string
  created_at: Generated<string>
  updated_at: Generated<string>
}

export type CompositionLayer = Selectable<CompositionLayerTable>
export type NewCompositionLayer = Insertable<CompositionLayerTable>
export type CompositionLayerUpdate = Updateable<CompositionLayerTable>

// ============================================================================
// Narrative Tables
// ============================================================================

export interface NarrativePassageTable {
  id: string
  project_id: string
  name: string
  tags: string | null // JSON array
  content: string
  position_x: number | null
  position_y: number | null
  is_start: Generated<number>
  created_at: Generated<string>
  updated_at: Generated<string>
}

export type NarrativePassage = Selectable<NarrativePassageTable>
export type NewNarrativePassage = Insertable<NarrativePassageTable>
export type NarrativePassageUpdate = Updateable<NarrativePassageTable>

export interface NarrativeBindingTable {
  id: string
  passage_id: string
  binding_type: 'scene' | 'composition' | 'character_entrance' | 'audio'
  target_id: string
  trigger_point: 'start' | 'end' | 'custom'
  custom_trigger: string | null
  transition_type: string | null
  created_at: Generated<string>
}

export type NarrativeBinding = Selectable<NarrativeBindingTable>
export type NewNarrativeBinding = Insertable<NarrativeBindingTable>
export type NarrativeBindingUpdate = Updateable<NarrativeBindingTable>

// ============================================================================
// Asset Table
// ============================================================================

export interface AssetTable {
  id: string
  project_id: string
  filename: string
  path: string // Relative to project assets folder
  hash: string // SHA-256 for deduplication
  mime_type: string
  size_bytes: number
  metadata: string | null // JSON
  created_at: Generated<string>
}

export type Asset = Selectable<AssetTable>
export type NewAsset = Insertable<AssetTable>
export type AssetUpdate = Updateable<AssetTable>

// ============================================================================
// Settings Table (for config storage)
// ============================================================================

export interface SettingTable {
  key: string
  value: string // JSON-serialized value
  encrypted: Generated<number> // 0 or 1
  updated_at: Generated<string>
}

export type Setting = Selectable<SettingTable>
export type NewSetting = Insertable<SettingTable>
export type SettingUpdate = Updateable<SettingTable>

// ============================================================================
// Job Table
// ============================================================================

export interface JobTable {
  id: string
  project_id: string
  type: string
  status: 'pending' | 'running' | 'completed' | 'failed' | 'cancelled'
  progress: Generated<number>
  input_params: string // JSON
  output_data: string | null // JSON
  error_message: string | null
  created_at: Generated<string>
  started_at: string | null
  completed_at: string | null
}

export type Job = Selectable<JobTable>
export type NewJob = Insertable<JobTable>
export type JobUpdate = Updateable<JobTable>

// ============================================================================
// Log Table
// ============================================================================

export interface LogTable {
  id: Generated<number>
  project_id: string | null
  level: 'debug' | 'info' | 'warn' | 'error'
  message: string
  context: string | null // JSON
  created_at: Generated<string>
}

export type Log = Selectable<LogTable>
export type NewLog = Insertable<LogTable>
