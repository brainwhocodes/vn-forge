<script setup lang="ts">
import { computed } from 'vue'
import type { SceneWithDetails } from '@shared/types'

const props = defineProps<{
  scene: SceneWithDetails
  selected?: boolean
}>()

const emit = defineEmits<{
  select: [sceneId: string]
  edit: [sceneId: string]
  delete: [sceneId: string]
}>()

/** Format date for display */
const formattedDate = computed(() => {
  const date = new Date(props.scene.updated_at)
  return date.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric'
  })
})

/** Get scene thumbnail URL */
const thumbnailUrl = computed(() => {
  if (props.scene.currentVersion?.asset?.path) {
    // Use custom asset:// protocol which is handled by main process
    return `asset://project/${props.scene.currentVersion.asset.path}`
  }
  return null
})

/** Has generated image */
const hasImage = computed(() => !!props.scene.currentVersion?.asset)

/** Has compositions */
const hasCompositions = computed(() => (props.scene.compositionCount ?? 0) > 0)

/** Workflow status */
const workflowStatus = computed(() => {
  if (!hasImage.value) {
    return { label: 'Needs Background', class: 'badge-warning', icon: 'warning' }
  }
  if (!hasCompositions.value) {
    return { label: 'Ready for Composition', class: 'badge-info', icon: 'info' }
  }
  return { label: 'In Use', class: 'badge-success', icon: 'check' }
})

function handleSelect(): void {
  emit('select', props.scene.id)
}

function handleEdit(event: Event): void {
  event.stopPropagation()
  emit('edit', props.scene.id)
}

function handleDelete(event: Event): void {
  event.stopPropagation()
  emit('delete', props.scene.id)
}
</script>

<template>
  <div
    class="card bg-base-200 shadow-md hover:shadow-lg transition-shadow cursor-pointer"
    :class="{ 'ring-2 ring-primary': selected }"
    @click="handleSelect"
  >
    <!-- Thumbnail -->
    <figure class="h-40 bg-base-300 overflow-hidden">
      <img
        v-if="thumbnailUrl"
        :src="thumbnailUrl"
        :alt="scene.name"
        class="w-full h-full object-cover"
      />
      <div v-else class="w-full h-full flex items-center justify-center">
        <svg
          xmlns="http://www.w3.org/2000/svg"
          class="h-16 w-16 opacity-30"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
        >
          <path
            stroke-linecap="round"
            stroke-linejoin="round"
            stroke-width="1.5"
            d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z"
          />
        </svg>
      </div>
    </figure>

    <div class="card-body p-4">
      <!-- Scene name -->
      <h3 class="card-title text-base truncate">
        {{ scene.name }}
      </h3>

      <!-- Description preview -->
      <p v-if="scene.description" class="text-sm opacity-70 line-clamp-2">
        {{ scene.description }}
      </p>
      <p v-else class="text-sm opacity-50 italic">
        No description
      </p>

      <!-- Meta info -->
      <div class="flex items-center justify-between mt-2 text-xs opacity-60">
        <span>{{ formattedDate }}</span>
        <span v-if="scene.compositionCount" class="badge badge-ghost badge-sm">
          {{ scene.compositionCount }} compositions
        </span>
      </div>

      <!-- Workflow status -->
      <div class="mt-2">
        <span class="badge badge-sm gap-1" :class="workflowStatus.class">
          <svg v-if="workflowStatus.icon === 'warning'" xmlns="http://www.w3.org/2000/svg" class="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
          </svg>
          <svg v-else-if="workflowStatus.icon === 'info'" xmlns="http://www.w3.org/2000/svg" class="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          <svg v-else xmlns="http://www.w3.org/2000/svg" class="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7" />
          </svg>
          {{ workflowStatus.label }}
        </span>
      </div>

      <!-- Actions -->
      <div class="card-actions justify-end mt-3">
        <button
          class="btn btn-ghost btn-xs"
          title="Edit scene"
          @click="handleEdit"
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            class="h-4 w-4"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
          >
            <path
              stroke-linecap="round"
              stroke-linejoin="round"
              stroke-width="2"
              d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"
            />
          </svg>
        </button>
        <button
          class="btn btn-ghost btn-xs text-error"
          title="Delete scene"
          @click="handleDelete"
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            class="h-4 w-4"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
          >
            <path
              stroke-linecap="round"
              stroke-linejoin="round"
              stroke-width="2"
              d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
            />
          </svg>
        </button>
      </div>
    </div>
  </div>
</template>
