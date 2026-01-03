<script setup lang="ts">
/**
 * Scene Object Canvas
 *
 * Renders scene background with draggable objects overlaid.
 * Handles drag-and-drop positioning, scaling, and object selection.
 * Uses native event listeners for reliable synthetic event handling.
 */

import { ref, computed, onMounted, onUnmounted, watch, nextTick } from 'vue'
import type { SceneObjectWithDetails } from '@shared/types'
import SceneObjectTooltip from './SceneObjectTooltip.vue'

const props = withDefaults(
  defineProps<{
    /** Scene background image URL */
    backgroundUrl?: string
    /** Scene objects to display */
    objects: SceneObjectWithDetails[]
    /** Currently selected object ID */
    selectedObjectId?: string | null
    /** Whether objects are editable (draggable/scalable) - default true */
    editable?: boolean
  }>(),
  {
    editable: true
  }
)

const emit = defineEmits<{
  /** Emitted when an object is selected */
  select: [objectId: string]
  /** Emitted when an object is clicked (shows tooltip) */
  'object-click': [object: SceneObjectWithDetails, event: MouseEvent]
  /** Emitted when an object's position is updated */
  'position-update': [objectId: string, positionX: number, positionY: number]
  /** Emitted when an object's scale is updated */
  'scale-update': [objectId: string, scale: number]
}>()

/** Default to editable */
const isEditable = computed(() => props.editable !== false)

// Canvas and image refs
const canvasRef = ref<HTMLDivElement | null>(null)
const imageRef = ref<HTMLImageElement | null>(null)

// Image bounds within the canvas (accounting for object-fit: contain)
const imageBounds = ref({ x: 0, y: 0, width: 0, height: 0 })

// Dragging state
const isDragging = ref(false)
const dragObjectId = ref<string | null>(null)
const dragStartNormalized = ref({ x: 0, y: 0 }) // Starting normalized position
const dragStartMouse = ref({ x: 0, y: 0 }) // Starting mouse position
const dragCurrentMouse = ref({ x: 0, y: 0 }) // Current mouse position

// Tooltip state
const tooltipObject = ref<SceneObjectWithDetails | null>(null)
const tooltipPosition = ref({ x: 0, y: 0 })

// Calculate pixel offset during drag
const dragPixelOffset = computed(() => {
  if (!isDragging.value) return { x: 0, y: 0 }
  return {
    x: dragCurrentMouse.value.x - dragStartMouse.value.x,
    y: dragCurrentMouse.value.y - dragStartMouse.value.y
  }
})

// Get effective bounds (fallback to canvas size if image bounds not calculated)
const effectiveBounds = computed(() => {
  const bounds = imageBounds.value
  if (bounds.width > 0 && bounds.height > 0) {
    return bounds
  }
  // Fallback: use canvas dimensions
  if (canvasRef.value) {
    return {
      x: 0,
      y: 0,
      width: canvasRef.value.clientWidth || 800,
      height: canvasRef.value.clientHeight || 600
    }
  }
  return { x: 0, y: 0, width: 800, height: 600 }
})

// Computed object positions in pixels (relative to image bounds)
const objectPositions = computed(() => {
  const bounds = effectiveBounds.value
  return props.objects.map((obj) => {
    let pixelX = bounds.x + obj.position_x * bounds.width
    let pixelY = bounds.y + obj.position_y * bounds.height

    // Apply drag offset for the dragged object
    if (isDragging.value && dragObjectId.value === obj.id) {
      pixelX += dragPixelOffset.value.x
      pixelY += dragPixelOffset.value.y
    }

    return {
      ...obj,
      pixelX,
      pixelY
    }
  })
})

// Calculate image bounds within the container (for object-fit: contain)
function updateImageBounds(): void {
  const container = canvasRef.value
  const img = imageRef.value

  if (!container) return

  // If no image, use container dimensions
  if (!img || !img.naturalWidth || !img.naturalHeight) {
    imageBounds.value = {
      x: 0,
      y: 0,
      width: container.clientWidth,
      height: container.clientHeight
    }
    return
  }

  const containerWidth = container.clientWidth
  const containerHeight = container.clientHeight
  const imgNaturalWidth = img.naturalWidth
  const imgNaturalHeight = img.naturalHeight

  // Calculate the displayed size of the image (object-fit: contain)
  const containerRatio = containerWidth / containerHeight
  const imageRatio = imgNaturalWidth / imgNaturalHeight

  let displayWidth: number
  let displayHeight: number

  if (imageRatio > containerRatio) {
    displayWidth = containerWidth
    displayHeight = containerWidth / imageRatio
  } else {
    displayHeight = containerHeight
    displayWidth = containerHeight * imageRatio
  }

  // Calculate offset to center the image
  const offsetX = (containerWidth - displayWidth) / 2
  const offsetY = (containerHeight - displayHeight) / 2

  imageBounds.value = {
    x: offsetX,
    y: offsetY,
    width: displayWidth,
    height: displayHeight
  }
}

