import { dialog, app, BrowserWindow } from 'electron'
import {
  IPC_CHANNELS,
  type ConfigGetRequest,
  type ConfigSetRequest,
  type OpenDirectoryOptions,
  type OpenFileOptions,
  type SaveFileOptions,
  type AppPath
} from '@shared/types/ipc'
import { configResolver } from '../config'
import { registerProjectHandlers } from './handlers/ProjectHandlers'
import { registerJobHandlers } from './handlers/JobHandlers'
import { registerAiHandlers } from './handlers/AiHandlers'
import { registerCharacterHandlers } from './handlers/CharacterHandlers'
import { registerSceneHandlers } from './handlers/SceneHandlers'
import { registerNarrativeHandlers } from './handlers/NarrativeHandlers'
import { registerHandler, registerVoidHandler } from './utils/HandlerUtils'

/**
 * Register all IPC handlers for main process
 */
export function registerIpcHandlers(): void {
  registerConfigHandlers()
  registerDialogHandlers()
  registerAppHandlers()
  registerProjectHandlers()
  registerJobHandlers()
  registerAiHandlers()
  registerCharacterHandlers()
  registerSceneHandlers()
  registerNarrativeHandlers()
}

// ==========================================================================
// Configuration Handlers
// ==========================================================================

function registerConfigHandlers(): void {
  registerHandler(
    IPC_CHANNELS.CONFIG_GET,
    async (request: ConfigGetRequest) => configResolver.get(request.key),
    'CONFIG_GET_ERROR'
  )

  registerVoidHandler(
    IPC_CHANNELS.CONFIG_SET,
    async (request: ConfigSetRequest) => {
      await configResolver.set(request.key, request.value)
    },
    'CONFIG_SET_ERROR'
  )

  registerHandler(
    IPC_CHANNELS.CONFIG_GET_ALL,
    async () => configResolver.getAll(),
    'CONFIG_GET_ALL_ERROR'
  )
}

// ==========================================================================
// Dialog Handlers
// ==========================================================================

function registerDialogHandlers(): void {
  registerHandler(
    IPC_CHANNELS.DIALOG_OPEN_DIRECTORY,
    async (options: OpenDirectoryOptions) => {
      const win = BrowserWindow.getFocusedWindow()
      const result = await dialog.showOpenDialog(win!, {
        title: options.title ?? 'Select Directory',
        defaultPath: options.defaultPath,
        buttonLabel: options.buttonLabel,
        properties: ['openDirectory', 'createDirectory']
      })
      return result.canceled || result.filePaths.length === 0 ? null : result.filePaths[0]
    },
    'DIALOG_ERROR'
  )

  registerHandler(
    IPC_CHANNELS.DIALOG_OPEN_FILE,
    async (options: OpenFileOptions) => {
      const properties: ('openFile' | 'multiSelections')[] = ['openFile']
      if (options.multiSelections) properties.push('multiSelections')

      const win = BrowserWindow.getFocusedWindow()
      const result = await dialog.showOpenDialog(win!, {
        title: options.title ?? 'Select File',
        defaultPath: options.defaultPath,
        buttonLabel: options.buttonLabel,
        filters: options.filters,
        properties
      })
      return result.canceled || result.filePaths.length === 0 ? null : result.filePaths
    },
    'DIALOG_ERROR'
  )

  registerHandler(
    IPC_CHANNELS.DIALOG_SAVE_FILE,
    async (options: SaveFileOptions) => {
      const win = BrowserWindow.getFocusedWindow()
      const result = await dialog.showSaveDialog(win!, {
        title: options.title ?? 'Save File',
        defaultPath: options.defaultPath,
        buttonLabel: options.buttonLabel,
        filters: options.filters
      })
      return result.canceled || !result.filePath ? null : result.filePath
    },
    'DIALOG_ERROR'
  )
}

// ==========================================================================
// App Handlers
// ==========================================================================

function registerAppHandlers(): void {
  registerHandler(
    IPC_CHANNELS.APP_GET_VERSION,
    async () => app.getVersion(),
    'APP_VERSION_ERROR'
  )

  registerHandler(
    IPC_CHANNELS.APP_GET_PATH,
    async (pathName: AppPath) => app.getPath(pathName),
    'APP_PATH_ERROR'
  )
}
