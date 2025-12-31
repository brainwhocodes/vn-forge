/**
 * Project IPC Handlers
 */

import { ipcMain } from 'electron'
import {
  IPC_CHANNELS,
  type IpcResponse,
  type ProjectInfo,
  type ProjectCreateRequest,
  type ProjectOpenRequest,
  type RecentProject
} from '@shared/types/ipc'
import { ProjectService } from '../../services/ProjectService'

export function registerProjectHandlers(): void {
  // Create a new project
  ipcMain.handle(
    IPC_CHANNELS.PROJECT_CREATE,
    async (_, request: ProjectCreateRequest): Promise<IpcResponse<ProjectInfo>> => {
      try {
        const project = await ProjectService.create(
          request.name,
          request.path,
          request.description
        )
        return { success: true, data: project }
      } catch (error) {
        return {
          success: false,
          error: {
            code: (error as { code?: string }).code ?? 'PROJECT_CREATE_ERROR',
            message: error instanceof Error ? error.message : 'Unknown error'
          }
        }
      }
    }
  )

  // Open an existing project
  ipcMain.handle(
    IPC_CHANNELS.PROJECT_OPEN,
    async (_, request: ProjectOpenRequest): Promise<IpcResponse<ProjectInfo>> => {
      try {
        const project = await ProjectService.open(request.path)
        return { success: true, data: project }
      } catch (error) {
        return {
          success: false,
          error: {
            code: (error as { code?: string }).code ?? 'PROJECT_OPEN_ERROR',
            message: error instanceof Error ? error.message : 'Unknown error'
          }
        }
      }
    }
  )

  // Close the current project
  ipcMain.handle(
    IPC_CHANNELS.PROJECT_CLOSE,
    async (): Promise<IpcResponse<void>> => {
      try {
        await ProjectService.close()
        return { success: true }
      } catch (error) {
        return {
          success: false,
          error: {
            code: 'PROJECT_CLOSE_ERROR',
            message: error instanceof Error ? error.message : 'Unknown error'
          }
        }
      }
    }
  )

  // Get current project info
  ipcMain.handle(
    IPC_CHANNELS.PROJECT_GET_INFO,
    async (): Promise<IpcResponse<ProjectInfo | null>> => {
      try {
        const project = await ProjectService.getInfo()
        return { success: true, data: project }
      } catch (error) {
        return {
          success: false,
          error: {
            code: 'PROJECT_GET_INFO_ERROR',
            message: error instanceof Error ? error.message : 'Unknown error'
          }
        }
      }
    }
  )

  // List recent projects
  ipcMain.handle(
    IPC_CHANNELS.PROJECT_LIST_RECENT,
    async (): Promise<IpcResponse<RecentProject[]>> => {
      try {
        const recent = await ProjectService.getRecentProjects()
        return { success: true, data: recent }
      } catch (error) {
        return {
          success: false,
          error: {
            code: 'PROJECT_LIST_RECENT_ERROR',
            message: error instanceof Error ? error.message : 'Unknown error'
          }
        }
      }
    }
  )
}
