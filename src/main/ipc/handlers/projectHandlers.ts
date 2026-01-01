/**
 * Project IPC Handlers
 */

import { IPC_CHANNELS, type ProjectCreateRequest, type ProjectOpenRequest } from '@shared/types/ipc'
import { ProjectService } from '../../services/ProjectService'
import { registerHandler, registerVoidHandler } from '../utils/HandlerUtils'

export function registerProjectHandlers(): void {
  // Create a new project
  registerHandler(
    IPC_CHANNELS.PROJECT_CREATE,
    async (request: ProjectCreateRequest) => {
      return ProjectService.create(request.name, request.path, request.description)
    },
    'PROJECT_CREATE_ERROR'
  )

  // Open an existing project
  registerHandler(
    IPC_CHANNELS.PROJECT_OPEN,
    async (request: ProjectOpenRequest) => {
      return ProjectService.open(request.path)
    },
    'PROJECT_OPEN_ERROR'
  )

  // Close the current project
  registerVoidHandler(
    IPC_CHANNELS.PROJECT_CLOSE,
    async () => {
      await ProjectService.close()
    },
    'PROJECT_CLOSE_ERROR'
  )

  // Get current project info
  registerHandler(
    IPC_CHANNELS.PROJECT_GET_INFO,
    async () => {
      return ProjectService.getInfo()
    },
    'PROJECT_GET_INFO_ERROR'
  )

  // List recent projects
  registerHandler(
    IPC_CHANNELS.PROJECT_LIST_RECENT,
    async () => {
      return ProjectService.getRecentProjects()
    },
    'PROJECT_LIST_RECENT_ERROR'
  )
}
