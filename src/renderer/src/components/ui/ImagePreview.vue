<script setup lang="ts">
import { ref } from 'vue'
import ImageLightbox from './ImageLightbox.vue'

const props = withDefaults(defineProps<{
  src: string | null
  alt?: string
  aspectRatio?: 'video' | 'square' | 'portrait'
  emptyText?: string
  emptyIcon?: 'image' | 'user' | 'scene'
}>(), {
  aspectRatio: 'video',
  emptyText: 'No image',
  emptyIcon: 'image'
})

const showLightbox = ref(false)

function openLightbox(): void {
  if (props.src) {
    showLightbox.value = true
  }
}

function closeLightbox(): void {
  showLightbox.value = false
}

const aspectClasses = {
  video: 'aspect-video',
  square: 'aspect-square',
  portrait: 'aspect-[3/4]'
}
</script>

<template>
  <div>
    <div
      :class="[
        aspectClasses[aspectRatio],
        'bg-base-300 rounded-lg overflow-hidden relative group'
      ]"
    >
      <!-- Image with hover overlay -->
      <template v-if="src">
        <img
          :src="src"
          :alt="alt"
          class="w-full h-full object-cover cursor-pointer transition-transform duration-200 group-hover:scale-105"
          @click="openLightbox"
        />
        <!-- Hover overlay -->
        <div
          class="absolute inset-0 bg-black/0 group-hover:bg-black/40 transition-all duration-200 flex items-center justify-center cursor-pointer"
          @click="openLightbox"
        >
          <div class="opacity-0 group-hover:opacity-100 transition-opacity duration-200 flex flex-col items-center gap-2 text-white">
            <svg xmlns="http://www.w3.org/2000/svg" class="h-8 w-8" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0zM10 7v3m0 0v3m0-3h3m-3 0H7" />
            </svg>
            <span class="text-sm font-medium">View Full Image</span>
          </div>
        </div>
      </template>

      <!-- Empty state -->
      <div v-else class="w-full h-full flex items-center justify-center">
        <div class="text-center opacity-50">
          <!-- Image icon -->
          <svg v-if="emptyIcon === 'image'" xmlns="http://www.w3.org/2000/svg" class="h-12 w-12 mx-auto mb-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
          </svg>
          <!-- User icon -->
          <svg v-else-if="emptyIcon === 'user'" xmlns="http://www.w3.org/2000/svg" class="h-12 w-12 mx-auto mb-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
          </svg>
          <!-- Scene icon -->
          <svg v-else-if="emptyIcon === 'scene'" xmlns="http://www.w3.org/2000/svg" class="h-12 w-12 mx-auto mb-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M3 9l9-7 9 7v11a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" />
          </svg>
          <p class="text-sm">{{ emptyText }}</p>
        </div>
      </div>
    </div>

    <!-- Lightbox -->
    <ImageLightbox
      :src="src"
      :alt="alt"
      :is-open="showLightbox"
      @close="closeLightbox"
    />
  </div>
</template>
