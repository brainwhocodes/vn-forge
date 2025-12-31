/**
 * Job State Machine
 *
 * Manages job state transitions with validation.
 */

import {
  JobStatus,
  JOB_STATE_TRANSITIONS,
  isValidTransition,
  JobError
} from '../../shared/types'

export interface StateTransitionResult {
  success: boolean
  previousState: JobStatus
  newState: JobStatus
  error?: string
}

export interface JobStateContext {
  status: JobStatus
  retryCount: number
  maxRetries: number
  error?: JobError
}

/**
 * Manages job state transitions and enforces valid state changes
 */
export class JobStateMachine {
  /**
   * Attempt to transition a job to a new state
   */
  static transition(
    context: JobStateContext,
    targetState: JobStatus
  ): StateTransitionResult {
    const currentState = context.status

    if (!isValidTransition(currentState, targetState)) {
      return {
        success: false,
        previousState: currentState,
        newState: currentState,
        error: `Invalid transition from '${currentState}' to '${targetState}'`
      }
    }

    return {
      success: true,
      previousState: currentState,
      newState: targetState
    }
  }

  /**
   * Check if a job can be started
   */
  static canStart(context: JobStateContext): boolean {
    return isValidTransition(context.status, 'running')
  }

  /**
   * Check if a job can be cancelled
   */
  static canCancel(context: JobStateContext): boolean {
    return isValidTransition(context.status, 'cancelled')
  }

  /**
   * Check if a job can be retried
   */
  static canRetry(context: JobStateContext): boolean {
    if (context.status !== 'failed') {
      return false
    }

    // Check if we have retries remaining
    if (context.retryCount >= context.maxRetries) {
      return false
    }

    // Check if the error is retryable
    if (context.error && !context.error.retryable) {
      return false
    }

    return isValidTransition(context.status, 'pending')
  }

  /**
   * Check if a job is in a terminal state
   */
  static isTerminal(status: JobStatus): boolean {
    return JOB_STATE_TRANSITIONS[status].length === 0
  }

  /**
   * Check if a job is active (running or pending)
   */
  static isActive(status: JobStatus): boolean {
    return status === 'pending' || status === 'running'
  }

  /**
   * Get all valid next states from current state
   */
  static getValidTransitions(status: JobStatus): JobStatus[] {
    return [...JOB_STATE_TRANSITIONS[status]]
  }

  /**
   * Create a starting job context
   */
  static createContext(maxRetries: number = 3): JobStateContext {
    return {
      status: 'pending',
      retryCount: 0,
      maxRetries
    }
  }

  /**
   * Update context after a failed job
   */
  static markFailed(
    context: JobStateContext,
    error: JobError
  ): JobStateContext {
    return {
      ...context,
      status: 'failed',
      error
    }
  }

  /**
   * Update context for retry
   */
  static prepareRetry(context: JobStateContext): JobStateContext {
    if (!this.canRetry(context)) {
      throw new Error('Cannot retry job: retries exhausted or non-retryable error')
    }

    return {
      ...context,
      status: 'pending',
      retryCount: context.retryCount + 1,
      error: undefined
    }
  }
}
