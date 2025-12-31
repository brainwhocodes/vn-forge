<script setup lang="ts">
import { ref, computed } from 'vue'
import type {
  SpriteVariantWithDetails,
  SpriteVariantType,
  SpriteVariantPromptParams
} from '@shared/types'
import { useProjectStore } from '@/stores/projectStore'

const props = defineProps<{
  characterVersionId: string
  variants: SpriteVariantWithDetails[]
  isGenerating?: boolean
}>()

const projectStore = useProjectStore()

const emit = defineEmits<{
  generate: [
    variantType: SpriteVariantType,
    name: string,
    params: SpriteVariantPromptParams,
    settings?: Record<string, unknown>
  ]
  delete: [variantId: string]
}>()

/** Active tab */
const activeTab = ref<SpriteVariantType>('outfit')

/** New variant form state */
const showNewForm = ref(false)
const newName = ref('')
const newDescription = ref('')
const newSeed = ref<number | undefined>(undefined)
const useSeed = ref(false)

/** Variant type labels */
const variantTypeLabels: Record<SpriteVariantType, string> = {
  outfit: 'Outfits',
  emotion: 'Emotions',
  action: 'Actions'
}

/** Variant type icons */
const variantTypeIcons: Record<SpriteVariantType, string> = {
  outfit: 'M5 3v4M3 5h4M6 17v4m-2-2h4m5-16l2.286 6.857L21 12l-5.714 2.143L13 21l-2.286-6.857L5 12l5.714-2.143L13 3z',
  emotion: 'M14.828 14.828a4 4 0 01-5.656 0M9 10h.01M15 10h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z',
  action: 'M13 10V3L4 14h7v7l9-11h-7z'
}

/** Filtered variants for active tab */
const filteredVariants = computed(() => {
  return props.variants.filter((v) => v.variant_type === activeTab.value)
})

/** Placeholder prompts by variant type */
const promptPlaceholders: Record<SpriteVariantType, { name: string; description: string }> = {
  outfit: {
    name: 'e.g., School Uniform, Casual Wear, Battle Armor',
    description: 'Describe the outfit details...'
  },
  emotion: {
    name: 'e.g., Happy, Sad, Angry, Surprised',
    description: 'Describe the emotional expression...'
  },
  action: {
    name: 'e.g., Running, Attacking, Waving',
    description: 'Describe the action pose...'
  }
}

/** Get variant thumbnail URL */
function getVariantThumbnail(variant: SpriteVariantWithDetails): string | null {
  if (variant.asset?.path) {
    // Use custom asset:// protocol which is handled by main process
    return `asset://project/${variant.asset.path}`
  }
  return null
}

/** Switch tab */
function switchTab(type: SpriteVariantType): void {
  activeTab.value = type
  showNewForm.value = false
  resetForm()
}

/** Reset form */
function resetForm(): void {
  newName.value = ''
  newDescription.value = ''
  newSeed.value = undefined
  useSeed.value = false
}

/** Show new variant form */
function openNewForm(): void {
  resetForm()
  showNewForm.value = true
}

/** Cancel new variant form */
function cancelNewForm(): void {
  showNewForm.value = false
  resetForm()
}

/** Generate random seed */
function generateRandomSeed(): void {
  newSeed.value = Math.floor(Math.random() * 2147483647)
  useSeed.value = true
}

/** Handle generate */
function handleGenerate(): void {
  if (!newName.value.trim()) return

  const params: SpriteVariantPromptParams = {
    variantType: activeTab.value,
    description: newDescription.value.trim() || undefined
  }

  const settings: Record<string, unknown> = {}
  if (useSeed.value && newSeed.value !== undefined) {
    settings.seed = newSeed.value
  }

  emit(
    'generate',
    activeTab.value,
    newName.value.trim(),
    params,
    Object.keys(settings).length > 0 ? settings : undefined
  )

  // Reset form after submission
  showNewForm.value = false
  resetForm()
}

/** Handle delete */
function handleDelete(variantId: string): void {
  emit('delete', variantId)
}
</script>

