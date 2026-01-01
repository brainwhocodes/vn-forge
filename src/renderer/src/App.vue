<script setup lang="ts">
import { onMounted, ref, computed, watch } from 'vue'
import { useRoute } from 'vue-router'
import { useProjectStore } from '@/stores/projectStore'
import MainLayout from '@/components/layout/MainLayout.vue'
import { ToastContainer, ConfirmDialog } from '@/components/ui'

const route = useRoute()
const projectStore = useProjectStore()
const appVersion = ref<string>('')
const isLoading = ref(true)

/** Whether to show the sidebar layout */
const showSidebar = computed(() => {
  return projectStore.isProjectOpen && route.meta.requiresProject !== false
})

/** Watch route changes to sync project state when navigating to project routes */
watch(
  () => route.path,
  async (newPath) => {
    // When navigating to a route that requires a project, ensure we sync with backend
    if (route.meta.requiresProject && !projectStore.isProjectOpen) {
      await projectStore.fetchCurrentProject()
    }
  }
)

onMounted(async () => {
  try {
    // Get app version from main process
    appVersion.value = await window.electronAPI.app.getVersion()

    // Sync project state with main process (in case a project is already open)
    await projectStore.fetchCurrentProject()
  } catch (error) {
    console.error('Failed to initialize app:', error)
    appVersion.value = '0.0.0'
  } finally {
    isLoading.value = false
  }
})
</script>

<template>
  <div class="h-screen flex flex-col overflow-hidden" data-theme="vnforge-dark">
    <!-- Global UI components -->
    <ToastContainer />
    <ConfirmDialog />

    <!-- Loading state -->
    <div v-if="isLoading" class="flex items-center justify-center h-screen">
      <span class="loading loading-spinner loading-lg text-primary"></span>
    </div>

    <!-- Main content -->
    <template v-else>
      <!-- Header -->
      <header class="navbar bg-base-200 border-b border-base-300 flex-shrink-0">
        <div class="flex-1">
          <span class="text-xl font-bold text-primary">VN Forge</span>
          <span class="ml-2 badge badge-ghost">v{{ appVersion }}</span>
        </div>
        <div class="flex-none">
          <!-- Theme toggle placeholder -->
          <button class="btn btn-ghost btn-sm">
            <svg
              xmlns="http://www.w3.org/2000/svg"
              class="h-5 w-5"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                stroke-linecap="round"
                stroke-linejoin="round"
                stroke-width="2"
                d="M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z"
              />
            </svg>
          </button>
        </div>
      </header>

      <!-- Content area with optional sidebar -->
      <div class="flex-1 flex overflow-hidden">
        <!-- With sidebar (project open) -->
        <MainLayout v-if="showSidebar">
          <router-view />
        </MainLayout>

        <!-- Without sidebar (home/no project) -->
        <main v-else class="flex-1 flex flex-col overflow-auto">
          <router-view />
        </main>
      </div>
    </template>
  </div>
</template>

<style scoped>
/* Scoped styles if needed */
</style>
