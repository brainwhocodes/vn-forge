/**
 * Job Service
 *
 * Main entry point for job operations.
 * Coordinates between queue, runner, repository, and IPC.
 */

import { EventEmitter } from 'events'
import { Kysely } from 'kysely'
import { JobQueue } from './JobQueue'
import { JobRunner, JobHandler } from './JobRunner'
import { JobWorkerPool } from './JobWorkerPool'
import { JobRepository } from '../database/repositories/JobRepository'
import type { Database } from '../../shared/types/database'
import type {
  Job,
  JobDefinition,
  JobType,
  JobStatus,
  JobError,
  JobProgressEvent,
  JobCompletedEvent,
  JobFailedEvent,
  JobCancelledEvent,
  JobQueueConfig,
  DEFAULT_QUEUE_CONFIG
} from '../../shared/types'

export interface JobServiceConfig {
  maxConcurrent?: number
  retryDelayMs?: number
  progressIntervalMs?: number
  useWorkerPool?: boolean
  workerScript?: string
}

export interface JobInfo {
  id: string
  projectId: string
  type: JobType
  status: JobStatus
  progress: number
  createdAt: string
  startedAt?: string
  completedAt?: string
  error?: JobError
  position?: number // Position in queue (if pending)
}

/**
 * Main service for job management
 */
export class JobService extends EventEmitter {
  private queue: JobQueue
  private runner: JobRunner
  private repository: JobRepository
  private workerPool?: JobWorkerPool
  private isInitialized = false

  constructor(
    private db: Kysely<Database>,
    private config: JobServiceConfig = {}
  ) {
    super()
    this.repository = new JobRepository(db)
    this.queue = new JobQueue({
      maxConcurrent: config.maxConcurrent,
      retryDelayMs: config.retryDelayMs,
      progressIntervalMs: config.progressIntervalMs
    })

    if (config.useWorkerPool) {
      this.workerPool = new JobWorkerPool({
        maxWorkers: config.maxConcurrent,
        workerScript: config.workerScript
      })
    }

    this.runner = new JobRunner(
      this.queue,
      this.repository,
      this.workerPool,
      {
        maxConcurrent: config.maxConcurrent ?? 2,
        retryDelayMs: config.retryDelayMs ?? 5000,
        progressIntervalMs: config.progressIntervalMs ?? 100
      }
    )

    this.setupEventForwarding()
  }

  /**
   * Forward events from queue and runner
   */
  private setupEventForwarding(): void {
    // Forward runner events
    this.runner.on('job:started', data => this.emit('job:started', data))
    this.runner.on('job:progress', (data: JobProgressEvent) => this.emit('job:progress', data))
    this.runner.on('job:completed', (data: JobCompletedEvent) => this.emit('job:completed', data))
    this.runner.on('job:failed', (data: JobFailedEvent) => this.emit('job:failed', data))
    this.runner.on('job:cancelled', (data: JobCancelledEvent) => this.emit('job:cancelled', data))

    // Forward queue events
    this.queue.on('job:enqueued', data => this.emit('job:enqueued', data))
    this.queue.on('job:removed', data => this.emit('job:removed', data))
  }

  /**
   * Initialize the job service
   */
  async initialize(): Promise<void> {
    if (this.isInitialized) return

    if (this.workerPool) {
      await this.workerPool.initialize()
    }

    // Recover any jobs that were running when the app closed
    await this.recoverInterruptedJobs()

    // Start the runner
    this.runner.start()

    this.isInitialized = true
    this.emit('initialized')
  }

  /**
   * Recover jobs that were interrupted
   */
  private async recoverInterruptedJobs(): Promise<void> {
    // Find jobs that were running (app might have crashed)
    const runningJobs = await this.repository.findRunningJobs()

    for (const job of runningJobs) {
      // Reset to pending so they can be retried
      await this.repository.updateStatus(job.id, 'pending')
      this.emit('job:recovered', { jobId: job.id })
    }
  }

  /**
   * Register a handler for a job type
   */
  registerHandler<TInput = unknown, TOutput = unknown>(
    type: JobType,
    handler: JobHandler<TInput, TOutput>
  ): void {
    this.runner.registerHandler(type, handler)
  }

  /**
   * Submit a new job
   */
  async submit<TInput = unknown>(
    projectId: string,
    definition: JobDefinition<TInput>
  ): Promise<JobInfo> {
    // Enqueue the job
    const queuedJob = this.queue.enqueue(projectId, definition)

    // Create database record
    await this.repository.createJob({
      id: queuedJob.id,
      projectId,
      type: definition.type,
      input: definition.input as Record<string, unknown>,
      priority: definition.priority,
      maxRetries: definition.maxRetries
    })

    return {
      id: queuedJob.id,
      projectId,
      type: definition.type,
      status: 'pending',
      progress: 0,
      createdAt: queuedJob.createdAt.toISOString(),
      position: this.queue.getPosition(queuedJob.id)
    }
  }

