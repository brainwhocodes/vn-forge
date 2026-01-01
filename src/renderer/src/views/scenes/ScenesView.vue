<script setup lang="ts">
import { ref } from 'vue'

const scenes = ref([])
</script>

<template>
  <div class="flex-1 flex flex-col">
    <!-- Header -->
    <header class="bg-base-200 border-b border-base-300 px-6 py-4">
      <div class="flex items-center justify-between">
        <div>
          <h1 class="text-2xl font-bold">Scenes</h1>
          <p class="text-sm opacity-70">Generate and manage background scenes</p>
        </div>
        <button class="btn btn-primary gap-2">
          <svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4v16m8-8H4" />
          </svg>
          New Scene
        </button>
      </div>
    </header>

    <!-- Content -->
    <div class="flex-1 flex items-center justify-center p-8">
      <div class="text-center max-w-md">
        <div class="w-24 h-24 mx-auto mb-6 rounded-full bg-base-200 flex items-center justify-center">
          <svg xmlns="http://www.w3.org/2000/svg" class="h-12 w-12 opacity-40" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
          </svg>
        </div>
        <h2 class="text-xl font-semibold mb-2">No Scenes Yet</h2>
        <p class="text-base-content/60 mb-6">
          Create background scenes for your visual novel. Use AI to generate unique environments
          like classrooms, forests, cities, and more.
        </p>
        <button class="btn btn-primary">
          <svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5 mr-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4v16m8-8H4" />
          </svg>
          Create Your First Scene
        </button>
        <div class="mt-8 p-4 bg-info/10 rounded-lg text-left">
          <h3 class="font-medium text-info mb-2">Coming Soon</h3>
          <p class="text-sm opacity-70">
            Scene generation is under development. You'll be able to describe locations
            and generate matching backgrounds with consistent art styles.
          </p>
        </div>
      </div>
    </div>
  </div>
</template>
