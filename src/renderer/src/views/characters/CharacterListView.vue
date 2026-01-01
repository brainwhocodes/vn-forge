<script setup lang="ts">
import { onMounted, ref, computed } from 'vue'
import { useRouter } from 'vue-router'
import { useCharacterStore } from '@/stores/characterStore'
import { CharacterCard, CharacterForm } from '@/components/character'
import { PageHeader, SearchInput, LoadingSpinner, EmptyState, NoResults } from '@/components/ui'
import { useConfirmDialog, useToast } from '@/composables'

const router = useRouter()
const characterStore = useCharacterStore()
const { confirmDelete: showDeleteConfirm, setLoading: setDeleteLoading } = useConfirmDialog()
const { error: showError } = useToast()

/** Modal state */
const showCreateModal = ref(false)

/** Search query */
const searchQuery = ref('')

/** Filtered characters */
const filteredCharacters = computed(() => {
  const query = searchQuery.value.toLowerCase().trim()
  if (!query) {
    return characterStore.charactersSortedByUpdated
  }
  return characterStore.charactersSortedByUpdated.filter(
    (c) =>
      c.name.toLowerCase().includes(query) ||
      c.description?.toLowerCase().includes(query)
  )
})

/** Load characters on mount */
onMounted(async () => {
  await characterStore.fetchCharacters()
})

/** Handle character select - navigate to detail view */
function handleSelect(characterId: string): void {
  router.push({ name: 'character-detail', params: { characterId } })
}

/** Handle edit - navigate to detail view */
function handleEdit(characterId: string): void {
  router.push({ name: 'character-detail', params: { characterId } })
}

/** Handle delete request */
async function handleDeleteRequest(characterId: string): Promise<void> {
  const character = characterStore.characters.get(characterId)
  if (!character) return

  const confirmed = await showDeleteConfirm({
    title: 'Delete Character',
    message: `Are you sure you want to delete "${character.name}"? This will also delete all versions and variants. This action cannot be undone.`
  })

  if (confirmed) {
    try {
      setDeleteLoading(true)
      await characterStore.deleteCharacter(characterId)
    } catch (error) {
      showError(`Failed to delete character: ${error}`)
    } finally {
      setDeleteLoading(false)
    }
  }
}

/** Handle create submit */
async function handleCreateSubmit(data: { name: string; description?: string }): Promise<void> {
  const character = await characterStore.createCharacter(data.name, data.description)
  showCreateModal.value = false

  // Navigate to the new character
  router.push({ name: 'character-detail', params: { characterId: character.id } })
}

/** Cancel create */
function handleCreateCancel(): void {
  showCreateModal.value = false
}

/** Load more characters */
async function loadMore(): Promise<void> {
  await characterStore.loadMore()
}

/** Character icon path */
const characterIcon = 'M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z'
</script>

<template>
  <div class="flex-1 flex flex-col p-6 overflow-hidden min-h-0">
    <!-- Header -->
    <PageHeader
      title="Characters"
      subtitle="Manage your visual novel characters"
    >
      <template #actions>
        <button class="btn btn-primary" @click="showCreateModal = true">
          <svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5 mr-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4v16m8-8H4" />
          </svg>
          New Character
        </button>
      </template>
    </PageHeader>

    <!-- Search and filters -->
    <div class="flex gap-4 mb-6">
      <SearchInput v-model="searchQuery" placeholder="Search characters..." />
      <div class="badge badge-lg badge-ghost self-center">
        {{ characterStore.characterCount }} character{{ characterStore.characterCount !== 1 ? 's' : '' }}
      </div>
    </div>

    <!-- Loading state -->
    <LoadingSpinner v-if="characterStore.isLoading && characterStore.characterCount === 0" />

    <!-- Empty state -->
    <EmptyState
      v-else-if="characterStore.characterCount === 0"
      title="No characters yet"
      description="Create your first character to get started"
      :icon="characterIcon"
    >
      <button class="btn btn-primary" @click="showCreateModal = true">
        <svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5 mr-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4v16m8-8H4" />
        </svg>
        Create Character
      </button>
    </EmptyState>

    <!-- No results state -->
    <NoResults v-else-if="filteredCharacters.length === 0 && searchQuery" :query="searchQuery" />

    <!-- Character grid -->
    <div v-else class="flex-1 overflow-auto">
      <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
        <CharacterCard
          v-for="character in filteredCharacters"
          :key="character.id"
          :character="character"
          :selected="characterStore.selectedCharacterId === character.id"
          @select="handleSelect"
          @edit="handleEdit"
          @delete="handleDeleteRequest"
        />
      </div>

      <!-- Load more -->
      <div v-if="characterStore.listState.hasMore" class="flex justify-center mt-6">
        <button
          class="btn btn-ghost"
          :disabled="characterStore.isLoading"
          @click="loadMore"
        >
          <span v-if="characterStore.isLoading" class="loading loading-spinner loading-sm"></span>
          Load More
        </button>
      </div>
    </div>

    <!-- Create modal -->
    <dialog class="modal" :class="{ 'modal-open': showCreateModal }">
      <div class="modal-box">
        <CharacterForm
          :is-loading="characterStore.isLoading"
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
