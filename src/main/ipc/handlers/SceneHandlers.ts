/**
 * Scene IPC Handlers
 *
 * Handles scene-related IPC requests from the renderer process.
 */

import { IPC_CHANNELS } from '@shared/types/ipc'
import type {
  SceneListFilter,
  UpdateSceneInput
} from '@shared/types'
import type { ScenePromptParams } from '@shared/types/ai'
import { registerHandler } from '../utils/HandlerUtils'
import { requireSceneServices } from '../../services/utils/ServiceContext'

export function registerSceneHandlers(): void {
  // ==========================================================================
  // Scene CRUD
  // ==========================================================================

  registerHandler(
    IPC_CHANNELS.SCENE_LIST,
    async (filter?: SceneListFilter, page?: number, pageSize?: number) => {
      const { sceneService } = requireSceneServices()
      return sceneService.listScenes(filter, page, pageSize)
    },
    'SCENE_LIST_ERROR'
  )

  registerHandler(
    IPC_CHANNELS.SCENE_GET,
    async (sceneId: string, includeVersions?: boolean) => {
      const { sceneService } = requireSceneServices()
      return sceneService.getSceneWithDetails(sceneId, includeVersions) ?? null
    },
    'SCENE_GET_ERROR'
  )

  registerHandler(
    IPC_CHANNELS.SCENE_CREATE,
    async (name: string, description?: string) => {
      const { sceneService } = requireSceneServices()
      return sceneService.createScene(name, description)
    },
    'SCENE_CREATE_ERROR'
  )

  registerHandler(
    IPC_CHANNELS.SCENE_UPDATE,
    async (sceneId: string, update: UpdateSceneInput) => {
      const { sceneService } = requireSceneServices()
      return sceneService.updateScene(sceneId, update) ?? null
    },
    'SCENE_UPDATE_ERROR'
  )

  registerHandler(
    IPC_CHANNELS.SCENE_DELETE,
    async (sceneId: string) => {
      const { sceneService } = requireSceneServices()
      return sceneService.deleteScene(sceneId)
    },
    'SCENE_DELETE_ERROR'
  )

  // ==========================================================================
  // Scene Generation
  // ==========================================================================

  registerHandler(
    IPC_CHANNELS.SCENE_GENERATE,
    async (
      sceneId: string,
      promptParams: ScenePromptParams,
      generationSettings?: Record<string, unknown>
    ) => {
      const { sceneGenerationService } = requireSceneServices()
      const result = await sceneGenerationService.generate({
        sceneId,
        promptParams,
        generationSettings
      })
      return {
        versionId: result.versionId ?? '',
        success: result.success,
        error: result.error
      }
    },
    'SCENE_GENERATE_ERROR'
  )

  // ==========================================================================
  // Version Management
  // ==========================================================================

  registerHandler(
    IPC_CHANNELS.SCENE_GET_VERSIONS,
    async (sceneId: string) => {
      const { sceneService } = requireSceneServices()
      const scene = await sceneService.getSceneWithDetails(sceneId, true)
      return scene?.versions ?? []
    },
    'SCENE_VERSION_LIST_ERROR'
  )

  registerHandler(
    IPC_CHANNELS.SCENE_DELETE_VERSION,
    async (versionId: string) => {
      const { sceneService } = requireSceneServices()
      return sceneService.deleteVersion(versionId)
    },
    'SCENE_VERSION_DELETE_ERROR'
  )
}
