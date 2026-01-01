<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useCharacterStore } from '@/stores/characterStore'
import { useSceneStore } from '@/stores/sceneStore'

const characterStore = useCharacterStore()
const sceneStore = useSceneStore()

const compositions = ref([])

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

/** Check if we have enough assets */
const hasCharacters = computed(() => readyCharacters.value.length > 0)
const hasScenes = computed(() => readyScenes.value.length > 0)
const canCreateComposition = computed(() => hasCharacters.value && hasScenes.value)
</script>

<template>
  <div class="flex-1 flex flex-col overflow-hidden min-h-0">
    <!-- Header -->
    <header class="bg-base-200 border-b border-base-300 px-6 py-4">
      <div class="flex items-center justify-between">
        <div>
          <h1 class="text-2xl font-bold">Compositions</h1>
          <p class="text-sm opacity-70">Arrange characters on scene backgrounds</p>
        </div>
        <button class="btn btn-primary gap-2" :disabled="!canCreateComposition">
          <svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4v16m8-8H4" />
          </svg>
          New Composition
        </button>
      </div>
    </header>

    <!-- Content -->
    <div class="flex-1 flex items-center justify-center p-8">
      <div class="text-center max-w-lg">
        <div class="w-24 h-24 mx-auto mb-6 rounded-full bg-base-200 flex items-center justify-center">
          <svg xmlns="http://www.w3.org/2000/svg" class="h-12 w-12 opacity-40" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
          </svg>
        </div>

        <!-- Dynamic empty state based on available assets -->
        <template v-if="canCreateComposition">
          <h2 class="text-xl font-semibold mb-2">Ready to Compose!</h2>
          <p class="text-base-content/60 mb-4">
            You have <span class="font-medium text-primary">{{ readyCharacters.length }} character{{ readyCharacters.length !== 1 ? 's' : '' }}</span>
            and <span class="font-medium text-secondary">{{ readyScenes.length }} scene{{ readyScenes.length !== 1 ? 's' : '' }}</span> ready.
          </p>
          <p class="text-base-content/60 mb-6">
            Create compositions by placing characters on backgrounds. Position, scale, and
            layer sprites to create complete visual novel scenes.
          </p>
          <button class="btn btn-primary">
            <svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5 mr-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4v16m8-8H4" />
            </svg>
            Create Your First Composition
          </button>
        </template>

        <template v-else>
          <h2 class="text-xl font-semibold mb-2">Almost There!</h2>
          <p class="text-base-content/60 mb-6">
            To create compositions, you need characters with reference sheets and scenes with generated backgrounds.
          </p>

          <!-- Requirements checklist -->
          <div class="bg-base-200 rounded-lg p-4 mb-6 text-left">
            <h3 class="font-medium mb-3">Requirements:</h3>
            <div class="space-y-2">
              <!-- Characters requirement -->
              <div class="flex items-center gap-3">
                <div :class="hasCharacters ? 'text-success' : 'text-base-content/40'">
                  <svg v-if="hasCharacters" xmlns="http://www.w3.org/2000/svg" class="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7" />
                  </svg>
                  <svg v-else xmlns="http://www.w3.org/2000/svg" class="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                </div>
                <span :class="hasCharacters ? 'text-success' : ''">
                  {{ hasCharacters ? `${readyCharacters.length} character${readyCharacters.length !== 1 ? 's' : ''} with reference sheets` : 'At least one character with a reference sheet' }}
                </span>
              </div>

              <!-- Scenes requirement -->
              <div class="flex items-center gap-3">
                <div :class="hasScenes ? 'text-success' : 'text-base-content/40'">
                  <svg v-if="hasScenes" xmlns="http://www.w3.org/2000/svg" class="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7" />
                  </svg>
                  <svg v-else xmlns="http://www.w3.org/2000/svg" class="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                </div>
                <span :class="hasScenes ? 'text-success' : ''">
                  {{ hasScenes ? `${readyScenes.length} scene${readyScenes.length !== 1 ? 's' : ''} with backgrounds` : 'At least one scene with a generated background' }}
                </span>
              </div>
            </div>
          </div>

          <!-- Action buttons -->
          <div class="flex gap-3 justify-center">
            <router-link v-if="!hasCharacters" to="/characters" class="btn btn-primary">
              <svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5 mr-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
              </svg>
              Create Character
            </router-link>
            <router-link v-if="!hasScenes" to="/scenes" class="btn btn-secondary">
              <svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5 mr-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
              </svg>
              Create Scene
            </router-link>
          </div>
        </template>

        <div class="mt-8 p-4 bg-info/10 rounded-lg text-left">
          <h3 class="font-medium text-info mb-2">Coming Soon</h3>
          <p class="text-sm opacity-70">
            The composition editor will feature a visual canvas where you can drag and drop
            characters, adjust positioning, and preview your scenes in real-time.
          </p>
        </div>
      </div>
    </div>
  </div>
</template>
