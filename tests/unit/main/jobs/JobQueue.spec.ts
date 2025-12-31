/**
 * JobQueue Unit Tests
 */

import { describe, it, expect, beforeEach, vi } from 'vitest'
import { JobQueue } from '../../../../src/main/jobs/JobQueue'
import type { JobDefinition, JobType } from '../../../../src/shared/types'

// Mock uuid
vi.mock('uuid', () => ({
  v4: vi.fn(() => 'test-uuid-' + Math.random().toString(36).substr(2, 9))
}))

describe('JobQueue', () => {
  let queue: JobQueue

  beforeEach(() => {
    queue = new JobQueue()
  })

  describe('enqueue', () => {
    it('should add a job to the queue', () => {
      const definition: JobDefinition = {
        type: 'character:generate_reference',
        input: { characterId: '123' }
      }

      const job = queue.enqueue('project-1', definition)

      expect(job.id).toBeDefined()
      expect(job.projectId).toBe('project-1')
      expect(job.type).toBe('character:generate_reference')
      expect(job.input).toEqual({ characterId: '123' })
      expect(queue.length).toBe(1)
    })

    it('should use default priority if not specified', () => {
      const definition: JobDefinition = {
        type: 'scene:generate',
        input: {}
      }

      const job = queue.enqueue('project-1', definition)

      expect(job.priority).toBe(0)
    })

    it('should use specified priority', () => {
      const definition: JobDefinition = {
        type: 'scene:generate',
        input: {},
        priority: 10
      }

      const job = queue.enqueue('project-1', definition)

      expect(job.priority).toBe(10)
    })

    it('should maintain priority order', () => {
      queue.enqueue('project-1', { type: 'scene:generate', input: {}, priority: 1 })
      queue.enqueue('project-1', { type: 'scene:generate', input: {}, priority: 5 })
      queue.enqueue('project-1', { type: 'scene:generate', input: {}, priority: 3 })

      const all = queue.getAll()
      expect(all[0].priority).toBe(5)
      expect(all[1].priority).toBe(3)
      expect(all[2].priority).toBe(1)
    })

    it('should emit job:enqueued event', () => {
      const handler = vi.fn()
      queue.on('job:enqueued', handler)

      const definition: JobDefinition = {
        type: 'scene:generate',
        input: {}
      }

      queue.enqueue('project-1', definition)

      expect(handler).toHaveBeenCalledTimes(1)
    })
  })

  describe('dequeue', () => {
    it('should remove and return the highest priority job', () => {
      queue.enqueue('project-1', { type: 'scene:generate', input: {}, priority: 1 })
      const highPriority = queue.enqueue('project-1', { type: 'scene:generate', input: {}, priority: 10 })

      const job = queue.dequeue()

      expect(job?.id).toBe(highPriority.id)
      expect(queue.length).toBe(1)
    })

    it('should return undefined for empty queue', () => {
      const job = queue.dequeue()

      expect(job).toBeUndefined()
    })

    it('should emit job:dequeued event', () => {
      const handler = vi.fn()
      queue.on('job:dequeued', handler)

      queue.enqueue('project-1', { type: 'scene:generate', input: {} })
      queue.dequeue()

      expect(handler).toHaveBeenCalledTimes(1)
    })
  })

  describe('peek', () => {
    it('should return the next job without removing it', () => {
      const job = queue.enqueue('project-1', { type: 'scene:generate', input: {} })

      const peeked = queue.peek()

      expect(peeked?.id).toBe(job.id)
      expect(queue.length).toBe(1)
    })

    it('should return undefined for empty queue', () => {
      const peeked = queue.peek()

      expect(peeked).toBeUndefined()
    })
  })

  describe('getById', () => {
    it('should find a job by ID', () => {
      const job = queue.enqueue('project-1', { type: 'scene:generate', input: { test: true } })

      const found = queue.getById(job.id)

      expect(found).toBeDefined()
      expect(found?.input).toEqual({ test: true })
    })

    it('should return undefined for non-existent ID', () => {
      const found = queue.getById('non-existent')

      expect(found).toBeUndefined()
    })
  })

  describe('remove', () => {
    it('should remove a job by ID', () => {
      const job = queue.enqueue('project-1', { type: 'scene:generate', input: {} })

      const removed = queue.remove(job.id)

      expect(removed).toBe(true)
      expect(queue.length).toBe(0)
    })

    it('should return false for non-existent job', () => {
      const removed = queue.remove('non-existent')

      expect(removed).toBe(false)
    })

    it('should emit job:removed event', () => {
      const handler = vi.fn()
      queue.on('job:removed', handler)

      const job = queue.enqueue('project-1', { type: 'scene:generate', input: {} })
      queue.remove(job.id)

      expect(handler).toHaveBeenCalledTimes(1)
    })
  })

  describe('getByProject', () => {
    it('should return jobs for a specific project', () => {
      queue.enqueue('project-1', { type: 'scene:generate', input: {} })
      queue.enqueue('project-2', { type: 'scene:generate', input: {} })
      queue.enqueue('project-1', { type: 'character:generate_reference', input: {} })

      const project1Jobs = queue.getByProject('project-1')

      expect(project1Jobs).toHaveLength(2)
      expect(project1Jobs.every(j => j.projectId === 'project-1')).toBe(true)
    })
  })

  describe('getByType', () => {
    it('should return jobs of a specific type', () => {
      queue.enqueue('project-1', { type: 'scene:generate', input: {} })
      queue.enqueue('project-1', { type: 'character:generate_reference', input: {} })
      queue.enqueue('project-2', { type: 'scene:generate', input: {} })

      const sceneJobs = queue.getByType('scene:generate')

      expect(sceneJobs).toHaveLength(2)
      expect(sceneJobs.every(j => j.type === 'scene:generate')).toBe(true)
    })
  })

  describe('clear', () => {
    it('should remove all jobs', () => {
      queue.enqueue('project-1', { type: 'scene:generate', input: {} })
      queue.enqueue('project-2', { type: 'scene:generate', input: {} })

      queue.clear()

      expect(queue.length).toBe(0)
      expect(queue.isEmpty).toBe(true)
    })

    it('should emit queue:cleared event', () => {
      const handler = vi.fn()
      queue.on('queue:cleared', handler)

      queue.enqueue('project-1', { type: 'scene:generate', input: {} })
      queue.clear()

      expect(handler).toHaveBeenCalledTimes(1)
    })
  })

  describe('clearByProject', () => {
    it('should remove only jobs for a specific project', () => {
      queue.enqueue('project-1', { type: 'scene:generate', input: {} })
      queue.enqueue('project-2', { type: 'scene:generate', input: {} })
      queue.enqueue('project-1', { type: 'character:generate_reference', input: {} })

      const removed = queue.clearByProject('project-1')

      expect(removed).toBe(2)
      expect(queue.length).toBe(1)
      expect(queue.peek()?.projectId).toBe('project-2')
    })
  })

  describe('getPosition', () => {
    it('should return 1-indexed position', () => {
      const first = queue.enqueue('project-1', { type: 'scene:generate', input: {}, priority: 10 })
      const second = queue.enqueue('project-1', { type: 'scene:generate', input: {}, priority: 5 })
      const third = queue.enqueue('project-1', { type: 'scene:generate', input: {}, priority: 1 })

      expect(queue.getPosition(first.id)).toBe(1)
      expect(queue.getPosition(second.id)).toBe(2)
      expect(queue.getPosition(third.id)).toBe(3)
    })

    it('should return -1 for non-existent job', () => {
      expect(queue.getPosition('non-existent')).toBe(-1)
    })
  })

  describe('isEmpty', () => {
    it('should return true for empty queue', () => {
      expect(queue.isEmpty).toBe(true)
    })

    it('should return false for non-empty queue', () => {
      queue.enqueue('project-1', { type: 'scene:generate', input: {} })

      expect(queue.isEmpty).toBe(false)
    })
  })

  describe('getStats', () => {
    it('should return queue statistics', () => {
      queue.enqueue('project-1', { type: 'scene:generate', input: {}, priority: 1 })
      queue.enqueue('project-1', { type: 'scene:generate', input: {}, priority: 2 })
      queue.enqueue('project-1', { type: 'character:generate_reference', input: {}, priority: 1 })

      const stats = queue.getStats()

      expect(stats.total).toBe(3)
      expect(stats.byType['scene:generate']).toBe(2)
      expect(stats.byType['character:generate_reference']).toBe(1)
      expect(stats.byPriority[1]).toBe(2)
      expect(stats.byPriority[2]).toBe(1)
    })
  })

  describe('hasJobsOfType', () => {
    it('should return true when jobs of type exist', () => {
      queue.enqueue('project-1', { type: 'scene:generate', input: {} })

      expect(queue.hasJobsOfType('scene:generate')).toBe(true)
    })

    it('should return false when no jobs of type exist', () => {
      queue.enqueue('project-1', { type: 'scene:generate', input: {} })

      expect(queue.hasJobsOfType('character:generate_reference')).toBe(false)
    })
  })

  describe('getConfig', () => {
    it('should return queue configuration', () => {
      const config = queue.getConfig()

      expect(config.maxConcurrent).toBeDefined()
      expect(config.defaultPriority).toBeDefined()
      expect(config.defaultMaxRetries).toBeDefined()
    })
  })

  describe('updateConfig', () => {
    it('should update queue configuration', () => {
      queue.updateConfig({ maxConcurrent: 5 })

      const config = queue.getConfig()

      expect(config.maxConcurrent).toBe(5)
    })

    it('should emit config:updated event', () => {
      const handler = vi.fn()
      queue.on('config:updated', handler)

      queue.updateConfig({ maxConcurrent: 5 })

      expect(handler).toHaveBeenCalledTimes(1)
    })
  })
})
