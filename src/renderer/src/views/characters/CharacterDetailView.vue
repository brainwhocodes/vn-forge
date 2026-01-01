<script setup lang="ts">
import { onMounted, ref, computed, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useCharacterStore } from '@/stores/characterStore'
import { useProjectStore } from '@/stores/projectStore'
import {
  CharacterForm,
  ReferenceSheetEditor,
  VariantNodeEditor,
  VersionTimeline
} from '@/components/character'
import Breadcrumbs from '@/components/ui/Breadcrumbs.vue'
import type {
  CharacterPromptParams,
  SpriteVariantType,
  SpriteVariantPromptParams,
  SpriteVariantWithDetails
} from '@shared/types'

const route = useRoute()
const router = useRouter()
const characterStore = useCharacterStore()
const projectStore = useProjectStore()

/** Route params */
const characterId = computed(() => route.params.characterId as string)

/** Active tab */
const activeTab = ref<'reference' | 'variants' | 'versions'>('reference')

/** Modal states */
const showEditModal = ref(false)
const showDeleteModal = ref(false)
const showDeleteVersionModal = ref(false)
const versionToDelete = ref<string | null>(null)

/** Current variants for active version */
const currentVariants = ref<SpriteVariantWithDetails[]>([])

/** Current character */
const character = computed(() => characterStore.selectedCharacter)

/** Breadcrumbs */
const breadcrumbItems = computed(() => [
  { label: 'Dashboard', path: '/project' },
  { label: 'Characters', path: '/characters' },
  { label: character.value?.name ?? 'Character' }
])

/** Current active version */
const activeVersion = computed(() => {
  if (!character.value?.versions) return null
  return character.value.versions.find((v) => v.is_active) ?? character.value.versions[0]
})

/** Reference sheet URL - uses asset:// protocol for secure local file access */
const referenceSheetUrl = computed(() => {
  if (character.value?.referenceSheetAsset?.path) {
    // Use custom asset:// protocol which is handled by main process
    return `asset://project/${character.value.referenceSheetAsset.path}`
  }
  return null
})

/** Load character and variants */
async function loadCharacter(): Promise<void> {
  const char = await characterStore.getCharacter(characterId.value, true, true)
  if (char) {
    characterStore.selectCharacter(char.id)
    // Load variants for active version
    if (activeVersion.value) {
      currentVariants.value = await characterStore.getVariants(activeVersion.value.id)
    }
  }
}

/** Navigate back */
function goBack(): void {
  router.push({ name: 'characters' })
}

/** Handle edit submit */
async function handleEditSubmit(data: { name: string; description?: string }): Promise<void> {
  await characterStore.updateCharacter(characterId.value, data)
  showEditModal.value = false
}

/** Handle edit cancel */
function handleEditCancel(): void {
  showEditModal.value = false
}

/** Handle reference generate */
async function handleGenerateReference(
  params: CharacterPromptParams,
  settings?: Record<string, unknown>
): Promise<void> {
  await characterStore.generateReference(characterId.value, params, settings)
  // Reload to get updated version
  await loadCharacter()
}

/** Handle reference cancel */
function handleReferenceCancel(): void {
  activeTab.value = 'reference'
}

/** Handle variant generate */
async function handleGenerateVariant(
  variantType: SpriteVariantType,
  name: string,
  params: SpriteVariantPromptParams,
  settings?: Record<string, unknown>
): Promise<void> {
  if (!activeVersion.value) return

  await characterStore.generateVariant(
    activeVersion.value.id,
    variantType,
    name,
    params,
    settings
  )
  // Reload variants
  currentVariants.value = await characterStore.getVariants(activeVersion.value.id)
}

/** Handle variant delete */
async function handleDeleteVariant(variantId: string): Promise<void> {
  await characterStore.deleteVariant(variantId)
  // Reload variants
  if (activeVersion.value) {
    currentVariants.value = await characterStore.getVariants(activeVersion.value.id)
  }
}

/** Handle version select */
async function handleVersionSelect(versionId: string): Promise<void> {
  currentVariants.value = await characterStore.getVariants(versionId)
}

