/**
 * Confirmation dialog composable
 */

import { ref, computed, readonly } from 'vue'

export interface ConfirmDialogOptions {
  title: string
  message: string
  confirmText?: string
  cancelText?: string
  confirmClass?: string
}

const isOpen = ref(false)
const options = ref<ConfirmDialogOptions>({
  title: '',
  message: '',
  confirmText: 'Confirm',
  cancelText: 'Cancel',
  confirmClass: 'btn-primary'
})
const isLoading = ref(false)

let resolvePromise: ((value: boolean) => void) | null = null

/**
 * Open confirmation dialog and wait for response
 */
function confirm(opts: ConfirmDialogOptions): Promise<boolean> {
  options.value = {
    confirmText: 'Confirm',
    cancelText: 'Cancel',
    confirmClass: 'btn-primary',
    ...opts
  }
  isOpen.value = true
  isLoading.value = false

  return new Promise((resolve) => {
    resolvePromise = resolve
  })
}

/**
 * Confirm deletion with default styling
 */
function confirmDelete(itemName: string, itemType = 'item'): Promise<boolean> {
  return confirm({
    title: `Delete ${itemType}`,
    message: `Are you sure you want to delete "${itemName}"? This action cannot be undone.`,
    confirmText: 'Delete',
    confirmClass: 'btn-error'
  })
}

/**
 * Handle confirm action
 */
function handleConfirm(): void {
  isOpen.value = false
  resolvePromise?.(true)
  resolvePromise = null
}

/**
 * Handle cancel action
 */
function handleCancel(): void {
  isOpen.value = false
  resolvePromise?.(false)
  resolvePromise = null
}

/**
 * Set loading state
 */
function setLoading(loading: boolean): void {
  isLoading.value = loading
}

/**
 * Confirmation dialog composable
 */
export function useConfirmDialog() {
  return {
    isOpen: readonly(isOpen),
    options: readonly(options),
    isLoading: readonly(isLoading),
    confirm,
    confirmDelete,
    handleConfirm,
    handleCancel,
    setLoading
  }
}
