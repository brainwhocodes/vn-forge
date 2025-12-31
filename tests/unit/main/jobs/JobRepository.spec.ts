/**
 * JobRepository Unit Tests
 */

import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { JobRepository } from '../../../../src/main/database/repositories/JobRepository'
import { createTestDb, closeTestDb, TestDb, runMigrations } from '../../../utils/testDb'
import type { JobStatus, JobType, JobError } from '../../../../src/shared/types'

describe('JobRepository', () => {
  let testDb: TestDb
  let repository: JobRepository

  const projectId = 'test-project-id'

  beforeEach(async () => {
    testDb = createTestDb()
    await runMigrations(testDb.db)
    repository = new JobRepository(testDb.db)

    // Create a project for foreign key constraint
    await testDb.db
      .insertInto('projects')
      .values({
        id: projectId,
        name: 'Test Project',
        description: null,
        metadata: null
      })
      .execute()
  })

  afterEach(async () => {
    await closeTestDb(testDb)
  })

  describe('createJob', () => {
    it('should create a new job with defaults', async () => {
      const job = await repository.createJob({
        id: 'job-1',
        projectId,
        type: 'scene:generate',
        input: { sceneId: '123' }
      })

      expect(job.id).toBe('job-1')
      expect(job.project_id).toBe(projectId)
      expect(job.type).toBe('scene:generate')
      expect(job.status).toBe('pending')
      expect(job.progress).toBe(0)
    })

    it('should store input params as JSON', async () => {
      const input = { sceneId: '123', options: { quality: 'high' } }
      const job = await repository.createJob({
        id: 'job-1',
        projectId,
        type: 'scene:generate',
        input
      })

      const params = JSON.parse(job.input_params)
      expect(params.sceneId).toBe('123')
      expect(params.options.quality).toBe('high')
    })

    it('should include retry count and max retries in params', async () => {
      const job = await repository.createJob({
        id: 'job-1',
        projectId,
        type: 'scene:generate',
        input: {},
        maxRetries: 5
      })

      const params = JSON.parse(job.input_params)
      expect(params.retryCount).toBe(0)
      expect(params.maxRetries).toBe(5)
    })
  })

  describe('findByProject', () => {
    it('should find all jobs for a project', async () => {
      await repository.createJob({ id: 'job-1', projectId, type: 'scene:generate', input: {} })
      await repository.createJob({ id: 'job-2', projectId, type: 'character:generate_reference', input: {} })

      const jobs = await repository.findByProject(projectId)

      expect(jobs).toHaveLength(2)
    })
  })

  describe('findByStatus', () => {
    it('should find jobs by status', async () => {
      await repository.createJob({ id: 'job-1', projectId, type: 'scene:generate', input: {} })
      await repository.createJob({ id: 'job-2', projectId, type: 'scene:generate', input: {} })
      await repository.updateStatus('job-1', 'running')

      const pendingJobs = await repository.findByStatus('pending')
      const runningJobs = await repository.findByStatus('running')

      expect(pendingJobs).toHaveLength(1)
      expect(runningJobs).toHaveLength(1)
    })
  })

  describe('findPendingJobs', () => {
    it('should find pending jobs ordered by creation time', async () => {
      await repository.createJob({ id: 'job-1', projectId, type: 'scene:generate', input: {} })
      await repository.createJob({ id: 'job-2', projectId, type: 'scene:generate', input: {} })
      await repository.createJob({ id: 'job-3', projectId, type: 'scene:generate', input: {} })

      const jobs = await repository.findPendingJobs()

      expect(jobs).toHaveLength(3)
      expect(jobs[0].id).toBe('job-1')
    })

    it('should respect limit parameter', async () => {
      await repository.createJob({ id: 'job-1', projectId, type: 'scene:generate', input: {} })
      await repository.createJob({ id: 'job-2', projectId, type: 'scene:generate', input: {} })
      await repository.createJob({ id: 'job-3', projectId, type: 'scene:generate', input: {} })

      const jobs = await repository.findPendingJobs(2)

      expect(jobs).toHaveLength(2)
    })
  })

  describe('findActiveByProject', () => {
    it('should find pending and running jobs for a project', async () => {
      await repository.createJob({ id: 'job-1', projectId, type: 'scene:generate', input: {} })
      await repository.createJob({ id: 'job-2', projectId, type: 'scene:generate', input: {} })
      await repository.createJob({ id: 'job-3', projectId, type: 'scene:generate', input: {} })

      await repository.updateStatus('job-1', 'running')
      await repository.markCompleted('job-3', {})

      const activeJobs = await repository.findActiveByProject(projectId)

      expect(activeJobs).toHaveLength(2)
      expect(activeJobs.map(j => j.id)).toContain('job-1')
      expect(activeJobs.map(j => j.id)).toContain('job-2')
    })
  })

  describe('updateStatus', () => {
    it('should update job status', async () => {
      await repository.createJob({ id: 'job-1', projectId, type: 'scene:generate', input: {} })

      const updated = await repository.updateStatus('job-1', 'running')

      expect(updated?.status).toBe('running')
    })

    it('should set started_at when status changes to running', async () => {
      await repository.createJob({ id: 'job-1', projectId, type: 'scene:generate', input: {} })

      const updated = await repository.updateStatus('job-1', 'running')

      expect(updated?.started_at).toBeDefined()
    })

    it('should set completed_at for terminal states', async () => {
      await repository.createJob({ id: 'job-1', projectId, type: 'scene:generate', input: {} })
      await repository.updateStatus('job-1', 'running')

      const updated = await repository.updateStatus('job-1', 'completed')

      expect(updated?.completed_at).toBeDefined()
    })
  })

  describe('updateProgress', () => {
    it('should update job progress', async () => {
      await repository.createJob({ id: 'job-1', projectId, type: 'scene:generate', input: {} })

      const updated = await repository.updateProgress('job-1', 50)

      expect(updated?.progress).toBe(50)
    })

    it('should clamp progress to 0-100', async () => {
      await repository.createJob({ id: 'job-1', projectId, type: 'scene:generate', input: {} })

      const tooHigh = await repository.updateProgress('job-1', 150)
      expect(tooHigh?.progress).toBe(100)

      const tooLow = await repository.updateProgress('job-1', -10)
      expect(tooLow?.progress).toBe(0)
    })
  })

  describe('markCompleted', () => {
    it('should mark job as completed with output', async () => {
      await repository.createJob({ id: 'job-1', projectId, type: 'scene:generate', input: {} })
      await repository.updateStatus('job-1', 'running')

      const output = { assetId: 'asset-123', result: 'success' }
      const updated = await repository.markCompleted('job-1', output)

      expect(updated?.status).toBe('completed')
      expect(updated?.progress).toBe(100)
      expect(JSON.parse(updated!.output_data!)).toEqual(output)
      expect(updated?.completed_at).toBeDefined()
    })
  })

  describe('markFailed', () => {
    it('should mark job as failed with error', async () => {
      await repository.createJob({ id: 'job-1', projectId, type: 'scene:generate', input: {} })
      await repository.updateStatus('job-1', 'running')

      const error: JobError = {
        code: 'TEST_ERROR',
        message: 'Something went wrong',
        retryable: true
      }
      const updated = await repository.markFailed('job-1', error)

      expect(updated?.status).toBe('failed')
      expect(JSON.parse(updated!.error_message!)).toEqual(error)
      expect(updated?.completed_at).toBeDefined()
    })
  })

  describe('markCancelled', () => {
    it('should mark job as cancelled', async () => {
      await repository.createJob({ id: 'job-1', projectId, type: 'scene:generate', input: {} })

      const updated = await repository.markCancelled('job-1', 'User requested')

      expect(updated?.status).toBe('cancelled')
      const error = JSON.parse(updated!.error_message!)
      expect(error.code).toBe('JOB_CANCELLED')
      expect(error.message).toContain('User requested')
    })
  })

  describe('prepareForRetry', () => {
    it('should reset job for retry and increment retry count', async () => {
      await repository.createJob({ id: 'job-1', projectId, type: 'scene:generate', input: {} })
      await repository.updateStatus('job-1', 'running')
      await repository.markFailed('job-1', { code: 'ERROR', message: 'Failed', retryable: true })

      const updated = await repository.prepareForRetry('job-1')

      expect(updated?.status).toBe('pending')
      expect(updated?.progress).toBe(0)
      expect(updated?.error_message).toBeNull()
      expect(updated?.started_at).toBeNull()
      expect(updated?.completed_at).toBeNull()

      const params = JSON.parse(updated!.input_params)
      expect(params.retryCount).toBe(1)
    })
  })

  describe('countByStatus', () => {
    it('should count jobs by status', async () => {
      await repository.createJob({ id: 'job-1', projectId, type: 'scene:generate', input: {} })
      await repository.createJob({ id: 'job-2', projectId, type: 'scene:generate', input: {} })
      await repository.createJob({ id: 'job-3', projectId, type: 'scene:generate', input: {} })
      await repository.updateStatus('job-1', 'running')

      const pendingCount = await repository.countByStatus('pending')
      const runningCount = await repository.countByStatus('running')

      expect(pendingCount).toBe(2)
      expect(runningCount).toBe(1)
    })
  })

  describe('countActive', () => {
    it('should count pending and running jobs', async () => {
      await repository.createJob({ id: 'job-1', projectId, type: 'scene:generate', input: {} })
      await repository.createJob({ id: 'job-2', projectId, type: 'scene:generate', input: {} })
      await repository.createJob({ id: 'job-3', projectId, type: 'scene:generate', input: {} })
      await repository.updateStatus('job-1', 'running')
      await repository.markCompleted('job-3', {})

      const count = await repository.countActive()

      expect(count).toBe(2)
    })
  })

  describe('getStats', () => {
    it('should return job statistics by status', async () => {
      await repository.createJob({ id: 'job-1', projectId, type: 'scene:generate', input: {} })
      await repository.createJob({ id: 'job-2', projectId, type: 'scene:generate', input: {} })
      await repository.createJob({ id: 'job-3', projectId, type: 'scene:generate', input: {} })
      await repository.updateStatus('job-1', 'running')
      await repository.markCompleted('job-2', {})

      const stats = await repository.getStats()

      expect(stats.pending).toBe(1)
      expect(stats.running).toBe(1)
      expect(stats.completed).toBe(1)
      expect(stats.total).toBe(3)
    })
  })

  describe('getJobWithParsedData', () => {
    it('should return job with parsed input and output', async () => {
      const input = { sceneId: '123' }
      const output = { assetId: 'asset-456' }

      await repository.createJob({ id: 'job-1', projectId, type: 'scene:generate', input })
      await repository.updateStatus('job-1', 'running')
      await repository.markCompleted('job-1', output)

      const result = await repository.getJobWithParsedData('job-1')

      expect(result).toBeDefined()
      expect(result!.input.sceneId).toBe('123')
      expect(result!.output?.assetId).toBe('asset-456')
    })

    it('should return undefined for non-existent job', async () => {
      const result = await repository.getJobWithParsedData('non-existent')

      expect(result).toBeUndefined()
    })
  })

  describe('findRecent', () => {
    it('should return recent jobs with limit applied', async () => {
      await repository.createJob({ id: 'job-1', projectId, type: 'scene:generate', input: {} })
      await repository.createJob({ id: 'job-2', projectId, type: 'scene:generate', input: {} })
      await repository.createJob({ id: 'job-3', projectId, type: 'scene:generate', input: {} })

      const jobs = await repository.findRecent(2)

      // Should return only 2 jobs
      expect(jobs).toHaveLength(2)
      // All returned jobs should be valid jobs
      expect(jobs.every(j => ['job-1', 'job-2', 'job-3'].includes(j.id))).toBe(true)
    })
  })

  describe('deleteByProject', () => {
    it('should delete all jobs for a project', async () => {
      await repository.createJob({ id: 'job-1', projectId, type: 'scene:generate', input: {} })
      await repository.createJob({ id: 'job-2', projectId, type: 'scene:generate', input: {} })

      const deleted = await repository.deleteByProject(projectId)

      expect(deleted).toBe(2)
      expect(await repository.count()).toBe(0)
    })
  })
})
