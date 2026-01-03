<script setup lang="ts">
import { computed, onMounted, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useProjectStore } from '@/stores/projectStore'
import { useCharacterStore } from '@/stores/characterStore'
import { useSceneStore } from '@/stores/sceneStore'
import { useUiStore } from '@/stores/uiStore'
import QuickSwitcher from '@/components/ui/QuickSwitcher.vue'

const route = useRoute()
const router = useRouter()
const projectStore = useProjectStore()
const characterStore = useCharacterStore()
const sceneStore = useSceneStore()
const uiStore = useUiStore()

/** Load assets on mount when project is open */
onMounted(async () => {
  if (projectStore.isProjectOpen) {
    await loadAssetCounts()
  }
})

/** Reload when project changes */
watch(() => projectStore.isProjectOpen, async (isOpen) => {
  if (isOpen) {
    await loadAssetCounts()
  }
})

/** Load character and scene counts */
async function loadAssetCounts(): Promise<void> {
  await Promise.all([
    characterStore.fetchCharacters({}, 1, 100),
    sceneStore.fetchScenes({}, 1, 100)
  ])
}

/** Project checklist items */
const checklistItems = computed(() => [
  {
    label: 'Create a character',
    done: characterStore.characterCount > 0,
    route: '/characters'
  },
  {
    label: 'Generate reference sheet',
    done: characterStore.charactersWithReference.length > 0,
    route: '/characters'
  },
  {
    label: 'Create a scene',
    done: sceneStore.sceneCount > 0,
    route: '/scenes'
  },
  {
    label: 'Generate background',
    done: sceneStore.scenesWithImage.length > 0,
    route: '/scenes'
  }
])

/** Completed checklist count */
const completedCount = computed(() => checklistItems.value.filter(item => item.done).length)

/** Progress percentage */
const progressPercent = computed(() => Math.round((completedCount.value / checklistItems.value.length) * 100))

/** Navigation items */
const navItems = [
  {
    name: 'Dashboard',
    icon: 'dashboard',
    route: 'project',
    path: '/project',
    description: 'Project overview and getting started'
  },
  {
    name: 'Characters',
    icon: 'users',
    route: 'characters',
    path: '/characters',
    description: 'Create and manage character sprites'
  },
  {
    name: 'Scenes',
    icon: 'image',
    route: 'scenes',
    path: '/scenes',
    description: 'Generate background scenes'
  },
  {
    name: 'Compositions',
    icon: 'layers',
    route: 'compositions',
    path: '/compositions',
    description: 'Compose scenes with characters'
  },
  {
    name: 'Narrative',
    icon: 'book',
    route: 'narrative',
    path: '/narrative',
    description: 'Write and edit story passages'
  }
]

/** Check if a route is active */
function isActive(routeName: string): boolean {
  return route.name === routeName || route.path.startsWith(`/${routeName}`)
}

/** Navigate to route */
function navigateTo(path: string): void {
  router.push(path)
}

/** Close project and return home */
async function closeProject(): Promise<void> {
  await projectStore.closeProject()
  router.push('/')
}

/** Project is open */
const isProjectOpen = computed(() => projectStore.isProjectOpen)
</script>