<template>
  <div class="space-y-4">
    <!-- Header -->
    <div class="flex items-center justify-between">
      <h3 class="text-lg font-semibold">Sprite Variants</h3>
    </div>

    <!-- Tabs -->
    <div class="tabs tabs-boxed">
      <button
        v-for="type in (['outfit', 'emotion', 'action'] as SpriteVariantType[])"
        :key="type"
        class="tab gap-2"
        :class="{ 'tab-active': activeTab === type }"
        @click="switchTab(type)"
      >
        <svg xmlns="http://www.w3.org/2000/svg" class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" :d="variantTypeIcons[type]" />
        </svg>
        {{ variantTypeLabels[type] }}
        <span v-if="variants.filter(v => v.variant_type === type).length > 0" class="badge badge-sm">
          {{ variants.filter(v => v.variant_type === type).length }}
        </span>
      </button>
    </div>

    <!-- Variant Grid -->
    <div class="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
      <!-- Existing variants -->
      <div
        v-for="variant in filteredVariants"
        :key="variant.id"
        class="card bg-base-200 shadow-sm"
      >
        <figure class="h-24 bg-base-300 overflow-hidden">
          <img
            v-if="getVariantThumbnail(variant)"
            :src="getVariantThumbnail(variant)!"
            :alt="variant.name"
            class="w-full h-full object-cover"
          />
          <div v-else class="w-full h-full flex items-center justify-center">
            <svg xmlns="http://www.w3.org/2000/svg" class="h-8 w-8 opacity-30" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
            </svg>
          </div>
        </figure>
        <div class="card-body p-2">
          <h4 class="text-sm font-medium truncate">{{ variant.name }}</h4>
          <div class="flex justify-end">
            <button
              class="btn btn-ghost btn-xs text-error"
              title="Delete variant"
              @click="handleDelete(variant.id)"
            >
              <svg xmlns="http://www.w3.org/2000/svg" class="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
        </div>
      </div>

      <!-- Add new variant button -->
      <button
        v-if="!showNewForm"
        class="card bg-base-200 border-2 border-dashed border-base-300 hover:border-primary transition-colors h-36 flex items-center justify-center"
        :disabled="isGenerating"
        @click="openNewForm"
      >
        <div class="text-center opacity-60 hover:opacity-100 transition-opacity">
          <svg xmlns="http://www.w3.org/2000/svg" class="h-8 w-8 mx-auto mb-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4v16m8-8H4" />
          </svg>
          <span class="text-sm">Add {{ activeTab }}</span>
        </div>
      </button>
    </div>

    <!-- New variant form -->
    <div v-if="showNewForm" class="card bg-base-200 p-4 mt-4">
      <div class="space-y-4">
        <h4 class="font-medium">New {{ variantTypeLabels[activeTab].slice(0, -1) }}</h4>

        <!-- Name -->
        <div class="form-control">
          <label class="label">
            <span class="label-text">Name <span class="text-error">*</span></span>
          </label>
          <input
            v-model="newName"
            type="text"
            :placeholder="promptPlaceholders[activeTab].name"
            class="input input-bordered input-sm w-full"
            :disabled="isGenerating"
          />
        </div>

        <!-- Description -->
        <div class="form-control">
          <label class="label">
            <span class="label-text">Description</span>
          </label>
          <textarea
            v-model="newDescription"
            :placeholder="promptPlaceholders[activeTab].description"
            class="textarea textarea-bordered textarea-sm h-16"
            :disabled="isGenerating"
          ></textarea>
        </div>

        <!-- Seed -->
        <div class="form-control">
          <label class="label cursor-pointer justify-start gap-3">
            <input
              v-model="useSeed"
              type="checkbox"
              class="checkbox checkbox-sm"
              :disabled="isGenerating"
            />
            <span class="label-text">Use specific seed</span>
          </label>
          <div v-if="useSeed" class="flex gap-2">
            <input
              v-model.number="newSeed"
              type="number"
              placeholder="Seed value"
              class="input input-bordered input-sm flex-1"
              :disabled="isGenerating"
            />
            <button
              type="button"
              class="btn btn-ghost btn-sm"
              :disabled="isGenerating"
              @click="generateRandomSeed"
            >
              Random
            </button>
          </div>
        </div>

        <!-- Actions -->
        <div class="flex justify-end gap-2">
          <button
            type="button"
            class="btn btn-ghost btn-sm"
            :disabled="isGenerating"
            @click="cancelNewForm"
          >
            Cancel
          </button>
          <button
            type="button"
            class="btn btn-primary btn-sm"
            :disabled="isGenerating || !newName.trim()"
            @click="handleGenerate"
          >
            <span v-if="isGenerating" class="loading loading-spinner loading-sm"></span>
            {{ isGenerating ? 'Generating...' : 'Generate' }}
          </button>
        </div>
      </div>
    </div>

    <!-- Empty state -->
    <div v-if="filteredVariants.length === 0 && !showNewForm" class="text-center py-8 opacity-60">
      <svg xmlns="http://www.w3.org/2000/svg" class="h-12 w-12 mx-auto mb-4 opacity-50" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" :d="variantTypeIcons[activeTab]" />
      </svg>
      <p class="text-sm">No {{ variantTypeLabels[activeTab].toLowerCase() }} yet</p>
      <p class="text-xs mt-1">Click "Add {{ activeTab }}" to create one</p>
    </div>
  </div>
</template>
