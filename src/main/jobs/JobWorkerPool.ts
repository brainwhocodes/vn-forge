/**
 * Job Worker Pool
 *
 * Manages a pool of worker threads for executing jobs.
 * Uses Node.js worker_threads for CPU-intensive operations.
 */

import { Worker, isMainThread, parentPort } from 'worker_threads'
import { EventEmitter } from 'events'
import type {
  JobType,
  WorkerInputMessage,
  WorkerOutputMessage,
  JobError
} from '../../shared/types'

export interface WorkerPoolConfig {
  maxWorkers: number
  workerScript?: string
}

interface PooledWorker {
  worker: Worker
  busy: boolean
  currentJobId: string | null
}

interface PendingJob<TInput = unknown> {
  jobId: string
  jobType: JobType
  input: TInput
  resolve: (output: unknown) => void
  reject: (error: JobError) => void
  onProgress?: (progress: number, message?: string) => void
}

/**
 * Pool of worker threads for parallel job execution
 */
export class JobWorkerPool extends EventEmitter {
  private workers: PooledWorker[] = []
  private pendingJobs: PendingJob[] = []
  private config: WorkerPoolConfig
  private isShuttingDown = false

  constructor(config: Partial<WorkerPoolConfig> = {}) {
    super()
    this.config = {
      maxWorkers: config.maxWorkers ?? 2,
      workerScript: config.workerScript
    }
  }

  /**
   * Initialize the worker pool
   */
  async initialize(): Promise<void> {
    if (!isMainThread) {
      throw new Error('JobWorkerPool can only be created from the main thread')
    }

    // Create initial worker pool
    for (let i = 0; i < this.config.maxWorkers; i++) {
      await this.addWorker()
    }

    this.emit('initialized', { workerCount: this.workers.length })
  }

  /**
   * Add a worker to the pool
   */
  private async addWorker(): Promise<void> {
    if (!this.config.workerScript) {
      // Without a worker script, we'll run jobs inline (useful for testing)
      return
    }

    const worker = new Worker(this.config.workerScript)

    const pooledWorker: PooledWorker = {
      worker,
      busy: false,
      currentJobId: null
    }

    worker.on('message', (message: WorkerOutputMessage) => {
      this.handleWorkerMessage(pooledWorker, message)
    })

    worker.on('error', error => {
      this.handleWorkerError(pooledWorker, error)
    })

    worker.on('exit', code => {
      this.handleWorkerExit(pooledWorker, code)
    })

    this.workers.push(pooledWorker)
  }

  /**
   * Handle messages from workers
   */
  private handleWorkerMessage(
    pooledWorker: PooledWorker,
    message: WorkerOutputMessage
  ): void {
    const jobId = message.jobId

    if (message.type === 'progress') {
      this.emit('job:progress', {
        jobId,
        progress: message.progress,
        message: message.message
      })
    } else if (message.type === 'complete') {
      pooledWorker.busy = false
      pooledWorker.currentJobId = null
      this.emit('job:complete', { jobId, output: message.output })
      this.processNextJob()
    } else if (message.type === 'error') {
      pooledWorker.busy = false
      pooledWorker.currentJobId = null
      this.emit('job:error', { jobId, error: message.error })
      this.processNextJob()
    }
  }

  /**
   * Handle worker errors
   */
  private handleWorkerError(pooledWorker: PooledWorker, error: Error): void {
    const jobId = pooledWorker.currentJobId

    if (jobId) {
      const jobError: JobError = {
        code: 'WORKER_ERROR',
        message: error.message,
        stack: error.stack,
        retryable: true
      }
      this.emit('job:error', { jobId, error: jobError })
    }

    pooledWorker.busy = false
    pooledWorker.currentJobId = null

    // Replace the failed worker if not shutting down
    if (!this.isShuttingDown) {
      this.replaceWorker(pooledWorker)
    }
  }

  /**
   * Handle worker exit
   */
  private handleWorkerExit(pooledWorker: PooledWorker, code: number): void {
    if (code !== 0 && !this.isShuttingDown) {
      console.warn(`Worker exited with code ${code}`)

      if (pooledWorker.currentJobId) {
        const jobError: JobError = {
          code: 'WORKER_CRASHED',
          message: `Worker exited unexpectedly with code ${code}`,
          retryable: true
        }
        this.emit('job:error', {
          jobId: pooledWorker.currentJobId,
          error: jobError
        })
      }

      this.replaceWorker(pooledWorker)
    }
  }

  /**
   * Replace a failed worker
   */
  private async replaceWorker(oldWorker: PooledWorker): Promise<void> {
    const index = this.workers.indexOf(oldWorker)
    if (index !== -1) {
      this.workers.splice(index, 1)
    }

    await this.addWorker()
    this.emit('worker:replaced')
  }

