/**
 * IPC Handler Utilities
 *
 * Provides utilities for creating IPC handlers with consistent error handling.
 */

import { ipcMain, type IpcMainInvokeEvent } from 'electron'
import type { IpcResponse } from '@shared/types/ipc'
import { getErrorCode, getErrorMessage } from '../../errors/AppError'

/**
 * Create a success response
 */
export function success<T>(data: T): IpcResponse<T> {
  return { success: true, data }
}

/**
 * Create a success response with no data
 */
export function successVoid(): IpcResponse<void> {
  return { success: true }
}

/**
 * Create an error response from an unknown error
 */
export function errorResponse(error: unknown, fallbackCode: string): IpcResponse<never> {
  return {
    success: false,
    error: {
      code: getErrorCode(error, fallbackCode),
      message: getErrorMessage(error)
    }
  }
}

/**
 * Handler function type with typed arguments
 */
type HandlerFn<TArgs extends unknown[], TResult> = (
  event: IpcMainInvokeEvent,
  ...args: TArgs
) => Promise<TResult>

/**
 * Register an IPC handler with automatic error wrapping
 *
 * @param channel - IPC channel name
 * @param handler - Async handler function that returns the data directly (not wrapped in IpcResponse)
 * @param errorCode - Default error code if error doesn't provide one
 */
export function registerHandler<TArgs extends unknown[], TResult>(
  channel: string,
  handler: (...args: TArgs) => Promise<TResult>,
  errorCode: string
): void {
  ipcMain.handle(
    channel,
    async (_event: IpcMainInvokeEvent, ...args: unknown[]): Promise<IpcResponse<TResult>> => {
      try {
        const result = await handler(...(args as TArgs))
        return success(result)
      } catch (error) {
        return errorResponse(error, errorCode)
      }
    }
  )
}

/**
 * Register an IPC handler that returns void
 */
export function registerVoidHandler<TArgs extends unknown[]>(
  channel: string,
  handler: (...args: TArgs) => Promise<void>,
  errorCode: string
): void {
  ipcMain.handle(
    channel,
    async (_event: IpcMainInvokeEvent, ...args: unknown[]): Promise<IpcResponse<void>> => {
      try {
        await handler(...(args as TArgs))
        return successVoid()
      } catch (error) {
        return errorResponse(error, errorCode)
      }
    }
  )
}
