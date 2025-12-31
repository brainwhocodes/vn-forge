import { contextBridge, ipcRenderer } from 'electron'
import { electronAPI } from './api'

// Expose the type-safe API to the renderer process
// SECURITY: Never expose ipcRenderer directly
contextBridge.exposeInMainWorld('electronAPI', electronAPI)

// Expose type information
contextBridge.exposeInMainWorld('__IS_ELECTRON__', true)

// Handle IPC events from main process
// These are forwarded to registered callbacks in the renderer
const eventCallbacks = new Map<string, Set<(...args: unknown[]) => void>>()

// Pre-register event listeners for main->renderer communication
const eventChannels = [
  'job:progress',
  'job:completed',
  'job:failed'
] as const

for (const channel of eventChannels) {
  ipcRenderer.on(channel, (_, ...args) => {
    const callbacks = eventCallbacks.get(channel)
    if (callbacks) {
      callbacks.forEach((callback) => callback(...args))
    }
  })
}

// Export event subscription helper (used internally by api.ts)
export function subscribeToEvent(
  channel: string,
  callback: (...args: unknown[]) => void
): () => void {
  if (!eventCallbacks.has(channel)) {
    eventCallbacks.set(channel, new Set())
  }
  eventCallbacks.get(channel)!.add(callback)

  // Return unsubscribe function
  return () => {
    eventCallbacks.get(channel)?.delete(callback)
  }
}