// Find object by ID from props
function findObjectById(id: string): SceneObjectWithDetails | undefined {
  return props.objects.find((obj) => obj.id === id)
}

// Native mousedown handler using event delegation
function handleCanvasMouseDown(event: MouseEvent): void {
  // Find the scene-object element that was clicked
  const target = event.target as HTMLElement
  const objectEl = target.closest('.scene-object') as HTMLElement | null

  if (!objectEl) return

  const objectId = objectEl.dataset.objectId
  if (!objectId) return

  const obj = findObjectById(objectId)
  if (!obj) return

  if (!isEditable.value) return
  if (event.button !== 0) return // Only left click

  event.preventDefault()
  event.stopPropagation()

  // Close tooltip
  tooltipObject.value = null

  // Select the object
  emit('select', obj.id)

  // Start dragging
  isDragging.value = true
  dragObjectId.value = obj.id
  dragStartNormalized.value = { x: obj.position_x, y: obj.position_y }
  dragStartMouse.value = { x: event.clientX, y: event.clientY }
  dragCurrentMouse.value = { x: event.clientX, y: event.clientY }

  // Add document-level listeners
  document.addEventListener('mousemove', handleDocumentMouseMove)
  document.addEventListener('mouseup', handleDocumentMouseUp)
}

function handleDocumentMouseMove(event: MouseEvent): void {
  if (!isDragging.value) return

  event.preventDefault()
  dragCurrentMouse.value = { x: event.clientX, y: event.clientY }
}

function handleDocumentMouseUp(event: MouseEvent): void {
  if (!isDragging.value) return

  event.preventDefault()

  // Remove listeners first
  document.removeEventListener('mousemove', handleDocumentMouseMove)
  document.removeEventListener('mouseup', handleDocumentMouseUp)

  // Check if there was significant movement
  const offsetX = dragCurrentMouse.value.x - dragStartMouse.value.x
  const offsetY = dragCurrentMouse.value.y - dragStartMouse.value.y
  const moved = Math.abs(offsetX) > 3 || Math.abs(offsetY) > 3

  const bounds = effectiveBounds.value

  if (moved && bounds.width > 0 && bounds.height > 0) {
    // Convert pixel offset to normalized position change
    const deltaX = offsetX / bounds.width
    const deltaY = offsetY / bounds.height

    // Calculate new position
    const newX = Math.max(0, Math.min(1, dragStartNormalized.value.x + deltaX))
    const newY = Math.max(0, Math.min(1, dragStartNormalized.value.y + deltaY))

    emit('position-update', dragObjectId.value!, newX, newY)
  }

  // Reset drag state
  isDragging.value = false
  dragObjectId.value = null
}

// Handle mouse wheel for scaling (via event delegation)
function handleCanvasWheel(event: WheelEvent): void {
  if (!isEditable.value) return

  const target = event.target as HTMLElement
  const objectEl = target.closest('.scene-object') as HTMLElement | null

  if (!objectEl) return

  const objectId = objectEl.dataset.objectId
  if (!objectId) return

  const obj = findObjectById(objectId)
  if (!obj) return

  event.preventDefault()
  event.stopPropagation()

  emit('select', obj.id)

  const delta = event.deltaY > 0 ? -0.1 : 0.1
  const newScale = Math.max(0.2, Math.min(3, obj.scale + delta))

  emit('scale-update', obj.id, newScale)
}

// Click handlers
function handleObjectClick(obj: SceneObjectWithDetails, event: MouseEvent): void {
  event.stopPropagation()
  emit('object-click', obj, event)

  // Only show tooltip if we didn't just finish dragging
  const offsetX = Math.abs(dragCurrentMouse.value.x - dragStartMouse.value.x)
  const offsetY = Math.abs(dragCurrentMouse.value.y - dragStartMouse.value.y)
  if (offsetX < 5 && offsetY < 5) {
    tooltipObject.value = obj
    tooltipPosition.value = { x: event.clientX, y: event.clientY }
  }
}

function handleCanvasClick(): void {
  tooltipObject.value = null
}

function closeTooltip(): void {
  tooltipObject.value = null
}

