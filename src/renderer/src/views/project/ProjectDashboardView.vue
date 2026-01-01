<script setup lang="ts">
import { computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { useProjectStore } from '@/stores/projectStore'
import { useCharacterStore } from '@/stores/characterStore'
import { useSceneStore } from '@/stores/sceneStore'

const router = useRouter()
const projectStore = useProjectStore()
const characterStore = useCharacterStore()
const sceneStore = useSceneStore()

/** Load data on mount */
onMounted(async () => {
  await Promise.all([
    characterStore.fetchCharacters({}, 1, 100),
    sceneStore.fetchScenes({}, 1, 100)
  ])
})

/** Stats */
const totalCharacters = computed(() => characterStore.characterCount)
const charactersWithRef = computed(() => characterStore.charactersWithReference.length)
const totalScenes = computed(() => sceneStore.sceneCount)
const scenesWithBg = computed(() => sceneStore.scenesWithImage.length)

/** Quick stats cards */
const statCards = computed(() => [
  {
    title: 'Characters',
    value: totalCharacters.value,
    subtitle: `${charactersWithRef.value} with reference sheets`,
    icon: 'users',
    color: 'primary',
    route: '/characters'
  },
  {
    title: 'Scenes',
    value: totalScenes.value,
    subtitle: `${scenesWithBg.value} with backgrounds`,
    icon: 'image',
    color: 'secondary',
    route: '/scenes'
  },
  {
    title: 'Compositions',
    value: 0,
    subtitle: 'Coming soon',
    icon: 'layers',
    color: 'accent',
    route: '/compositions'
  },
  {
    title: 'Passages',
    value: 0,
    subtitle: 'Twine/Chapbook ready',
    icon: 'book',
    color: 'info',
    route: '/narrative'
  }
])

/** Getting started steps */
const gettingStartedSteps = computed(() => [
  {
    step: 1,
    title: 'Create Characters',
    description: 'Add characters and generate reference sheets for consistent art.',
    done: totalCharacters.value > 0,
    route: '/characters',
    action: 'Create Character'
  },
  {
    step: 2,
    title: 'Generate Art',
    description: 'Generate reference sheets and sprite variants for your characters.',
    done: charactersWithRef.value > 0,
    route: '/characters',
    action: 'Generate Reference'
  },
  {
    step: 3,
    title: 'Create Scenes',
    description: 'Add background scenes and generate artwork.',
    done: totalScenes.value > 0 && scenesWithBg.value > 0,
    route: '/scenes',
    action: 'Create Scene'
  },
  {
    step: 4,
    title: 'Compose & Write',
    description: 'Combine characters and scenes, then write your story.',
    done: false,
    route: '/compositions',
    action: 'Start Composing'
  }
])

/** Current step (first incomplete) */
const currentStep = computed(() => {
  const incompleteStep = gettingStartedSteps.value.find(s => !s.done)
  return incompleteStep?.step ?? gettingStartedSteps.value.length
})

/** Navigate to route */
function navigateTo(path: string): void {
  router.push(path)
}
</script>

<template>
  <div class="flex-1 flex flex-col overflow-auto">
    <!-- Hero header -->
    <header class="bg-gradient-to-r from-primary/10 via-secondary/10 to-accent/10 px-8 py-10 border-b border-base-300">
      <div class="max-w-6xl mx-auto">
        <h1 class="text-3xl font-bold mb-2">Welcome to {{ projectStore.projectName }}</h1>
        <p class="text-lg opacity-70">Your visual novel project dashboard</p>
      </div>
    </header>

    <!-- Main content -->
    <div class="flex-1 px-8 py-6">
      <div class="max-w-6xl mx-auto space-y-8">
        <!-- Stats grid -->
        <section>
          <h2 class="text-lg font-semibold mb-4">Overview</h2>
          <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <button
              v-for="stat in statCards"
              :key="stat.title"
              class="card bg-base-200 shadow-sm hover:shadow-md hover:scale-[1.02] transition-all cursor-pointer text-left"
              @click="navigateTo(stat.route)"
            >
              <div class="card-body p-5">
                <div class="flex items-start justify-between">
                  <div>
                    <p class="text-sm opacity-70 mb-1">{{ stat.title }}</p>
                    <p class="text-3xl font-bold" :class="`text-${stat.color}`">{{ stat.value }}</p>
                    <p class="text-xs opacity-60 mt-1">{{ stat.subtitle }}</p>
                  </div>
                  <div class="w-12 h-12 rounded-xl flex items-center justify-center" :class="`bg-${stat.color}/10`">
                    <!-- Users icon -->
                    <svg v-if="stat.icon === 'users'" xmlns="http://www.w3.org/2000/svg" class="h-6 w-6" :class="`text-${stat.color}`" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" />
                    </svg>
                    <!-- Image icon -->
                    <svg v-else-if="stat.icon === 'image'" xmlns="http://www.w3.org/2000/svg" class="h-6 w-6" :class="`text-${stat.color}`" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                    </svg>
                    <!-- Layers icon -->
                    <svg v-else-if="stat.icon === 'layers'" xmlns="http://www.w3.org/2000/svg" class="h-6 w-6" :class="`text-${stat.color}`" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
                    </svg>
                    <!-- Book icon -->
                    <svg v-else-if="stat.icon === 'book'" xmlns="http://www.w3.org/2000/svg" class="h-6 w-6" :class="`text-${stat.color}`" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
                    </svg>
                  </div>
                </div>
              </div>
            </button>
          </div>
        </section>

        <!-- Getting Started -->
        <section>
          <h2 class="text-lg font-semibold mb-4">Getting Started</h2>
          <div class="card bg-base-200 shadow-sm">
            <div class="card-body p-6">
              <div class="flex items-center gap-4 mb-6">
                <div class="text-sm opacity-70">Progress</div>
                <div class="flex-1">
                  <progress
                    class="progress progress-primary w-full"
                    :value="currentStep - 1"
                    :max="gettingStartedSteps.length"
                  ></progress>
                </div>
                <div class="text-sm font-medium">
                  {{ currentStep - 1 }}/{{ gettingStartedSteps.length }} complete
                </div>
              </div>

              <div class="space-y-4">
                <div
                  v-for="step in gettingStartedSteps"
                  :key="step.step"
                  class="flex items-start gap-4 p-4 rounded-lg transition-colors"
                  :class="step.done ? 'bg-success/5' : step.step === currentStep ? 'bg-primary/5 border border-primary/20' : 'opacity-50'"
                >
                  <!-- Step indicator -->
                  <div
                    class="w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 font-bold text-sm"
                    :class="step.done ? 'bg-success text-success-content' : step.step === currentStep ? 'bg-primary text-primary-content' : 'bg-base-300'"
                  >
                    <svg v-if="step.done" xmlns="http://www.w3.org/2000/svg" class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7" />
                    </svg>
                    <span v-else>{{ step.step }}</span>
                  </div>

                  <!-- Content -->
                  <div class="flex-1">
                    <h3 class="font-medium" :class="step.done ? 'line-through opacity-60' : ''">{{ step.title }}</h3>
                    <p class="text-sm opacity-70 mt-1">{{ step.description }}</p>
                  </div>

                  <!-- Action -->
                  <button
                    v-if="!step.done && step.step === currentStep"
                    class="btn btn-primary btn-sm"
                    @click="navigateTo(step.route)"
                  >
                    {{ step.action }}
                  </button>
                  <button
                    v-else-if="!step.done"
                    class="btn btn-ghost btn-sm"
                    disabled
                  >
                    Locked
                  </button>
                </div>
              </div>
            </div>
          </div>
        </section>

        <!-- Quick Actions -->
        <section>
          <h2 class="text-lg font-semibold mb-4">Quick Actions</h2>
          <div class="flex flex-wrap gap-3">
            <button class="btn btn-primary gap-2" @click="navigateTo('/characters')">
              <svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M18 9v3m0 0v3m0-3h3m-3 0h-3m-2-5a4 4 0 11-8 0 4 4 0 018 0zM3 20a6 6 0 0112 0v1H3v-1z" />
              </svg>
              Add Character
            </button>
            <button class="btn btn-secondary gap-2" @click="navigateTo('/scenes')">
              <svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4v16m8-8H4" />
              </svg>
              Add Scene
            </button>
            <button class="btn btn-ghost gap-2" @click="navigateTo('/narrative')">
              <svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
              </svg>
              Import Twine Story
            </button>
          </div>
        </section>
      </div>
    </div>
  </div>
</template>
