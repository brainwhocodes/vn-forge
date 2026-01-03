<script setup lang="ts">
/**
 * Scene Object Card
 *
 * Card displaying a scene object in the panel list.
 * Shows thumbnail, name, position/scale info, and action buttons.
 */

import type { SceneObjectWithDetails } from '@shared/types'

const props = defineProps<{
  object: SceneObjectWithDetails
  selected?: boolean
  isProcessing?: boolean
  /** Whether this is the topmost object */
  isTop?: boolean
  /** Whether this is the bottommost object */
  isBottom?: boolean
}>()

const emit = defineEmits<{
  click: []
  delete: []
  removeBackground: []
  duplicate: []
  moveUp: []
  moveDown: []
}>()

function handleClick(): void {
  emit('click')
}

function handleDelete(event: Event): void {
  event.stopPropagation()
  emit('delete')
}

function handleRemoveBackground(event: Event): void {
  event.stopPropagation()
  if (!props.isProcessing) {
    emit('removeBackground')
  }
}

function handleDuplicate(event: Event): void {
  event.stopPropagation()
  emit('duplicate')
}

function handleMoveUp(event: Event): void {
  event.stopPropagation()
  if (!props.isTop) {
    emit('moveUp')
  }
}

function handleMoveDown(event: Event): void {
  event.stopPropagation()
  if (!props.isBottom) {
    emit('moveDown')
  }
}

/** Format position as percentage */
function formatPosition(x: number, y: number): string {
  return `${Math.round(x * 100)}%, ${Math.round(y * 100)}%`
}

/** Format scale as percentage */
function formatScale(scale: number): string {
  return `${Math.round(scale * 100)}%`
}
</script>

<template>
  <div
    class="scene-object-card"
    :class="{ selected: props.selected }"
    @click="handleClick"
  >
    <!-- Layer badge -->
    <div class="layer-badge" :title="`Layer ${props.object.z_index}`">
      {{ props.object.z_index }}
    </div>

    <div class="card-thumbnail">
      <img
        v-if="props.object.asset"
        :src="`asset://project/${props.object.asset.path}`"
        :alt="props.object.name"
      />
      <div v-else class="thumbnail-placeholder">
        <svg
          xmlns="http://www.w3.org/2000/svg"
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="1.5"
        >
          <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
          <circle cx="8.5" cy="8.5" r="1.5" />
          <polyline points="21 15 16 10 5 21" />
        </svg>
      </div>
    </div>

    <div class="card-content">
      <h4 class="card-title">{{ props.object.name }}</h4>

      <!-- Position & Scale info -->
      <div class="card-info">
        <span class="info-item" title="Position">
          <svg xmlns="http://www.w3.org/2000/svg" width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <circle cx="12" cy="12" r="3" />
            <path d="M12 2v4m0 12v4M2 12h4m12 0h4" />
          </svg>
          {{ formatPosition(props.object.position_x, props.object.position_y) }}
        </span>
        <span class="info-item" title="Scale">
          <svg xmlns="http://www.w3.org/2000/svg" width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M21 21l-6-6m6 6v-4.8m0 4.8h-4.8" />
            <path d="M3 16.2V21h4.8" />
            <path d="M21 7.8V3h-4.8" />
            <path d="M3 3l6 6m-6-6v4.8M3 3h4.8" />
          </svg>
          {{ formatScale(props.object.scale) }}
        </span>
      </div>

      <!-- Tags -->
      <div v-if="props.object.parsedTags?.length" class="card-tags">
        <span
          v-for="tag in props.object.parsedTags.slice(0, 2)"
          :key="tag"
          class="card-tag"
        >
          {{ tag }}
        </span>
        <span v-if="props.object.parsedTags.length > 2" class="card-tag-more">
          +{{ props.object.parsedTags.length - 2 }}
        </span>
      </div>
    </div>

    <!-- Z-index controls -->
    <div class="layer-controls">
      <button
        class="layer-button"
        :class="{ disabled: props.isTop }"
        :disabled="props.isTop"
        title="Move up (front)"
        @click="handleMoveUp"
      >
        <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <path d="M18 15l-6-6-6 6" />
        </svg>
      </button>
      <button
        class="layer-button"
        :class="{ disabled: props.isBottom }"
        :disabled="props.isBottom"
        title="Move down (back)"
        @click="handleMoveDown"
      >
        <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <path d="M6 9l6 6 6-6" />
        </svg>
      </button>
    </div>

    <!-- Action buttons -->
    <div class="card-actions">
      <button
        class="action-button duplicate-button"
        title="Duplicate object"
        @click="handleDuplicate"
      >
        <svg
          xmlns="http://www.w3.org/2000/svg"
          width="14"
          height="14"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
        >
          <rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
          <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
        </svg>
      </button>
      <button
        class="action-button remove-bg-button"
        :class="{ processing: props.isProcessing }"
        :disabled="props.isProcessing"
        title="Remove background"
        @click="handleRemoveBackground"
      >
        <svg
          v-if="!props.isProcessing"
          xmlns="http://www.w3.org/2000/svg"
          width="14"
          height="14"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
        >
          <rect x="3" y="3" width="18" height="18" rx="2" />
          <path d="M3 3l18 18" />
        </svg>
        <span v-else class="spinner" />
      </button>
      <button class="action-button delete-button" title="Delete object" @click="handleDelete">
        <svg
          xmlns="http://www.w3.org/2000/svg"
          width="14"
          height="14"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
        >
          <polyline points="3 6 5 6 21 6" />
          <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
        </svg>
      </button>
    </div>
  </div>
