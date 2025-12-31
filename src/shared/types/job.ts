/**
 * Job System Type Definitions
 *
 * Types for async job queue, state management, and worker communication.
 */

// ============================================================================
// Job Status and Types
// ============================================================================

export type JobStatus = 'pending' | 'running' | 'completed' | 'failed' | 'cancelled'

export type JobType =
  | 'character:generate_reference'
  | 'character:generate_variant'
  | 'scene:generate'
  | 'project:export'
  | 'project:validate'

export const JOB_TYPES = {
  CHARACTER_GENERATE_REFERENCE: 'character:generate_reference',
  CHARACTER_GENERATE_VARIANT: 'character:generate_variant',
  SCENE_GENERATE: 'scene:generate',
  PROJECT_EXPORT: 'project:export',
  PROJECT_VALIDATE: 'project:validate'
} as const

// ============================================================================
// Job State Machine
// ============================================================================

/**
 * Valid state transitions for jobs
 */
export const JOB_STATE_TRANSITIONS: Record<JobStatus, JobStatus[]> = {
  pending: ['running', 'cancelled'],
  running: ['completed', 'failed', 'cancelled'],
  completed: [], // Terminal state
  failed: ['pending'], // Can retry
  cancelled: [] // Terminal state
}

/**
 * Check if a state transition is valid
 */
export function isValidTransition(from: JobStatus, to: JobStatus): boolean {
  return JOB_STATE_TRANSITIONS[from].includes(to)
}

// ============================================================================
// Job Handler Type
// ============================================================================

/**
 * Type for job handler functions
 */
export interface JobHandler<TInput = unknown, TOutput = unknown> {
  (input: TInput, onProgress: (progress: number, message?: string) => void): Promise<TOutput>
}

// ============================================================================
// Job Definitions
// ============================================================================

/**
 * Base job definition for creating new jobs
 */
export interface JobDefinition<TInput = unknown> {
  type: JobType
  input: TInput
  priority?: number // Higher = more urgent (default: 0)
  maxRetries?: number // Max retry attempts (default: 3)
}

/**
 * Full job record with all metadata
 */
export interface Job<TInput = unknown, TOutput = unknown> {
  id: string
  projectId: string
  type: JobType
  status: JobStatus
  progress: number // 0-100
  input: TInput
  output?: TOutput
  error?: JobError
  priority: number
  retryCount: number
  maxRetries: number
  createdAt: Date
  startedAt?: Date
  completedAt?: Date
}

/**
 * Job error information
 */
export interface JobError {
  code: string
  message: string
  stack?: string
  retryable: boolean
}

// ============================================================================
// Job Input Types (for specific job types)
// ============================================================================

export interface CharacterReferenceInput {
  characterId: string
  promptParams: Record<string, unknown>
  seed?: number
}

export interface CharacterVariantInput {
  characterId: string
  characterVersionId: string
  variantType: 'outfit' | 'emotion' | 'action'
  name: string
  promptParams: Record<string, unknown>
  seed?: number
}

export interface SceneGenerateInput {
  sceneId: string
  promptParams: Record<string, unknown>
  seed?: number
}

export interface ProjectExportInput {
  outputPath: string
  options?: {
    includeSourcePrompts?: boolean
    compressionLevel?: number
  }
}

export interface ProjectValidateInput {
  checks?: ('assets' | 'references' | 'narrative')[]
}

// ============================================================================
// Job Output Types
// ============================================================================

export interface ImageGenerationOutput {
  assetId: string
  versionId?: string
  metadata: {
    seed: number
    modelUsed: string
    generationTimeMs: number
  }
}

export interface ProjectExportOutput {
  outputPath: string
  fileSize: number
  assetCount: number
  exportTimeMs: number
}

export interface ProjectValidateOutput {
  isValid: boolean
  errors: ValidationError[]
  warnings: ValidationWarning[]
}

export interface ValidationError {
  code: string
  message: string
  entityType: string
  entityId?: string
}

export interface ValidationWarning {
  code: string
  message: string
  entityType: string
  entityId?: string
}

// ============================================================================
// Job Events (for IPC communication)
// ============================================================================

export interface JobProgressEvent {
  jobId: string
  progress: number
  message?: string
  stage?: string
}

export interface JobCompletedEvent<TOutput = unknown> {
  jobId: string
  output: TOutput
  duration: number
}

export interface JobFailedEvent {
  jobId: string
  error: JobError
  willRetry: boolean
}

export interface JobCancelledEvent {
  jobId: string
  reason?: string
}

// ============================================================================
// Worker Thread Messages
// ============================================================================

/**
 * Message sent from main thread to worker
 */
export interface WorkerInputMessage<TInput = unknown> {
  type: 'execute'
  jobId: string
  jobType: JobType
  input: TInput
}

/**
 * Message sent from worker back to main thread
 */
export type WorkerOutputMessage<TOutput = unknown> =
  | { type: 'progress'; jobId: string; progress: number; message?: string }
  | { type: 'complete'; jobId: string; output: TOutput }
  | { type: 'error'; jobId: string; error: JobError }

// ============================================================================
// Queue Configuration
// ============================================================================

export interface JobQueueConfig {
  maxConcurrent: number // Max jobs running simultaneously
  defaultPriority: number
  defaultMaxRetries: number
  retryDelayMs: number // Delay before retrying failed job
  progressIntervalMs: number // Min interval between progress updates
}

export const DEFAULT_QUEUE_CONFIG: JobQueueConfig = {
  maxConcurrent: 2,
  defaultPriority: 0,
  defaultMaxRetries: 3,
  retryDelayMs: 5000,
  progressIntervalMs: 100
}
