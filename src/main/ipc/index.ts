import { ipcMain, dialog, app, BrowserWindow } from 'electron'
import {
  IPC_CHANNELS,
  type IpcResponse,
  type ConfigGetRequest,
  type ConfigSetRequest,
  type OpenDirectoryOptions,
  type OpenFileOptions,
  type SaveFileOptions,
  type AppPath
} from '@shared/types/ipc'
import { configResolver } from '../config'
import { registerProjectHandlers } from './handlers/projectHandlers'
import { registerJobHandlers } from './handlers/jobHandlers'
import { registerAiHandlers } from './handlers/aiHandlers'
import { registerCharacterHandlers } from './handlers/characterHandlers'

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
}

// ============================================================================
// Configuration Handlers
// ============================================================================

function registerConfigHandlers(): void {
  ipcMain.handle(
    IPC_CHANNELS.CONFIG_GET,
    async (_, request: ConfigGetRequest): Promise<IpcResponse<unknown>> => {
      try {
        const value = await configResolver.get(request.key)
        return { success: true, data: value }
      } catch (error) {
        return {
          success: false,
          error: {
            code: 'CONFIG_GET_ERROR',
            message: error instanceof Error ? error.message : 'Unknown error'
          }
        }
      }
    }
  )

  ipcMain.handle(
    IPC_CHANNELS.CONFIG_SET,
    async (_, request: ConfigSetRequest): Promise<IpcResponse<void>> => {
      try {
        await configResolver.set(request.key, request.value)
        return { success: true }
      } catch (error) {
        return {
          success: false,
          error: {
            code: 'CONFIG_SET_ERROR',
            message: error instanceof Error ? error.message : 'Unknown error'
          }
        }
      }
    }
  )

  ipcMain.handle(
    IPC_CHANNELS.CONFIG_GET_ALL,
    async (): Promise<IpcResponse<Record<string, unknown>>> => {
      try {
        const config = await configResolver.getAll()
        return { success: true, data: config }
      } catch (error) {
        return {
          success: false,
          error: {
            code: 'CONFIG_GET_ALL_ERROR',
            message: error instanceof Error ? error.message : 'Unknown error'
          }
        }
      }
    }
  )
}

// ============================================================================
// Dialog Handlers
// ============================================================================

function registerDialogHandlers(): void {
  ipcMain.handle(
    IPC_CHANNELS.DIALOG_OPEN_DIRECTORY,
    async (_, options: OpenDirectoryOptions): Promise<IpcResponse<string | null>> => {
      try {
        const win = BrowserWindow.getFocusedWindow()
        const result = await dialog.showOpenDialog(win!, {
          title: options.title ?? 'Select Directory',
          defaultPath: options.defaultPath,
          buttonLabel: options.buttonLabel,
          properties: ['openDirectory', 'createDirectory']
        })

        if (result.canceled || result.filePaths.length === 0) {
          return { success: true, data: null }
        }

        return { success: true, data: result.filePaths[0] }
      } catch (error) {
        return {
          success: false,
          error: {
            code: 'DIALOG_ERROR',
            message: error instanceof Error ? error.message : 'Unknown error'
          }
        }
      }
    }
  )

  ipcMain.handle(
    IPC_CHANNELS.DIALOG_OPEN_FILE,
    async (_, options: OpenFileOptions): Promise<IpcResponse<string[] | null>> => {
      try {
        const properties: ('openFile' | 'multiSelections')[] = ['openFile']
        if (options.multiSelections) {
          properties.push('multiSelections')
        }

        const win = BrowserWindow.getFocusedWindow()
        const result = await dialog.showOpenDialog(win!, {
          title: options.title ?? 'Select File',
          defaultPath: options.defaultPath,
          buttonLabel: options.buttonLabel,
          filters: options.filters,
          properties
        })

        if (result.canceled || result.filePaths.length === 0) {
          return { success: true, data: null }
        }

        return { success: true, data: result.filePaths }
      } catch (error) {
        return {
          success: false,
          error: {
            code: 'DIALOG_ERROR',
            message: error instanceof Error ? error.message : 'Unknown error'
          }
        }
      }
    }
  )

  ipcMain.handle(
    IPC_CHANNELS.DIALOG_SAVE_FILE,
    async (_, options: SaveFileOptions): Promise<IpcResponse<string | null>> => {
      try {
        const win = BrowserWindow.getFocusedWindow()
        const result = await dialog.showSaveDialog(win!, {
          title: options.title ?? 'Save File',
          defaultPath: options.defaultPath,
          buttonLabel: options.buttonLabel,
          filters: options.filters
        })

        if (result.canceled || !result.filePath) {
          return { success: true, data: null }
        }

        return { success: true, data: result.filePath }
      } catch (error) {
        return {
          success: false,
          error: {
            code: 'DIALOG_ERROR',
            message: error instanceof Error ? error.message : 'Unknown error'
          }
        }
      }
    }
  )
}

// ============================================================================
// App Handlers
// ============================================================================

function registerAppHandlers(): void {
  ipcMain.handle(
    IPC_CHANNELS.APP_GET_VERSION,
    (): IpcResponse<string> => {
      return { success: true, data: app.getVersion() }
    }
  )

  ipcMain.handle(
    IPC_CHANNELS.APP_GET_PATH,
    (_, pathName: AppPath): IpcResponse<string> => {
      try {
        const path = app.getPath(pathName)
        return { success: true, data: path }
      } catch (error) {
        return {
          success: false,
          error: {
            code: 'APP_PATH_ERROR',
            message: error instanceof Error ? error.message : 'Unknown error'
          }
        }
      }
    }
  )
}
