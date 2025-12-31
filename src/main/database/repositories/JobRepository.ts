/**
 * Job Repository
 *
 * Database operations for job records with job-specific queries.
 */

import { Kysely, sql } from 'kysely'
import { BaseRepository } from './BaseRepository'
import type { Database, Job, NewJob, JobUpdate } from '@shared/types/database'
import type { JobStatus, JobType, JobError } from '@shared/types/job'

export class JobRepository extends BaseRepository<'jobs', Job> {
  constructor(db: Kysely<Database>) {
    super(db, 'jobs')
  }

  /**
   * Override update to not add updated_at (jobs table doesn't have this column)
   */
  async update(
    id: string,
    data: JobUpdate
  ): Promise<Job | undefined> {
    const result = await this.db
      .updateTable(this.tableName)
      .set(data as never)
      .where('id' as never, '=', id as never)
      .returningAll()
      .executeTakeFirst()

    return result as Job | undefined
  }

  /**
   * Find jobs by project ID
   */
  async findByProject(projectId: string): Promise<Job[]> {
    return this.findWhere('project_id', projectId)
  }

  /**
   * Find jobs by status
   */
  async findByStatus(status: JobStatus): Promise<Job[]> {
    return this.findWhere('status', status)
  }

  /**
   * Find jobs by type
   */
  async findByType(type: JobType): Promise<Job[]> {
    return this.findWhere('type', type)
  }

  /**
   * Find pending jobs ordered by creation time (FIFO)
   */
  async findPendingJobs(limit?: number): Promise<Job[]> {
    let query = this.db
      .selectFrom('jobs')
      .where('status', '=', 'pending')
      .orderBy('created_at', 'asc')
      .selectAll()

    if (limit !== undefined) {
      query = query.limit(limit)
    }

    return query.execute()
  }

  /**
   * Find running jobs
   */
  async findRunningJobs(): Promise<Job[]> {
    return this.findByStatus('running')
  }

  /**
   * Find failed jobs that can be retried
   */
  async findRetryableJobs(): Promise<Job[]> {
    // Jobs that failed and haven't exceeded retry limit
    // We'll check retry logic in the service layer
    return this.db
      .selectFrom('jobs')
      .where('status', '=', 'failed')
      .orderBy('created_at', 'asc')
      .selectAll()
      .execute()
  }

  /**
   * Find jobs for a project by status
   */
  async findByProjectAndStatus(
    projectId: string,
    status: JobStatus
  ): Promise<Job[]> {
    return this.db
      .selectFrom('jobs')
      .where('project_id', '=', projectId)
      .where('status', '=', status)
      .orderBy('created_at', 'asc')
      .selectAll()
      .execute()
  }

  /**
   * Find active jobs for a project (pending or running)
   */
  async findActiveByProject(projectId: string): Promise<Job[]> {
    return this.db
      .selectFrom('jobs')
      .where('project_id', '=', projectId)
      .where(eb =>
        eb.or([eb('status', '=', 'pending'), eb('status', '=', 'running')])
      )
      .orderBy('created_at', 'asc')
      .selectAll()
      .execute()
  }

  /**
   * Create a new job with proper defaults
   */
  async createJob(data: {
    id: string
    projectId: string
    type: JobType
    input: Record<string, unknown>
    priority?: number
    maxRetries?: number
  }): Promise<Job> {
    const jobData: NewJob = {
      id: data.id,
      project_id: data.projectId,
      type: data.type,
      status: 'pending',
      progress: 0,
      input_params: JSON.stringify({
        ...data.input,
        priority: data.priority ?? 0,
        maxRetries: data.maxRetries ?? 3,
        retryCount: 0
      }),
      output_data: null,
      error_message: null,
      started_at: null,
      completed_at: null
    }

    return this.create(jobData)
  }

  /**
   * Update job status
   */
  async updateStatus(id: string, status: JobStatus): Promise<Job | undefined> {
    const updates: JobUpdate = { status }

    if (status === 'running') {
      updates.started_at = new Date().toISOString()
    } else if (status === 'completed' || status === 'failed' || status === 'cancelled') {
      updates.completed_at = new Date().toISOString()
    }

    return this.update(id, updates)
  }

  /**
   * Update job progress
   */
  async updateProgress(id: string, progress: number): Promise<Job | undefined> {
    return this.update(id, { progress: Math.min(100, Math.max(0, progress)) })
  }