/** Handle version delete request */
function handleVersionDeleteRequest(versionId: string): void {
  versionToDelete.value = versionId
  showDeleteVersionModal.value = true
}

/** Confirm version delete */
async function confirmVersionDelete(): Promise<void> {
  if (!versionToDelete.value) return

  await characterStore.deleteVersion(characterId.value, versionToDelete.value)
  showDeleteVersionModal.value = false
  versionToDelete.value = null
  // Reload character
  await loadCharacter()
}

/** Cancel version delete */
function cancelVersionDelete(): void {
  showDeleteVersionModal.value = false
  versionToDelete.value = null
}

/** Confirm character delete */
async function confirmDelete(): Promise<void> {
  await characterStore.deleteCharacter(characterId.value)
  showDeleteModal.value = false
  router.push({ name: 'characters' })
}

/** Cancel character delete */
function cancelDelete(): void {
  showDeleteModal.value = false
}

/** Load on mount */
onMounted(async () => {
  // Ensure project store is synced (needed if navigated directly to this view)
  if (!projectStore.projectPath) {
    await projectStore.fetchCurrentProject()
  }
  loadCharacter()
})

/** Reload when character ID changes */
watch(characterId, () => {
  loadCharacter()
})
</script>

<template>
  <div class="flex-1 flex flex-col overflow-hidden min-h-0">
    <!-- Loading state -->
    <div v-if="characterStore.isLoading && !character" class="flex-1 flex items-center justify-center">
      <span class="loading loading-spinner loading-lg text-primary"></span>
    </div>

    <!-- Not found state -->
    <div v-else-if="!character" class="flex-1 flex items-center justify-center">
      <div class="text-center">
        <svg xmlns="http://www.w3.org/2000/svg" class="h-16 w-16 mx-auto mb-4 opacity-30" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M9.172 16.172a4 4 0 015.656 0M9 10h.01M15 10h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
        <h2 class="text-lg font-medium mb-2">Character not found</h2>
        <button class="btn btn-primary" @click="goBack">Back to Characters</button>
      </div>
    </div>

    <!-- Character detail -->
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
            <h1 class="text-xl font-bold">{{ character.name }}</h1>
            <p v-if="character.description" class="text-sm opacity-70 truncate">
              {{ character.description }}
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
        <!-- Left panel - Reference preview -->
        <div class="w-80 bg-base-200 border-r border-base-300 p-4 overflow-auto">
          <h3 class="font-medium mb-3">Reference Sheet</h3>
          <div class="aspect-square bg-base-300 rounded-lg overflow-hidden mb-4">
            <img
              v-if="referenceSheetUrl"
              :src="referenceSheetUrl"
              :alt="character.name"
              class="w-full h-full object-cover"
            />
            <div v-else class="w-full h-full flex items-center justify-center">
              <div class="text-center opacity-50">
                <svg xmlns="http://www.w3.org/2000/svg" class="h-12 w-12 mx-auto mb-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                </svg>
                <p class="text-sm">No reference sheet</p>
              </div>
            </div>
          </div>

          <!-- Stats -->
          <div class="space-y-2 text-sm">
            <div class="flex justify-between">
              <span class="opacity-70">Versions</span>
              <span>{{ character.versions?.length ?? 0 }}</span>
            </div>
            <div class="flex justify-between">
              <span class="opacity-70">Variants</span>
              <span>{{ character.variantCount ?? 0 }}</span>
            </div>
          </div>

          <!-- Next Steps -->
          <div class="mt-6 p-4 bg-primary/10 rounded-lg border border-primary/20">
            <h4 class="font-medium text-primary mb-2 flex items-center gap-2">
              <svg xmlns="http://www.w3.org/2000/svg" class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13 7l5 5m0 0l-5 5m5-5H6" />
              </svg>
              Next Steps
            </h4>
            <!-- No reference sheet -->
            <div v-if="!referenceSheetUrl" class="text-sm">
              <p class="opacity-80 mb-2">Generate a reference sheet to unlock sprite variants.</p>
              <button class="btn btn-primary btn-sm" @click="activeTab = 'reference'">
                Generate Reference
              </button>
            </div>
            <!-- Has reference, no variants -->
            <div v-else-if="(character.variantCount ?? 0) === 0" class="text-sm">
              <p class="opacity-80 mb-2">Create sprite variants for different emotions and poses.</p>
              <button class="btn btn-primary btn-sm" @click="activeTab = 'variants'">
                Create Variants
              </button>
            </div>
            <!-- Has variants -->
            <div v-else class="text-sm">
              <p class="opacity-80 mb-2">This character is ready for compositions!</p>
              <router-link to="/compositions" class="btn btn-primary btn-sm">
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
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
              </svg>
              <span>Add to Composition</span>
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
        </div>

        <!-- Right panel - Tabs -->
        <div class="flex-1 flex flex-col overflow-hidden">
          <!-- Tabs -->
          <div class="tabs tabs-bordered px-6 pt-4">
            <button
              class="tab"
              :class="{ 'tab-active': activeTab === 'reference' }"
              @click="activeTab = 'reference'"
            >
              Reference
            </button>
            <button
              class="tab"
              :class="{ 'tab-active': activeTab === 'variants' }"
              @click="activeTab = 'variants'"
            >
              Variants
            </button>
            <button
              class="tab"
              :class="{ 'tab-active': activeTab === 'versions' }"
              @click="activeTab = 'versions'"
            >
              History
            </button>
          </div>

          <!-- Tab content -->
          <div class="flex-1 overflow-auto p-6">
            <!-- Reference tab -->
            <div v-if="activeTab === 'reference'">
              <ReferenceSheetEditor
                :character="character"
                :is-generating="characterStore.isGenerating"
                @generate="handleGenerateReference"
                @cancel="handleReferenceCancel"
              />
            </div>

            <!-- Variants tab -->
            <div v-else-if="activeTab === 'variants'">
              <div v-if="!activeVersion" class="text-center py-12 opacity-60">
                <p>Generate a reference sheet first to create variants</p>
              </div>
              <VariantNodeEditor
                v-else
                :character-version-id="activeVersion.id"
                :variants="currentVariants"
                :is-generating="characterStore.isGenerating"
                @generate="handleGenerateVariant"
                @delete="handleDeleteVariant"
              />
            </div>

            <!-- Versions tab -->
            <div v-else-if="activeTab === 'versions'">
              <VersionTimeline
                :versions="character.versions ?? []"
                :active-version-id="activeVersion?.id"
                @select="handleVersionSelect"
                @delete="handleVersionDeleteRequest"
              />
            </div>
          </div>
        </div>
      </div>
    </template>

    <!-- Edit modal -->
    <dialog class="modal" :class="{ 'modal-open': showEditModal }">
      <div class="modal-box">
        <CharacterForm
          :character="character"
          :is-loading="characterStore.isLoading"
          @submit="handleEditSubmit"
          @cancel="handleEditCancel"
        />
      </div>
      <form method="dialog" class="modal-backdrop">
        <button @click="handleEditCancel">close</button>
      </form>
    </dialog>

    <!-- Delete character modal -->
    <dialog class="modal" :class="{ 'modal-open': showDeleteModal }">
      <div class="modal-box">
        <h3 class="text-lg font-bold">Delete Character</h3>
        <p class="py-4">
          Are you sure you want to delete <strong>{{ character?.name }}</strong>?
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

    <!-- Delete version modal -->
    <dialog class="modal" :class="{ 'modal-open': showDeleteVersionModal }">
      <div class="modal-box">
        <h3 class="text-lg font-bold">Delete Version</h3>
        <p class="py-4">
          Are you sure you want to delete this version? This will also delete all variants
          associated with it. This action cannot be undone.
        </p>
        <div class="modal-action">
          <button class="btn btn-ghost" @click="cancelVersionDelete">Cancel</button>
          <button class="btn btn-error" @click="confirmVersionDelete">
            <span v-if="characterStore.isLoading" class="loading loading-spinner loading-sm"></span>
            Delete
          </button>
        </div>
      </div>
      <form method="dialog" class="modal-backdrop">
        <button @click="cancelVersionDelete">close</button>
      </form>
    </dialog>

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
  </div>
</template>
