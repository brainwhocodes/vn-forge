/**
 * Job IPC Handlers
 *
 * Handles job-related IPC requests from the renderer process.
 */

import { BrowserWindow } from 'electron'
import { IPC_CHANNELS, type JobStartRequest } from '@shared/types/ipc'
import type { JobDefinition } from '@shared/types/job'
import { getJobService } from '../../jobs/JobService'
import { registerHandler } from '../utils/HandlerUtils'
import { ServiceError } from '../../errors/AppError'

// Store reference to main window for event forwarding
let mainWindow: BrowserWindow | null = null

export function setMainWindow(window: BrowserWindow | null): void {
  mainWindow = window
}

function requireJobService() {
  const service = getJobService()
  if (!service) {
    throw new ServiceError('JOB_SERVICE_NOT_INITIALIZED', 'Job service is not initialized')
  }
  return service
}

export function registerJobHandlers(): void {
  // Start a new job
  registerHandler(
    IPC_CHANNELS.JOB_START,
    async (projectId: string, request: JobStartRequest) => {
      const definition: JobDefinition = {
        type: request.type,
        input: request.input,
        priority: request.priority
      }
      return requireJobService().submit(projectId, definition)
    },
    'JOB_START_ERROR'
  )

  // Cancel a job
  registerHandler(
    IPC_CHANNELS.JOB_CANCEL,
    async (jobId: string, reason?: string) => {
      return requireJobService().cancel(jobId, reason)
    },
    'JOB_CANCEL_ERROR'
  )

  // Get job status
  registerHandler(
    IPC_CHANNELS.JOB_GET_STATUS,
    async (jobId: string) => {
      return requireJobService().getJob(jobId)
    },
    'JOB_GET_STATUS_ERROR'
  )

  // List jobs for a project
  registerHandler(
    IPC_CHANNELS.JOB_LIST,
    async (projectId: string) => {
      return requireJobService().getJobsByProject(projectId)
    },
    'JOB_LIST_ERROR'
  )
}

/**
 * Setup event forwarding from job service to renderer
 */
export function setupJobEventForwarding(): void {
  const jobService = getJobService()
  if (!jobService) return

  const sendToRenderer = (channel: string, data: unknown) => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send(channel, data)
    }
  }

  jobService.on('job:progress', (data: { jobId: string; progress: number; message?: string }) => {
    sendToRenderer(IPC_CHANNELS.JOB_PROGRESS, data)
  })

  jobService.on('job:completed', (data: { jobId: string; output: unknown; duration: number }) => {
    sendToRenderer(IPC_CHANNELS.JOB_COMPLETED, {
      jobId: data.jobId,
      output: data.output
    })
  })

  jobService.on('job:failed', (data: { jobId: string; error: unknown; willRetry: boolean }) => {
    sendToRenderer(IPC_CHANNELS.JOB_FAILED, {
      jobId: data.jobId,
      error: (data.error as { message?: string })?.message ?? 'Unknown error'
    })
  })
}
