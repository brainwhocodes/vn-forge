/**
 * useJob Composable
 *
 * Provides reactive job tracking for individual jobs.
 */

import { ref, computed, watch, onMounted, onUnmounted, type Ref } from 'vue'
import { useJobStore } from '../stores/jobStore'
import type { JobInfo, JobStartRequest, JobType, JobStatus } from '@shared/types/ipc'

export interface UseJobOptions {
  pollInterval?: number // Auto-refresh interval in ms (0 to disable)
  autoRefresh?: boolean // Whether to auto-refresh on mount
}

export interface UseJobReturn {
  job: Ref<JobInfo | null>
  status: Ref<JobStatus | null>
  progress: Ref<number>
  progressMessage: Ref<string | undefined>
  isLoading: Ref<boolean>
  isPending: Ref<boolean>
  isRunning: Ref<boolean>
  isCompleted: Ref<boolean>
  isFailed: Ref<boolean>
  isCancelled: Ref<boolean>
  isActive: Ref<boolean>
  error: Ref<string | null>
  refresh: () => Promise<void>
  cancel: (reason?: string) => Promise<boolean>
}

/**
 * Track a single job by ID
 */
export function useJob(jobId: Ref<string | null>, options: UseJobOptions = {}): UseJobReturn {
  const store = useJobStore()

  const { pollInterval = 0, autoRefresh = true } = options

  const isLoading = ref(false)
  const error = ref<string | null>(null)
  let pollTimer: ReturnType<typeof setInterval> | null = null

  // Get job from store reactively
  const job = computed(() => {
    if (!jobId.value) return null
    return store.getJob(jobId.value) ?? null
  })

  const status = computed(() => job.value?.status ?? null)
  const progress = computed(() => job.value?.progress ?? 0)
  const progressMessage = computed(() => (job.value as { progressMessage?: string })?.progressMessage)

  const isPending = computed(() => status.value === 'pending')
  const isRunning = computed(() => status.value === 'running')
  const isCompleted = computed(() => status.value === 'completed')
  const isFailed = computed(() => status.value === 'failed')
  const isCancelled = computed(() => status.value === 'cancelled')
  const isActive = computed(() => isPending.value || isRunning.value)

  async function refresh(): Promise<void> {
    if (!jobId.value) return

    isLoading.value = true
    error.value = null

    try {
      await store.refreshJob(jobId.value)
    } catch (e) {
      error.value = e instanceof Error ? e.message : 'Failed to refresh job'
    } finally {
      isLoading.value = false
    }
  }

  async function cancel(reason?: string): Promise<boolean> {
    if (!jobId.value) return false

    isLoading.value = true
    error.value = null

    try {
      return await store.cancelJob(jobId.value, reason)
    } catch (e) {
      error.value = e instanceof Error ? e.message : 'Failed to cancel job'
      return false
    } finally {
      isLoading.value = false
    }
  }

  function startPolling(): void {
    if (pollInterval <= 0) return
    stopPolling()
    pollTimer = setInterval(refresh, pollInterval)
  }

  function stopPolling(): void {
    if (pollTimer) {
      clearInterval(pollTimer)
      pollTimer = null
    }
  }

  // Watch for job completion to stop polling
  watch(isActive, (active) => {
    if (!active) {
      stopPolling()
    }
  })

  // Watch for job ID changes
  watch(jobId, async (newId) => {
    if (newId && autoRefresh) {
      await refresh()
      if (pollInterval > 0 && isActive.value) {
        startPolling()
      }
    } else {
      stopPolling()
    }
  })

  onMounted(() => {
    if (jobId.value && autoRefresh) {
      refresh()
      if (pollInterval > 0 && isActive.value) {
        startPolling()
      }
    }
  })

  onUnmounted(() => {
    stopPolling()
  })

  return {
    job,
    status,
    progress,
    progressMessage,
    isLoading,
    isPending,
    isRunning,
    isCompleted,
    isFailed,
    isCancelled,
    isActive,
    error,
    refresh,
    cancel
  }
}

/**
 * Submit and track a new job
 */
export function useJobSubmit() {
  const store = useJobStore()

  const isSubmitting = ref(false)
  const error = ref<string | null>(null)
  const lastJobId = ref<string | null>(null)

  async function submit<TInput = unknown>(
    projectId: string,
    request: JobStartRequest<TInput>
  ): Promise<JobInfo> {
    isSubmitting.value = true
    error.value = null

    try {
      const jobInfo = await store.submitJob(projectId, request)
      lastJobId.value = jobInfo.id
      return jobInfo
    } catch (e) {
      error.value = e instanceof Error ? e.message : 'Failed to submit job'
      throw e
    } finally {
      isSubmitting.value = false
    }
  }

  return {
    isSubmitting,
    error,
    lastJobId,
    submit
  }
}

/**
 * Track multiple jobs by type
 */
export function useJobsByType(type: Ref<JobType | null>) {
  const store = useJobStore()

  const jobs = computed(() => {
    if (!type.value) return []
    return store.jobsByType.get(type.value) ?? []
  })

  const activeJobs = computed(() =>
    jobs.value.filter(job => job.status === 'pending' || job.status === 'running')
  )

  const completedJobs = computed(() =>
    jobs.value.filter(job => job.status === 'completed')
  )

  const failedJobs = computed(() =>
    jobs.value.filter(job => job.status === 'failed')
  )

  const hasActiveJobs = computed(() => activeJobs.value.length > 0)

  return {
    jobs,
    activeJobs,
    completedJobs,
    failedJobs,
    hasActiveJobs
  }
}

/**
 * Track all active jobs
 */
export function useActiveJobs() {
  const store = useJobStore()

  const jobs = computed(() => store.activeJobs)
  const count = computed(() => jobs.value.length)
  const hasJobs = computed(() => count.value > 0)

  // Overall progress (average of all active jobs)
  const overallProgress = computed(() => {
    if (jobs.value.length === 0) return 0
    const total = jobs.value.reduce((sum, job) => sum + job.progress, 0)
    return Math.round(total / jobs.value.length)
  })

  async function cancelAll(reason?: string): Promise<number> {
    let cancelled = 0
    for (const job of jobs.value) {
      try {
        const result = await store.cancelJob(job.id, reason)
        if (result) cancelled++
      } catch {
        // Continue cancelling other jobs
      }
    }
    return cancelled
  }

  return {
    jobs,
    count,
    hasJobs,
    overallProgress,
    cancelAll
  }
}
