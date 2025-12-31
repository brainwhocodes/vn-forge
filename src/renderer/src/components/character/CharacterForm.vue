<script setup lang="ts">
import { ref, computed, watch } from 'vue'
import type { Character, UpdateCharacterInput } from '@shared/types'

const props = defineProps<{
  character?: Character | null
  isLoading?: boolean
}>()

const emit = defineEmits<{
  submit: [data: { name: string; description?: string }]
  cancel: []
}>()

/** Form state */
const name = ref('')
const description = ref('')

/** Validation */
const nameError = ref<string | null>(null)

/** Whether this is edit mode */
const isEditMode = computed(() => !!props.character)

/** Form title */
const formTitle = computed(() => isEditMode.value ? 'Edit Character' : 'Create Character')

/** Submit button text */
const submitText = computed(() => {
  if (props.isLoading) {
    return isEditMode.value ? 'Saving...' : 'Creating...'
  }
  return isEditMode.value ? 'Save Changes' : 'Create Character'
})

/** Initialize form with character data when editing */
watch(
  () => props.character,
  (character) => {
    if (character) {
      name.value = character.name
      description.value = character.description ?? ''
    } else {
      name.value = ''
      description.value = ''
    }
    nameError.value = null
  },
  { immediate: true }
)

/** Validate form */
function validate(): boolean {
  nameError.value = null

  if (!name.value.trim()) {
    nameError.value = 'Character name is required'
    return false
  }

  if (name.value.trim().length < 2) {
    nameError.value = 'Name must be at least 2 characters'
    return false
  }

  if (name.value.trim().length > 100) {
    nameError.value = 'Name must be less than 100 characters'
    return false
  }

  return true
}

/** Handle form submission */
function handleSubmit(): void {
  if (!validate()) return

  emit('submit', {
    name: name.value.trim(),
    description: description.value.trim() || undefined
  })
}

/** Handle cancel */
function handleCancel(): void {
  emit('cancel')
}

/** Clear name error on input */
function handleNameInput(): void {
  if (nameError.value) {
    nameError.value = null
  }
}
</script>

<template>
  <form class="space-y-4" @submit.prevent="handleSubmit">
    <h3 class="text-lg font-semibold">{{ formTitle }}</h3>

    <!-- Name field -->
    <div class="form-control">
      <label class="label">
        <span class="label-text">Character Name <span class="text-error">*</span></span>
      </label>
      <input
        v-model="name"
        type="text"
        placeholder="Enter character name"
        class="input input-bordered w-full"
        :class="{ 'input-error': nameError }"
        :disabled="isLoading"
        @input="handleNameInput"
      />
      <label v-if="nameError" class="label">
        <span class="label-text-alt text-error">{{ nameError }}</span>
      </label>
    </div>

    <!-- Description field -->
    <div class="form-control">
      <label class="label">
        <span class="label-text">Description</span>
        <span class="label-text-alt opacity-60">Optional</span>
      </label>
      <textarea
        v-model="description"
        class="textarea textarea-bordered h-24"
        placeholder="Brief description of the character..."
        :disabled="isLoading"
      ></textarea>
      <label class="label">
        <span class="label-text-alt opacity-60">
          This description is for your reference only and won't affect AI generation.
        </span>
      </label>
    </div>

    <!-- Actions -->
    <div class="flex justify-end gap-2 pt-4">
      <button
        type="button"
        class="btn btn-ghost"
        :disabled="isLoading"
        @click="handleCancel"
      >
        Cancel
      </button>
      <button
        type="submit"
        class="btn btn-primary"
        :disabled="isLoading"
      >
        <span v-if="isLoading" class="loading loading-spinner loading-sm"></span>
        {{ submitText }}
      </button>
    </div>
  </form>
</template>
