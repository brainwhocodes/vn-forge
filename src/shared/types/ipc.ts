/**
 * IPC Channel and Message Type Definitions
 * Shared contract between main and renderer processes
 */

// ============================================================================
// IPC Channel Names
// ============================================================================

export const IPC_CHANNELS = {
  // Configuration
  CONFIG_GET: 'config:get',
  CONFIG_SET: 'config:set',
  CONFIG_GET_ALL: 'config:get-all',

  // Project Management
  PROJECT_CREATE: 'project:create',
  PROJECT_OPEN: 'project:open',
  PROJECT_CLOSE: 'project:close',
  PROJECT_GET_INFO: 'project:get-info',
  PROJECT_LIST_RECENT: 'project:list-recent',

  // Database Operations (internal, used by repositories)
  DB_QUERY: 'db:query',
  DB_EXECUTE: 'db:execute',

  // Job Management
  JOB_START: 'job:start',
  JOB_CANCEL: 'job:cancel',
  JOB_GET_STATUS: 'job:get-status',
  JOB_LIST: 'job:list',

  // Job Events (main -> renderer)
  JOB_PROGRESS: 'job:progress',
  JOB_COMPLETED: 'job:completed',
  JOB_FAILED: 'job:failed',

  // Dialog
  DIALOG_OPEN_DIRECTORY: 'dialog:open-directory',
  DIALOG_OPEN_FILE: 'dialog:open-file',
  DIALOG_SAVE_FILE: 'dialog:save-file',

  // App
  APP_GET_VERSION: 'app:get-version',
  APP_GET_PATH: 'app:get-path',

  // AI / Image Generation
  AI_GET_STATUS: 'ai:get-status',
  AI_GENERATE_IMAGE: 'ai:generate-image',
  AI_BUILD_PROMPT: 'ai:build-prompt',
  AI_VALIDATE_PROMPT: 'ai:validate-prompt',

  // Character Management
  CHARACTER_LIST: 'character:list',
  CHARACTER_GET: 'character:get',
  CHARACTER_CREATE: 'character:create',
  CHARACTER_UPDATE: 'character:update',
  CHARACTER_DELETE: 'character:delete',
  CHARACTER_GENERATE_REFERENCE: 'character:generate-reference',
  CHARACTER_GET_VERSIONS: 'character:get-versions',
  CHARACTER_DELETE_VERSION: 'character:delete-version',

  // Sprite Variant Management
  VARIANT_LIST: 'variant:list',
  VARIANT_GET: 'variant:get',
  VARIANT_GENERATE: 'variant:generate',
  VARIANT_DELETE: 'variant:delete',

  // Scene Management
  SCENE_LIST: 'scene:list',
  SCENE_GET: 'scene:get',
  SCENE_CREATE: 'scene:create',
  SCENE_UPDATE: 'scene:update',
  SCENE_DELETE: 'scene:delete',
  SCENE_GENERATE: 'scene:generate',
  SCENE_GET_VERSIONS: 'scene:get-versions',
  SCENE_DELETE_VERSION: 'scene:delete-version',

  // Scene Object Management
  SCENE_OBJECT_LIST: 'scene-object:list',
  SCENE_OBJECT_GET: 'scene-object:get',
  SCENE_OBJECT_GENERATE: 'scene-object:generate',
  SCENE_OBJECT_UPDATE: 'scene-object:update',
  SCENE_OBJECT_UPDATE_POSITION: 'scene-object:update-position',
  SCENE_OBJECT_DELETE: 'scene-object:delete',
  SCENE_OBJECT_REMOVE_BACKGROUND: 'scene-object:remove-background',

  // Narrative Management
  NARRATIVE_PASSAGE_LIST: 'narrative:passage:list',
  NARRATIVE_PASSAGE_GET: 'narrative:passage:get',
  NARRATIVE_PASSAGE_CREATE: 'narrative:passage:create',
  NARRATIVE_PASSAGE_UPDATE: 'narrative:passage:update',
  NARRATIVE_PASSAGE_DELETE: 'narrative:passage:delete',
  NARRATIVE_SET_START: 'narrative:set-start',
  NARRATIVE_GET_TAGS: 'narrative:get-tags',
  NARRATIVE_GET_GRAPH: 'narrative:get-graph',
  NARRATIVE_VALIDATE: 'narrative:validate',

  // Narrative Import/Export
  NARRATIVE_IMPORT_TWEE: 'narrative:import-twee',
  NARRATIVE_EXPORT_TWEE: 'narrative:export-twee',
  NARRATIVE_EXPORT_JSON: 'narrative:export-json',

  // Narrative Bindings
  NARRATIVE_BINDING_LIST: 'narrative:binding:list',
  NARRATIVE_BINDING_CREATE: 'narrative:binding:create',
  NARRATIVE_BINDING_UPDATE: 'narrative:binding:update',
  NARRATIVE_BINDING_DELETE: 'narrative:binding:delete'
} as const

export type IpcChannel = (typeof IPC_CHANNELS)[keyof typeof IPC_CHANNELS]

// ============================================================================
// Generic IPC Types
// ============================================================================

export interface IpcResponse<T = unknown> {
  success: boolean
  data?: T
  error?: IpcError
}

export interface IpcError {
  code: string
  message: string
  details?: unknown
}

// ============================================================================
// Configuration Types
// ============================================================================

export interface ConfigGetRequest {
  key: string
}

export interface ConfigSetRequest {
  key: string
  value: unknown
}

export type ConfigValue = string | number | boolean | null

// ============================================================================
// Project Types
// ============================================================================

export interface ProjectInfo {
  id: string
  name: string
  path: string
  description: string | null
  createdAt: string
  updatedAt: string
}

export interface ProjectCreateRequest {
  name: string
  path: string
  description?: string
}

export interface ProjectOpenRequest {
  path: string
}

export interface RecentProject {
  name: string
  path: string
  lastOpenedAt: string
}

// ============================================================================
// Job Types
// ============================================================================

export type JobStatus = 'pending' | 'running' | 'completed' | 'failed' | 'cancelled'

export type JobType =
  | 'character:generate_reference'
  | 'character:generate_variant'
  | 'scene:generate'
  | 'project:export'

export interface JobStartRequest<TInput = unknown> {
  type: JobType
  input: TInput
  priority?: number
}

export interface JobInfo<TInput = unknown, TOutput = unknown> {
  id: string
  type: JobType
  status: JobStatus
  progress: number
  input: TInput
  output?: TOutput
  error?: string
  createdAt: string
  startedAt?: string
  completedAt?: string
}

export interface JobProgressEvent {
  jobId: string
  progress: number
  message?: string
}

export interface JobCompletedEvent<TOutput = unknown> {
  jobId: string
  output: TOutput
}

export interface JobFailedEvent {
  jobId: string
  error: string
}

// ============================================================================
// Dialog Types
// ============================================================================

export interface OpenDirectoryOptions {
  title?: string
  defaultPath?: string
  buttonLabel?: string
}

export interface OpenFileOptions {
  title?: string
  defaultPath?: string
  buttonLabel?: string
  filters?: FileFilter[]
  multiSelections?: boolean
}

export interface SaveFileOptions {
  title?: string
  defaultPath?: string
  buttonLabel?: string
  filters?: FileFilter[]
}

export interface FileFilter {
  name: string
  extensions: string[]
}

export interface DialogResult {
  canceled: boolean
  filePaths: string[]
}

// ============================================================================
// App Types
// ============================================================================

export type AppPath =
  | 'home'
  | 'appData'
  | 'userData'
  | 'temp'
  | 'desktop'
  | 'documents'
