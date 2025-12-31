/**
 * Job Queue
 *
 * Priority queue for managing pending jobs.
 * Higher priority jobs are processed first.
 */

import { EventEmitter } from 'events'
import type {
  Job,
  JobDefinition,
  JobStatus,
  JobType,
  JobQueueConfig,
  DEFAULT_QUEUE_CONFIG
} from '../../shared/types'
import { v4 as uuidv4 } from 'uuid'

export interface QueuedJob<TInput = unknown> {
  id: string
  projectId: string
  type: JobType
  input: TInput
  priority: number
  maxRetries: number
  createdAt: Date
}

/**
 * Priority queue for job management
 */
export class JobQueue extends EventEmitter {
  private queue: QueuedJob[] = []
  private config: JobQueueConfig

  constructor(config?: Partial<JobQueueConfig>) {
    super()
    this.config = {
      maxConcurrent: config?.maxConcurrent ?? 2,
      defaultPriority: config?.defaultPriority ?? 0,
      defaultMaxRetries: config?.defaultMaxRetries ?? 3,
      retryDelayMs: config?.retryDelayMs ?? 5000,
      progressIntervalMs: config?.progressIntervalMs ?? 100
    }
  }

  /**
   * Add a job to the queue
   */
  enqueue<TInput = unknown>(
    projectId: string,
    definition: JobDefinition<TInput>
  ): QueuedJob<TInput> {
    const job: QueuedJob<TInput> = {
      id: uuidv4(),
      projectId,
      type: definition.type,
      input: definition.input,
      priority: definition.priority ?? this.config.defaultPriority,
      maxRetries: definition.maxRetries ?? this.config.defaultMaxRetries,
      createdAt: new Date()
    }

    // Insert in priority order (higher priority first)
    let inserted = false
    for (let i = 0; i < this.queue.length; i++) {
      if (job.priority > this.queue[i].priority) {
        this.queue.splice(i, 0, job as QueuedJob)
        inserted = true
        break
      }
    }

    if (!inserted) {
      this.queue.push(job as QueuedJob)
    }

    this.emit('job:enqueued', job)
    return job
  }

  /**
   * Get the next job to process (highest priority)
   */
  dequeue(): QueuedJob | undefined {
    const job = this.queue.shift()
    if (job) {
      this.emit('job:dequeued', job)
    }
    return job
  }

  /**
   * Peek at the next job without removing it
   */
  peek(): QueuedJob | undefined {
    return this.queue[0]
  }

  /**
   * Get a job by ID without removing it
   */
  getById(id: string): QueuedJob | undefined {
    return this.queue.find(job => job.id === id)
  }

  /**
   * Remove a specific job by ID
   */
  remove(id: string): boolean {
    const index = this.queue.findIndex(job => job.id === id)
    if (index !== -1) {
      const [removed] = this.queue.splice(index, 1)
      this.emit('job:removed', removed)
      return true
    }
    return false
  }

  /**
   * Get all jobs for a project
   */
  getByProject(projectId: string): QueuedJob[] {
    return this.queue.filter(job => job.projectId === projectId)
  }

  /**
   * Get all jobs of a specific type
   */
  getByType(type: JobType): QueuedJob[] {
    return this.queue.filter(job => job.type === type)
  }

  /**
   * Clear all jobs from the queue
   */
  clear(): void {
    const removed = [...this.queue]
    this.queue = []
    for (const job of removed) {
      this.emit('job:removed', job)
    }
    this.emit('queue:cleared')
  }

  /**
   * Clear jobs for a specific project
   */
  clearByProject(projectId: string): number {
    const toRemove = this.queue.filter(job => job.projectId === projectId)
    this.queue = this.queue.filter(job => job.projectId !== projectId)
    for (const job of toRemove) {
      this.emit('job:removed', job)
    }
    return toRemove.length
  }

  /**
   * Update job priority
   */
  updatePriority(id: string, priority: number): boolean {
    const job = this.remove(id) ? undefined : this.getById(id)
    const originalJob = this.queue.find(j => j.id === id)

    if (!originalJob) return false

    // Remove and re-insert with new priority
    this.remove(id)

    const updatedJob: QueuedJob = {
      ...originalJob,
      priority
    }

    // Re-insert in priority order
    let inserted = false
    for (let i = 0; i < this.queue.length; i++) {
      if (priority > this.queue[i].priority) {
        this.queue.splice(i, 0, updatedJob)
        inserted = true
        break
      }
    }

    if (!inserted) {
      this.queue.push(updatedJob)
    }

    this.emit('job:priorityChanged', { id, priority })
    return true
  }

  /**
   * Get queue length
   */
  get length(): number {
    return this.queue.length
  }

  /**
   * Check if queue is empty
   */
  get isEmpty(): boolean {
    return this.queue.length === 0
  }

  /**
   * Get all jobs (copy of queue)
   */
  getAll(): QueuedJob[] {
    return [...this.queue]
  }

  /**
   * Get queue configuration
   */
  getConfig(): JobQueueConfig {
    return { ...this.config }
  }

  /**
   * Update queue configuration
   */
  updateConfig(updates: Partial<JobQueueConfig>): void {
    this.config = { ...this.config, ...updates }
    this.emit('config:updated', this.config)
  }

  /**
   * Get queue statistics
   */
  getStats(): {
    total: number
    byType: Record<JobType, number>
    byPriority: Record<number, number>
  } {
    const byType: Record<string, number> = {}
    const byPriority: Record<number, number> = {}

    for (const job of this.queue) {
      byType[job.type] = (byType[job.type] ?? 0) + 1
      byPriority[job.priority] = (byPriority[job.priority] ?? 0) + 1
    }

    return {
      total: this.queue.length,
      byType: byType as Record<JobType, number>,
      byPriority
    }
  }

  /**
   * Check if queue has jobs of a specific type
   */
  hasJobsOfType(type: JobType): boolean {
    return this.queue.some(job => job.type === type)
  }

  /**
   * Get the position of a job in the queue (1-indexed)
   */
  getPosition(id: string): number {
    const index = this.queue.findIndex(job => job.id === id)
    return index === -1 ? -1 : index + 1
  }
}
