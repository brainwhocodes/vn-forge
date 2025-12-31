<script setup lang="ts">
import { onMounted, ref, computed } from 'vue'
import { useRouter } from 'vue-router'
import { useCharacterStore } from '@/stores/characterStore'
import { CharacterCard, CharacterForm } from '@/components/character'

const router = useRouter()
const characterStore = useCharacterStore()

/** Modal state */
const showCreateModal = ref(false)
const showDeleteModal = ref(false)
const characterToDelete = ref<string | null>(null)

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
function handleDeleteRequest(characterId: string): void {
  characterToDelete.value = characterId
  showDeleteModal.value = true
}

/** Confirm delete */
async function confirmDelete(): Promise<void> {
  if (!characterToDelete.value) return

  await characterStore.deleteCharacter(characterToDelete.value)
  showDeleteModal.value = false
  characterToDelete.value = null
}

/** Cancel delete */
function cancelDelete(): void {
  showDeleteModal.value = false
  characterToDelete.value = null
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

/** Get character name for delete modal */
const deleteCharacterName = computed(() => {
  if (!characterToDelete.value) return ''
  return characterStore.characters.get(characterToDelete.value)?.name ?? ''
})
</script>

<template>
  <div class="flex-1 flex flex-col p-6">
    <!-- Header -->
    <div class="flex items-center justify-between mb-6">
      <div>
        <h1 class="text-2xl font-bold">Characters</h1>
        <p class="text-sm opacity-70 mt-1">
          Manage your visual novel characters
        </p>
      </div>
      <button class="btn btn-primary" @click="showCreateModal = true">
        <svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5 mr-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4v16m8-8H4" />
        </svg>
        New Character
      </button>
    </div>

    <!-- Search and filters -->
    <div class="flex gap-4 mb-6">
      <div class="form-control flex-1">
        <div class="input-group">
          <span class="bg-base-200">
            <svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
          </span>
          <input
            v-model="searchQuery"
            type="text"
            placeholder="Search characters..."
            class="input input-bordered flex-1"
          />
        </div>
      </div>
      <div class="badge badge-lg badge-ghost self-center">
        {{ characterStore.characterCount }} character{{ characterStore.characterCount !== 1 ? 's' : '' }}
      </div>
    </div>

    <!-- Loading state -->
    <div v-if="characterStore.isLoading && characterStore.characterCount === 0" class="flex-1 flex items-center justify-center">
      <span class="loading loading-spinner loading-lg text-primary"></span>
    </div>

    <!-- Empty state -->
    <div v-else-if="characterStore.characterCount === 0" class="flex-1 flex items-center justify-center">
      <div class="text-center">
        <svg xmlns="http://www.w3.org/2000/svg" class="h-24 w-24 mx-auto mb-6 opacity-20" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
        </svg>
        <h2 class="text-xl font-semibold mb-2">No characters yet</h2>
        <p class="opacity-70 mb-6">Create your first character to get started</p>
        <button class="btn btn-primary" @click="showCreateModal = true">
          <svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5 mr-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4v16m8-8H4" />
          </svg>
          Create Character
        </button>
      </div>
    </div>

    <!-- No results state -->
    <div v-else-if="filteredCharacters.length === 0 && searchQuery" class="flex-1 flex items-center justify-center">
      <div class="text-center">
        <svg xmlns="http://www.w3.org/2000/svg" class="h-16 w-16 mx-auto mb-4 opacity-30" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
        </svg>
        <h2 class="text-lg font-medium mb-2">No results found</h2>
        <p class="opacity-70">No characters match "{{ searchQuery }}"</p>
      </div>
    </div>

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

    <!-- Error toast -->
    <div v-if="characterStore.error" class="toast toast-end">
      <div class="alert alert-error">
        <svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" />
        </svg>
        <span>{{ characterStore.error }}</span>
        <button class="btn btn-ghost btn-xs" @click="characterStore.clearError">
          Dismiss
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

    <!-- Delete confirmation modal -->
    <dialog class="modal" :class="{ 'modal-open': showDeleteModal }">
      <div class="modal-box">
        <h3 class="text-lg font-bold">Delete Character</h3>
        <p class="py-4">
          Are you sure you want to delete <strong>{{ deleteCharacterName }}</strong>?
          This will also delete all versions and variants. This action cannot be undone.
        </p>
        <div class="modal-action">
          <button class="btn btn-ghost" @click="cancelDelete">Cancel</button>
          <button class="btn btn-error" @click="confirmDelete">
            <span v-if="characterStore.isLoading" class="loading loading-spinner loading-sm"></span>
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
