/**
 * Narrative IPC Handlers
 *
 * Handles narrative passage and binding operations from the renderer process.
 */

import { IPC_CHANNELS } from '@shared/types/ipc'
import type {
  PassageListFilter,
  StoryData,
  TweeExportOptions,
  BindingType,
  TriggerPoint
} from '@shared/types/narrative'
import { registerHandler } from '../utils/HandlerUtils'
import { requireNarrativeService } from '../../services/utils/ServiceContext'

export function registerNarrativeHandlers(): void {
  // ==========================================================================
  // Passage CRUD
  // ==========================================================================

  registerHandler(
    IPC_CHANNELS.NARRATIVE_PASSAGE_LIST,
    async (filter?: PassageListFilter, page?: number, pageSize?: number) => {
      const service = requireNarrativeService()
      return service.listPassages(filter, page, pageSize)
    },
    'NARRATIVE_PASSAGE_LIST_ERROR'
  )

  registerHandler(
    IPC_CHANNELS.NARRATIVE_PASSAGE_GET,
    async (passageId: string, withDetails?: boolean) => {
      const service = requireNarrativeService()
      if (withDetails) {
        return service.getPassageWithDetails(passageId) ?? null
      }
      return service.getPassage(passageId) ?? null
    },
    'NARRATIVE_PASSAGE_GET_ERROR'
  )

  registerHandler(
    IPC_CHANNELS.NARRATIVE_PASSAGE_CREATE,
    async (
      name: string,
      content?: string,
      tags?: string[],
      isStart?: boolean
    ) => {
      const service = requireNarrativeService()
      return service.createPassage(name, content, tags, isStart)
    },
    'NARRATIVE_PASSAGE_CREATE_ERROR'
  )

  registerHandler(
    IPC_CHANNELS.NARRATIVE_PASSAGE_UPDATE,
    async (
      passageId: string,
      updates: {
        name?: string
        content?: string
        tags?: string[]
        position?: { x: number; y: number }
        isStart?: boolean
      }
    ) => {
      const service = requireNarrativeService()
      return service.updatePassage(passageId, updates) ?? null
    },
    'NARRATIVE_PASSAGE_UPDATE_ERROR'
  )

  registerHandler(
    IPC_CHANNELS.NARRATIVE_PASSAGE_DELETE,
    async (passageId: string) => {
      const service = requireNarrativeService()
      return service.deletePassage(passageId)
    },
    'NARRATIVE_PASSAGE_DELETE_ERROR'
  )

  registerHandler(
    IPC_CHANNELS.NARRATIVE_SET_START,
    async (passageId: string) => {
      const service = requireNarrativeService()
      await service.setStartPassage(passageId)
      return true
    },
    'NARRATIVE_SET_START_ERROR'
  )

  registerHandler(
    IPC_CHANNELS.NARRATIVE_GET_TAGS,
    async () => {
      const service = requireNarrativeService()
      return service.getAllTags()
    },
    'NARRATIVE_GET_TAGS_ERROR'
  )

  // ==========================================================================
  // Story Graph & Validation
  // ==========================================================================

  registerHandler(
    IPC_CHANNELS.NARRATIVE_GET_GRAPH,
    async () => {
      const service = requireNarrativeService()
      return service.buildStoryGraph()
    },
    'NARRATIVE_GET_GRAPH_ERROR'
  )

  registerHandler(
    IPC_CHANNELS.NARRATIVE_VALIDATE,
    async () => {
      const service = requireNarrativeService()
      return service.validateStory()
    },
    'NARRATIVE_VALIDATE_ERROR'
  )

  // ==========================================================================
  // Import/Export
  // ==========================================================================

  registerHandler(
    IPC_CHANNELS.NARRATIVE_IMPORT_TWEE,
    async (content: string) => {
      const service = requireNarrativeService()
      return service.importTwee(content)
    },
    'NARRATIVE_IMPORT_ERROR'
  )

  registerHandler(
    IPC_CHANNELS.NARRATIVE_EXPORT_TWEE,
    async (storyData?: Partial<StoryData>, options?: TweeExportOptions) => {
      const service = requireNarrativeService()
      return service.exportTwee(storyData, options)
    },
    'NARRATIVE_EXPORT_TWEE_ERROR'
  )

  registerHandler(
    IPC_CHANNELS.NARRATIVE_EXPORT_JSON,
    async (storyData?: Partial<StoryData>) => {
      const service = requireNarrativeService()
      return service.exportJson(storyData)
    },
    'NARRATIVE_EXPORT_JSON_ERROR'
  )

  // ==========================================================================
  // Bindings
  // ==========================================================================

  registerHandler(
    IPC_CHANNELS.NARRATIVE_BINDING_LIST,
    async (passageId: string) => {
      const service = requireNarrativeService()
      return service.getBindings(passageId)
    },
    'NARRATIVE_BINDING_LIST_ERROR'
  )

  registerHandler(
    IPC_CHANNELS.NARRATIVE_BINDING_CREATE,
    async (
      passageId: string,
      bindingType: BindingType,
      targetId: string,
      triggerPoint?: TriggerPoint,
      customTrigger?: string,
      transitionType?: string
    ) => {
      const service = requireNarrativeService()
      return service.createBinding(
        passageId,
        bindingType,
        targetId,
        triggerPoint,
        customTrigger,
        transitionType
      )
    },
    'NARRATIVE_BINDING_CREATE_ERROR'
  )

  registerHandler(
    IPC_CHANNELS.NARRATIVE_BINDING_UPDATE,
    async (
      bindingId: string,
      updates: {
        targetId?: string
        triggerPoint?: TriggerPoint
        customTrigger?: string
        transitionType?: string
      }
    ) => {
      const service = requireNarrativeService()
      return service.updateBinding(bindingId, updates) ?? null
    },
    'NARRATIVE_BINDING_UPDATE_ERROR'
  )

  registerHandler(
    IPC_CHANNELS.NARRATIVE_BINDING_DELETE,
    async (bindingId: string) => {
      const service = requireNarrativeService()
      return service.deleteBinding(bindingId)
    },
    'NARRATIVE_BINDING_DELETE_ERROR'
  )
}