  /**
   * Get job information by ID
   */
  async getJob(jobId: string): Promise<JobInfo | null> {
    const jobData = await this.repository.getJobWithParsedData(jobId)
    if (!jobData) return null

    const { job, error } = jobData

    return {
      id: job.id,
      projectId: job.project_id,
      type: job.type as JobType,
      status: job.status,
      progress: job.progress,
      createdAt: job.created_at,
      startedAt: job.started_at ?? undefined,
      completedAt: job.completed_at ?? undefined,
      error: error ?? undefined,
      position: job.status === 'pending' ? this.queue.getPosition(job.id) : undefined
    }
  }

  /**
   * Get all jobs for a project
   */
  async getJobsByProject(projectId: string): Promise<JobInfo[]> {
    const jobs = await this.repository.findByProject(projectId)

    return jobs.map(job => ({
      id: job.id,
      projectId: job.project_id,
      type: job.type as JobType,
      status: job.status,
      progress: job.progress,
      createdAt: job.created_at,
      startedAt: job.started_at ?? undefined,
      completedAt: job.completed_at ?? undefined,
      error: job.error_message ? JSON.parse(job.error_message) : undefined,
      position: job.status === 'pending' ? this.queue.getPosition(job.id) : undefined
    }))
  }

  /**
   * Get active jobs for a project
   */
  async getActiveJobs(projectId: string): Promise<JobInfo[]> {
    const jobs = await this.repository.findActiveByProject(projectId)

    return jobs.map(job => ({
      id: job.id,
      projectId: job.project_id,
      type: job.type as JobType,
      status: job.status,
      progress: job.progress,
      createdAt: job.created_at,
      startedAt: job.started_at ?? undefined,
      position: job.status === 'pending' ? this.queue.getPosition(job.id) : undefined
    }))
  }

  /**
   * Cancel a job
   */
  async cancel(jobId: string, reason?: string): Promise<boolean> {
    return this.runner.cancel(jobId, reason)
  }

  /**
   * Cancel all jobs for a project
   */
  async cancelByProject(projectId: string, reason?: string): Promise<number> {
    let cancelledCount = 0

    // Cancel queued jobs
    const queuedJobs = this.queue.getByProject(projectId)
    for (const job of queuedJobs) {
      if (await this.cancel(job.id, reason)) {
        cancelledCount++
      }
    }

    // Cancel running jobs
    const runningIds = this.runner.getRunningJobIds()
    for (const jobId of runningIds) {
      const job = await this.repository.findById(jobId)
      if (job && job.project_id === projectId) {
        if (await this.cancel(jobId, reason)) {
          cancelledCount++
        }
      }
    }

    return cancelledCount
  }

  /**
   * Wait for a job to complete
   */
  async waitFor(jobId: string): Promise<unknown> {
    return this.runner.waitFor(jobId)
  }

  /**
   * Get overall statistics
   */
  async getStats(): Promise<{
    queue: { total: number; byType: Record<JobType, number> }
    runner: { running: number; maxConcurrent: number; isProcessing: boolean }
    database: { pending: number; running: number; completed: number; failed: number; cancelled: number; total: number }
  }> {
    const queueStats = this.queue.getStats()
    const runnerStats = this.runner.getStats()
    const dbStats = await this.repository.getStats()

    return {
      queue: {
        total: queueStats.total,
        byType: queueStats.byType
      },
      runner: {
        running: runnerStats.running,
        maxConcurrent: runnerStats.maxConcurrent,
        isProcessing: runnerStats.isProcessing
      },
      database: dbStats
    }
  }

  /**
   * Clean up old completed jobs
   */
  async cleanupOldJobs(olderThanDays: number = 7): Promise<number> {
    const cutoffDate = new Date()
    cutoffDate.setDate(cutoffDate.getDate() - olderThanDays)
    return this.repository.deleteOldCompleted(cutoffDate)
  }

  /**
   * Shutdown the job service
   */
  async shutdown(): Promise<void> {
    // Stop accepting new jobs
    this.runner.stop()

    // Wait for running jobs to complete
    await this.runner.waitForAll()

    // Shutdown worker pool
    if (this.workerPool) {
      await this.workerPool.shutdown()
    }

    this.isInitialized = false
    this.emit('shutdown')
  }
}

// Singleton instance for the app
let jobServiceInstance: JobService | null = null

/**
 * Get the job service instance
 */
export function getJobService(): JobService | null {
  return jobServiceInstance
}

/**
 * Create and initialize the job service
 */
export async function createJobService(
  db: Kysely<Database>,
  config?: JobServiceConfig
): Promise<JobService> {
  if (jobServiceInstance) {
    return jobServiceInstance
  }

  jobServiceInstance = new JobService(db, config)
  await jobServiceInstance.initialize()
  return jobServiceInstance
}

/**
 * Destroy the job service instance
 */
export async function destroyJobService(): Promise<void> {
  if (jobServiceInstance) {
    await jobServiceInstance.shutdown()
    jobServiceInstance = null
  }
}
