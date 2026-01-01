<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useCharacterStore } from '@/stores/characterStore'
import { useSceneStore } from '@/stores/sceneStore'

const characterStore = useCharacterStore()
const sceneStore = useSceneStore()

const passages = ref([])

/** Load data on mount */
onMounted(async () => {
  // Fetch characters and scenes to show counts
  await Promise.all([
    characterStore.fetchCharacters({}, 1, 100),
    sceneStore.fetchScenes({}, 1, 100)
  ])
})

/** Characters ready for composition (with reference sheets) */
const readyCharacters = computed(() => characterStore.charactersWithReference)

/** Scenes ready for composition (with generated backgrounds) */
const readyScenes = computed(() => sceneStore.scenesWithImage)

/** Check if we have enough assets for compositions */
const hasAssets = computed(() => readyCharacters.value.length > 0 && readyScenes.value.length > 0)
</script>

<template>
  <div class="flex-1 flex flex-col overflow-hidden min-h-0">
    <!-- Header -->
    <header class="bg-base-200 border-b border-base-300 px-6 py-4">
      <div class="flex items-center justify-between">
        <div>
          <h1 class="text-2xl font-bold">Narrative</h1>
          <p class="text-sm opacity-70">Write and organize your story passages</p>
        </div>
        <div class="flex gap-2">
          <button class="btn btn-ghost gap-2">
            <svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
            </svg>
            Import Twee
          </button>
          <button class="btn btn-primary gap-2">
            <svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4v16m8-8H4" />
            </svg>
            New Passage
          </button>
        </div>
      </div>
    </header>

    <!-- Content -->
    <div class="flex-1 flex items-center justify-center p-8">
      <div class="text-center max-w-lg">
        <div class="w-24 h-24 mx-auto mb-6 rounded-full bg-base-200 flex items-center justify-center">
          <svg xmlns="http://www.w3.org/2000/svg" class="h-12 w-12 opacity-40" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
          </svg>
        </div>
        <h2 class="text-xl font-semibold mb-2">No Story Yet</h2>
        <p class="text-base-content/60 mb-6">
          Write your visual novel's narrative using passages. Create branching storylines,
          dialogue, and link scenes together.
        </p>

        <!-- Asset status info -->
        <div v-if="hasAssets" class="bg-success/10 border border-success/20 rounded-lg p-4 mb-6 text-left">
          <h3 class="font-medium text-success mb-2 flex items-center gap-2">
            <svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7" />
            </svg>
            Assets Ready
          </h3>
          <p class="text-sm opacity-80">
            You have <span class="font-medium">{{ readyCharacters.length }} character{{ readyCharacters.length !== 1 ? 's' : '' }}</span>
            and <span class="font-medium">{{ readyScenes.length }} scene{{ readyScenes.length !== 1 ? 's' : '' }}</span>.
            Start writing passages and link them to your visual assets!
          </p>
        </div>

        <div v-else class="bg-warning/10 border border-warning/20 rounded-lg p-4 mb-6 text-left">
          <h3 class="font-medium text-warning mb-2 flex items-center gap-2">
            <svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
            </svg>
            Create Assets First
          </h3>
          <p class="text-sm opacity-80 mb-3">
            You can start writing passages now, but to link them to visual scenes, you'll need:
          </p>
          <div class="flex gap-2">
            <router-link v-if="readyCharacters.length === 0" to="/characters" class="btn btn-xs btn-ghost">
              + Characters
            </router-link>
            <router-link v-if="readyScenes.length === 0" to="/scenes" class="btn btn-xs btn-ghost">
              + Scenes
            </router-link>
          </div>
        </div>

        <div class="flex gap-3 justify-center">
          <button class="btn btn-primary">
            <svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5 mr-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4v16m8-8H4" />
            </svg>
            Start Writing
          </button>
          <button class="btn btn-ghost">
            Import from Twine
          </button>
        </div>

        <div class="mt-8 p-4 bg-info/10 rounded-lg text-left">
          <h3 class="font-medium text-info mb-2">Twine Compatible</h3>
          <p class="text-sm opacity-70">
            VN Forge supports Twee 3 format with Chapbook syntax. Import your existing Twine projects or export
            your work to use in other tools.
          </p>
        </div>
      </div>
    </div>
  </div>
</template>
