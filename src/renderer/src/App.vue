<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useProjectStore } from '@/stores/projectStore'

const projectStore = useProjectStore()
const appVersion = ref<string>('')
const isLoading = ref(true)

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
  <div class="min-h-screen flex flex-col" data-theme="vnforge-dark">
    <!-- Loading state -->
    <div v-if="isLoading" class="flex items-center justify-center min-h-screen">
      <span class="loading loading-spinner loading-lg text-primary"></span>
    </div>

    <!-- Main content -->
    <template v-else>
      <!-- Header -->
      <header class="navbar bg-base-200 border-b border-base-300">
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

      <!-- Main content area -->
      <main class="flex-1 flex">
        <router-view />
      </main>

      <!-- Footer -->
      <footer class="footer footer-center p-4 bg-base-200 text-base-content border-t border-base-300">
        <div>
          <p class="text-sm opacity-70">
            VN Forge - Visual Novel Authoring Tool
          </p>
        </div>
      </footer>
    </template>
  </div>
</template>

<style scoped>
/* Scoped styles if needed */
</style>
