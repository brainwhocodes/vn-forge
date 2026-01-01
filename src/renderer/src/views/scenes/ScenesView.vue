<script setup lang="ts">
import { onMounted, ref, computed } from 'vue'
import { useRouter } from 'vue-router'
import { useSceneStore } from '@/stores/sceneStore'
import { SceneCard, SceneForm } from '@/components/scene'
import { PageHeader, SearchInput, LoadingSpinner, EmptyState, NoResults } from '@/components/ui'
import { useConfirmDialog, useToast } from '@/composables'

const router = useRouter()
const sceneStore = useSceneStore()
const { confirmDelete: showDeleteConfirm, setLoading: setDeleteLoading } = useConfirmDialog()
const { error: showError } = useToast()

/** Modal state */
const showCreateModal = ref(false)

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
async function handleDeleteRequest(sceneId: string): Promise<void> {
  const scene = sceneStore.scenes.get(sceneId)
  if (!scene) return

  const confirmed = await showDeleteConfirm({
    title: 'Delete Scene',
    message: `Are you sure you want to delete "${scene.name}"? This will also delete all generated versions. This action cannot be undone.`
  })

  if (confirmed) {
    try {
      setDeleteLoading(true)
      await sceneStore.deleteScene(sceneId)
    } catch (error) {
      showError(`Failed to delete scene: ${error}`)
    } finally {
      setDeleteLoading(false)
    }
  }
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

/** Scene icon path */
const sceneIcon = 'M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z'
</script>

<template>
  <div class="flex-1 flex flex-col p-6 overflow-hidden min-h-0">
    <!-- Header -->
    <PageHeader
      title="Scenes"
      subtitle="Generate and manage background scenes"
    >
      <template #actions>
        <button class="btn btn-primary" @click="showCreateModal = true">
          <svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5 mr-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4v16m8-8H4" />
          </svg>
          New Scene
        </button>
      </template>
    </PageHeader>

    <!-- Search and filters -->
    <div class="flex gap-4 mb-6">
      <SearchInput v-model="searchQuery" placeholder="Search scenes..." />
      <div class="badge badge-lg badge-ghost self-center">
        {{ sceneStore.sceneCount }} scene{{ sceneStore.sceneCount !== 1 ? 's' : '' }}
      </div>
    </div>

    <!-- Loading state -->
    <LoadingSpinner v-if="sceneStore.isLoading && sceneStore.sceneCount === 0" />

    <!-- Empty state -->
    <EmptyState
      v-else-if="sceneStore.sceneCount === 0"
      title="No Scenes Yet"
      description="Create background scenes for your visual novel. Use AI to generate unique environments like classrooms, forests, cities, and more."
      :icon="sceneIcon"
    >
      <button class="btn btn-primary" @click="showCreateModal = true">
        <svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5 mr-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4v16m8-8H4" />
        </svg>
        Create Your First Scene
      </button>
    </EmptyState>

    <!-- No results state -->
    <NoResults v-else-if="filteredScenes.length === 0 && searchQuery" :query="searchQuery" />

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
  </div>
</template>
