/**
 * Project Store
 *
 * Pinia store for managing project state in the renderer process.
 */

import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import type { ProjectInfo, RecentProject } from '@shared/types/ipc'

export const useProjectStore = defineStore('project', () => {
  // ==========================================================================
  // State
  // ==========================================================================

  /** Currently open project */
  const currentProject = ref<ProjectInfo | null>(null)

  /** Recent projects list */
  const recentProjects = ref<RecentProject[]>([])

  /** Loading states */
  const isLoading = ref(false)
  const isCreating = ref(false)
  const isOpening = ref(false)

  /** Error state */
  const error = ref<string | null>(null)

  // ==========================================================================
  // Getters
  // ==========================================================================

  /** Whether a project is currently open */
  const isProjectOpen = computed(() => currentProject.value !== null)

  /** Current project name */
  const projectName = computed(() => currentProject.value?.name ?? null)

  /** Current project path */
  const projectPath = computed(() => currentProject.value?.path ?? null)

  // ==========================================================================
  // Actions
  // ==========================================================================

  /**
   * Create a new project
   */
  async function createProject(
    name: string,
    path: string,
    description?: string
  ): Promise<ProjectInfo> {
    isCreating.value = true
    error.value = null

    try {
      const project = await window.electronAPI.project.create({
        name,
        path,
        description
      })

      currentProject.value = project

      // Refresh recent projects
      await fetchRecentProjects()

      return project
    } catch (e) {
      error.value = e instanceof Error ? e.message : 'Failed to create project'
      throw e
    } finally {
      isCreating.value = false
    }
  }

  /**
   * Open an existing project
   */
  async function openProject(path: string): Promise<ProjectInfo> {
    isOpening.value = true
    error.value = null

    try {
      const project = await window.electronAPI.project.open(path)

      currentProject.value = project

      // Refresh recent projects
      await fetchRecentProjects()

      return project
    } catch (e) {
      error.value = e instanceof Error ? e.message : 'Failed to open project'
      throw e
    } finally {
      isOpening.value = false
    }
  }

  /**
   * Close the current project
   */
  async function closeProject(): Promise<void> {
    isLoading.value = true
    error.value = null

    try {
      await window.electronAPI.project.close()
      currentProject.value = null
    } catch (e) {
      error.value = e instanceof Error ? e.message : 'Failed to close project'
      throw e
    } finally {
      isLoading.value = false
    }
  }

  /**
   * Get current project info from backend
   */
  async function fetchCurrentProject(): Promise<void> {
    isLoading.value = true

    try {
      const project = await window.electronAPI.project.getInfo()
      currentProject.value = project
    } catch (e) {
      // Ignore errors - just means no project is open
      currentProject.value = null
    } finally {
      isLoading.value = false
    }
  }

  /**
   * Fetch recent projects list
   */
  async function fetchRecentProjects(): Promise<void> {
    try {
      recentProjects.value = await window.electronAPI.project.listRecent()
    } catch (e) {
      // Ignore errors
      recentProjects.value = []
    }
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
    currentProject,
    recentProjects,
    isLoading,
    isCreating,
    isOpening,
    error,

    // Getters
    isProjectOpen,
    projectName,
    projectPath,

    // Actions
    createProject,
    openProject,
    closeProject,
    fetchCurrentProject,
    fetchRecentProjects,
    clearError
  }
})