  /**
   * Mark job as completed with output
   */
  async markCompleted(
    id: string,
    output: Record<string, unknown>
  ): Promise<Job | undefined> {
    return this.update(id, {
      status: 'completed',
      progress: 100,
      output_data: JSON.stringify(output),
      completed_at: new Date().toISOString()
    })
  }

  /**
   * Mark job as failed with error
   */
  async markFailed(id: string, error: JobError): Promise<Job | undefined> {
    return this.update(id, {
      status: 'failed',
      error_message: JSON.stringify(error),
      completed_at: new Date().toISOString()
    })
  }

  /**
   * Mark job as cancelled
   */
  async markCancelled(id: string, reason?: string): Promise<Job | undefined> {
    const error: JobError = {
      code: 'JOB_CANCELLED',
      message: reason ?? 'Job was cancelled by user',
      retryable: false
    }

    return this.update(id, {
      status: 'cancelled',
      error_message: JSON.stringify(error),
      completed_at: new Date().toISOString()
    })
  }

  /**
   * Prepare job for retry
   */
  async prepareForRetry(id: string): Promise<Job | undefined> {
    const job = await this.findById(id)
    if (!job) return undefined

    const inputParams = JSON.parse(job.input_params) as {
      retryCount: number
      maxRetries: number
    }

    return this.update(id, {
      status: 'pending',
      progress: 0,
      error_message: null,
      started_at: null,
      completed_at: null,
      input_params: JSON.stringify({
        ...inputParams,
        retryCount: inputParams.retryCount + 1
      })
    })
  }

  /**
   * Count jobs by status
   */
  async countByStatus(status: JobStatus): Promise<number> {
    return this.countWhere('status', status)
  }

  /**
   * Count active jobs
   */
  async countActive(): Promise<number> {
    const result = await this.db
      .selectFrom('jobs')
      .where(eb =>
        eb.or([eb('status', '=', 'pending'), eb('status', '=', 'running')])
      )
      .select(sql<number>`count(*)`.as('count'))
      .executeTakeFirst()

    return Number(result?.count ?? 0)
  }

  /**
   * Count running jobs
   */
  async countRunning(): Promise<number> {
    return this.countWhere('status', 'running')
  }

  /**
   * Delete completed jobs older than a certain date
   */
  async deleteOldCompleted(beforeDate: Date): Promise<number> {
    const result = await this.db
      .deleteFrom('jobs')
      .where('status', '=', 'completed')
      .where('completed_at', '<', beforeDate.toISOString())
      .execute()

    return Number(result[0]?.numDeletedRows ?? 0)
  }

  /**
   * Delete all jobs for a project
   */
  async deleteByProject(projectId: string): Promise<number> {
    return this.deleteWhere('project_id', projectId)
  }

  /**
   * Get job with parsed input and output
   */
  async getJobWithParsedData(id: string): Promise<{
    job: Job
    input: Record<string, unknown>
    output: Record<string, unknown> | null
    error: JobError | null
  } | undefined> {
    const job = await this.findById(id)
    if (!job) return undefined

    return {
      job,
      input: JSON.parse(job.input_params),
      output: job.output_data ? JSON.parse(job.output_data) : null,
      error: job.error_message ? JSON.parse(job.error_message) : null
    }
  }

  /**
   * Get recent jobs with limit
   */
  async findRecent(limit: number = 10): Promise<Job[]> {
    return this.db
      .selectFrom('jobs')
      .orderBy('created_at', 'desc')
      .limit(limit)
      .selectAll()
      .execute()
  }

  /**
   * Get jobs statistics
   */
  async getStats(): Promise<{
    pending: number
    running: number
    completed: number
    failed: number
    cancelled: number
    total: number
  }> {
    const results = await this.db
      .selectFrom('jobs')
      .select([
        sql<string>`status`.as('status'),
        sql<number>`count(*)`.as('count')
      ])
      .groupBy('status')
      .execute()

    const stats = {
      pending: 0,
      running: 0,
      completed: 0,
      failed: 0,
      cancelled: 0,
      total: 0
    }

    for (const row of results) {
      const status = row.status as JobStatus
      const count = Number(row.count)
      stats[status] = count
      stats.total += count
    }

    return stats
  }
}
