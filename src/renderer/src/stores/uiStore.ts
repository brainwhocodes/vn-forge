/**
 * UI Store
 *
 * Manages global UI state like sidebar visibility, fullscreen modes, etc.
 */

import { defineStore } from 'pinia'
import { ref } from 'vue'

export const useUiStore = defineStore('ui', () => {
  /** Whether the main sidebar should be collapsed */
  const sidebarCollapsed = ref(false)

  /** Current fullscreen mode (null = normal, 'objects' = objects editor) */
  const fullscreenMode = ref<'objects' | null>(null)

  /** Collapse the sidebar */
  function collapseSidebar(): void {
    sidebarCollapsed.value = true
  }

  /** Expand the sidebar */
  function expandSidebar(): void {
    sidebarCollapsed.value = false
  }

  /** Toggle sidebar collapsed state */
  function toggleSidebar(): void {
    sidebarCollapsed.value = !sidebarCollapsed.value
  }

  /** Enter fullscreen mode */
  function enterFullscreen(mode: 'objects'): void {
    fullscreenMode.value = mode
    sidebarCollapsed.value = true
  }

  /** Exit fullscreen mode */
  function exitFullscreen(): void {
    fullscreenMode.value = null
    sidebarCollapsed.value = false
  }

  return {
    sidebarCollapsed,
    fullscreenMode,
    collapseSidebar,
    expandSidebar,
    toggleSidebar,
    enterFullscreen,
    exitFullscreen
  }
})
