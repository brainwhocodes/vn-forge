import { ipcRenderer } from 'electron'
import {
  IPC_CHANNELS,
  type IpcResponse,
  type ConfigGetRequest,
  type ConfigSetRequest,
  type ProjectInfo,
  type ProjectCreateRequest,
  type ProjectOpenRequest,
  type RecentProject,
  type JobInfo,
  type JobStartRequest,
  type JobProgressEvent,
  type JobCompletedEvent,
  type JobFailedEvent,
  type OpenDirectoryOptions,
  type OpenFileOptions,
  type SaveFileOptions,
  type AppPath
} from '@shared/types/ipc'
import type {
  Character,
  CharacterWithDetails,
  CharacterVersionWithDetails,
  SpriteVariantWithDetails,
  CharacterListFilter,
  CharacterListResult,
  UpdateCharacterInput,
  CharacterPromptParams,
  SpriteVariantPromptParams,
  SpriteVariantType,
  Scene,
  SceneWithDetails,
  SceneVersionWithDetails,
  SceneListFilter,
  SceneListResult,
  UpdateSceneInput,
  SceneObjectWithDetails,
  UpdateSceneObjectInput,
  Passage,
  PassageWithDetails,
  PassageListFilter,
  PassageListResult,
  NarrativeBinding,
  BindingType,
  TriggerPoint,
  StoryData,
  StoryGraph,
  TweeExportOptions,
  TweeExportResult
} from '@shared/types'
import type { ScenePromptParams, SceneObjectPromptParams } from '@shared/types/ai'
import type {
  AIServiceStatus,
  ImageGenerationRequest,
  ImageGenerationResult,
  BuiltPrompt,
  PromptParams
} from '@shared/types/ai'

// Event callback storage
const eventCallbacks = new Map<string, Set<(...args: unknown[]) => void>>()

// Pre-register event listeners for main->renderer communication
const eventChannels = ['job:progress', 'job:completed', 'job:failed'] as const

for (const channel of eventChannels) {
  ipcRenderer.on(channel, (_, ...args) => {
    const callbacks = eventCallbacks.get(channel)
    if (callbacks) {
      callbacks.forEach((callback) => callback(...args))
    }
  })
}

/**
 * Type-safe Electron API exposed to renderer
 * SECURITY: This is the ONLY interface between renderer and main process
 */
