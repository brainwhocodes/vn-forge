<script setup lang="ts">
import { computed } from 'vue'
import type { CharacterVersionWithDetails } from '@shared/types'
import { useProjectStore } from '@/stores/projectStore'

const props = defineProps<{
  versions: CharacterVersionWithDetails[]
  activeVersionId?: string | null
}>()

const projectStore = useProjectStore()

const emit = defineEmits<{
  select: [versionId: string]
  delete: [versionId: string]
}>()

/** Sorted versions by creation date (newest first) */
const sortedVersions = computed(() => {
  return [...props.versions].sort(
    (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
  )
})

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

/** Format relative time */
function formatRelativeTime(dateStr: string): string {
  const date = new Date(dateStr)
  const now = new Date()
  const diffMs = now.getTime() - date.getTime()
  const diffSec = Math.floor(diffMs / 1000)
  const diffMin = Math.floor(diffSec / 60)
  const diffHour = Math.floor(diffMin / 60)
  const diffDay = Math.floor(diffHour / 24)

  if (diffSec < 60) return 'Just now'
  if (diffMin < 60) return `${diffMin}m ago`
  if (diffHour < 24) return `${diffHour}h ago`
  if (diffDay < 7) return `${diffDay}d ago`
  return formatDate(dateStr)
}

/** Get thumbnail URL */
function getThumbnailUrl(version: CharacterVersionWithDetails): string | null {
  if (version.asset?.path) {
    // Use custom asset:// protocol which is handled by main process
    return `asset://project/${version.asset.path}`
  }
  return null
}

/** Handle version select */
function handleSelect(versionId: string): void {
  emit('select', versionId)
}

/** Handle version delete */
function handleDelete(event: Event, versionId: string): void {
  event.stopPropagation()
  emit('delete', versionId)
}
</script>

<template>
  <div class="space-y-4">
    <!-- Header -->
    <div class="flex items-center justify-between">
      <h3 class="text-lg font-semibold">Version History</h3>
      <span class="badge badge-ghost">{{ versions.length }} versions</span>
    </div>

    <!-- Empty state -->
    <div v-if="versions.length === 0" class="text-center py-8 opacity-60">
      <svg xmlns="http://www.w3.org/2000/svg" class="h-12 w-12 mx-auto mb-4 opacity-50" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
      </svg>
      <p class="text-sm">No versions yet</p>
      <p class="text-xs mt-1">Generate a reference sheet to create the first version</p>
    </div>

    <!-- Timeline -->
    <ul v-else class="timeline timeline-vertical timeline-compact">
      <li v-for="(version, index) in sortedVersions" :key="version.id">
        <!-- Timeline connector (top) -->
        <hr v-if="index > 0" class="bg-base-300" />

        <!-- Timeline marker -->
        <div class="timeline-middle">
          <div
            class="w-3 h-3 rounded-full"
            :class="{
              'bg-primary': version.id === activeVersionId,
              'bg-base-300': version.id !== activeVersionId
            }"
          ></div>
        </div>

        <!-- Timeline content -->
        <div
          class="timeline-end mb-4 ml-4 w-full cursor-pointer"
          @click="handleSelect(version.id)"
        >
          <div
            class="card bg-base-200 hover:bg-base-300 transition-colors"
            :class="{
              'ring-2 ring-primary': version.id === activeVersionId
            }"
          >
            <div class="card-body p-3">
              <div class="flex gap-3">
                <!-- Thumbnail -->
                <div class="w-16 h-16 rounded bg-base-300 flex-shrink-0 overflow-hidden">
                  <img
                    v-if="getThumbnailUrl(version)"
                    :src="getThumbnailUrl(version)!"
                    :alt="`Version ${version.version_number}`"
                    class="w-full h-full object-cover"
                  />
                  <div v-else class="w-full h-full flex items-center justify-center">
                    <svg xmlns="http://www.w3.org/2000/svg" class="h-6 w-6 opacity-30" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                    </svg>
                  </div>
                </div>

                <!-- Details -->
                <div class="flex-1 min-w-0">
                  <div class="flex items-center gap-2 mb-1">
                    <span class="font-medium">Version {{ version.version_number }}</span>
                    <span v-if="version.is_active" class="badge badge-primary badge-xs">Active</span>
                    <span v-if="index === 0" class="badge badge-ghost badge-xs">Latest</span>
                  </div>
                  <p class="text-xs opacity-60" :title="formatDate(version.created_at)">
                    {{ formatRelativeTime(version.created_at) }}
                  </p>
                  <div class="flex items-center gap-2 mt-1">
                    <span
                      v-if="version.variantCount"
                      class="text-xs opacity-60"
                    >
                      {{ version.variantCount }} variant{{ version.variantCount !== 1 ? 's' : '' }}
                    </span>
                  </div>
                </div>

                <!-- Actions -->
                <div class="flex-shrink-0">
                  <button
                    v-if="versions.length > 1"
                    class="btn btn-ghost btn-xs text-error"
                    title="Delete version"
                    @click="(e) => handleDelete(e, version.id)"
                  >
                    <svg xmlns="http://www.w3.org/2000/svg" class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                    </svg>
                  </button>
                </div>
              </div>

              <!-- Generation settings preview -->
              <div v-if="version.prompt_params" class="mt-2 pt-2 border-t border-base-300">
                <details class="text-xs">
                  <summary class="cursor-pointer opacity-60 hover:opacity-100">
                    Generation parameters
                  </summary>
                  <pre class="mt-2 p-2 bg-base-300 rounded text-xs overflow-auto max-h-32">{{ JSON.stringify(version.prompt_params, null, 2) }}</pre>
                </details>
              </div>
            </div>
          </div>
        </div>

        <!-- Timeline connector (bottom) -->
        <hr v-if="index < sortedVersions.length - 1" class="bg-base-300" />
      </li>
    </ul>
  </div>
</template>
