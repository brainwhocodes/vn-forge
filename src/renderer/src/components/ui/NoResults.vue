<script setup lang="ts">
defineProps<{
  query: string
}>()
</script>

<template>
  <div class="flex-1 flex items-center justify-center">
    <div class="text-center">
      <svg
        xmlns="http://www.w3.org/2000/svg"
        class="h-16 w-16 mx-auto mb-4 opacity-30"
        fill="none"
        viewBox="0 0 24 24"
        stroke="currentColor"
      >
        <path
          stroke-linecap="round"
          stroke-linejoin="round"
          stroke-width="1.5"
          d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
        />
      </svg>
      <h2 class="text-lg font-medium mb-2">No results found</h2>
      <p class="opacity-70">No items match "{{ query }}"</p>
    </div>
  </div>
</template>
