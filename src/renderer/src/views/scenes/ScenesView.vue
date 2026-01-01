<script setup lang="ts">
import { onMounted, ref, computed } from 'vue'
import { useRouter } from 'vue-router'
import { useSceneStore } from '@/stores/sceneStore'
import { SceneCard, SceneForm } from '@/components/scene'

const router = useRouter()
const sceneStore = useSceneStore()

/** Modal state */
const showCreateModal = ref(false)
const showDeleteModal = ref(false)
const sceneToDelete = ref<string | null>(null)

/** Search query */
const searchQuery = ref('')

/** Filtered scenes */
const filteredScenes = computed(() => {
  const query = searchQuery.value.toLowerCase().trim()
  if (!query) {
    return sceneStore.scenesSortedByUpdated
  }
  return sceneStore.scenesSortedByUpdated.filter(
    (s) =>
      s.name.toLowerCase().includes(query) ||
      s.description?.toLowerCase().includes(query)
  )
})

/** Load scenes on mount */
onMounted(async () => {
  await sceneStore.fetchScenes()
})

/** Handle scene select - navigate to detail view */
function handleSelect(sceneId: string): void {
  router.push({ name: 'scene-detail', params: { sceneId } })
}

/** Handle edit - navigate to detail view */
function handleEdit(sceneId: string): void {
  router.push({ name: 'scene-detail', params: { sceneId } })
}

/** Handle delete request */
function handleDeleteRequest(sceneId: string): void {
  sceneToDelete.value = sceneId
  showDeleteModal.value = true
}

/** Confirm delete */
async function confirmDelete(): Promise<void> {
  if (!sceneToDelete.value) return

  await sceneStore.deleteScene(sceneToDelete.value)
  showDeleteModal.value = false
  sceneToDelete.value = null
}

/** Cancel delete */
function cancelDelete(): void {
  showDeleteModal.value = false
  sceneToDelete.value = null
}

/** Handle create submit */
async function handleCreateSubmit(data: { name: string; description?: string }): Promise<void> {
  const scene = await sceneStore.createScene(data.name, data.description)
  showCreateModal.value = false

  // Navigate to the new scene
  router.push({ name: 'scene-detail', params: { sceneId: scene.id } })
}

/** Cancel create */
function handleCreateCancel(): void {
  showCreateModal.value = false
}

/** Load more scenes */
async function loadMore(): Promise<void> {
  await sceneStore.loadMore()
}

/** Get scene name for delete modal */
const deleteSceneName = computed(() => {
  if (!sceneToDelete.value) return ''
  return sceneStore.scenes.get(sceneToDelete.value)?.name ?? ''
})
</script>

<template>
  <div class="flex-1 flex flex-col p-6 overflow-hidden min-h-0">
    <!-- Header -->
    <div class="flex items-center justify-between mb-6">
      <div>
        <h1 class="text-2xl font-bold">Scenes</h1>
        <p class="text-sm opacity-70 mt-1">
          Generate and manage background scenes
        </p>
      </div>
      <button class="btn btn-primary" @click="showCreateModal = true">
        <svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5 mr-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4v16m8-8H4" />
        </svg>
        New Scene
      </button>
    </div>

    <!-- Search and filters -->
    <div class="flex gap-4 mb-6">
      <label class="input input-bordered flex items-center gap-2 flex-1">
        <svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5 opacity-70" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
        </svg>
        <input
          v-model="searchQuery"
          type="text"
          placeholder="Search scenes..."
          class="grow"
        />
      </label>
      <div class="badge badge-lg badge-ghost self-center">
        {{ sceneStore.sceneCount }} scene{{ sceneStore.sceneCount !== 1 ? 's' : '' }}
      </div>
    </div>

    <!-- Loading state -->
    <div v-if="sceneStore.isLoading && sceneStore.sceneCount === 0" class="flex-1 flex items-center justify-center">
      <span class="loading loading-spinner loading-lg text-primary"></span>
    </div>

    <!-- Empty state -->
    <div v-else-if="sceneStore.sceneCount === 0" class="flex-1 flex items-center justify-center">
      <div class="text-center max-w-md">
        <div class="w-24 h-24 mx-auto mb-6 rounded-full bg-base-200 flex items-center justify-center">
          <svg xmlns="http://www.w3.org/2000/svg" class="h-12 w-12 opacity-40" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
          </svg>
        </div>
        <h2 class="text-xl font-semibold mb-2">No Scenes Yet</h2>
        <p class="text-base-content/60 mb-6">
          Create background scenes for your visual novel. Use AI to generate unique environments
          like classrooms, forests, cities, and more.
        </p>
        <button class="btn btn-primary" @click="showCreateModal = true">
          <svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5 mr-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4v16m8-8H4" />
          </svg>
          Create Your First Scene
        </button>
      </div>
    </div>

    <!-- No results state -->
    <div v-else-if="filteredScenes.length === 0 && searchQuery" class="flex-1 flex items-center justify-center">
      <div class="text-center">
        <svg xmlns="http://www.w3.org/2000/svg" class="h-16 w-16 mx-auto mb-4 opacity-30" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
        </svg>
        <h2 class="text-lg font-medium mb-2">No results found</h2>
        <p class="opacity-70">No scenes match "{{ searchQuery }}"</p>
      </div>
    </div>

    <!-- Scene grid -->
    <div v-else class="flex-1 overflow-auto">
      <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
        <SceneCard
          v-for="scene in filteredScenes"
          :key="scene.id"
          :scene="scene"
          :selected="sceneStore.selectedSceneId === scene.id"
          @select="handleSelect"
          @edit="handleEdit"
          @delete="handleDeleteRequest"
        />
      </div>

      <!-- Load more -->
      <div v-if="sceneStore.listState.hasMore" class="flex justify-center mt-6">
        <button
          class="btn btn-ghost"
          :disabled="sceneStore.isLoading"
          @click="loadMore"
        >
          <span v-if="sceneStore.isLoading" class="loading loading-spinner loading-sm"></span>
          Load More
        </button>
      </div>
    </div>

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

    <!-- Create modal -->
    <dialog class="modal" :class="{ 'modal-open': showCreateModal }">
      <div class="modal-box">
        <SceneForm
          :is-loading="sceneStore.isLoading"
          @submit="handleCreateSubmit"
          @cancel="handleCreateCancel"
        />
      </div>
      <form method="dialog" class="modal-backdrop">
        <button @click="handleCreateCancel">close</button>
      </form>
    </dialog>

    <!-- Delete confirmation modal -->
    <dialog class="modal" :class="{ 'modal-open': showDeleteModal }">
      <div class="modal-box">
        <h3 class="text-lg font-bold">Delete Scene</h3>
        <p class="py-4">
          Are you sure you want to delete <strong>{{ deleteSceneName }}</strong>?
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
  </div>
</template>