// Global document listener for mousedown - catches all mousedown events
function handleGlobalMouseDown(event: MouseEvent): void {
  // Only handle left click
  if (event.button !== 0) return

  // Find if we clicked on a scene-object within our canvas
  const target = event.target as HTMLElement
  const objectEl = target.closest('.scene-object') as HTMLElement | null
  if (!objectEl) return

  // Make sure it's within our canvas
  const canvas = objectEl.closest('.scene-object-canvas')
  if (canvas !== canvasRef.value) return

  const objectId = objectEl.dataset.objectId
  if (!objectId) return

  const obj = findObjectById(objectId)
  if (!obj) return

  if (!isEditable.value) return

  event.preventDefault()
  event.stopPropagation()

  // Close tooltip
  tooltipObject.value = null

  // Select the object
  emit('select', obj.id)

  // Start dragging
  isDragging.value = true
  dragObjectId.value = obj.id
  dragStartNormalized.value = { x: obj.position_x, y: obj.position_y }
  dragStartMouse.value = { x: event.clientX, y: event.clientY }
  dragCurrentMouse.value = { x: event.clientX, y: event.clientY }

  // Add document-level listeners for move and up
  document.addEventListener('mousemove', handleDocumentMouseMove)
  document.addEventListener('mouseup', handleDocumentMouseUp)
}

// Global wheel handler for scaling
function handleGlobalWheel(event: WheelEvent): void {
  if (!isEditable.value) return

  const target = event.target as HTMLElement
  const objectEl = target.closest('.scene-object') as HTMLElement | null
  if (!objectEl) return

  const canvas = objectEl.closest('.scene-object-canvas')
  if (canvas !== canvasRef.value) return

  const objectId = objectEl.dataset.objectId
  if (!objectId) return

  const obj = findObjectById(objectId)
  if (!obj) return

  event.preventDefault()
  event.stopPropagation()

  emit('select', obj.id)

  const delta = event.deltaY > 0 ? -0.1 : 0.1
  const newScale = Math.max(0.2, Math.min(3, obj.scale + delta))

  emit('scale-update', obj.id, newScale)
}

// Expose drag simulation API for E2E testing
declare global {
  interface Window {
    __sceneObjectDrag?: {
      startDrag: (objectId: string, startX: number, startY: number) => boolean
      moveDrag: (clientX: number, clientY: number) => void
      endDrag: () => void
    }
  }
}

function exposeDragAPI(): void {
  window.__sceneObjectDrag = {
    startDrag: (objectId: string, startX: number, startY: number): boolean => {
      const obj = findObjectById(objectId)
      if (!obj || !isEditable.value) return false

      isDragging.value = true
      dragObjectId.value = obj.id
      dragStartNormalized.value = { x: obj.position_x, y: obj.position_y }
      dragStartMouse.value = { x: startX, y: startY }
      dragCurrentMouse.value = { x: startX, y: startY }

      emit('select', obj.id)
      return true
    },
    moveDrag: (clientX: number, clientY: number): void => {
      if (!isDragging.value) return
      dragCurrentMouse.value = { x: clientX, y: clientY }
    },
    endDrag: (): void => {
      if (!isDragging.value) return

      const offsetX = dragCurrentMouse.value.x - dragStartMouse.value.x
      const offsetY = dragCurrentMouse.value.y - dragStartMouse.value.y
      const moved = Math.abs(offsetX) > 3 || Math.abs(offsetY) > 3

      const bounds = effectiveBounds.value

      if (moved && bounds.width > 0 && bounds.height > 0 && dragObjectId.value) {
        const deltaX = offsetX / bounds.width
        const deltaY = offsetY / bounds.height
        const newX = Math.max(0, Math.min(1, dragStartNormalized.value.x + deltaX))
        const newY = Math.max(0, Math.min(1, dragStartNormalized.value.y + deltaY))

        emit('position-update', dragObjectId.value, newX, newY)
      }

      isDragging.value = false
      dragObjectId.value = null
    }
  }
}

// Lifecycle
onMounted(() => {
  updateImageBounds()
  window.addEventListener('resize', updateImageBounds)
  // Use document-level listeners that catch all events
  document.addEventListener('mousedown', handleGlobalMouseDown, { capture: true })
  document.addEventListener('wheel', handleGlobalWheel, { capture: true, passive: false })
  // Expose drag API for testing
  exposeDragAPI()
})

onUnmounted(() => {
  window.removeEventListener('resize', updateImageBounds)
  document.removeEventListener('mousemove', handleDocumentMouseMove)
  document.removeEventListener('mouseup', handleDocumentMouseUp)
  document.removeEventListener('mousedown', handleGlobalMouseDown, { capture: true })
  document.removeEventListener('wheel', handleGlobalWheel, { capture: true })
})

// Watch for background changes
watch(
  () => props.backgroundUrl,
  async () => {
    await nextTick()
    setTimeout(updateImageBounds, 100)
  }
)
</script>

