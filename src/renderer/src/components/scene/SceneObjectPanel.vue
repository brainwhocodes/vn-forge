<script setup lang="ts">
/**
 * Scene Object Panel
 *
 * Side panel for managing scene objects.
 * Lists all objects with actions and provides generation options.
 */

import { ref, computed } from 'vue'
import type { SceneObjectWithDetails } from '@shared/types'
import SceneObjectCard from './SceneObjectCard.vue'
import SceneObjectGenerateForm from './SceneObjectGenerateForm.vue'

const props = defineProps<{
  /** Scene objects to display */
  objects: SceneObjectWithDetails[]
  /** Currently selected object ID */
  selectedObjectId?: string | null
  /** Whether generation is in progress */
  isGenerating?: boolean
  /** Whether background removal is in progress */
  isProcessing?: boolean
  /** ID of object currently being processed */
  processingObjectId?: string | null
  /** Scene version ID for generating new objects */
  sceneVersionId: string
}>()

const emit = defineEmits<{
  select: [objectId: string]
  delete: [objectId: string]
  removeBackground: [objectId: string]
  duplicate: [objectId: string]
  updateZIndex: [objectId: string, newZIndex: number]
  generate: [params: {
    name: string
    description: string
    category: string
    material?: string
    relativeSize?: string
    positionX?: number
    positionY?: number
  }]
}>()

const showGenerateForm = ref(false)
const showPresets = ref(false)

/** Objects sorted by z-index (highest first for display) */
const sortedObjects = computed(() => {
  return [...props.objects].sort((a, b) => b.z_index - a.z_index)
})

/** Common object presets */
const presets = [
  { name: 'Wooden Chair', description: 'A simple wooden chair with four legs', category: 'furniture', icon: '🪑' },
  { name: 'Table', description: 'A wooden table with a flat surface', category: 'furniture', icon: '🪵' },
  { name: 'Potted Plant', description: 'A green leafy plant in a ceramic pot', category: 'nature', icon: '🪴' },
  { name: 'Book', description: 'An old leather-bound book with worn pages', category: 'item', icon: '📕' },
  { name: 'Lamp', description: 'A desk lamp with adjustable arm', category: 'decoration', icon: '💡' },
  { name: 'Window', description: 'A window with wooden frame showing outside view', category: 'decoration', icon: '🪟' },
  { name: 'Clock', description: 'An analog wall clock with roman numerals', category: 'decoration', icon: '🕐' },
  { name: 'Vase', description: 'A decorative ceramic vase with floral pattern', category: 'decoration', icon: '🏺' },
]

function handleCardClick(objectId: string): void {
  emit('select', objectId)
}

function handleCardDelete(objectId: string): void {
  emit('delete', objectId)
}

function handleCardRemoveBackground(objectId: string): void {
  emit('removeBackground', objectId)
}

function handleCardDuplicate(objectId: string): void {
  emit('duplicate', objectId)
}

function handleCardMoveUp(objectId: string): void {
  const obj = props.objects.find(o => o.id === objectId)
  if (!obj) return

  // Find the next higher z-index
  const higherObjects = props.objects.filter(o => o.z_index > obj.z_index)
  if (higherObjects.length === 0) return

  const nextHigher = higherObjects.reduce((min, o) => o.z_index < min.z_index ? o : min)
  // Swap z-indices
  emit('updateZIndex', objectId, nextHigher.z_index)
  emit('updateZIndex', nextHigher.id, obj.z_index)
}

function handleCardMoveDown(objectId: string): void {
  const obj = props.objects.find(o => o.id === objectId)
  if (!obj) return

  // Find the next lower z-index
  const lowerObjects = props.objects.filter(o => o.z_index < obj.z_index)
  if (lowerObjects.length === 0) return

  const nextLower = lowerObjects.reduce((max, o) => o.z_index > max.z_index ? o : max)
  // Swap z-indices
  emit('updateZIndex', objectId, nextLower.z_index)
  emit('updateZIndex', nextLower.id, obj.z_index)
}

function isTopObject(objectId: string): boolean {
  const obj = props.objects.find(o => o.id === objectId)
  if (!obj) return false
  return !props.objects.some(o => o.z_index > obj.z_index)
}

function isBottomObject(objectId: string): boolean {
  const obj = props.objects.find(o => o.id === objectId)
  if (!obj) return false
  return !props.objects.some(o => o.z_index < obj.z_index)
}

function handleGenerate(params: {
  name: string
  description: string
  category: string
  material?: string
  relativeSize?: string
  positionX?: number
  positionY?: number
}): void {
  emit('generate', params)
  showGenerateForm.value = false
  showPresets.value = false
}

