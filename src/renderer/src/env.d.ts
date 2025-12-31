/// <reference types="vite/client" />

import type { ElectronAPI } from '../../preload/api'

declare module '*.vue' {
  import type { DefineComponent } from 'vue'
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const component: DefineComponent<object, object, any>
  export default component
}

// Augment Window interface with Electron API
declare global {
  interface Window {
    electronAPI: ElectronAPI
    __IS_ELECTRON__: boolean
  }
}

export {}