export const electronAPI = {
  // ==========================================================================
  // Configuration
  // ==========================================================================
  config: {
    async get<T = unknown>(key: string): Promise<T | null> {
      const request: ConfigGetRequest = { key }
      const response = await ipcRenderer.invoke(IPC_CHANNELS.CONFIG_GET, request)
      return handleResponse<T | null>(response)
    },

    async set(key: string, value: unknown): Promise<void> {
      const request: ConfigSetRequest = { key, value }
      const response = await ipcRenderer.invoke(IPC_CHANNELS.CONFIG_SET, request)
      return handleResponse<void>(response)
    },

    async getAll(): Promise<Record<string, unknown>> {
      const response = await ipcRenderer.invoke(IPC_CHANNELS.CONFIG_GET_ALL)
      return handleResponse<Record<string, unknown>>(response)
    }
  },

  // ==========================================================================
  // Project Management
  // ==========================================================================
  project: {
    async create(request: ProjectCreateRequest): Promise<ProjectInfo> {
      const response = await ipcRenderer.invoke(IPC_CHANNELS.PROJECT_CREATE, request)
      return handleResponse<ProjectInfo>(response)
    },

    async open(path: string): Promise<ProjectInfo> {
      const request: ProjectOpenRequest = { path }
      const response = await ipcRenderer.invoke(IPC_CHANNELS.PROJECT_OPEN, request)
      return handleResponse<ProjectInfo>(response)
    },

    async close(): Promise<void> {
      const response = await ipcRenderer.invoke(IPC_CHANNELS.PROJECT_CLOSE)
      return handleResponse<void>(response)
    },

    async getInfo(): Promise<ProjectInfo | null> {
      const response = await ipcRenderer.invoke(IPC_CHANNELS.PROJECT_GET_INFO)
      return handleResponse<ProjectInfo | null>(response)
    },

    async listRecent(): Promise<RecentProject[]> {
      const response = await ipcRenderer.invoke(IPC_CHANNELS.PROJECT_LIST_RECENT)
      return handleResponse<RecentProject[]>(response)
    }
  },

  // ==========================================================================
  // Job Management
  // ==========================================================================
  job: {
    async start<TInput = unknown>(
      projectId: string,
      request: JobStartRequest<TInput>
    ): Promise<JobInfo> {
      const response = await ipcRenderer.invoke(IPC_CHANNELS.JOB_START, projectId, request)
      return handleResponse<JobInfo>(response)
    },

    async cancel(jobId: string, reason?: string): Promise<boolean> {
      const response = await ipcRenderer.invoke(IPC_CHANNELS.JOB_CANCEL, jobId, reason)
      return handleResponse<boolean>(response)
    },

    async getStatus(jobId: string): Promise<JobInfo | null> {
      const response = await ipcRenderer.invoke(IPC_CHANNELS.JOB_GET_STATUS, jobId)
      return handleResponse<JobInfo | null>(response)
    },

    async list(projectId: string): Promise<JobInfo[]> {
      const response = await ipcRenderer.invoke(IPC_CHANNELS.JOB_LIST, projectId)
      return handleResponse<JobInfo[]>(response)
    },

    onProgress(callback: (event: JobProgressEvent) => void): () => void {
      return subscribeToEvent('job:progress', callback as (...args: unknown[]) => void)
    },

    onCompleted<TOutput = unknown>(
      callback: (event: JobCompletedEvent<TOutput>) => void
    ): () => void {
      return subscribeToEvent('job:completed', callback as (...args: unknown[]) => void)
    },

    onFailed(callback: (event: JobFailedEvent) => void): () => void {
      return subscribeToEvent('job:failed', callback as (...args: unknown[]) => void)
    }
  },

  // ==========================================================================
  // Dialogs
  // ==========================================================================
  dialog: {
    async openDirectory(options?: OpenDirectoryOptions): Promise<string | null> {
      const response = await ipcRenderer.invoke(
        IPC_CHANNELS.DIALOG_OPEN_DIRECTORY,
        options ?? {}
      )
      return handleResponse<string | null>(response)
    },

    async openFile(options?: OpenFileOptions): Promise<string[] | null> {
      const response = await ipcRenderer.invoke(IPC_CHANNELS.DIALOG_OPEN_FILE, options ?? {})
      return handleResponse<string[] | null>(response)
    },

    async saveFile(options?: SaveFileOptions): Promise<string | null> {
      const response = await ipcRenderer.invoke(IPC_CHANNELS.DIALOG_SAVE_FILE, options ?? {})
      return handleResponse<string | null>(response)
    }
  },

  // ==========================================================================
  // App Info
  // ==========================================================================
  app: {
    async getVersion(): Promise<string> {
      const response = await ipcRenderer.invoke(IPC_CHANNELS.APP_GET_VERSION)
      return handleResponse<string>(response)
    },

    async getPath(pathName: AppPath): Promise<string> {
      const response = await ipcRenderer.invoke(IPC_CHANNELS.APP_GET_PATH, pathName)
      return handleResponse<string>(response)
    }
  },

  // ==========================================================================
  // Character Management
  // ==========================================================================
  character: {
    async list(
      filter?: CharacterListFilter,
      page?: number,
      pageSize?: number
    ): Promise<CharacterListResult> {
      const response = await ipcRenderer.invoke(
        IPC_CHANNELS.CHARACTER_LIST,
        filter,
        page,
        pageSize
      )
      return handleResponse<CharacterListResult>(response)
    },

    async get(
      characterId: string,
      includeVersions?: boolean,
      includeVariants?: boolean
    ): Promise<CharacterWithDetails | null> {
      const response = await ipcRenderer.invoke(
        IPC_CHANNELS.CHARACTER_GET,
        characterId,
        includeVersions,
        includeVariants
      )
      return handleResponse<CharacterWithDetails | null>(response)
    },

    async create(name: string, description?: string): Promise<Character> {
      const response = await ipcRenderer.invoke(
        IPC_CHANNELS.CHARACTER_CREATE,
        name,
        description
      )
      return handleResponse<Character>(response)
    },

    async update(
      characterId: string,
      update: UpdateCharacterInput
    ): Promise<Character | null> {
      const response = await ipcRenderer.invoke(
        IPC_CHANNELS.CHARACTER_UPDATE,
        characterId,
        update
      )
      return handleResponse<Character | null>(response)
    },

    async delete(characterId: string): Promise<boolean> {
      const response = await ipcRenderer.invoke(
        IPC_CHANNELS.CHARACTER_DELETE,
        characterId
      )
      return handleResponse<boolean>(response)
    },

    async generateReference(
      characterId: string,
      promptParams: CharacterPromptParams,
      generationSettings?: Record<string, unknown>
    ): Promise<{ versionId: string; success: boolean; error?: string }> {
      const response = await ipcRenderer.invoke(
        IPC_CHANNELS.CHARACTER_GENERATE_REFERENCE,
        characterId,
        promptParams,
        generationSettings
      )
      return handleResponse<{ versionId: string; success: boolean; error?: string }>(response)
    },

    async getVersions(
      characterId: string,
      includeVariants?: boolean
    ): Promise<CharacterVersionWithDetails[]> {
      const response = await ipcRenderer.invoke(
        IPC_CHANNELS.CHARACTER_GET_VERSIONS,
        characterId,
        includeVariants
      )
      return handleResponse<CharacterVersionWithDetails[]>(response)
    },

    async deleteVersion(versionId: string): Promise<boolean> {
      const response = await ipcRenderer.invoke(
        IPC_CHANNELS.CHARACTER_DELETE_VERSION,
        versionId
      )
      return handleResponse<boolean>(response)
    }
  },

  // ==========================================================================
  // Sprite Variant Management
  // ==========================================================================
  variant: {
    async list(
      characterVersionId: string,
      variantType?: SpriteVariantType
    ): Promise<SpriteVariantWithDetails[]> {
      const response = await ipcRenderer.invoke(
        IPC_CHANNELS.VARIANT_LIST,
        characterVersionId,
        variantType
      )
      return handleResponse<SpriteVariantWithDetails[]>(response)
    },

    async get(variantId: string): Promise<SpriteVariantWithDetails | null> {
      const response = await ipcRenderer.invoke(IPC_CHANNELS.VARIANT_GET, variantId)
      return handleResponse<SpriteVariantWithDetails | null>(response)
    },

    async generate(
      characterVersionId: string,
      variantType: SpriteVariantType,
      name: string,
      promptParams: SpriteVariantPromptParams,
      generationSettings?: Record<string, unknown>
    ): Promise<{ variantId: string; success: boolean; error?: string }> {
      const response = await ipcRenderer.invoke(
        IPC_CHANNELS.VARIANT_GENERATE,
        characterVersionId,
        variantType,
        name,
        promptParams,
        generationSettings
      )
      return handleResponse<{ variantId: string; success: boolean; error?: string }>(response)
    },

    async delete(variantId: string): Promise<boolean> {
      const response = await ipcRenderer.invoke(IPC_CHANNELS.VARIANT_DELETE, variantId)
      return handleResponse<boolean>(response)
    }
  },

  // ==========================================================================
  // Scene Management
  // ==========================================================================
  scene: {
    async list(
      filter?: SceneListFilter,
      page?: number,
      pageSize?: number
    ): Promise<SceneListResult> {
      const response = await ipcRenderer.invoke(
        IPC_CHANNELS.SCENE_LIST,
        filter,
        page,
        pageSize
      )
      return handleResponse<SceneListResult>(response)
    },

    async get(
      sceneId: string,
      includeVersions?: boolean
    ): Promise<SceneWithDetails | null> {
      const response = await ipcRenderer.invoke(
        IPC_CHANNELS.SCENE_GET,
        sceneId,
        includeVersions
      )
      return handleResponse<SceneWithDetails | null>(response)
    },

    async create(name: string, description?: string): Promise<Scene> {
      const response = await ipcRenderer.invoke(
        IPC_CHANNELS.SCENE_CREATE,
        name,
        description
      )
      return handleResponse<Scene>(response)
    },

    async update(
      sceneId: string,
      update: UpdateSceneInput
    ): Promise<Scene | null> {
      const response = await ipcRenderer.invoke(
        IPC_CHANNELS.SCENE_UPDATE,
        sceneId,
        update
      )
      return handleResponse<Scene | null>(response)
    },

    async delete(sceneId: string): Promise<boolean> {
      const response = await ipcRenderer.invoke(
        IPC_CHANNELS.SCENE_DELETE,
        sceneId
      )
      return handleResponse<boolean>(response)
    },

    async generate(
      sceneId: string,
      promptParams: ScenePromptParams,
      generationSettings?: Record<string, unknown>
    ): Promise<{ versionId: string; success: boolean; error?: string }> {
      const response = await ipcRenderer.invoke(
        IPC_CHANNELS.SCENE_GENERATE,
        sceneId,
        promptParams,
        generationSettings
      )
      return handleResponse<{ versionId: string; success: boolean; error?: string }>(response)
    },

    async getVersions(sceneId: string): Promise<SceneVersionWithDetails[]> {
      const response = await ipcRenderer.invoke(
        IPC_CHANNELS.SCENE_GET_VERSIONS,
        sceneId
      )
      return handleResponse<SceneVersionWithDetails[]>(response)
    },

    async deleteVersion(versionId: string): Promise<boolean> {
      const response = await ipcRenderer.invoke(
        IPC_CHANNELS.SCENE_DELETE_VERSION,
        versionId
      )
      return handleResponse<boolean>(response)
    }
  },

  // ==========================================================================
  // Scene Object Management
  // ==========================================================================
  sceneObject: {
    async list(sceneVersionId: string): Promise<SceneObjectWithDetails[]> {
      const response = await ipcRenderer.invoke(
        IPC_CHANNELS.SCENE_OBJECT_LIST,
        sceneVersionId
      )
      return handleResponse<SceneObjectWithDetails[]>(response)
    },

    async get(objectId: string): Promise<SceneObjectWithDetails | null> {
      const response = await ipcRenderer.invoke(
        IPC_CHANNELS.SCENE_OBJECT_GET,
        objectId
      )
      return handleResponse<SceneObjectWithDetails | null>(response)
    },

    async generate(
      sceneVersionId: string,
      promptParams: SceneObjectPromptParams,
      positionX?: number,
      positionY?: number,
      generationSettings?: Record<string, unknown>
    ): Promise<{ objectId: string; success: boolean; error?: string }> {
      const response = await ipcRenderer.invoke(
        IPC_CHANNELS.SCENE_OBJECT_GENERATE,
        sceneVersionId,
        promptParams,
        positionX,
        positionY,
        generationSettings
      )
      return handleResponse<{ objectId: string; success: boolean; error?: string }>(response)
    },

    async update(
      objectId: string,
      update: UpdateSceneObjectInput
    ): Promise<SceneObjectWithDetails | null> {
      const response = await ipcRenderer.invoke(
        IPC_CHANNELS.SCENE_OBJECT_UPDATE,
        objectId,
        update
      )
      return handleResponse<SceneObjectWithDetails | null>(response)
    },

    async updatePosition(
      objectId: string,
      positionX: number,
      positionY: number
    ): Promise<SceneObjectWithDetails | null> {
      const response = await ipcRenderer.invoke(
        IPC_CHANNELS.SCENE_OBJECT_UPDATE_POSITION,
        objectId,
        positionX,
        positionY
      )
      return handleResponse<SceneObjectWithDetails | null>(response)
    },

    async delete(objectId: string): Promise<boolean> {
      const response = await ipcRenderer.invoke(
        IPC_CHANNELS.SCENE_OBJECT_DELETE,
        objectId
      )
      return handleResponse<boolean>(response)
    },

    async removeBackground(
      objectId: string,
      options?: { threshold?: number; feather?: number }
    ): Promise<{ success: boolean; error?: string }> {
      const response = await ipcRenderer.invoke(
        IPC_CHANNELS.SCENE_OBJECT_REMOVE_BACKGROUND,
        objectId,
        options
      )
      return handleResponse<{ success: boolean; error?: string }>(response)
    }
  },

  // ==========================================================================
  // Narrative Management
  // ==========================================================================
  narrative: {
    async list(
      filter?: PassageListFilter,
      page?: number,
      pageSize?: number
    ): Promise<PassageListResult> {
      const response = await ipcRenderer.invoke(
        IPC_CHANNELS.NARRATIVE_PASSAGE_LIST,
        filter,
        page,
        pageSize
      )
      return handleResponse<PassageListResult>(response)
    },

    async get(passageId: string, withDetails?: boolean): Promise<Passage | PassageWithDetails | null> {
      const response = await ipcRenderer.invoke(
        IPC_CHANNELS.NARRATIVE_PASSAGE_GET,
        passageId,
        withDetails
      )
      return handleResponse<Passage | PassageWithDetails | null>(response)
    },

    async create(
      name: string,
      content?: string,
      tags?: string[],
      isStart?: boolean
    ): Promise<Passage> {
      const response = await ipcRenderer.invoke(
        IPC_CHANNELS.NARRATIVE_PASSAGE_CREATE,
        name,
        content,
        tags,
        isStart
      )
      return handleResponse<Passage>(response)
    },

    async update(
      passageId: string,
      updates: {
        name?: string
        content?: string
        tags?: string[]
        position?: { x: number; y: number }
        isStart?: boolean
      }
    ): Promise<Passage | null> {
      const response = await ipcRenderer.invoke(
        IPC_CHANNELS.NARRATIVE_PASSAGE_UPDATE,
        passageId,
        updates
      )
      return handleResponse<Passage | null>(response)
    },

    async delete(passageId: string): Promise<boolean> {
      const response = await ipcRenderer.invoke(
        IPC_CHANNELS.NARRATIVE_PASSAGE_DELETE,
        passageId
      )
      return handleResponse<boolean>(response)
    },

    async setStart(passageId: string): Promise<boolean> {
      const response = await ipcRenderer.invoke(
        IPC_CHANNELS.NARRATIVE_SET_START,
        passageId
      )
      return handleResponse<boolean>(response)
    },

    async getTags(): Promise<string[]> {
      const response = await ipcRenderer.invoke(IPC_CHANNELS.NARRATIVE_GET_TAGS)
      return handleResponse<string[]>(response)
    },

    async getGraph(): Promise<StoryGraph> {
      const response = await ipcRenderer.invoke(IPC_CHANNELS.NARRATIVE_GET_GRAPH)
      return handleResponse<StoryGraph>(response)
    },

    async validate(): Promise<{
      valid: boolean
      issues: Array<{ passageId: string; passageName: string; message: string; severity: 'error' | 'warning' }>
    }> {
      const response = await ipcRenderer.invoke(IPC_CHANNELS.NARRATIVE_VALIDATE)
      return handleResponse<{
        valid: boolean
        issues: Array<{ passageId: string; passageName: string; message: string; severity: 'error' | 'warning' }>
      }>(response)
    },

    async importTwee(content: string): Promise<{
      imported: number
      errors: Array<{ line: number; message: string }>
      warnings: Array<{ line: number; message: string }>
    }> {
      const response = await ipcRenderer.invoke(
        IPC_CHANNELS.NARRATIVE_IMPORT_TWEE,
        content
      )
      return handleResponse<{
        imported: number
        errors: Array<{ line: number; message: string }>
        warnings: Array<{ line: number; message: string }>
      }>(response)
    },

    async exportTwee(
      storyData?: Partial<StoryData>,
      options?: TweeExportOptions
    ): Promise<TweeExportResult> {
      const response = await ipcRenderer.invoke(
        IPC_CHANNELS.NARRATIVE_EXPORT_TWEE,
        storyData,
        options
      )
      return handleResponse<TweeExportResult>(response)
    },

    async exportJson(storyData?: Partial<StoryData>): Promise<TweeExportResult> {
      const response = await ipcRenderer.invoke(
        IPC_CHANNELS.NARRATIVE_EXPORT_JSON,
        storyData
      )
      return handleResponse<TweeExportResult>(response)
    },

    // Bindings
    async listBindings(passageId: string): Promise<NarrativeBinding[]> {
      const response = await ipcRenderer.invoke(
        IPC_CHANNELS.NARRATIVE_BINDING_LIST,
        passageId
      )
      return handleResponse<NarrativeBinding[]>(response)
    },

    async createBinding(
      passageId: string,
      bindingType: BindingType,
      targetId: string,
      triggerPoint?: TriggerPoint,
      customTrigger?: string,
      transitionType?: string
    ): Promise<NarrativeBinding> {
      const response = await ipcRenderer.invoke(
        IPC_CHANNELS.NARRATIVE_BINDING_CREATE,
        passageId,
        bindingType,
        targetId,
        triggerPoint,
        customTrigger,
        transitionType
      )
      return handleResponse<NarrativeBinding>(response)
    },

    async updateBinding(
      bindingId: string,
      updates: {
        targetId?: string
        triggerPoint?: TriggerPoint
        customTrigger?: string
        transitionType?: string
      }
    ): Promise<NarrativeBinding | null> {
      const response = await ipcRenderer.invoke(
        IPC_CHANNELS.NARRATIVE_BINDING_UPDATE,
        bindingId,
        updates
      )
      return handleResponse<NarrativeBinding | null>(response)
    },

    async deleteBinding(bindingId: string): Promise<boolean> {
      const response = await ipcRenderer.invoke(
        IPC_CHANNELS.NARRATIVE_BINDING_DELETE,
        bindingId
      )
      return handleResponse<boolean>(response)
    }
  },

  // ==========================================================================
  // AI / Image Generation
  // ==========================================================================
  ai: {
    async getStatus(): Promise<AIServiceStatus> {
      const response = await ipcRenderer.invoke(IPC_CHANNELS.AI_GET_STATUS)
      return handleResponse<AIServiceStatus>(response)
    },

    async generateImage(request: ImageGenerationRequest): Promise<ImageGenerationResult> {
      const response = await ipcRenderer.invoke(IPC_CHANNELS.AI_GENERATE_IMAGE, request)
      return handleResponse<ImageGenerationResult>(response)
    },

    async buildPrompt(params: PromptParams): Promise<BuiltPrompt> {
      const response = await ipcRenderer.invoke(IPC_CHANNELS.AI_BUILD_PROMPT, params)
      return handleResponse<BuiltPrompt>(response)
    },

    async validatePrompt(params: unknown): Promise<{ valid: boolean; errors?: string[] }> {
      const response = await ipcRenderer.invoke(IPC_CHANNELS.AI_VALIDATE_PROMPT, params)
      return handleResponse<{ valid: boolean; errors?: string[] }>(response)
    }
  },

  // ==========================================================================
  // Event Subscription (generic)
  // ==========================================================================
  on(channel: string, callback: (...args: unknown[]) => void): () => void {
    return subscribeToEvent(channel, callback)
  }
}

// ==========================================================================
// Helpers
// ==========================================================================

function handleResponse<T>(response: IpcResponse<T>): T {
  if (!response.success) {
    const error = response.error
    throw new Error(error?.message ?? 'Unknown IPC error')
  }
  return response.data as T
}

function subscribeToEvent(
  channel: string,
  callback: (...args: unknown[]) => void
): () => void {
  if (!eventCallbacks.has(channel)) {
    eventCallbacks.set(channel, new Set())
  }
  eventCallbacks.get(channel)!.add(callback)

  // Return unsubscribe function
  return () => {
    eventCallbacks.get(channel)?.delete(callback)
  }
}

// ==========================================================================
// Type Export for Window augmentation
// ==========================================================================
export type ElectronAPI = typeof electronAPI