function handlePresetClick(preset: typeof presets[0]): void {
  emit('generate', {
    name: preset.name,
    description: preset.description,
    category: preset.category,
    positionX: 0.5,
    positionY: 0.5
  })
  showPresets.value = false
}

function handleCancelGenerate(): void {
  showGenerateForm.value = false
}

function togglePresets(): void {
  showPresets.value = !showPresets.value
  if (showPresets.value) {
    showGenerateForm.value = false
  }
}

function toggleGenerateForm(): void {
  showGenerateForm.value = !showGenerateForm.value
  if (showGenerateForm.value) {
    showPresets.value = false
  }
}
</script>

<template>
  <div class="scene-object-panel">
    <div class="panel-header">
      <div class="header-title">
        <h3 class="panel-title">Objects</h3>
        <span class="object-count">{{ props.objects.length }}</span>
      </div>
      <div class="header-actions">
        <button
          class="preset-button"
          :class="{ active: showPresets }"
          :disabled="props.isGenerating"
          title="Quick presets"
          @click="togglePresets"
        >
          <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z" />
          </svg>
        </button>
        <button
          class="add-button"
          :class="{ active: showGenerateForm }"
          :disabled="props.isGenerating"
          @click="toggleGenerateForm"
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
          >
            <line x1="12" y1="5" x2="12" y2="19" />
            <line x1="5" y1="12" x2="19" y2="12" />
          </svg>
          Custom
        </button>
      </div>
    </div>

    <!-- Preset grid -->
    <div v-if="showPresets" class="preset-section">
      <div class="preset-header">
        <span class="preset-label">Quick Add</span>
        <button class="preset-close" @click="showPresets = false">
          <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <line x1="18" y1="6" x2="6" y2="18" />
            <line x1="6" y1="6" x2="18" y2="18" />
          </svg>
        </button>
      </div>
      <div class="preset-grid">
        <button
          v-for="preset in presets"
          :key="preset.name"
          class="preset-item"
          :disabled="props.isGenerating"
          @click="handlePresetClick(preset)"
        >
          <span class="preset-icon">{{ preset.icon }}</span>
          <span class="preset-name">{{ preset.name }}</span>
        </button>
      </div>
    </div>

    <!-- Generate form -->
    <SceneObjectGenerateForm
      v-if="showGenerateForm"
      :is-generating="props.isGenerating"
      @generate="handleGenerate"
      @cancel="handleCancelGenerate"
    />

    <!-- Object list -->
    <div class="object-list">
      <div v-if="sortedObjects.length > 0" class="list-header">
        <span class="list-label">Layers (front to back)</span>
      </div>

      <SceneObjectCard
        v-for="obj in sortedObjects"
        :key="obj.id"
        :object="obj"
        :selected="props.selectedObjectId === obj.id"
        :is-processing="props.processingObjectId === obj.id"
        :is-top="isTopObject(obj.id)"
        :is-bottom="isBottomObject(obj.id)"
        @click="handleCardClick(obj.id)"
        @delete="handleCardDelete(obj.id)"
        @remove-background="handleCardRemoveBackground(obj.id)"
        @duplicate="handleCardDuplicate(obj.id)"
        @move-up="handleCardMoveUp(obj.id)"
        @move-down="handleCardMoveDown(obj.id)"
      />

      <div v-if="props.objects.length === 0" class="empty-state">
        <div class="empty-icon">
          <svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
            <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
            <line x1="12" y1="8" x2="12" y2="16" />
            <line x1="8" y1="12" x2="16" y2="12" />
          </svg>
        </div>
        <p class="empty-title">No objects yet</p>
        <p class="empty-hint">Add objects to place on your scene</p>
        <div class="empty-actions">
          <button class="empty-action" @click="showPresets = true">
            <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z" />
            </svg>
            Quick Presets
          </button>
          <button class="empty-action primary" @click="showGenerateForm = true">
            <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <line x1="12" y1="5" x2="12" y2="19" />
              <line x1="5" y1="12" x2="19" y2="12" />
            </svg>
            Custom Object
          </button>
        </div>
      </div>
    </div>

    <!-- Keyboard shortcuts hint -->
    <div v-if="props.objects.length > 0" class="shortcuts-hint">
      <div class="hint-row">
        <span>Drag to move</span>
        <span class="separator">•</span>
        <span>Scroll to resize</span>
      </div>
      <div class="hint-row secondary">
        <span><kbd>Arrow</kbd> nudge</span>
        <span class="separator">•</span>
        <span><kbd>Del</kbd> delete</span>
        <span class="separator">•</span>
        <span><kbd>Esc</kbd> deselect</span>
      </div>
    </div>
  </div>
</template>

