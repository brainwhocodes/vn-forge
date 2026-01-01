<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted, watch, nextTick } from 'vue'
import { useRouter } from 'vue-router'
import { useCharacterStore } from '@/stores/characterStore'
import { useSceneStore } from '@/stores/sceneStore'

const router = useRouter()
const characterStore = useCharacterStore()
const sceneStore = useSceneStore()

/** Modal state */
const isOpen = ref(false)
const searchQuery = ref('')
const selectedIndex = ref(0)
const inputRef = ref<HTMLInputElement | null>(null)

/** Search results */
interface SearchResult {
  id: string
  type: 'character' | 'scene' | 'page'
  name: string
  description?: string
  path: string
  icon: string
}

const searchResults = computed((): SearchResult[] => {
  const query = searchQuery.value.toLowerCase().trim()
  const results: SearchResult[] = []

  // Static pages (always show if no query or match)
  const pages: SearchResult[] = [
    { id: 'dashboard', type: 'page', name: 'Dashboard', path: '/project', icon: 'dashboard' },
    { id: 'characters', type: 'page', name: 'Characters', path: '/characters', icon: 'users' },
    { id: 'scenes', type: 'page', name: 'Scenes', path: '/scenes', icon: 'image' },
    { id: 'compositions', type: 'page', name: 'Compositions', path: '/compositions', icon: 'layers' },
    { id: 'narrative', type: 'page', name: 'Narrative', path: '/narrative', icon: 'book' }
  ]

  if (!query) {
    // Show pages first, then recent characters and scenes
    results.push(...pages)

    // Add recent characters
    characterStore.allCharacters.slice(0, 3).forEach(char => {
      results.push({
        id: char.id,
        type: 'character',
        name: char.name,
        description: char.description,
        path: `/characters/${char.id}`,
        icon: 'user'
      })
    })

    // Add recent scenes
    sceneStore.allScenes.slice(0, 3).forEach(scene => {
      results.push({
        id: scene.id,
        type: 'scene',
        name: scene.name,
        description: scene.description,
        path: `/scenes/${scene.id}`,
        icon: 'image'
      })
    })

    return results
  }

  // Filter pages
  pages.forEach(page => {
    if (page.name.toLowerCase().includes(query)) {
      results.push(page)
    }
  })

  // Filter characters
  characterStore.allCharacters.forEach(char => {
    if (
      char.name.toLowerCase().includes(query) ||
      char.description?.toLowerCase().includes(query)
    ) {
      results.push({
        id: char.id,
        type: 'character',
        name: char.name,
        description: char.description,
        path: `/characters/${char.id}`,
        icon: 'user'
      })
    }
  })

  // Filter scenes
  sceneStore.allScenes.forEach(scene => {
    if (
      scene.name.toLowerCase().includes(query) ||
      scene.description?.toLowerCase().includes(query)
    ) {
      results.push({
        id: scene.id,
        type: 'scene',
        name: scene.name,
        description: scene.description,
        path: `/scenes/${scene.id}`,
        icon: 'image'
      })
    }
  })

  return results.slice(0, 10) // Limit results
})

/** Open the switcher */
function open(): void {
  isOpen.value = true
  searchQuery.value = ''
  selectedIndex.value = 0
  nextTick(() => {
    inputRef.value?.focus()
  })
}

/** Close the switcher */
function close(): void {
  isOpen.value = false
  searchQuery.value = ''
}

/** Navigate to selected result */
function navigateTo(result: SearchResult): void {
  router.push(result.path)
  close()
}

/** Handle keyboard navigation */
function handleKeydown(event: KeyboardEvent): void {
  if (event.key === 'ArrowDown') {
    event.preventDefault()
    selectedIndex.value = Math.min(selectedIndex.value + 1, searchResults.value.length - 1)
  } else if (event.key === 'ArrowUp') {
    event.preventDefault()
    selectedIndex.value = Math.max(selectedIndex.value - 1, 0)
  } else if (event.key === 'Enter') {
    event.preventDefault()
    const selected = searchResults.value[selectedIndex.value]
    if (selected) {
      navigateTo(selected)
    }
  } else if (event.key === 'Escape') {
    close()
  }
}

/** Global keyboard shortcut */
function handleGlobalKeydown(event: KeyboardEvent): void {
  if ((event.metaKey || event.ctrlKey) && event.key === 'k') {
    event.preventDefault()
    if (isOpen.value) {
      close()
    } else {
      open()
    }
  }
}

