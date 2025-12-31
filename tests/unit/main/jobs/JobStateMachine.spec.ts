/**
 * JobStateMachine Unit Tests
 */

import { describe, it, expect } from 'vitest'
import {
  JobStateMachine,
  JobStateContext
} from '../../../../src/main/jobs/JobStateMachine'
import type { JobStatus, JobError } from '../../../../src/shared/types'

describe('JobStateMachine', () => {
  describe('transition', () => {
    it('should allow valid transitions from pending to running', () => {
      const context: JobStateContext = {
        status: 'pending',
        retryCount: 0,
        maxRetries: 3
      }

      const result = JobStateMachine.transition(context, 'running')

      expect(result.success).toBe(true)
      expect(result.previousState).toBe('pending')
      expect(result.newState).toBe('running')
    })

    it('should allow valid transitions from pending to cancelled', () => {
      const context: JobStateContext = {
        status: 'pending',
        retryCount: 0,
        maxRetries: 3
      }

      const result = JobStateMachine.transition(context, 'cancelled')

      expect(result.success).toBe(true)
      expect(result.newState).toBe('cancelled')
    })

    it('should allow valid transitions from running to completed', () => {
      const context: JobStateContext = {
        status: 'running',
        retryCount: 0,
        maxRetries: 3
      }

      const result = JobStateMachine.transition(context, 'completed')

      expect(result.success).toBe(true)
      expect(result.newState).toBe('completed')
    })

    it('should allow valid transitions from running to failed', () => {
      const context: JobStateContext = {
        status: 'running',
        retryCount: 0,
        maxRetries: 3
      }

      const result = JobStateMachine.transition(context, 'failed')

      expect(result.success).toBe(true)
      expect(result.newState).toBe('failed')
    })

    it('should allow valid transitions from failed to pending (retry)', () => {
      const context: JobStateContext = {
        status: 'failed',
        retryCount: 0,
        maxRetries: 3,
        error: { code: 'TEST', message: 'Test error', retryable: true }
      }

      const result = JobStateMachine.transition(context, 'pending')

      expect(result.success).toBe(true)
      expect(result.newState).toBe('pending')
    })

    it('should reject invalid transitions from pending to completed', () => {
      const context: JobStateContext = {
        status: 'pending',
        retryCount: 0,
        maxRetries: 3
      }

      const result = JobStateMachine.transition(context, 'completed')

      expect(result.success).toBe(false)
      expect(result.newState).toBe('pending') // Stays at current state
      expect(result.error).toContain('Invalid transition')
    })

    it('should reject invalid transitions from completed', () => {
      const context: JobStateContext = {
        status: 'completed',
        retryCount: 0,
        maxRetries: 3
      }

      const result = JobStateMachine.transition(context, 'running')

      expect(result.success).toBe(false)
      expect(result.error).toContain('Invalid transition')
    })

    it('should reject invalid transitions from cancelled', () => {
      const context: JobStateContext = {
        status: 'cancelled',
        retryCount: 0,
        maxRetries: 3
      }

      const result = JobStateMachine.transition(context, 'pending')

      expect(result.success).toBe(false)
    })
  })

  describe('canStart', () => {
    it('should return true for pending jobs', () => {
      const context: JobStateContext = {
        status: 'pending',
        retryCount: 0,
        maxRetries: 3
      }

      expect(JobStateMachine.canStart(context)).toBe(true)
    })

    it('should return false for running jobs', () => {
      const context: JobStateContext = {
        status: 'running',
        retryCount: 0,
        maxRetries: 3
      }

      expect(JobStateMachine.canStart(context)).toBe(false)
    })

    it('should return false for completed jobs', () => {
      const context: JobStateContext = {
        status: 'completed',
        retryCount: 0,
        maxRetries: 3
      }

      expect(JobStateMachine.canStart(context)).toBe(false)
    })
  })

  describe('canCancel', () => {
    it('should return true for pending jobs', () => {
      const context: JobStateContext = {
        status: 'pending',
        retryCount: 0,
        maxRetries: 3
      }

      expect(JobStateMachine.canCancel(context)).toBe(true)
    })

    it('should return true for running jobs', () => {
      const context: JobStateContext = {
        status: 'running',
        retryCount: 0,
        maxRetries: 3
      }

      expect(JobStateMachine.canCancel(context)).toBe(true)
    })

    it('should return false for completed jobs', () => {
      const context: JobStateContext = {
        status: 'completed',
        retryCount: 0,
        maxRetries: 3
      }

      expect(JobStateMachine.canCancel(context)).toBe(false)
    })
  })

  describe('canRetry', () => {
    it('should return true for failed jobs with retries remaining', () => {
      const context: JobStateContext = {
        status: 'failed',
        retryCount: 1,
        maxRetries: 3,
        error: { code: 'TEST', message: 'Test', retryable: true }
      }

      expect(JobStateMachine.canRetry(context)).toBe(true)
    })

    it('should return false when retries are exhausted', () => {
      const context: JobStateContext = {
        status: 'failed',
        retryCount: 3,
        maxRetries: 3,
        error: { code: 'TEST', message: 'Test', retryable: true }
      }

      expect(JobStateMachine.canRetry(context)).toBe(false)
    })

    it('should return false for non-retryable errors', () => {
      const context: JobStateContext = {
        status: 'failed',
        retryCount: 0,
        maxRetries: 3,
        error: { code: 'FATAL', message: 'Fatal error', retryable: false }
      }

      expect(JobStateMachine.canRetry(context)).toBe(false)
    })

    it('should return false for non-failed jobs', () => {
      const context: JobStateContext = {
        status: 'running',
        retryCount: 0,
        maxRetries: 3
      }

      expect(JobStateMachine.canRetry(context)).toBe(false)
    })
  })

  describe('isTerminal', () => {
    it('should return true for completed status', () => {
      expect(JobStateMachine.isTerminal('completed')).toBe(true)
    })

    it('should return true for cancelled status', () => {
      expect(JobStateMachine.isTerminal('cancelled')).toBe(true)
    })

    it('should return false for pending status', () => {
      expect(JobStateMachine.isTerminal('pending')).toBe(false)
    })

    it('should return false for running status', () => {
      expect(JobStateMachine.isTerminal('running')).toBe(false)
    })

    it('should return false for failed status (can retry)', () => {
      expect(JobStateMachine.isTerminal('failed')).toBe(false)
    })
  })

  describe('isActive', () => {
    it('should return true for pending status', () => {
      expect(JobStateMachine.isActive('pending')).toBe(true)
    })

    it('should return true for running status', () => {
      expect(JobStateMachine.isActive('running')).toBe(true)
    })

    it('should return false for completed status', () => {
      expect(JobStateMachine.isActive('completed')).toBe(false)
    })

    it('should return false for failed status', () => {
      expect(JobStateMachine.isActive('failed')).toBe(false)
    })

    it('should return false for cancelled status', () => {
      expect(JobStateMachine.isActive('cancelled')).toBe(false)
    })
  })

  describe('getValidTransitions', () => {
    it('should return valid transitions for pending', () => {
      const transitions = JobStateMachine.getValidTransitions('pending')
      expect(transitions).toContain('running')
      expect(transitions).toContain('cancelled')
      expect(transitions).not.toContain('completed')
    })

    it('should return valid transitions for running', () => {
      const transitions = JobStateMachine.getValidTransitions('running')
      expect(transitions).toContain('completed')
      expect(transitions).toContain('failed')
      expect(transitions).toContain('cancelled')
    })

    it('should return empty array for terminal states', () => {
      expect(JobStateMachine.getValidTransitions('completed')).toEqual([])
      expect(JobStateMachine.getValidTransitions('cancelled')).toEqual([])
    })
  })

  describe('createContext', () => {
    it('should create a context with default values', () => {
      const context = JobStateMachine.createContext()

      expect(context.status).toBe('pending')
      expect(context.retryCount).toBe(0)
      expect(context.maxRetries).toBe(3)
    })

    it('should create a context with custom maxRetries', () => {
      const context = JobStateMachine.createContext(5)

      expect(context.maxRetries).toBe(5)
    })
  })

  describe('markFailed', () => {
    it('should update context with failure info', () => {
      const context: JobStateContext = {
        status: 'running',
        retryCount: 0,
        maxRetries: 3
      }

      const error: JobError = {
        code: 'TEST_ERROR',
        message: 'Test error message',
        retryable: true
      }

      const newContext = JobStateMachine.markFailed(context, error)

      expect(newContext.status).toBe('failed')
      expect(newContext.error).toEqual(error)
      expect(newContext.retryCount).toBe(0) // Unchanged
    })
  })

  describe('prepareRetry', () => {
    it('should increment retry count and reset to pending', () => {
      const context: JobStateContext = {
        status: 'failed',
        retryCount: 1,
        maxRetries: 3,
        error: { code: 'TEST', message: 'Test', retryable: true }
      }

      const newContext = JobStateMachine.prepareRetry(context)

      expect(newContext.status).toBe('pending')
      expect(newContext.retryCount).toBe(2)
      expect(newContext.error).toBeUndefined()
    })

    it('should throw when retry is not allowed', () => {
      const context: JobStateContext = {
        status: 'failed',
        retryCount: 3,
        maxRetries: 3,
        error: { code: 'TEST', message: 'Test', retryable: true }
      }

      expect(() => JobStateMachine.prepareRetry(context)).toThrow()
    })
  })
})