<template>
  <div
    ref="canvasRef"
    class="scene-object-canvas"
    :class="{ editable: isEditable, dragging: isDragging }"
    @click="handleCanvasClick"
  >
    <!-- Background image -->
    <div v-if="props.backgroundUrl" class="canvas-background">
      <img
        ref="imageRef"
        :src="props.backgroundUrl"
        alt="Scene background"
        @load="updateImageBounds"
      />
    </div>

    <!-- Empty state -->
    <div v-else class="canvas-empty">
      <div class="empty-icon">
        <svg
          xmlns="http://www.w3.org/2000/svg"
          width="48"
          height="48"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="1"
        >
          <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
          <circle cx="8.5" cy="8.5" r="1.5" />
          <polyline points="21 15 16 10 5 21" />
        </svg>
      </div>
      <p>No background image</p>
    </div>

    <!-- Scene objects -->
    <div
      v-for="obj in objectPositions"
      :key="obj.id"
      class="scene-object"
      :data-object-id="obj.id"
      :class="{
        selected: props.selectedObjectId === obj.id,
        'is-dragging': isDragging && dragObjectId === obj.id
      }"
      :style="{
        left: `${obj.pixelX}px`,
        top: `${obj.pixelY}px`,
        transform: `translate(-50%, -50%) scale(${obj.scale})`,
        zIndex: obj.z_index + 10
      }"
      @click="handleObjectClick(obj, $event)"
    >
      <img
        v-if="obj.asset"
        :src="`asset://project/${obj.asset.path}`"
        :alt="obj.name"
        draggable="false"
      />
      <div v-else class="object-placeholder">
        {{ obj.name }}
      </div>

      <!-- Scale indicator for selected object -->
      <div v-if="props.selectedObjectId === obj.id && isEditable" class="scale-indicator">
        {{ Math.round(obj.scale * 100) }}%
      </div>
    </div>

    <!-- Tooltip -->
    <SceneObjectTooltip
      v-if="tooltipObject"
      :object="tooltipObject"
      :position="tooltipPosition"
      @close="closeTooltip"
    />

    <!-- Help text -->
    <div v-if="isEditable && props.objects.length > 0" class="canvas-help">
      Drag to move • Scroll to resize
    </div>
  </div>
</template>

<style scoped>
.scene-object-canvas {
  position: relative;
  width: 100%;
  height: 100%;
  min-height: 400px;
  overflow: hidden;
  background: var(--color-background-muted);
  border-radius: 8px;
}

.scene-object-canvas.editable {
  cursor: crosshair;
}

.scene-object-canvas.dragging {
  cursor: grabbing !important;
}

.canvas-background {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  pointer-events: none;
}

.canvas-background img {
  max-width: 100%;
  max-height: 100%;
  object-fit: contain;
  pointer-events: none;
  user-select: none;
  -webkit-user-drag: none;
}

.canvas-empty {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  color: var(--color-text-muted);
  gap: 12px;
}

.empty-icon {
  opacity: 0.5;
}

.scene-object {
  position: absolute;
  cursor: grab;
  user-select: none;
  transition: box-shadow 0.15s ease;
}

.scene-object:hover {
  box-shadow: 0 0 0 2px var(--color-primary);
}

.scene-object.selected {
  box-shadow: 0 0 0 3px var(--color-primary);
}

.scene-object.is-dragging {
  cursor: grabbing !important;
  opacity: 0.85;
  box-shadow: 0 0 0 3px var(--color-primary), 0 8px 24px rgba(0, 0, 0, 0.3);
  transition: none;
  z-index: 1000 !important;
}

.scene-object img {
  display: block;
  max-width: 150px;
  max-height: 150px;
  object-fit: contain;
  pointer-events: none;
  user-select: none;
  -webkit-user-drag: none;
}

.object-placeholder {
  padding: 8px 12px;
  background: var(--color-surface);
  border-radius: 4px;
  font-size: 12px;
  color: var(--color-text-muted);
  pointer-events: none;
}

.scale-indicator {
  position: absolute;
  bottom: -24px;
  left: 50%;
  transform: translateX(-50%);
  padding: 2px 8px;
  background: var(--color-primary);
  color: white;
  font-size: 10px;
  font-weight: 600;
  border-radius: 4px;
  white-space: nowrap;
  pointer-events: none;
}

.canvas-help {
  position: absolute;
  bottom: 12px;
  left: 50%;
  transform: translateX(-50%);
  padding: 6px 12px;
  background: rgba(0, 0, 0, 0.7);
  color: white;
  font-size: 12px;
  border-radius: 6px;
  pointer-events: none;
  opacity: 0.8;
}
</style>
