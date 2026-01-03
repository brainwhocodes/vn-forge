/**
 * Scene Object Store
 *
 * Pinia store for managing scene object state in the renderer process.
 * Scene objects are interactive AI-generated elements placed on scene backgrounds.
 */

import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import type {
  SceneObjectWithDetails,
  UpdateSceneObjectInput
} from '@shared/types'
import type { SceneObjectPromptParams } from '@shared/types/ai'

export const useSceneObjectStore = defineStore('sceneObject', () => {
  // ==========================================================================
  // State
  // ==========================================================================

  /** Map of scene objects by ID */
  const objects = ref<Map<string, SceneObjectWithDetails>>(new Map())

  /** Currently selected object ID */
  const selectedObjectId = ref<string | null>(null)

  /** Current scene version ID we're viewing objects for */
  const currentSceneVersionId = ref<string | null>(null)

  /** Loading states */
  const isLoading = ref(false)
  const isGenerating = ref(false)

  /** Error state */
  const error = ref<string | null>(null)

  // ==========================================================================
  // Getters
  // ==========================================================================

  /** All objects as array */
  const allObjects = computed(() => Array.from(objects.value.values()))

  /** Objects sorted by z-index (for rendering order) */
  const objectsSortedByZIndex = computed(() =>
    allObjects.value.sort((a, b) => a.z_index - b.z_index)
  )

  /** Objects sorted by name */
  const objectsSortedByName = computed(() =>
    allObjects.value.sort((a, b) => a.name.localeCompare(b.name))
  )

  /** Currently selected object */
  const selectedObject = computed(() =>
    selectedObjectId.value ? objects.value.get(selectedObjectId.value) : null
  )

  /** Object count */
  const objectCount = computed(() => objects.value.size)

  // ==========================================================================
  // Actions
  // ==========================================================================

  /**
   * Fetch objects for a scene version
   */
  async function fetchObjects(sceneVersionId: string): Promise<void> {
    isLoading.value = true
    error.value = null
    currentSceneVersionId.value = sceneVersionId

    try {
      const result = await window.electronAPI.sceneObject.list(sceneVersionId)

      // Clear and repopulate
      objects.value.clear()
      for (const obj of result) {
        objects.value.set(obj.id, obj)
      }
    } catch (e) {
      error.value = e instanceof Error ? e.message : 'Failed to fetch scene objects'
      throw e
    } finally {
      isLoading.value = false
    }
  }

  /**
   * Get a single object with details
   */
  async function getObject(objectId: string): Promise<SceneObjectWithDetails | null> {
    isLoading.value = true
    error.value = null

    try {
      const obj = await window.electronAPI.sceneObject.get(objectId)

      if (obj) {
        objects.value.set(obj.id, obj)
      }

      return obj
    } catch (e) {
      error.value = e instanceof Error ? e.message : 'Failed to get scene object'
      throw e
    } finally {
      isLoading.value = false
    }
  }

  /**
   * Generate a new scene object
   */
  async function generateObject(
    sceneVersionId: string,
    promptParams: SceneObjectPromptParams,
    positionX?: number,
    positionY?: number,
    generationSettings?: Record<string, unknown>
  ): Promise<{ objectId: string; success: boolean; error?: string }> {
    isGenerating.value = true
    error.value = null

    try {
      const result = await window.electronAPI.sceneObject.generate(
        sceneVersionId,
        promptParams,
        positionX,
        positionY,
        generationSettings
      )

      if (result.success && result.objectId) {
        // Fetch the newly created object
        await getObject(result.objectId)
      } else if (result.error) {
        error.value = result.error
      }

      return result
    } catch (e) {
      error.value = e instanceof Error ? e.message : 'Failed to generate scene object'
      throw e
    } finally {
      isGenerating.value = false
    }
  }

  /**
   * Update object position
   */
  async function updatePosition(
    objectId: string,
    positionX: number,
    positionY: number
  ): Promise<SceneObjectWithDetails | null> {
    error.value = null

    try {
      const updated = await window.electronAPI.sceneObject.updatePosition(
        objectId,
        positionX,
        positionY
      )

      if (updated) {
        // Merge with existing object to preserve asset and other details
        const existing = objects.value.get(objectId)
        const merged: SceneObjectWithDetails = {
          ...existing,
          ...updated,
          // Preserve these from existing if they exist
          asset: existing?.asset,
          parsedTags: existing?.parsedTags ?? [],
          parsedPromptParams: existing?.parsedPromptParams
        }
        objects.value.set(updated.id, merged)
        return merged
      }

      return null
    } catch (e) {
      error.value = e instanceof Error ? e.message : 'Failed to update position'
      throw e
    }
  }

  /**
   * Update object scale
   */
  async function updateScale(
    objectId: string,
    scale: number
  ): Promise<SceneObjectWithDetails | null> {
    error.value = null

    try {
      const updated = await window.electronAPI.sceneObject.update(objectId, { scale })

      if (updated) {
        // Merge with existing object to preserve asset and other details
        const existing = objects.value.get(objectId)
        const merged: SceneObjectWithDetails = {
          ...existing,
          ...updated,
          asset: existing?.asset,
          parsedTags: existing?.parsedTags ?? [],
          parsedPromptParams: existing?.parsedPromptParams
        }
        objects.value.set(updated.id, merged)
        return merged
      }

      return null
    } catch (e) {
      error.value = e instanceof Error ? e.message : 'Failed to update scale'
      throw e
    }
  }

  /**
   * Update object z-index
   */
  async function updateZIndex(
    objectId: string,
    zIndex: number
  ): Promise<SceneObjectWithDetails | null> {
    error.value = null

    try {
      const updated = await window.electronAPI.sceneObject.update(objectId, { zIndex })

      if (updated) {
        // Merge with existing object to preserve asset and other details
        const existing = objects.value.get(objectId)
        const merged: SceneObjectWithDetails = {
          ...existing,
          ...updated,
          asset: existing?.asset,
          parsedTags: existing?.parsedTags ?? [],
          parsedPromptParams: existing?.parsedPromptParams
        }
        objects.value.set(updated.id, merged)
        return merged
      }

      return null
    } catch (e) {
      error.value = e instanceof Error ? e.message : 'Failed to update z-index'
      throw e
    }
  }

  /**
   * Duplicate an object
   */
  async function duplicateObject(objectId: string): Promise<SceneObjectWithDetails | null> {
    error.value = null

    try {
      // Get the original object
      const original = objects.value.get(objectId)
      if (!original || !currentSceneVersionId.value) {
        return null
      }

      // Create a new object with same properties but offset position
      const result = await window.electronAPI.sceneObject.generate(
        currentSceneVersionId.value,
        {
          type: 'scene_object',
          style: 'anime',
          sceneStyle: 'anime',
          object: {
            name: `${original.name} (copy)`,
            category: 'prop',
            description: original.description ?? original.name
          },
          backgroundType: 'solid_white'
        },
        Math.min(1, original.position_x + 0.05),
        Math.min(1, original.position_y + 0.05)
      )

      if (result.success && result.objectId) {
        await getObject(result.objectId)
        return objects.value.get(result.objectId) ?? null
      }

      return null
    } catch (e) {
      error.value = e instanceof Error ? e.message : 'Failed to duplicate object'
      throw e
    }
  }

  /**
   * Update object properties
   */
  async function updateObject(
    objectId: string,
    update: UpdateSceneObjectInput
  ): Promise<SceneObjectWithDetails | null> {
    isLoading.value = true
    error.value = null

    try {
      const updated = await window.electronAPI.sceneObject.update(objectId, update)

      if (updated) {
        objects.value.set(updated.id, updated)
      }

      return updated
    } catch (e) {
      error.value = e instanceof Error ? e.message : 'Failed to update scene object'
      throw e
    } finally {
      isLoading.value = false
    }
  }

  /**
   * Delete a scene object
   */
  async function deleteObject(objectId: string): Promise<boolean> {
    isLoading.value = true
    error.value = null

    try {
      const deleted = await window.electronAPI.sceneObject.delete(objectId)

      if (deleted) {
        objects.value.delete(objectId)
        if (selectedObjectId.value === objectId) {
          selectedObjectId.value = null
        }
      }

      return deleted
    } catch (e) {
      error.value = e instanceof Error ? e.message : 'Failed to delete scene object'
      throw e
    } finally {
      isLoading.value = false
    }
  }

  /**
   * Remove background from an object image
   */
  async function removeBackground(
    objectId: string,
    options?: { threshold?: number; feather?: number }
  ): Promise<{ success: boolean; error?: string }> {
    isLoading.value = true
    error.value = null

    try {
      const result = await window.electronAPI.sceneObject.removeBackground(objectId, options)

      if (result.success) {
        // Refresh the object to update its asset cache
        await getObject(objectId)
      } else if (result.error) {
        error.value = result.error
      }

      return result
    } catch (e) {
      error.value = e instanceof Error ? e.message : 'Failed to remove background'
      throw e
    } finally {
      isLoading.value = false
    }
  }

  /**
   * Select an object
   */
  function selectObject(objectId: string | null): void {
    selectedObjectId.value = objectId
  }

  /**
   * Clear all state (call when scene is closed)
   */
  function clearState(): void {
    objects.value.clear()
    selectedObjectId.value = null
    currentSceneVersionId.value = null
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
    objects,
    selectedObjectId,
    currentSceneVersionId,
    isLoading,
    isGenerating,
    error,

    // Getters
    allObjects,
    objectsSortedByZIndex,
    objectsSortedByName,
    selectedObject,
    objectCount,

    // Actions
    fetchObjects,
    getObject,
    generateObject,
    updatePosition,
    updateScale,
    updateZIndex,
    duplicateObject,
    updateObject,
    deleteObject,
    removeBackground,
    selectObject,
    clearState,
    clearError
  }
})
