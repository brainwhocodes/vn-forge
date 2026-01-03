<script setup lang="ts">
import { ref, watch, onMounted, onUnmounted } from 'vue'

const props = defineProps<{
  src: string | null
  alt?: string
  isOpen: boolean
}>()

const emit = defineEmits<{
  close: []
}>()

const imageLoaded = ref(false)

function handleClose(): void {
  emit('close')
}

function handleKeydown(e: KeyboardEvent): void {
  if (e.key === 'Escape' && props.isOpen) {
    handleClose()
  }
}

watch(() => props.isOpen, (open) => {
  if (open) {
    imageLoaded.value = false
  }
})

onMounted(() => {
  document.addEventListener('keydown', handleKeydown)
})

onUnmounted(() => {
  document.removeEventListener('keydown', handleKeydown)
})
</script>

<template>
  <Teleport to="body">
    <Transition name="lightbox">
      <div
        v-if="isOpen && src"
        class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/90 backdrop-blur-sm"
        @click.self="handleClose"
      >
        <!-- Close button -->
        <button
          class="absolute top-4 right-4 btn btn-circle btn-ghost text-white hover:bg-white/20"
          @click="handleClose"
        >
          <svg xmlns="http://www.w3.org/2000/svg" class="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>

        <!-- Loading spinner -->
        <div v-if="!imageLoaded" class="absolute inset-0 flex items-center justify-center">
          <span class="loading loading-spinner loading-lg text-white"></span>
        </div>

        <!-- Image container -->
        <div class="max-w-[90vw] max-h-[90vh] relative">
          <img
            :src="src"
            :alt="alt || 'Full size image'"
            class="max-w-full max-h-[90vh] object-contain rounded-lg shadow-2xl transition-opacity duration-300"
            :class="{ 'opacity-0': !imageLoaded, 'opacity-100': imageLoaded }"
            @load="imageLoaded = true"
          />
        </div>

        <!-- Caption -->
        <div
          v-if="alt && imageLoaded"
          class="absolute bottom-4 left-1/2 -translate-x-1/2 px-4 py-2 bg-black/60 rounded-lg text-white text-sm"
        >
          {{ alt }}
        </div>

        <!-- Hint -->
        <div class="absolute bottom-4 right-4 text-white/60 text-xs">
          Press ESC or click outside to close
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped>
.lightbox-enter-active,
.lightbox-leave-active {
  transition: opacity 0.2s ease;
}

.lightbox-enter-from,
.lightbox-leave-to {
  opacity: 0;
}
</style>
