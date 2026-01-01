<script setup lang="ts">
defineProps<{
  size?: 'sm' | 'md' | 'lg'
}>()
</script>

<template>
  <div class="flex-1 flex items-center justify-center">
    <span
      class="loading loading-spinner text-primary"
      :class="{
        'loading-sm': size === 'sm',
        'loading-md': size === 'md',
        'loading-lg': size === 'lg' || !size
      }"
    ></span>
  </div>
</template>
