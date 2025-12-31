/**
 * Job Runner
 *
 * Coordinates job execution between the queue, workers, and persistence.
 * Manages job lifecycle, retries, and progress reporting.
 */

import { EventEmitter } from 'events'
import { JobQueue, QueuedJob } from './JobQueue'
import { JobWorkerPool } from './JobWorkerPool'
import { JobStateMachine, JobStateContext } from './JobStateMachine'
import { JobRepository } from '../database/repositories/JobRepository'
import type {
  Job,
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

export interface JobHandler<TInput = unknown, TOutput = unknown> {
  (input: TInput, onProgress: (progress: number, message?: string) => void): Promise<TOutput>
}

export interface JobRunnerConfig {
  maxConcurrent: number
  retryDelayMs: number
  progressIntervalMs: number
}

/**
 * Executes jobs from the queue using registered handlers
 */
export class JobRunner extends EventEmitter {
  private handlers = new Map<JobType, JobHandler>()
  private runningJobs = new Map<string, { promise: Promise<unknown>; abortController?: AbortController }>()
  private isProcessing = false
  private processingPromise: Promise<void> | null = null
  private config: JobRunnerConfig

  constructor(
    private queue: JobQueue,
    private repository: JobRepository,
    private workerPool?: JobWorkerPool,
    config?: Partial<JobRunnerConfig>
  ) {
    super()
    this.config = {
      maxConcurrent: config?.maxConcurrent ?? 2,
      retryDelayMs: config?.retryDelayMs ?? 5000,
      progressIntervalMs: config?.progressIntervalMs ?? 100
    }

    // Listen to queue events
    this.queue.on('job:enqueued', () => this.tryProcessNext())
  }

  /**
   * Register a handler for a job type
   */
  registerHandler<TInput = unknown, TOutput = unknown>(
    type: JobType,
    handler: JobHandler<TInput, TOutput>
  ): void {
    this.handlers.set(type, handler as JobHandler)
    this.emit('handler:registered', { type })
  }

  /**
   * Unregister a handler for a job type
   */
  unregisterHandler(type: JobType): void {
    this.handlers.delete(type)
    this.emit('handler:unregistered', { type })
  }

  /**
   * Check if a handler exists for a job type
   */
  hasHandler(type: JobType): boolean {
    return this.handlers.has(type)
  }

  /**
   * Start processing jobs from the queue
   */
  start(): void {
    if (this.isProcessing) return
    this.isProcessing = true
    this.emit('started')
    this.tryProcessNext()
  }

  /**
   * Stop processing new jobs (running jobs will complete)
   */
  stop(): void {
    this.isProcessing = false
    this.emit('stopped')
  }

  /**
   * Try to process the next job if capacity is available
   */
  private async tryProcessNext(): Promise<void> {
    if (!this.isProcessing) return
    if (this.runningJobs.size >= this.config.maxConcurrent) return
    if (this.queue.isEmpty) return

    const queuedJob = this.queue.dequeue()
    if (!queuedJob) return

    // Process this job
    this.processJob(queuedJob).catch(error => {
      console.error('Unexpected error processing job:', error)
    })

    // Try to process more jobs if we have capacity
    if (this.runningJobs.size < this.config.maxConcurrent) {
      // Use setImmediate to avoid stack overflow with many jobs
      setImmediate(() => this.tryProcessNext())
    }
  }

  /**
   * Process a single job
   */
  private async processJob(queuedJob: QueuedJob): Promise<void> {
    const { id: jobId, type, input, projectId, maxRetries } = queuedJob

    // Get or create job record in database
    let job = await this.repository.findById(jobId)
    if (!job) {
      job = await this.repository.createJob({
        id: jobId,
        projectId,
        type,
        input: input as Record<string, unknown>,
        maxRetries
      })
    }

    // Mark job as running
    await this.repository.updateStatus(jobId, 'running')
    this.emit('job:started', { jobId, type })

    const handler = this.handlers.get(type)
    if (!handler) {
      const error: JobError = {
        code: 'NO_HANDLER',
        message: `No handler registered for job type: ${type}`,
        retryable: false
      }
      await this.handleJobFailure(jobId, error, 0, maxRetries)
      return
    }

    // Track last progress time for throttling
    let lastProgressTime = 0

    // Progress callback with throttling
    const onProgress = async (progress: number, message?: string) => {
      const now = Date.now()
      if (now - lastProgressTime >= this.config.progressIntervalMs) {
        lastProgressTime = now
        await this.repository.updateProgress(jobId, progress)

        const progressEvent: JobProgressEvent = {
          jobId,
          progress,
          message
        }
        this.emit('job:progress', progressEvent)
      }
    }

    // Create abort controller for cancellation
    const abortController = new AbortController()

    // Create and track the job promise
    const jobPromise = (async () => {
      try {
        const startTime = Date.now()
        const output = await handler(input, onProgress)
        const duration = Date.now() - startTime

        // Mark as completed
        await this.repository.markCompleted(jobId, output as Record<string, unknown>)

        const completedEvent: JobCompletedEvent = {
          jobId,
          output,
          duration
        }
        this.emit('job:completed', completedEvent)

        return output
      } catch (error) {
        const jobError = this.normalizeError(error)
        const inputParams = JSON.parse(job!.input_params) as { retryCount: number }
        await this.handleJobFailure(jobId, jobError, inputParams.retryCount, maxRetries)
        throw error
      } finally {
        this.runningJobs.delete(jobId)
        this.tryProcessNext()
      }
    })()

    this.runningJobs.set(jobId, { promise: jobPromise, abortController })
  }

  /**
   * Handle a job failure (with retry logic)
   */
  private async handleJobFailure(
    jobId: string,
    error: JobError,
    retryCount: number,
    maxRetries: number
  ): Promise<void> {
    const context: JobStateContext = {
      status: 'failed',
      retryCount,
      maxRetries,
      error
    }

    const canRetry = JobStateMachine.canRetry(context)
    const willRetry = canRetry && error.retryable

    const failedEvent: JobFailedEvent = {
      jobId,
      error,
      willRetry
    }
    this.emit('job:failed', failedEvent)

    if (willRetry) {
      // Schedule retry
      await this.repository.prepareForRetry(jobId)

      setTimeout(() => {
        this.retryJob(jobId)
      }, this.config.retryDelayMs)
    } else {
      await this.repository.markFailed(jobId, error)
    }
  }

  /**
   * Retry a failed job
   */
  private async retryJob(jobId: string): Promise<void> {
    const jobData = await this.repository.getJobWithParsedData(jobId)
    if (!jobData) return

    const { job, input } = jobData

    // Re-enqueue the job
    const queuedJob: QueuedJob = {
      id: jobId,
      projectId: job.project_id,
      type: job.type as JobType,
      input,
      priority: (input as { priority?: number }).priority ?? 0,
      maxRetries: (input as { maxRetries?: number }).maxRetries ?? 3,
      createdAt: new Date(job.created_at)
    }

    // Insert back into queue
    this.queue.enqueue(job.project_id, {
      type: job.type as JobType,
      input,
      priority: queuedJob.priority,
      maxRetries: queuedJob.maxRetries
    })

    // Remove the auto-generated ID and use the original
    const lastJob = this.queue.getAll().pop()
    if (lastJob) {
      this.queue.remove(lastJob.id)
    }

    // Manually add to process
    this.processJob(queuedJob).catch(error => {
      console.error('Retry failed:', error)
    })
  }

  /**
   * Cancel a job
   */
  async cancel(jobId: string, reason?: string): Promise<boolean> {
    // Check if job is in queue
    if (this.queue.remove(jobId)) {
      await this.repository.markCancelled(jobId, reason)

      const cancelledEvent: JobCancelledEvent = {
        jobId,
        reason
      }
      this.emit('job:cancelled', cancelledEvent)
      return true
    }

    // Check if job is running
    const running = this.runningJobs.get(jobId)
    if (running) {
      running.abortController?.abort()
      await this.repository.markCancelled(jobId, reason)

      const cancelledEvent: JobCancelledEvent = {
        jobId,
        reason
      }
      this.emit('job:cancelled', cancelledEvent)
      return true
    }

    return false
  }

  /**
   * Normalize various error types to JobError
   */
  private normalizeError(error: unknown): JobError {
    if (typeof error === 'object' && error !== null) {
      const e = error as { code?: string; message?: string; stack?: string; retryable?: boolean }
      return {
        code: e.code ?? 'UNKNOWN_ERROR',
        message: e.message ?? String(error),
        stack: e.stack,
        retryable: e.retryable ?? true
      }
    }

    return {
      code: 'UNKNOWN_ERROR',
      message: String(error),
      retryable: true
    }
  }

  /**
   * Get running job IDs
   */
  getRunningJobIds(): string[] {
    return Array.from(this.runningJobs.keys())
  }

  /**
   * Get runner statistics
   */
  getStats(): {
    running: number
    queued: number
    maxConcurrent: number
    isProcessing: boolean
  } {
    return {
      running: this.runningJobs.size,
      queued: this.queue.length,
      maxConcurrent: this.config.maxConcurrent,
      isProcessing: this.isProcessing
    }
  }

  /**
   * Wait for all running jobs to complete
   */
  async waitForAll(): Promise<void> {
    const promises = Array.from(this.runningJobs.values()).map(r => r.promise)
    await Promise.allSettled(promises)
  }

  /**
   * Wait for a specific job to complete
   */
  async waitFor(jobId: string): Promise<unknown> {
    const running = this.runningJobs.get(jobId)
    if (running) {
      return running.promise
    }

    // Job might already be completed, check database
    const job = await this.repository.findById(jobId)
    if (job && (job.status === 'completed' || job.status === 'failed' || job.status === 'cancelled')) {
      if (job.status === 'completed') {
        return job.output_data ? JSON.parse(job.output_data) : null
      }
      throw new Error(job.error_message ?? 'Job failed')
    }

    throw new Error('Job not found')
  }
}
