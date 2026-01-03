<script setup lang="ts">
/**
 * Scene Object Generate Form
 *
 * Form for generating new scene objects via AI.
 */

import { ref, computed } from 'vue'

const props = defineProps<{
  isGenerating?: boolean
}>()

const emit = defineEmits<{
  generate: [params: {
    name: string
    description: string
    category: string
    material?: string
    relativeSize?: string
    positionX?: number
    positionY?: number
  }]
  cancel: []
}>()

// Form state
const name = ref('')
const description = ref('')
const category = ref('prop')
const material = ref('')
const relativeSize = ref('medium')

// Category options
const categoryOptions = [
  { value: 'furniture', label: 'Furniture' },
  { value: 'prop', label: 'Prop' },
  { value: 'item', label: 'Item' },
  { value: 'nature', label: 'Nature' },
  { value: 'technology', label: 'Technology' },
  { value: 'decoration', label: 'Decoration' },
  { value: 'food', label: 'Food' },
  { value: 'vehicle', label: 'Vehicle' },
  { value: 'custom', label: 'Custom' }
]

// Size options
const sizeOptions = [
  { value: 'small', label: 'Small' },
  { value: 'medium', label: 'Medium' },
  { value: 'large', label: 'Large' }
]

// Validation
const isValid = computed(() => {
  return name.value.trim().length > 0 && description.value.trim().length > 0
})

function handleSubmit(): void {
  if (!isValid.value || props.isGenerating) return

  emit('generate', {
    name: name.value.trim(),
    description: description.value.trim(),
    category: category.value,
    material: material.value.trim() || undefined,
    relativeSize: relativeSize.value,
    positionX: 0.5, // Center by default
    positionY: 0.5
  })
}

function handleCancel(): void {
  emit('cancel')
}
</script>

<template>
  <div class="generate-form">
    <div class="form-header">
      <h4 class="form-title">Generate Object</h4>
    </div>

    <form @submit.prevent="handleSubmit">
      <div class="form-group">
        <label for="object-name">Name</label>
        <input
          id="object-name"
          v-model="name"
          type="text"
          placeholder="e.g., Wooden Chair"
          :disabled="props.isGenerating"
        />
      </div>

      <div class="form-group">
        <label for="object-description">Description</label>
        <textarea
          id="object-description"
          v-model="description"
          rows="3"
          placeholder="Describe the object in detail..."
          :disabled="props.isGenerating"
        />
      </div>

      <div class="form-row">
        <div class="form-group">
          <label for="object-category">Category</label>
          <select id="object-category" v-model="category" :disabled="props.isGenerating">
            <option
              v-for="opt in categoryOptions"
              :key="opt.value"
              :value="opt.value"
            >
              {{ opt.label }}
            </option>
          </select>
        </div>

        <div class="form-group">
          <label for="object-size">Size</label>
          <select id="object-size" v-model="relativeSize" :disabled="props.isGenerating">
            <option
              v-for="opt in sizeOptions"
              :key="opt.value"
              :value="opt.value"
            >
              {{ opt.label }}
            </option>
          </select>
        </div>
      </div>

      <div class="form-group">
        <label for="object-material">Material (optional)</label>
        <input
          id="object-material"
          v-model="material"
          type="text"
          placeholder="e.g., wood, metal, glass"
          :disabled="props.isGenerating"
        />
      </div>

      <div class="form-actions">
        <button
          type="button"
          class="btn-secondary"
          :disabled="props.isGenerating"
          @click="handleCancel"
        >
          Cancel
        </button>
        <button
          type="submit"
          class="btn-primary"
          :disabled="!isValid || props.isGenerating"
        >
          <span v-if="props.isGenerating" class="spinner" />
          {{ props.isGenerating ? 'Generating...' : 'Generate' }}
        </button>
      </div>
    </form>
  </div>
</template>

<style scoped>
.generate-form {
  padding: 16px;
  background: var(--color-background-muted);
  border-bottom: 1px solid var(--color-border);
}

.form-header {
  margin-bottom: 12px;
}

.form-title {
  margin: 0;
  font-size: 13px;
  font-weight: 600;
  color: var(--color-text);
}

.form-group {
  margin-bottom: 12px;
}

.form-group label {
  display: block;
  margin-bottom: 4px;
  font-size: 12px;
  font-weight: 500;
  color: var(--color-text-secondary);
}

.form-group input,
.form-group textarea,
.form-group select {
  width: 100%;
  padding: 8px 12px;
  font-size: 13px;
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: 6px;
  color: var(--color-text);
  transition: border-color 0.15s ease;
}

.form-group input:focus,
.form-group textarea:focus,
.form-group select:focus {
  outline: none;
  border-color: var(--color-primary);
}

.form-group input:disabled,
.form-group textarea:disabled,
.form-group select:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.form-group textarea {
  resize: vertical;
  min-height: 60px;
}

.form-row {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px;
}

.form-actions {
  display: flex;
  gap: 8px;
  justify-content: flex-end;
  margin-top: 16px;
}

.btn-primary,
.btn-secondary {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 8px 16px;
  font-size: 13px;
  font-weight: 500;
  border: none;
  border-radius: 6px;
  cursor: pointer;
  transition: all 0.15s ease;
}

.btn-primary {
  background: var(--color-primary);
  color: white;
}

.btn-primary:hover:not(:disabled) {
  background: var(--color-primary-hover);
}

.btn-primary:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.btn-secondary {
  background: var(--color-background);
  color: var(--color-text);
  border: 1px solid var(--color-border);
}

.btn-secondary:hover:not(:disabled) {
  background: var(--color-background-muted);
}

.btn-secondary:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.spinner {
  width: 14px;
  height: 14px;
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