  /**
   * Submit a job to the worker pool
   */
  async submit<TInput = unknown, TOutput = unknown>(
    jobId: string,
    jobType: JobType,
    input: TInput,
    onProgress?: (progress: number, message?: string) => void
  ): Promise<TOutput> {
    if (this.isShuttingDown) {
      throw new Error('Worker pool is shutting down')
    }

    return new Promise<TOutput>((resolve, reject) => {
      const pendingJob: PendingJob<TInput> = {
        jobId,
        jobType,
        input,
        resolve: resolve as (output: unknown) => void,
        reject,
        onProgress
      }

      // Set up event listeners for this specific job
      const progressHandler = (data: {
        jobId: string
        progress: number
        message?: string
      }) => {
        if (data.jobId === jobId && onProgress) {
          onProgress(data.progress, data.message)
        }
      }

      const completeHandler = (data: { jobId: string; output: unknown }) => {
        if (data.jobId === jobId) {
          this.removeListener('job:progress', progressHandler)
          this.removeListener('job:complete', completeHandler)
          this.removeListener('job:error', errorHandler)
          resolve(data.output as TOutput)
        }
      }

      const errorHandler = (data: { jobId: string; error: JobError }) => {
        if (data.jobId === jobId) {
          this.removeListener('job:progress', progressHandler)
          this.removeListener('job:complete', completeHandler)
          this.removeListener('job:error', errorHandler)
          reject(data.error)
        }
      }

      this.on('job:progress', progressHandler)
      this.on('job:complete', completeHandler)
      this.on('job:error', errorHandler)

      // If we have no workers (inline mode), execute directly
      if (this.workers.length === 0) {
        this.pendingJobs.push(pendingJob)
        this.executeInline(pendingJob)
      } else {
        this.pendingJobs.push(pendingJob)
        this.processNextJob()
      }
    })
  }

  /**
   * Execute a job inline (without worker threads)
   */
  private async executeInline<TInput>(job: PendingJob<TInput>): Promise<void> {
    // This will be overridden by job handlers
    // For now, emit an error saying no handler is registered
    setTimeout(() => {
      this.emit('job:error', {
        jobId: job.jobId,
        error: {
          code: 'NO_HANDLER',
          message: `No handler registered for job type: ${job.jobType}`,
          retryable: false
        }
      })
    }, 0)
  }

  /**
   * Process the next pending job if a worker is available
   */
  private processNextJob(): void {
    if (this.pendingJobs.length === 0) return

    const availableWorker = this.workers.find(w => !w.busy)
    if (!availableWorker) return

    const job = this.pendingJobs.shift()
    if (!job) return

    availableWorker.busy = true
    availableWorker.currentJobId = job.jobId

    const message: WorkerInputMessage = {
      type: 'execute',
      jobId: job.jobId,
      jobType: job.jobType,
      input: job.input
    }

    availableWorker.worker.postMessage(message)
  }

  /**
   * Cancel a pending or running job
   */
  cancel(jobId: string): boolean {
    // Check if job is pending
    const pendingIndex = this.pendingJobs.findIndex(j => j.jobId === jobId)
    if (pendingIndex !== -1) {
      const job = this.pendingJobs.splice(pendingIndex, 1)[0]
      job.reject({
        code: 'JOB_CANCELLED',
        message: 'Job was cancelled',
        retryable: false
      })
      return true
    }

    // Check if job is running in a worker
    const runningWorker = this.workers.find(w => w.currentJobId === jobId)
    if (runningWorker) {
      // Terminate and replace the worker
      runningWorker.worker.terminate()
      return true
    }

    return false
  }

  /**
   * Get pool statistics
   */
  getStats(): {
    totalWorkers: number
    busyWorkers: number
    availableWorkers: number
    pendingJobs: number
  } {
    const busyWorkers = this.workers.filter(w => w.busy).length
    return {
      totalWorkers: this.workers.length,
      busyWorkers,
      availableWorkers: this.workers.length - busyWorkers,
      pendingJobs: this.pendingJobs.length
    }
  }

  /**
   * Check if the pool has capacity for more jobs
   */
  hasCapacity(): boolean {
    return this.workers.some(w => !w.busy)
  }

  /**
   * Shutdown the worker pool
   */
  async shutdown(): Promise<void> {
    this.isShuttingDown = true

    // Reject all pending jobs
    for (const job of this.pendingJobs) {
      job.reject({
        code: 'POOL_SHUTDOWN',
        message: 'Worker pool is shutting down',
        retryable: true
      })
    }
    this.pendingJobs = []

    // Terminate all workers
    const terminatePromises = this.workers.map(async pooledWorker => {
      try {
        await pooledWorker.worker.terminate()
      } catch {
        // Ignore termination errors
      }
    })

    await Promise.all(terminatePromises)
    this.workers = []

    this.emit('shutdown')
  }
}