/** Reset selection when query changes */
watch(searchQuery, () => {
  selectedIndex.value = 0
})

onMounted(() => {
  document.addEventListener('keydown', handleGlobalKeydown)
})

onUnmounted(() => {
  document.removeEventListener('keydown', handleGlobalKeydown)
})

/** Expose open method */
defineExpose({ open })
</script>

<template>
  <Teleport to="body">
    <!-- Backdrop -->
    <div
      v-if="isOpen"
      class="fixed inset-0 bg-black/50 z-50 flex items-start justify-center pt-[15vh]"
      @click.self="close"
    >
      <!-- Modal -->
      <div class="w-full max-w-xl bg-base-100 rounded-xl shadow-2xl border border-base-300 overflow-hidden">
        <!-- Search input -->
        <div class="flex items-center gap-3 px-4 py-3 border-b border-base-300">
          <svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5 opacity-50" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
          <input
            ref="inputRef"
            v-model="searchQuery"
            type="text"
            placeholder="Search characters, scenes, or navigate..."
            class="flex-1 bg-transparent outline-none text-lg"
            @keydown="handleKeydown"
          />
          <kbd class="kbd kbd-sm opacity-50">ESC</kbd>
        </div>

        <!-- Results -->
        <div class="max-h-80 overflow-auto">
          <div v-if="searchResults.length === 0" class="px-4 py-8 text-center opacity-50">
            No results found
          </div>
          <ul v-else class="py-2">
            <li
              v-for="(result, index) in searchResults"
              :key="result.id"
              class="px-2"
            >
              <button
                class="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-left transition-colors"
                :class="index === selectedIndex ? 'bg-primary/10 text-primary' : 'hover:bg-base-200'"
                @click="navigateTo(result)"
                @mouseenter="selectedIndex = index"
              >
                <!-- Icon -->
                <div class="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0" :class="index === selectedIndex ? 'bg-primary/20' : 'bg-base-200'">
                  <svg v-if="result.icon === 'dashboard'" xmlns="http://www.w3.org/2000/svg" class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 5a1 1 0 011-1h14a1 1 0 011 1v2a1 1 0 01-1 1H5a1 1 0 01-1-1V5zM4 13a1 1 0 011-1h6a1 1 0 011 1v6a1 1 0 01-1 1H5a1 1 0 01-1-1v-6zM16 13a1 1 0 011-1h2a1 1 0 011 1v6a1 1 0 01-1 1h-2a1 1 0 01-1-1v-6z" />
                  </svg>
                  <svg v-else-if="result.icon === 'users'" xmlns="http://www.w3.org/2000/svg" class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" />
                  </svg>
                  <svg v-else-if="result.icon === 'user'" xmlns="http://www.w3.org/2000/svg" class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                  </svg>
                  <svg v-else-if="result.icon === 'image'" xmlns="http://www.w3.org/2000/svg" class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                  </svg>
                  <svg v-else-if="result.icon === 'layers'" xmlns="http://www.w3.org/2000/svg" class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
                  </svg>
                  <svg v-else-if="result.icon === 'book'" xmlns="http://www.w3.org/2000/svg" class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
                  </svg>
                </div>

                <!-- Content -->
                <div class="flex-1 min-w-0">
                  <div class="font-medium truncate">{{ result.name }}</div>
                  <div v-if="result.description" class="text-xs opacity-60 truncate">{{ result.description }}</div>
                  <div v-else-if="result.type !== 'page'" class="text-xs opacity-60">{{ result.type === 'character' ? 'Character' : 'Scene' }}</div>
                </div>

                <!-- Type badge -->
                <span v-if="result.type !== 'page'" class="text-xs opacity-50">
                  {{ result.type }}
                </span>
              </button>
            </li>
          </ul>
        </div>

        <!-- Footer hint -->
        <div class="px-4 py-2 border-t border-base-300 text-xs opacity-50 flex items-center gap-4">
          <span><kbd class="kbd kbd-xs">↑</kbd><kbd class="kbd kbd-xs">↓</kbd> to navigate</span>
          <span><kbd class="kbd kbd-xs">Enter</kbd> to select</span>
          <span class="ml-auto"><kbd class="kbd kbd-xs">⌘</kbd><kbd class="kbd kbd-xs">K</kbd> to toggle</span>
        </div>
      </div>
    </div>
  </Teleport>
</template>
