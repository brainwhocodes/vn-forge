/**
 * Test Setup File
 * Runs before all tests
 */

import { vi, beforeAll, afterAll, afterEach } from 'vitest'

// Mock Electron modules that aren't available in test environment
vi.mock('electron', () => ({
  app: {
    getPath: vi.fn((name: string) => `/mock/path/${name}`),
    getAppPath: vi.fn(() => '/mock/app/path'),
    getVersion: vi.fn(() => '0.1.0'),
    whenReady: vi.fn(() => Promise.resolve()),
    on: vi.fn(),
    quit: vi.fn(),
    requestSingleInstanceLock: vi.fn(() => true)
  },
  ipcMain: {
    handle: vi.fn(),
    on: vi.fn(),
    removeHandler: vi.fn()
  },
  ipcRenderer: {
    invoke: vi.fn(),
    on: vi.fn(),
    send: vi.fn()
  },
  dialog: {
    showOpenDialog: vi.fn(),
    showSaveDialog: vi.fn(),
    showMessageBox: vi.fn()
  },
  BrowserWindow: vi.fn().mockImplementation(() => ({
    loadFile: vi.fn(),
    loadURL: vi.fn(),
    on: vi.fn(),
    webContents: {
      openDevTools: vi.fn(),
      setWindowOpenHandler: vi.fn(),
      on: vi.fn()
    },
    show: vi.fn(),
    isMinimized: vi.fn(() => false),
    restore: vi.fn(),
    focus: vi.fn()
  })),
  contextBridge: {
    exposeInMainWorld: vi.fn()
  },
  shell: {
    openExternal: vi.fn()
  }
}))

// Mock @electron-toolkit/utils
vi.mock('@electron-toolkit/utils', () => ({
  electronApp: {
    setAppUserModelId: vi.fn()
  },
  optimizer: {
    watchWindowShortcuts: vi.fn()
  },
  is: {
    dev: true
  }
}))

// Set up test environment variables
beforeAll(() => {
  // Ensure clean environment for tests
  process.env.NODE_ENV = 'test'
})

afterEach(() => {
  // Clear all mocks after each test
  vi.clearAllMocks()
})

afterAll(() => {
  // Reset modules after all tests
  vi.resetModules()
})

// Utility functions for tests
export function createMockElectronAPI() {
  return {
    config: {
      get: vi.fn(),
      set: vi.fn(),
      getAll: vi.fn()
    },
    project: {
      create: vi.fn(),
      open: vi.fn(),
      close: vi.fn(),
      getInfo: vi.fn(),
      listRecent: vi.fn()
    },
    job: {
      start: vi.fn(),
      cancel: vi.fn(),
      getStatus: vi.fn(),
      list: vi.fn(),
      onProgress: vi.fn(() => () => {}),
      onCompleted: vi.fn(() => () => {}),
      onFailed: vi.fn(() => () => {})
    },
    dialog: {
      openDirectory: vi.fn(),
      openFile: vi.fn(),
      saveFile: vi.fn()
    },
    app: {
      getVersion: vi.fn(() => Promise.resolve('0.1.0')),
      getPath: vi.fn()
    },
    on: vi.fn(() => () => {})
  }
}

// Make test utilities available globally
declare global {
  // eslint-disable-next-line no-var
  var createMockElectronAPI: typeof createMockElectronAPI
}

globalThis.createMockElectronAPI = createMockElectronAPI
