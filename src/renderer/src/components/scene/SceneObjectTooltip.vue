<script setup lang="ts">
/**
 * Scene Object Tooltip
 *
 * Popup displayed when a scene object is clicked.
 * Shows object name, description, and tags.
 */

import { ref, onMounted, onUnmounted, computed } from 'vue'
import type { SceneObjectWithDetails } from '@shared/types'

const props = defineProps<{
  /** Object to display info for */
  object: SceneObjectWithDetails
  /** Position for the tooltip */
  position: { x: number; y: number }
}>()

const emit = defineEmits<{
  close: []
}>()

const tooltipRef = ref<HTMLDivElement | null>(null)

// Compute adjusted position to keep tooltip on screen
const adjustedPosition = computed(() => {
  const padding = 16
  const tooltipWidth = 280
  const tooltipHeight = 150

  let x = props.position.x + 10
  let y = props.position.y + 10

  // Keep on screen
  if (x + tooltipWidth > window.innerWidth - padding) {
    x = props.position.x - tooltipWidth - 10
  }
  if (y + tooltipHeight > window.innerHeight - padding) {
    y = props.position.y - tooltipHeight - 10
  }

  return { x: Math.max(padding, x), y: Math.max(padding, y) }
})

// Close on click outside
function handleClickOutside(event: MouseEvent): void {
  if (tooltipRef.value && !tooltipRef.value.contains(event.target as Node)) {
    emit('close')
  }
}

// Close on escape
function handleKeyDown(event: KeyboardEvent): void {
  if (event.key === 'Escape') {
    emit('close')
  }
}

onMounted(() => {
  document.addEventListener('mousedown', handleClickOutside)
  document.addEventListener('keydown', handleKeyDown)
})

onUnmounted(() => {
  document.removeEventListener('mousedown', handleClickOutside)
  document.removeEventListener('keydown', handleKeyDown)
})
</script>

<template>
  <div
    ref="tooltipRef"
    class="scene-object-tooltip"
    :style="{
      left: `${adjustedPosition.x}px`,
      top: `${adjustedPosition.y}px`
    }"
  >
    <div class="tooltip-header">
      <h4 class="tooltip-title">{{ props.object.name }}</h4>
      <button class="tooltip-close" @click="emit('close')">
        <svg
          xmlns="http://www.w3.org/2000/svg"
          width="16"
          height="16"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
        >
          <line x1="18" y1="6" x2="6" y2="18" />
          <line x1="6" y1="6" x2="18" y2="18" />
        </svg>
      </button>
    </div>

    <div class="tooltip-content">
      <p v-if="props.object.tooltip_text || props.object.description" class="tooltip-description">
        {{ props.object.tooltip_text || props.object.description }}
      </p>
      <p v-else class="tooltip-no-description">No description</p>

      <div v-if="props.object.parsedTags?.length" class="tooltip-tags">
        <span v-for="tag in props.object.parsedTags" :key="tag" class="tooltip-tag">
          {{ tag }}
        </span>
      </div>
    </div>
  </div>
</template>

<style scoped>
.scene-object-tooltip {
  position: fixed;
  z-index: 1000;
  width: 280px;
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: 8px;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
  overflow: hidden;
  animation: tooltipFadeIn 0.15s ease;
}

@keyframes tooltipFadeIn {
  from {
    opacity: 0;
    transform: translateY(-4px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

.tooltip-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px 16px;
  background: var(--color-background-muted);
  border-bottom: 1px solid var(--color-border);
}

.tooltip-title {
  margin: 0;
  font-size: 14px;
  font-weight: 600;
  color: var(--color-text);
}

.tooltip-close {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 24px;
  padding: 0;
  background: none;
  border: none;
  border-radius: 4px;
  color: var(--color-text-muted);
  cursor: pointer;
  transition: all 0.15s ease;
}

.tooltip-close:hover {
  background: var(--color-background);
  color: var(--color-text);
}

.tooltip-content {
  padding: 12px 16px;
}

.tooltip-description {
  margin: 0 0 8px;
  font-size: 13px;
  color: var(--color-text-secondary);
  line-height: 1.5;
}

.tooltip-no-description {
  margin: 0 0 8px;
  font-size: 13px;
  color: var(--color-text-muted);
  font-style: italic;
}

.tooltip-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
}

.tooltip-tag {
  padding: 2px 8px;
  font-size: 11px;
  background: var(--color-primary-soft);
  color: var(--color-primary);
  border-radius: 4px;
}
</style>
