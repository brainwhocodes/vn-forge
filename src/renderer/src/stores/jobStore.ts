/**
 * Job Store
 *
 * Pinia store for managing job state in the renderer process.
 */

import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import type {
  JobInfo,
  JobStartRequest,
  JobProgressEvent,
  JobCompletedEvent,
  JobFailedEvent,
  JobType,
  JobStatus
} from '@shared/types/ipc'

interface JobWithMeta extends JobInfo {
  progressMessage?: string
}

export const useJobStore = defineStore('job', () => {
  // State
  const jobs = ref<Map<string, JobWithMeta>>(new Map())
  const isLoading = ref(false)
  const error = ref<string | null>(null)

  // Unsubscribe functions for event listeners
  let unsubProgress: (() => void) | null = null
  let unsubCompleted: (() => void) | null = null
  let unsubFailed: (() => void) | null = null

  // Getters
  const allJobs = computed(() => Array.from(jobs.value.values()))

  const pendingJobs = computed(() =>
    allJobs.value.filter(job => job.status === 'pending')
  )

  const runningJobs = computed(() =>
    allJobs.value.filter(job => job.status === 'running')
  )

  const completedJobs = computed(() =>
    allJobs.value.filter(job => job.status === 'completed')
  )

  const failedJobs = computed(() =>
    allJobs.value.filter(job => job.status === 'failed')
  )

  const activeJobs = computed(() =>
    allJobs.value.filter(job => job.status === 'pending' || job.status === 'running')
  )

  const hasActiveJobs = computed(() => activeJobs.value.length > 0)

  const jobsByType = computed(() => {
    const grouped = new Map<JobType, JobWithMeta[]>()
    for (const job of allJobs.value) {
      const existing = grouped.get(job.type) ?? []
      existing.push(job)
      grouped.set(job.type, existing)
    }
    return grouped
  })

  // Actions
  function getJob(jobId: string): JobWithMeta | undefined {
    return jobs.value.get(jobId)
  }

  async function submitJob<TInput = unknown>(
    projectId: string,
    request: JobStartRequest<TInput>
  ): Promise<JobInfo> {
    isLoading.value = true
    error.value = null

    try {
      const jobInfo = await window.electronAPI.job.start(projectId, request)
      jobs.value.set(jobInfo.id, jobInfo)
      return jobInfo
    } catch (e) {
      error.value = e instanceof Error ? e.message : 'Failed to start job'
      throw e
    } finally {
      isLoading.value = false
    }
  }

  async function cancelJob(jobId: string, reason?: string): Promise<boolean> {
    isLoading.value = true
    error.value = null

    try {
      const cancelled = await window.electronAPI.job.cancel(jobId, reason)
      if (cancelled) {
        const job = jobs.value.get(jobId)
        if (job) {
          jobs.value.set(jobId, { ...job, status: 'cancelled' })
        }
      }
      return cancelled
    } catch (e) {
      error.value = e instanceof Error ? e.message : 'Failed to cancel job'
      throw e
    } finally {
      isLoading.value = false
    }
  }

  async function refreshJob(jobId: string): Promise<JobInfo | null> {
    try {
      const jobInfo = await window.electronAPI.job.getStatus(jobId)
      if (jobInfo) {
        const existing = jobs.value.get(jobId)
        jobs.value.set(jobId, { ...existing, ...jobInfo })
      }
      return jobInfo
    } catch (e) {
      error.value = e instanceof Error ? e.message : 'Failed to get job status'
      return null
    }
  }

  async function loadJobs(projectId: string): Promise<void> {
    isLoading.value = true
    error.value = null

    try {
      const jobList = await window.electronAPI.job.list(projectId)
      jobs.value.clear()
      for (const job of jobList) {
        jobs.value.set(job.id, job)
      }
    } catch (e) {
      error.value = e instanceof Error ? e.message : 'Failed to load jobs'
      throw e
    } finally {
      isLoading.value = false
    }
  }

  function handleProgress(event: JobProgressEvent): void {
    const job = jobs.value.get(event.jobId)
    if (job) {
      jobs.value.set(event.jobId, {
        ...job,
        progress: event.progress,
        progressMessage: event.message,
        status: 'running'
      })
    }
  }

  function handleCompleted<TOutput = unknown>(event: JobCompletedEvent<TOutput>): void {
    const job = jobs.value.get(event.jobId)
    if (job) {
      jobs.value.set(event.jobId, {
        ...job,
        status: 'completed',
        progress: 100,
        output: event.output,
        completedAt: new Date().toISOString()
      })
    }
  }

  function handleFailed(event: JobFailedEvent): void {
    const job = jobs.value.get(event.jobId)
    if (job) {
      jobs.value.set(event.jobId, {
        ...job,
        status: 'failed',
        error: event.error,
        completedAt: new Date().toISOString()
      })
    }
  }

  function setupEventListeners(): void {
    // Clean up existing listeners
    cleanupEventListeners()

    // Subscribe to job events from main process
    unsubProgress = window.electronAPI.job.onProgress(handleProgress)
    unsubCompleted = window.electronAPI.job.onCompleted(handleCompleted)
    unsubFailed = window.electronAPI.job.onFailed(handleFailed)
  }

  function cleanupEventListeners(): void {
    unsubProgress?.()
    unsubCompleted?.()
    unsubFailed?.()
    unsubProgress = null
    unsubCompleted = null
    unsubFailed = null
  }

  function clearJobs(): void {
    jobs.value.clear()
    error.value = null
  }

  function removeJob(jobId: string): boolean {
    return jobs.value.delete(jobId)
  }

  function clearCompletedJobs(): void {
    for (const [id, job] of jobs.value) {
      if (job.status === 'completed') {
        jobs.value.delete(id)
      }
    }
  }

  return {
    // State
    jobs,
    isLoading,
    error,

    // Getters
    allJobs,
    pendingJobs,
    runningJobs,
    completedJobs,
    failedJobs,
    activeJobs,
    hasActiveJobs,
    jobsByType,

    // Actions
    getJob,
    submitJob,
    cancelJob,
    refreshJob,
    loadJobs,
    setupEventListeners,
    cleanupEventListeners,
    clearJobs,
    removeJob,
    clearCompletedJobs
  }
})