</template>

<style scoped>
.scene-object-card {
  position: relative;
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px;
  padding-left: 28px;
  background: var(--color-background);
  border: 1px solid var(--color-border);
  border-radius: 8px;
  cursor: pointer;
  transition: all 0.15s ease;
}

.scene-object-card:hover {
  border-color: var(--color-primary);
  background: var(--color-background-muted);
}

.scene-object-card.selected {
  border-color: var(--color-primary);
  background: var(--color-primary-soft);
  box-shadow: 0 0 0 2px var(--color-primary-soft);
}

/* Layer badge */
.layer-badge {
  position: absolute;
  left: 6px;
  top: 50%;
  transform: translateY(-50%);
  width: 18px;
  height: 18px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 10px;
  font-weight: 600;
  background: var(--color-background-muted);
  color: var(--color-text-muted);
  border-radius: 4px;
}

.scene-object-card.selected .layer-badge {
  background: var(--color-primary);
  color: white;
}

.card-thumbnail {
  flex-shrink: 0;
  width: 48px;
  height: 48px;
  border-radius: 6px;
  overflow: hidden;
  background: var(--color-surface);
  display: flex;
  align-items: center;
  justify-content: center;
}

.card-thumbnail img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.thumbnail-placeholder {
  color: var(--color-text-muted);
}

.card-content {
  flex: 1;
  min-width: 0;
}

.card-title {
  margin: 0;
  font-size: 13px;
  font-weight: 600;
  color: var(--color-text);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

/* Position & scale info */
.card-info {
  display: flex;
  gap: 8px;
  margin-top: 2px;
}

.info-item {
  display: flex;
  align-items: center;
  gap: 3px;
  font-size: 10px;
  color: var(--color-text-muted);
}

.info-item svg {
  opacity: 0.6;
}

.card-tags {
  display: flex;
  gap: 4px;
  margin-top: 4px;
}

.card-tag {
  padding: 1px 6px;
  font-size: 10px;
  background: var(--color-primary-soft);
  color: var(--color-primary);
  border-radius: 3px;
}

.card-tag-more {
  padding: 1px 6px;
  font-size: 10px;
  background: var(--color-background-muted);
  color: var(--color-text-muted);
  border-radius: 3px;
}

/* Layer controls */
.layer-controls {
  display: flex;
  flex-direction: column;
  gap: 2px;
  opacity: 0;
  transition: opacity 0.15s ease;
}

.scene-object-card:hover .layer-controls {
  opacity: 1;
}

.layer-button {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 20px;
  height: 16px;
  padding: 0;
  background: var(--color-background-muted);
  border: none;
  border-radius: 3px;
  color: var(--color-text-muted);
  cursor: pointer;
  transition: all 0.15s ease;
}

.layer-button:hover:not(:disabled) {
  background: var(--color-primary-soft);
  color: var(--color-primary);
}

.layer-button.disabled,
.layer-button:disabled {
  opacity: 0.3;
  cursor: not-allowed;
}

/* Action buttons */
.card-actions {
  flex-shrink: 0;
  display: flex;
  gap: 4px;
  opacity: 0;
  transition: opacity 0.15s ease;
}

.scene-object-card:hover .card-actions {
  opacity: 1;
}

.card-actions:has(.processing) {
  opacity: 1;
}

.action-button {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  padding: 0;
  background: none;
  border: none;
  border-radius: 6px;
  color: var(--color-text-muted);
  cursor: pointer;
  transition: all 0.15s ease;
}

.duplicate-button:hover {
  background: var(--color-info-soft, var(--color-primary-soft));
  color: var(--color-info, var(--color-primary));
}

.remove-bg-button:hover {
  background: var(--color-primary-soft);
  color: var(--color-primary);
}

.delete-button:hover {
  background: var(--color-danger-soft);
  color: var(--color-danger);
}

.action-button:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.action-button.processing {
  opacity: 1;
}

.spinner {
  width: 12px;
  height: 12px;
  border: 2px solid transparent;
  border-top-color: currentColor;
  border-radius: 50%;
  animation: spin 0.8s linear infinite;
}

@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}
</style>