<template>
  <div class="flex w-full h-full">
    <!-- Sidebar -->
    <aside
      class="bg-base-200 border-r border-base-300 flex flex-col transition-all duration-300 overflow-hidden"
      :class="uiStore.sidebarCollapsed ? 'w-0 border-r-0' : 'w-64'"
    >
      <!-- Expand button (shown when collapsed) -->
      <button
        v-if="uiStore.sidebarCollapsed"
        class="absolute left-0 top-1/2 -translate-y-1/2 z-50 bg-base-200 border border-base-300 rounded-r-lg p-2 hover:bg-base-300 transition-colors"
        @click="uiStore.expandSidebar()"
      >
        <svg xmlns="http://www.w3.org/2000/svg" class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13 5l7 7-7 7M5 5l7 7-7 7" />
        </svg>
      </button>
      <!-- Project header -->
      <div class="p-4 border-b border-base-300">
        <div class="flex items-center gap-3">
          <div class="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center">
            <svg xmlns="http://www.w3.org/2000/svg" class="h-6 w-6 text-primary" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-6l-2-2H5a2 2 0 00-2 2z" />
            </svg>
          </div>
          <div class="flex-1 min-w-0">
            <h2 class="font-semibold truncate">{{ projectStore.projectName }}</h2>
            <p class="text-xs opacity-60 truncate">Visual Novel Project</p>
          </div>
        </div>
      </div>

      <!-- Navigation -->
      <nav class="flex-1 p-3 space-y-1 overflow-y-auto">
        <button
          v-for="item in navItems"
          :key="item.route"
          class="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-left transition-all duration-200"
          :class="[
            isActive(item.route)
              ? 'bg-primary text-primary-content shadow-md'
              : 'hover:bg-base-300 text-base-content'
          ]"
          @click="navigateTo(item.path)"
        >
          <!-- Dashboard icon -->
          <svg v-if="item.icon === 'dashboard'" xmlns="http://www.w3.org/2000/svg" class="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 5a1 1 0 011-1h14a1 1 0 011 1v2a1 1 0 01-1 1H5a1 1 0 01-1-1V5zM4 13a1 1 0 011-1h6a1 1 0 011 1v6a1 1 0 01-1 1H5a1 1 0 01-1-1v-6zM16 13a1 1 0 011-1h2a1 1 0 011 1v6a1 1 0 01-1 1h-2a1 1 0 01-1-1v-6z" />
          </svg>
          <!-- Characters icon -->
          <svg v-else-if="item.icon === 'users'" xmlns="http://www.w3.org/2000/svg" class="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" />
          </svg>
          <!-- Scenes icon -->
          <svg v-else-if="item.icon === 'image'" xmlns="http://www.w3.org/2000/svg" class="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
          </svg>
          <!-- Compositions icon -->
          <svg v-else-if="item.icon === 'layers'" xmlns="http://www.w3.org/2000/svg" class="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
          </svg>
          <!-- Narrative icon -->
          <svg v-else-if="item.icon === 'book'" xmlns="http://www.w3.org/2000/svg" class="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
          </svg>
          <div class="flex-1 min-w-0">
            <span class="font-medium">{{ item.name }}</span>
          </div>
        </button>
      </nav>

      <!-- Project Progress Checklist -->
      <div class="px-3 py-2 border-t border-base-300">
        <div class="flex items-center justify-between mb-2">
          <span class="text-xs font-medium opacity-70">Project Setup</span>
          <span class="text-xs font-medium" :class="progressPercent === 100 ? 'text-success' : 'text-primary'">
            {{ progressPercent }}%
          </span>
        </div>
        <progress
          class="progress w-full h-1.5"
          :class="progressPercent === 100 ? 'progress-success' : 'progress-primary'"
          :value="completedCount"
          :max="checklistItems.length"
        ></progress>
        <ul class="mt-2 space-y-1">
          <li
            v-for="(item, index) in checklistItems"
            :key="index"
            class="flex items-center gap-2 text-xs cursor-pointer hover:opacity-80 transition-opacity"
            @click="navigateTo(item.route)"
          >
            <svg
              v-if="item.done"
              xmlns="http://www.w3.org/2000/svg"
              class="h-3.5 w-3.5 text-success flex-shrink-0"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7" />
            </svg>
            <svg
              v-else
              xmlns="http://www.w3.org/2000/svg"
              class="h-3.5 w-3.5 opacity-30 flex-shrink-0"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            <span :class="item.done ? 'line-through opacity-50' : ''">{{ item.label }}</span>
          </li>
        </ul>
      </div>

      <!-- Bottom actions -->
      <div class="p-3 border-t border-base-300 space-y-2">
        <!-- Export button -->
        <button class="btn btn-ghost btn-sm w-full justify-start gap-2">
          <svg xmlns="http://www.w3.org/2000/svg" class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
          </svg>
          Export Project
        </button>
        <!-- Settings button -->
        <button class="btn btn-ghost btn-sm w-full justify-start gap-2">
          <svg xmlns="http://www.w3.org/2000/svg" class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
          </svg>
          Settings
        </button>
        <!-- Close project -->
        <button
          class="btn btn-ghost btn-sm w-full justify-start gap-2 text-warning"
          @click="closeProject"
        >
          <svg xmlns="http://www.w3.org/2000/svg" class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
          </svg>
          Close Project
        </button>
      </div>
    </aside>

    <!-- Main content area -->
    <main class="flex-1 flex flex-col overflow-hidden bg-base-100">
      <slot />
    </main>

    <!-- Quick Switcher (Cmd+K) -->
    <QuickSwitcher />
  </div>
</template>