<style scoped>
.scene-object-panel {
  display: flex;
  flex-direction: column;
  height: 100%;
  background: var(--color-surface);
  overflow: hidden;
}

.panel-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 16px;
  border-bottom: 1px solid var(--color-border);
  background: var(--color-background-muted);
}

.header-title {
  display: flex;
  align-items: center;
  gap: 8px;
}

.panel-title {
  margin: 0;
  font-size: 14px;
  font-weight: 600;
  color: var(--color-text);
}

.object-count {
  display: flex;
  align-items: center;
  justify-content: center;
  min-width: 20px;
  height: 20px;
  padding: 0 6px;
  font-size: 11px;
  font-weight: 600;
  background: var(--color-primary-soft);
  color: var(--color-primary);
  border-radius: 10px;
}

.header-actions {
  display: flex;
  gap: 8px;
}

.preset-button {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  padding: 0;
  background: var(--color-background);
  color: var(--color-text-muted);
  border: 1px solid var(--color-border);
  border-radius: 6px;
  cursor: pointer;
  transition: all 0.15s ease;
}

.preset-button:hover:not(:disabled) {
  border-color: var(--color-primary);
  color: var(--color-primary);
}

.preset-button.active {
  background: var(--color-primary-soft);
  border-color: var(--color-primary);
  color: var(--color-primary);
}

.preset-button:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.add-button {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 6px 12px;
  font-size: 13px;
  font-weight: 500;
  background: var(--color-primary);
  color: white;
  border: none;
  border-radius: 6px;
  cursor: pointer;
  transition: all 0.15s ease;
}

.add-button:hover:not(:disabled) {
  background: var(--color-primary-hover);
}

.add-button.active {
  background: var(--color-primary-hover);
}

.add-button:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

/* Preset section */
.preset-section {
  padding: 12px;
  background: var(--color-background-muted);
  border-bottom: 1px solid var(--color-border);
}

.preset-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 10px;
}

.preset-label {
  font-size: 12px;
  font-weight: 500;
  color: var(--color-text-secondary);
}

.preset-close {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 20px;
  height: 20px;
  padding: 0;
  background: none;
  border: none;
  border-radius: 4px;
  color: var(--color-text-muted);
  cursor: pointer;
  transition: all 0.15s ease;
}

.preset-close:hover {
  background: var(--color-background);
  color: var(--color-text);
}

.preset-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 6px;
}

.preset-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  padding: 8px 4px;
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: 6px;
  cursor: pointer;
  transition: all 0.15s ease;
}

.preset-item:hover:not(:disabled) {
  border-color: var(--color-primary);
  background: var(--color-primary-soft);
}

.preset-item:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.preset-icon {
  font-size: 18px;
}

.preset-name {
  font-size: 9px;
  color: var(--color-text-secondary);
  text-align: center;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  max-width: 100%;
}

/* Object list */
.object-list {
  flex: 1;
  overflow-y: auto;
  padding: 12px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.list-header {
  margin-bottom: 4px;
}

.list-label {
  font-size: 11px;
  font-weight: 500;
  color: var(--color-text-muted);
  text-transform: uppercase;
  letter-spacing: 0.5px;
}

/* Empty state */
.empty-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  height: 100%;
  min-height: 200px;
  text-align: center;
}

.empty-icon {
  margin-bottom: 12px;
  color: var(--color-text-muted);
  opacity: 0.5;
}

.empty-title {
  margin: 0;
  font-size: 14px;
  font-weight: 500;
  color: var(--color-text);
}

.empty-hint {
  margin: 4px 0 16px;
  font-size: 12px;
  color: var(--color-text-muted);
}

.empty-actions {
  display: flex;
  gap: 8px;
}

.empty-action {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 8px 12px;
  font-size: 12px;
  font-weight: 500;
  background: var(--color-background);
  color: var(--color-text);
  border: 1px solid var(--color-border);
  border-radius: 6px;
  cursor: pointer;
  transition: all 0.15s ease;
}

.empty-action:hover {
  border-color: var(--color-primary);
}

.empty-action.primary {
  background: var(--color-primary);
  color: white;
  border-color: var(--color-primary);
}

.empty-action.primary:hover {
  background: var(--color-primary-hover);
}

/* Shortcuts hint */
.shortcuts-hint {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  padding: 10px;
  font-size: 11px;
  color: var(--color-text-muted);
  background: var(--color-background-muted);
  border-top: 1px solid var(--color-border);
}

.hint-row {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
}

.hint-row.secondary {
  font-size: 10px;
  opacity: 0.8;
}

.hint-row kbd {
  display: inline-block;
  padding: 1px 4px;
  font-size: 9px;
  font-family: inherit;
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: 3px;
}

.separator {
  opacity: 0.5;
}
</style>
