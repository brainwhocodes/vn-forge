/**
 * Job IPC Handlers
 *
 * Handles job-related IPC requests from the renderer process.
 */

import { ipcMain, BrowserWindow } from 'electron'
import {
  IPC_CHANNELS,
  type IpcResponse,
  type JobStartRequest
} from '@shared/types/ipc'
import type { JobDefinition, JobType } from '@shared/types/job'
import { getJobService, JobInfo } from '../../jobs/JobService'

// Store reference to main window for event forwarding
let mainWindow: BrowserWindow | null = null

/**
 * Set the main window for event forwarding
 */
export function setMainWindow(window: BrowserWindow | null): void {
  mainWindow = window
}

/**
 * Register job-related IPC handlers
 */
export function registerJobHandlers(): void {
  // Start a new job
  ipcMain.handle(
    IPC_CHANNELS.JOB_START,
    async (event, projectId: string, request: JobStartRequest): Promise<IpcResponse<JobInfo>> => {
      try {
        const jobService = getJobService()
        if (!jobService) {
          return {
            success: false,
            error: {
              code: 'JOB_SERVICE_NOT_INITIALIZED',
              message: 'Job service is not initialized'
            }
          }
        }

        const definition: JobDefinition = {
          type: request.type,
          input: request.input,
          priority: request.priority
        }

        const jobInfo = await jobService.submit(projectId, definition)

        return { success: true, data: jobInfo }
      } catch (error) {
        return {
          success: false,
          error: {
            code: 'JOB_START_ERROR',
            message: error instanceof Error ? error.message : 'Unknown error'
          }
        }
      }
    }
  )

  // Cancel a job
  ipcMain.handle(
    IPC_CHANNELS.JOB_CANCEL,
    async (_, jobId: string, reason?: string): Promise<IpcResponse<boolean>> => {
      try {
        const jobService = getJobService()
        if (!jobService) {
          return {
            success: false,
            error: {
              code: 'JOB_SERVICE_NOT_INITIALIZED',
              message: 'Job service is not initialized'
            }
          }
        }

        const cancelled = await jobService.cancel(jobId, reason)
        return { success: true, data: cancelled }
      } catch (error) {
        return {
          success: false,
          error: {
            code: 'JOB_CANCEL_ERROR',
            message: error instanceof Error ? error.message : 'Unknown error'
          }
        }
      }
    }
  )

  // Get job status
  ipcMain.handle(
    IPC_CHANNELS.JOB_GET_STATUS,
    async (_, jobId: string): Promise<IpcResponse<JobInfo | null>> => {
      try {
        const jobService = getJobService()
        if (!jobService) {
          return {
            success: false,
            error: {
              code: 'JOB_SERVICE_NOT_INITIALIZED',
              message: 'Job service is not initialized'
            }
          }
        }

        const jobInfo = await jobService.getJob(jobId)
        return { success: true, data: jobInfo }
      } catch (error) {
        return {
          success: false,
          error: {
            code: 'JOB_GET_STATUS_ERROR',
            message: error instanceof Error ? error.message : 'Unknown error'
          }
        }
      }
    }
  )

  // List jobs for a project
  ipcMain.handle(
    IPC_CHANNELS.JOB_LIST,
    async (_, projectId: string): Promise<IpcResponse<JobInfo[]>> => {
      try {
        const jobService = getJobService()
        if (!jobService) {
          return {
            success: false,
            error: {
              code: 'JOB_SERVICE_NOT_INITIALIZED',
              message: 'Job service is not initialized'
            }
          }
        }

        const jobs = await jobService.getJobsByProject(projectId)
        return { success: true, data: jobs }
      } catch (error) {
        return {
          success: false,
          error: {
            code: 'JOB_LIST_ERROR',
            message: error instanceof Error ? error.message : 'Unknown error'
          }
        }
      }
    }
  )
}

/**
 * Setup event forwarding from job service to renderer
 */
export function setupJobEventForwarding(): void {
  const jobService = getJobService()
  if (!jobService) return

  // Forward progress events
  jobService.on('job:progress', (data: { jobId: string; progress: number; message?: string }) => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send(IPC_CHANNELS.JOB_PROGRESS, data)
    }
  })

  // Forward completed events
  jobService.on('job:completed', (data: { jobId: string; output: unknown; duration: number }) => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send(IPC_CHANNELS.JOB_COMPLETED, {
        jobId: data.jobId,
        output: data.output
      })
    }
  })

  // Forward failed events
  jobService.on('job:failed', (data: { jobId: string; error: unknown; willRetry: boolean }) => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      const error = data.error as { message?: string }
      mainWindow.webContents.send(IPC_CHANNELS.JOB_FAILED, {
        jobId: data.jobId,
        error: error?.message ?? 'Unknown error'
      })
    }
  })
}
