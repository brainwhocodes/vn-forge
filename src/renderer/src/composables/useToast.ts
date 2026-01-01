/**
 * Toast notification composable
 */

import { ref, readonly } from 'vue'

export type ToastType = 'success' | 'error' | 'info' | 'warning'

export interface Toast {
  id: number
  type: ToastType
  message: string
}

const toasts = ref<Toast[]>([])
let nextId = 1

/**
 * Add a toast notification
 */
function show(message: string, type: ToastType = 'info', duration = 5000): number {
  const id = nextId++
  toasts.value.push({ id, type, message })

  if (duration > 0) {
    setTimeout(() => dismiss(id), duration)
  }

  return id
}

/**
 * Dismiss a toast by ID
 */
function dismiss(id: number): void {
  const index = toasts.value.findIndex(t => t.id === id)
  if (index !== -1) {
    toasts.value.splice(index, 1)
  }
}

/**
 * Clear all toasts
 */
function clear(): void {
  toasts.value = []
}

/**
 * Shorthand methods
 */
function success(message: string, duration?: number): number {
  return show(message, 'success', duration)
}

function error(message: string, duration?: number): number {
  return show(message, 'error', duration)
}

function info(message: string, duration?: number): number {
  return show(message, 'info', duration)
}

function warning(message: string, duration?: number): number {
  return show(message, 'warning', duration)
}

/**
 * Toast composable
 */
export function useToast() {
  return {
    toasts: readonly(toasts),
    show,
    dismiss,
    clear,
    success,
    error,
    info,
    warning
  }
}
