/**
 * Scene Store
 *
 * Pinia store for managing scene state in the renderer process.
 */

import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import type {
  Scene,
  SceneWithDetails,
  SceneVersionWithDetails,
  SceneListFilter,
  SceneListResult,
  UpdateSceneInput
} from '@shared/types'
import type { ScenePromptParams } from '@shared/types/ai'

export const useSceneStore = defineStore('scene', () => {
  // ==========================================================================
  // State
  // ==========================================================================

  /** Map of scenes by ID */
  const scenes = ref<Map<string, SceneWithDetails>>(new Map())

  /** Currently selected scene ID */
  const selectedSceneId = ref<string | null>(null)

  /** List pagination state */
  const listState = ref({
    page: 1,
    pageSize: 20,
    total: 0,
    hasMore: false
  })

  /** Current filter */
  const currentFilter = ref<SceneListFilter>({})

  /** Loading states */
  const isLoading = ref(false)
  const isGenerating = ref(false)

  /** Error state */
  const error = ref<string | null>(null)

  // ==========================================================================
  // Getters
  // ==========================================================================

  /** All scenes as array */
  const allScenes = computed(() => Array.from(scenes.value.values()))

  /** Scenes sorted by name */
  const scenesSortedByName = computed(() =>
    allScenes.value.sort((a, b) => a.name.localeCompare(b.name))
  )

  /** Scenes sorted by last updated */
  const scenesSortedByUpdated = computed(() =>
    allScenes.value.sort(
      (a, b) => new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime()
    )
  )

  /** Currently selected scene */
  const selectedScene = computed(() =>
    selectedSceneId.value ? scenes.value.get(selectedSceneId.value) : null
  )

  /** Scenes with generated images */
  const scenesWithImage = computed(() =>
    allScenes.value.filter((s) => s.currentVersion?.asset !== undefined)
  )

  /** Scenes without generated images */
  const scenesWithoutImage = computed(() =>
    allScenes.value.filter((s) => s.currentVersion?.asset === undefined)
  )

  /** Scene count */
  const sceneCount = computed(() => scenes.value.size)

  // ==========================================================================
  // Actions
  // ==========================================================================

  /**
   * Fetch scenes from the API
   */
  async function fetchScenes(
    filter?: SceneListFilter,
    page = 1,
    pageSize = 20
  ): Promise<void> {
    isLoading.value = true
    error.value = null

    try {
      const result = await window.electronAPI.scene.list(filter, page, pageSize)

      // Update state
      if (page === 1) {
        // Clear and repopulate on first page
        scenes.value.clear()
      }

      for (const scene of result.scenes) {
        scenes.value.set(scene.id, scene)
      }

      listState.value = {
        page: result.page,
        pageSize: result.pageSize,
        total: result.total,
        hasMore: result.hasMore
      }

      if (filter) {
        currentFilter.value = filter
      }
    } catch (e) {
      error.value = e instanceof Error ? e.message : 'Failed to fetch scenes'
      throw e
    } finally {
      isLoading.value = false
    }
  }

  /**
   * Load more scenes (next page)
   */
  async function loadMore(): Promise<void> {
    if (!listState.value.hasMore || isLoading.value) return

    await fetchScenes(
      currentFilter.value,
      listState.value.page + 1,
      listState.value.pageSize
    )
  }

  /**
   * Get a single scene with full details
   */
  async function getScene(
    sceneId: string,
    includeVersions = false
  ): Promise<SceneWithDetails | null> {
    isLoading.value = true
    error.value = null

    try {
      const scene = await window.electronAPI.scene.get(sceneId, includeVersions)

      if (scene) {
        scenes.value.set(scene.id, scene)
      }

      return scene
    } catch (e) {
      error.value = e instanceof Error ? e.message : 'Failed to get scene'
      throw e
    } finally {
      isLoading.value = false
    }
  }

  /**
   * Create a new scene
   */
  async function createScene(
    name: string,
    description?: string
  ): Promise<Scene> {
    isLoading.value = true
    error.value = null

    try {
      const scene = await window.electronAPI.scene.create(name, description)

      // Add to local state
      scenes.value.set(scene.id, {
        ...scene,
        compositionCount: 0
      })

      return scene
    } catch (e) {
      error.value = e instanceof Error ? e.message : 'Failed to create scene'
      throw e
    } finally {
      isLoading.value = false
    }
  }

  /**
   * Update a scene
   */
  async function updateScene(
    sceneId: string,
    update: UpdateSceneInput
  ): Promise<Scene | null> {
    isLoading.value = true
    error.value = null

    try {
      const scene = await window.electronAPI.scene.update(sceneId, update)

      if (scene) {
        // Update local state
        const existing = scenes.value.get(sceneId)
        if (existing) {
          scenes.value.set(sceneId, { ...existing, ...scene })
        }
      }

      return scene
    } catch (e) {
      error.value = e instanceof Error ? e.message : 'Failed to update scene'
      throw e
    } finally {
      isLoading.value = false
    }
  }

  /**
   * Delete a scene
   */
  async function deleteScene(sceneId: string): Promise<boolean> {
    isLoading.value = true
    error.value = null

    try {
      const deleted = await window.electronAPI.scene.delete(sceneId)

      if (deleted) {
        scenes.value.delete(sceneId)
        if (selectedSceneId.value === sceneId) {
          selectedSceneId.value = null
        }
      }

      return deleted
    } catch (e) {
      error.value = e instanceof Error ? e.message : 'Failed to delete scene'
      throw e
    } finally {
      isLoading.value = false
    }
  }

  /**
   * Generate a background for a scene
   */
  async function generateBackground(
    sceneId: string,
    promptParams: ScenePromptParams,
    generationSettings?: Record<string, unknown>
  ): Promise<{ versionId: string; success: boolean; error?: string }> {
    isGenerating.value = true
    error.value = null

    try {
      const result = await window.electronAPI.scene.generate(
        sceneId,
        promptParams,
        generationSettings
      )

      if (result.success) {
        // Refresh scene to get updated version
        await getScene(sceneId, true)
      } else if (result.error) {
        error.value = result.error
      }

      return result
    } catch (e) {
      error.value = e instanceof Error ? e.message : 'Failed to generate background'
      throw e
    } finally {
      isGenerating.value = false
    }
  }

  /**
   * Get versions for a scene
   */
  async function getVersions(sceneId: string): Promise<SceneVersionWithDetails[]> {
    isLoading.value = true
    error.value = null

    try {
      const versions = await window.electronAPI.scene.getVersions(sceneId)

      // Update local scene with versions
      const scene = scenes.value.get(sceneId)
      if (scene) {
        scenes.value.set(sceneId, { ...scene, versions })
      }

      return versions
    } catch (e) {
      error.value = e instanceof Error ? e.message : 'Failed to get versions'
      throw e
    } finally {
      isLoading.value = false
    }
  }

  /**
   * Delete a version
   */
  async function deleteVersion(
    sceneId: string,
    versionId: string
  ): Promise<boolean> {
    isLoading.value = true
    error.value = null

    try {
      const deleted = await window.electronAPI.scene.deleteVersion(versionId)

      if (deleted) {
        // Refresh scene
        await getScene(sceneId, true)
      }

      return deleted
    } catch (e) {
      error.value = e instanceof Error ? e.message : 'Failed to delete version'
      throw e
    } finally {
      isLoading.value = false
    }
  }

  /**
   * Select a scene
   */
  function selectScene(sceneId: string | null): void {
    selectedSceneId.value = sceneId
  }

  /**
   * Clear all state (call when project is closed)
   */
  function clearState(): void {
    scenes.value.clear()
    selectedSceneId.value = null
    listState.value = {
      page: 1,
      pageSize: 20,
      total: 0,
      hasMore: false
    }
    currentFilter.value = {}
    error.value = null
  }

  /**
   * Clear error
   */
  function clearError(): void {
    error.value = null
  }

  // ==========================================================================
  // Return Store
  // ==========================================================================

  return {
    // State
    scenes,
    selectedSceneId,
    listState,
    currentFilter,
    isLoading,
    isGenerating,
    error,

    // Getters
    allScenes,
    scenesSortedByName,
    scenesSortedByUpdated,
    selectedScene,
    scenesWithImage,
    scenesWithoutImage,
    sceneCount,

    // Actions
    fetchScenes,
    loadMore,
    getScene,
    createScene,
    updateScene,
    deleteScene,
    generateBackground,
    getVersions,
    deleteVersion,
    selectScene,
    clearState,
    clearError
  }
})
