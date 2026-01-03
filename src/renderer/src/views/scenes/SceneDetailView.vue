<script setup lang="ts">
import { onMounted, ref, computed, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useSceneStore } from '@/stores/sceneStore'
import { useProjectStore } from '@/stores/projectStore'
import { SceneForm } from '@/components/scene'
import Breadcrumbs from '@/components/ui/Breadcrumbs.vue'
import { ImagePreview, ImageLightbox } from '@/components/ui'
import type { ScenePromptParams } from '@shared/types/ai'

const route = useRoute()
const router = useRouter()
const sceneStore = useSceneStore()
const projectStore = useProjectStore()

/** Route params */
const sceneId = computed(() => route.params.sceneId as string)

/** Modal states */
const showEditModal = ref(false)
const showDeleteModal = ref(false)
const showDeleteVersionModal = ref(false)
const versionToDelete = ref<string | null>(null)

/** Version lightbox state */
const versionLightboxUrl = ref<string | null>(null)
const versionLightboxAlt = ref<string>('')

function openVersionLightbox(assetPath: string, versionNumber: number): void {
  versionLightboxUrl.value = `asset://project/${assetPath}`
  versionLightboxAlt.value = `Version ${versionNumber}`
}

function closeVersionLightbox(): void {
  versionLightboxUrl.value = null
}

/** Generation form state */
const showGenerationForm = ref(false)
const generationParams = ref({
  style: 'anime' as const,
  locationType: 'interior_school' as const,
  locationDetails: '',
  timeOfDay: 'afternoon' as const,
  weather: 'clear' as const,
  mood: 'peaceful' as const,
  additionalElements: ''
})

/** Current scene */
const scene = computed(() => sceneStore.selectedScene)

/** Breadcrumbs */
const breadcrumbItems = computed(() => [
  { label: 'Dashboard', path: '/project' },
  { label: 'Scenes', path: '/scenes' },
  { label: scene.value?.name ?? 'Scene' }
])

/** Current active version */
const activeVersion = computed(() => {
  if (!scene.value?.versions) return scene.value?.currentVersion
  return scene.value.versions[0]
})

/** Scene background URL - uses asset:// protocol for secure local file access */
const backgroundUrl = computed(() => {
  if (scene.value?.currentVersion?.asset?.path) {
    return `asset://project/${scene.value.currentVersion.asset.path}`
  }
  return null
})

/** Load scene */
async function loadScene(): Promise<void> {
  const s = await sceneStore.getScene(sceneId.value, true)
  if (s) {
    sceneStore.selectScene(s.id)
  }
}

/** Navigate back */
function goBack(): void {
  router.push({ name: 'scenes' })
}

/** Handle edit submit */
async function handleEditSubmit(data: { name: string; description?: string }): Promise<void> {
  await sceneStore.updateScene(sceneId.value, data)
  showEditModal.value = false
}

/** Handle edit cancel */
function handleEditCancel(): void {
  showEditModal.value = false
}

/** Handle generate submit */
async function handleGenerateSubmit(): Promise<void> {
  // Build setting description from location details and additional elements
  const settingParts: string[] = []
  if (generationParams.value.locationDetails) {
    settingParts.push(generationParams.value.locationDetails)
  }
  if (generationParams.value.additionalElements) {
    settingParts.push(generationParams.value.additionalElements)
  }
  const setting = settingParts.length > 0
    ? settingParts.join('. ')
    : `A ${generationParams.value.locationType.replace(/_/g, ' ')} scene`

  const params: ScenePromptParams = {
    type: 'scene',
    style: generationParams.value.style,
    scene: {
      name: scene.value?.name ?? 'Scene',
      locationType: generationParams.value.locationType,
      setting
    },
    timeOfDay: generationParams.value.timeOfDay,
    weather: generationParams.value.weather,
    mood: generationParams.value.mood
  }

  await sceneStore.generateBackground(sceneId.value, params)
  showGenerationForm.value = false
  // Reload to get updated version
  await loadScene()
}

/** Handle version delete request */
function handleVersionDeleteRequest(versionId: string): void {
  versionToDelete.value = versionId
  showDeleteVersionModal.value = true
}

/** Confirm version delete */
async function confirmVersionDelete(): Promise<void> {
  if (!versionToDelete.value) return

  await sceneStore.deleteVersion(sceneId.value, versionToDelete.value)
  showDeleteVersionModal.value = false
  versionToDelete.value = null
  // Reload scene
  await loadScene()
}

