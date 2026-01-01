<script setup lang="ts">
import { ref } from 'vue'

const compositions = ref([])
</script>

<template>
  <div class="flex-1 flex flex-col">
    <!-- Header -->
    <header class="bg-base-200 border-b border-base-300 px-6 py-4">
      <div class="flex items-center justify-between">
        <div>
          <h1 class="text-2xl font-bold">Compositions</h1>
          <p class="text-sm opacity-70">Arrange characters on scene backgrounds</p>
        </div>
        <button class="btn btn-primary gap-2">
          <svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4v16m8-8H4" />
          </svg>
          New Composition
        </button>
      </div>
    </header>

    <!-- Content -->
    <div class="flex-1 flex items-center justify-center p-8">
      <div class="text-center max-w-md">
        <div class="w-24 h-24 mx-auto mb-6 rounded-full bg-base-200 flex items-center justify-center">
          <svg xmlns="http://www.w3.org/2000/svg" class="h-12 w-12 opacity-40" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
          </svg>
        </div>
        <h2 class="text-xl font-semibold mb-2">No Compositions Yet</h2>
        <p class="text-base-content/60 mb-6">
          Create compositions by placing characters on backgrounds. Position, scale, and
          layer sprites to create complete visual novel scenes.
        </p>
        <button class="btn btn-primary">
          <svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5 mr-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4v16m8-8H4" />
          </svg>
          Create Your First Composition
        </button>
        <div class="mt-8 p-4 bg-info/10 rounded-lg text-left">
          <h3 class="font-medium text-info mb-2">Coming Soon</h3>
          <p class="text-sm opacity-70">
            The composition editor will feature a visual canvas where you can drag and drop
            characters, adjust positioning, and preview your scenes in real-time.
          </p>
        </div>
      </div>
    </div>
  </div>
</template>