/** Cancel version delete */
function cancelVersionDelete(): void {
  showDeleteVersionModal.value = false
  versionToDelete.value = null
}

/** Confirm scene delete */
async function confirmDelete(): Promise<void> {
  await sceneStore.deleteScene(sceneId.value)
  showDeleteModal.value = false
  router.push({ name: 'scenes' })
}

/** Cancel scene delete */
function cancelDelete(): void {
  showDeleteModal.value = false
}

/** Format date for display */
function formatDate(dateStr: string): string {
  const date = new Date(dateStr)
  return date.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  })
}

/** Load on mount */
onMounted(async () => {
  // Ensure project store is synced
  if (!projectStore.projectPath) {
    await projectStore.fetchCurrentProject()
  }
  loadScene()
})

/** Reload when scene ID changes */
watch(sceneId, () => {
  loadScene()
})
</script>

<template>
  <div class="flex-1 flex flex-col overflow-hidden min-h-0">
    <!-- Loading state -->
    <div v-if="sceneStore.isLoading && !scene" class="flex-1 flex items-center justify-center">
      <span class="loading loading-spinner loading-lg text-primary"></span>
    </div>

    <!-- Not found state -->
    <div v-else-if="!scene" class="flex-1 flex items-center justify-center">
      <div class="text-center">
        <svg xmlns="http://www.w3.org/2000/svg" class="h-16 w-16 mx-auto mb-4 opacity-30" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M9.172 16.172a4 4 0 015.656 0M9 10h.01M15 10h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
        <h2 class="text-lg font-medium mb-2">Scene not found</h2>
        <button class="btn btn-primary" @click="goBack">Back to Scenes</button>
      </div>
    </div>

    <!-- Scene detail -->
    <template v-else>
      <!-- Header -->
      <header class="bg-base-200 border-b border-base-300 px-6 py-4">
        <!-- Breadcrumbs -->
        <Breadcrumbs :items="breadcrumbItems" class="mb-2" />

        <div class="flex items-center gap-4">
          <button class="btn btn-ghost btn-sm" @click="goBack">
            <svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 19l-7-7 7-7" />
            </svg>
          </button>
          <div class="flex-1">
            <h1 class="text-xl font-bold">{{ scene.name }}</h1>
            <p v-if="scene.description" class="text-sm opacity-70 truncate">
              {{ scene.description }}
            </p>
          </div>
          <div class="flex gap-2">
            <button class="btn btn-ghost btn-sm" @click="showEditModal = true">
              <svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
              </svg>
              Edit
            </button>
            <button class="btn btn-ghost btn-sm text-error" @click="showDeleteModal = true">
              <svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
              </svg>
              Delete
            </button>
          </div>
        </div>
      </header>

      <!-- Main content -->
      <div class="flex-1 flex overflow-hidden">
        <!-- Left panel - Background preview -->
        <div class="w-96 bg-base-200 border-r border-base-300 p-4 overflow-auto">
          <h3 class="font-medium mb-3">Background Image</h3>
          <ImagePreview
            :src="backgroundUrl"
            :alt="scene.name"
            aspect-ratio="video"
            empty-text="No image generated"
            empty-icon="scene"
            class="mb-4"
          />

          <!-- Stats -->
          <div class="space-y-2 text-sm">
            <div class="flex justify-between">
              <span class="opacity-70">Versions</span>
              <span>{{ scene.versions?.length ?? 0 }}</span>
            </div>
            <div class="flex justify-between">
              <span class="opacity-70">Compositions</span>
              <span>{{ scene.compositionCount ?? 0 }}</span>
            </div>
          </div>

          <!-- Next Steps -->
          <div class="mt-4 p-4 bg-secondary/10 rounded-lg border border-secondary/20">
            <h4 class="font-medium text-secondary mb-2 flex items-center gap-2">
              <svg xmlns="http://www.w3.org/2000/svg" class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13 7l5 5m0 0l-5 5m5-5H6" />
              </svg>
              Next Steps
            </h4>
            <!-- No background -->
            <div v-if="!backgroundUrl" class="text-sm">
              <p class="opacity-80 mb-2">Generate a background image for this scene.</p>
              <button class="btn btn-secondary btn-sm" @click="showGenerationForm = true">
                Generate Background
              </button>
            </div>
            <!-- Has background -->
            <div v-else class="text-sm">
              <p class="opacity-80 mb-2">This scene is ready! Add characters to create a composition.</p>
              <router-link to="/compositions" class="btn btn-secondary btn-sm">
                Go to Compositions
              </router-link>
            </div>
          </div>

          <!-- Quick Actions -->
          <div class="mt-4 space-y-2">
            <h4 class="text-xs font-medium opacity-60 uppercase tracking-wider">Quick Actions</h4>
            <router-link
              to="/compositions"
              class="flex items-center gap-2 p-2 rounded-lg bg-base-100 hover:bg-base-300 transition-colors text-sm"
            >
              <svg xmlns="http://www.w3.org/2000/svg" class="h-4 w-4 text-accent" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4v16m8-8H4" />
              </svg>
              <span>Create Composition</span>
            </router-link>
            <router-link
              to="/characters"
              class="flex items-center gap-2 p-2 rounded-lg bg-base-100 hover:bg-base-300 transition-colors text-sm"
            >
              <svg xmlns="http://www.w3.org/2000/svg" class="h-4 w-4 text-primary" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M18 9v3m0 0v3m0-3h3m-3 0h-3m-2-5a4 4 0 11-8 0 4 4 0 018 0zM3 20a6 6 0 0112 0v1H3v-1z" />
              </svg>
              <span>Add Character</span>
            </router-link>
            <router-link
              to="/narrative"
              class="flex items-center gap-2 p-2 rounded-lg bg-base-100 hover:bg-base-300 transition-colors text-sm"
            >
              <svg xmlns="http://www.w3.org/2000/svg" class="h-4 w-4 text-info" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
              </svg>
              <span>Link to Passage</span>
            </router-link>
          </div>

          <!-- Generate button -->
          <button
            class="btn btn-primary w-full mt-4"
            :disabled="sceneStore.isGenerating"
            @click="showGenerationForm = true"
          >
            <span v-if="sceneStore.isGenerating" class="loading loading-spinner loading-sm"></span>
            <svg v-else xmlns="http://www.w3.org/2000/svg" class="h-5 w-5 mr-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
            </svg>
            {{ backgroundUrl ? 'Regenerate' : 'Generate Background' }}
          </button>
        </div>

        <!-- Right panel - Generation form / Version history -->
        <div class="flex-1 flex flex-col overflow-hidden">
          <!-- Generation form -->
          <div v-if="showGenerationForm" class="flex-1 overflow-auto p-6">
            <div class="max-w-2xl">
              <h3 class="text-lg font-bold mb-4">Generate Background</h3>
              <p class="text-sm opacity-70 mb-6">
                Configure the scene parameters below to generate a background image.
              </p>

              <div class="space-y-4">
                <!-- Art Style -->
                <div class="form-control">
                  <label class="label">
                    <span class="label-text">Art Style</span>
                  </label>
                  <select v-model="generationParams.style" class="select select-bordered w-full">
                    <option value="anime">Anime</option>
                    <option value="manga">Manga</option>
                    <option value="visual_novel">Visual Novel</option>
                    <option value="semi_realistic">Semi-Realistic</option>
                    <option value="painterly">Painterly</option>
                    <option value="cel_shaded">Cel Shaded</option>
                    <option value="watercolor">Watercolor</option>
                  </select>
                </div>

                <!-- Location Type -->
                <div class="form-control">
                  <label class="label">
                    <span class="label-text">Location Type</span>
                  </label>
                  <select v-model="generationParams.locationType" class="select select-bordered w-full">
                    <optgroup label="Interior">
                      <option value="interior_home">Home</option>
                      <option value="interior_school">School</option>
                      <option value="interior_office">Office</option>
                      <option value="interior_shop">Shop</option>
                      <option value="interior_restaurant">Restaurant</option>
                      <option value="interior_fantasy">Fantasy Interior</option>
                    </optgroup>
                    <optgroup label="Exterior">
                      <option value="exterior_urban">Urban</option>
                      <option value="exterior_suburban">Suburban</option>
                      <option value="exterior_rural">Rural</option>
                      <option value="exterior_nature">Nature</option>
                      <option value="exterior_fantasy">Fantasy Exterior</option>
                    </optgroup>
                    <option value="abstract">Abstract</option>
                  </select>
                </div>

                <!-- Location Details -->
                <div class="form-control">
                  <label class="label">
                    <span class="label-text">Location Details</span>
                    <span class="label-text-alt opacity-60">Optional</span>
                  </label>
                  <input
                    v-model="generationParams.locationDetails"
                    type="text"
                    placeholder="e.g., cherry blossom trees, modern architecture"
                    class="input input-bordered w-full"
                  />
                </div>

                <!-- Time of Day -->
                <div class="form-control">
                  <label class="label">
                    <span class="label-text">Time of Day</span>
                  </label>
                  <select v-model="generationParams.timeOfDay" class="select select-bordered w-full">
                    <option value="dawn">Dawn</option>
                    <option value="morning">Morning</option>
                    <option value="noon">Noon</option>
                    <option value="afternoon">Afternoon</option>
                    <option value="sunset">Sunset</option>
                    <option value="dusk">Dusk</option>
                    <option value="evening">Evening</option>
                    <option value="night">Night</option>
                    <option value="midnight">Midnight</option>
                  </select>
                </div>

                <!-- Weather -->
                <div class="form-control">
                  <label class="label">
                    <span class="label-text">Weather</span>
                  </label>
                  <select v-model="generationParams.weather" class="select select-bordered w-full">
                    <option value="clear">Clear</option>
                    <option value="cloudy">Cloudy</option>
                    <option value="overcast">Overcast</option>
                    <option value="rainy">Rainy</option>
                    <option value="stormy">Stormy</option>
                    <option value="snowy">Snowy</option>
                    <option value="foggy">Foggy</option>
                    <option value="windy">Windy</option>
                  </select>
                </div>

                <!-- Mood -->
                <div class="form-control">
                  <label class="label">
                    <span class="label-text">Mood</span>
                  </label>
                  <select v-model="generationParams.mood" class="select select-bordered w-full">
                    <option value="peaceful">Peaceful</option>
                    <option value="cheerful">Cheerful</option>
                    <option value="romantic">Romantic</option>
                    <option value="melancholic">Melancholic</option>
                    <option value="tense">Tense</option>
                    <option value="mysterious">Mysterious</option>
                    <option value="ominous">Ominous</option>
                    <option value="energetic">Energetic</option>
                    <option value="nostalgic">Nostalgic</option>
                  </select>
                </div>

                <!-- Additional Elements -->
                <div class="form-control">
                  <label class="label">
                    <span class="label-text">Additional Elements</span>
                    <span class="label-text-alt opacity-60">Optional</span>
                  </label>
                  <textarea
                    v-model="generationParams.additionalElements"
                    class="textarea textarea-bordered h-24"
                    placeholder="Add any specific elements you want in the scene..."
                  ></textarea>
                </div>

                <!-- Actions -->
                <div class="flex justify-end gap-2 pt-4">
                  <button
                    type="button"
                    class="btn btn-ghost"
                    :disabled="sceneStore.isGenerating"
                    @click="showGenerationForm = false"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    class="btn btn-primary"
                    :disabled="sceneStore.isGenerating"
                    @click="handleGenerateSubmit"
                  >
                    <span v-if="sceneStore.isGenerating" class="loading loading-spinner loading-sm"></span>
                    Generate
                  </button>
                </div>
              </div>
            </div>
          </div>

          <!-- Version history -->
          <div v-else class="flex-1 overflow-auto p-6">
            <h3 class="text-lg font-bold mb-4">Version History</h3>

            <div v-if="!scene.versions?.length" class="text-center py-12 opacity-60">
              <svg xmlns="http://www.w3.org/2000/svg" class="h-12 w-12 mx-auto mb-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              <p>No versions yet. Generate a background to get started.</p>
            </div>

            <div v-else class="space-y-4">
              <div
                v-for="version in scene.versions"
                :key="version.id"
                class="card bg-base-200 shadow-sm"
              >
                <div class="card-body p-4">
                  <div class="flex items-start gap-4">
                    <!-- Thumbnail with hover effect -->
                    <div
                      class="w-32 h-20 bg-base-300 rounded overflow-hidden flex-shrink-0 relative group cursor-pointer"
                      @click="version.asset?.path && openVersionLightbox(version.asset.path, version.version_number)"
                    >
                      <img
                        v-if="version.asset?.path"
                        :src="`asset://project/${version.asset.path}`"
                        :alt="`Version ${version.version_number}`"
                        class="w-full h-full object-cover transition-transform duration-200 group-hover:scale-110"
                      />
                      <!-- Hover overlay -->
                      <div
                        v-if="version.asset?.path"
                        class="absolute inset-0 bg-black/0 group-hover:bg-black/50 transition-all duration-200 flex items-center justify-center"
                      >
                        <svg xmlns="http://www.w3.org/2000/svg" class="h-6 w-6 text-white opacity-0 group-hover:opacity-100 transition-opacity duration-200" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0zM10 7v3m0 0v3m0-3h3m-3 0H7" />
                        </svg>
                      </div>
                    </div>
                    <!-- Info -->
                    <div class="flex-1">
                      <div class="flex items-center justify-between">
                        <h4 class="font-medium">Version {{ version.version_number }}</h4>
                        <button
                          class="btn btn-ghost btn-xs text-error"
                          @click="handleVersionDeleteRequest(version.id)"
                        >
                          Delete
                        </button>
                      </div>
                      <p class="text-sm opacity-70">
                        {{ formatDate(version.created_at) }}
                      </p>
                      <div class="flex gap-2 mt-2">
                        <span class="badge badge-ghost badge-sm">
                          {{ version.parsedPromptParams?.locationType }}
                        </span>
                        <span class="badge badge-ghost badge-sm">
                          {{ version.parsedPromptParams?.timeOfDay }}
                        </span>
                        <span class="badge badge-ghost badge-sm">
                          {{ version.parsedPromptParams?.weather }}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </template>

    <!-- Edit modal -->
    <dialog class="modal" :class="{ 'modal-open': showEditModal }">
      <div class="modal-box">
        <SceneForm
          :scene="scene"
          :is-loading="sceneStore.isLoading"
          @submit="handleEditSubmit"
          @cancel="handleEditCancel"
        />
      </div>
      <form method="dialog" class="modal-backdrop">
        <button @click="handleEditCancel">close</button>
      </form>
    </dialog>

    <!-- Delete scene modal -->
    <dialog class="modal" :class="{ 'modal-open': showDeleteModal }">
      <div class="modal-box">
        <h3 class="text-lg font-bold">Delete Scene</h3>
        <p class="py-4">
          Are you sure you want to delete <strong>{{ scene?.name }}</strong>?
          This will also delete all generated versions. This action cannot be undone.
        </p>
        <div class="modal-action">
          <button class="btn btn-ghost" @click="cancelDelete">Cancel</button>
          <button class="btn btn-error" @click="confirmDelete">
            <span v-if="sceneStore.isLoading" class="loading loading-spinner loading-sm"></span>
            Delete
          </button>
        </div>
      </div>
      <form method="dialog" class="modal-backdrop">
        <button @click="cancelDelete">close</button>
      </form>
    </dialog>

    <!-- Delete version modal -->
    <dialog class="modal" :class="{ 'modal-open': showDeleteVersionModal }">
      <div class="modal-box">
        <h3 class="text-lg font-bold">Delete Version</h3>
        <p class="py-4">
          Are you sure you want to delete this version? This action cannot be undone.
        </p>
        <div class="modal-action">
          <button class="btn btn-ghost" @click="cancelVersionDelete">Cancel</button>
          <button class="btn btn-error" @click="confirmVersionDelete">
            <span v-if="sceneStore.isLoading" class="loading loading-spinner loading-sm"></span>
            Delete
          </button>
        </div>
      </div>
      <form method="dialog" class="modal-backdrop">
        <button @click="cancelVersionDelete">close</button>
      </form>
    </dialog>

    <!-- Error toast -->
    <div v-if="sceneStore.error" class="toast toast-end">
      <div class="alert alert-error">
        <svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" />
        </svg>
        <span>{{ sceneStore.error }}</span>
        <button class="btn btn-ghost btn-xs" @click="sceneStore.clearError">
          Dismiss
        </button>
      </div>
    </div>

    <!-- Version lightbox -->
    <ImageLightbox
      :src="versionLightboxUrl"
      :alt="versionLightboxAlt"
      :is-open="!!versionLightboxUrl"
      @close="closeVersionLightbox"
    />
  </div>
</template>
