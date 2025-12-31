/**
 * AI IPC Handlers
 *
 * Handles AI-related IPC requests from the renderer process.
 */

import { ipcMain } from 'electron'
import {
  IPC_CHANNELS,
  type IpcResponse
} from '@shared/types/ipc'
import type {
  AIServiceStatus,
  ImageGenerationRequest,
  ImageGenerationResult,
  BuiltPrompt,
  PromptParams
} from '@shared/types/ai'
import {
  getImageGenerator,
  createCharacterPromptBuilder,
  createScenePromptBuilder,
  validatePromptParams
} from '../../ai'

/**
 * Register AI-related IPC handlers
 */
export function registerAiHandlers(): void {
  // Get AI service status
  ipcMain.handle(
    IPC_CHANNELS.AI_GET_STATUS,
    async (): Promise<IpcResponse<AIServiceStatus>> => {
      try {
        const generator = getImageGenerator()

        if (!generator) {
          return {
            success: true,
            data: {
              available: false,
              provider: 'mock',
              model: 'none',
              hasApiKey: false
            }
          }
        }

        const status = await generator.getStatus()
        return { success: true, data: status }
      } catch (error) {
        return {
          success: false,
          error: {
            code: 'AI_STATUS_ERROR',
            message: error instanceof Error ? error.message : 'Unknown error'
          }
        }
      }
    }
  )

  // Generate an image
  ipcMain.handle(
    IPC_CHANNELS.AI_GENERATE_IMAGE,
    async (_, request: ImageGenerationRequest): Promise<IpcResponse<ImageGenerationResult>> => {
      try {
        const generator = getImageGenerator()

        if (!generator) {
          return {
            success: false,
            error: {
              code: 'AI_NOT_INITIALIZED',
              message: 'Image generator is not initialized'
            }
          }
        }

        const result = await generator.generate(request)

        // Convert Buffer to base64 for IPC transfer
        const serializedResult: ImageGenerationResult = {
          ...result,
          images: result.images.map(img => ({
            ...img,
            data: img.data // Buffer is automatically serialized
          }))
        }

        return { success: true, data: serializedResult }
      } catch (error) {
        return {
          success: false,
          error: {
            code: 'AI_GENERATE_ERROR',
            message: error instanceof Error ? error.message : 'Unknown error'
          }
        }
      }
    }
  )

  // Build a prompt from parameters
  ipcMain.handle(
    IPC_CHANNELS.AI_BUILD_PROMPT,
    async (_, params: PromptParams): Promise<IpcResponse<BuiltPrompt>> => {
      try {
        let builtPrompt: BuiltPrompt

        switch (params.type) {
          case 'character_reference': {
            const builder = createCharacterPromptBuilder()
            builtPrompt = builder.build(params)
            break
          }
          case 'scene': {
            const builder = createScenePromptBuilder()
            builtPrompt = builder.build(params)
            break
          }
          case 'sprite_variant': {
            // Sprite variants use a combination approach
            // For now, return a basic structure
            builtPrompt = {
              prompt: `sprite variant: ${params.variantType}`,
              negativePrompt: 'low quality, blurry',
              recommendedAspectRatio: '3:4',
              metadata: {
                promptType: 'sprite_variant',
                paramHash: 'todo'
              }
            }
            break
          }
          default:
            return {
              success: false,
              error: {
                code: 'INVALID_PROMPT_TYPE',
                message: `Unknown prompt type: ${(params as { type: string }).type}`
              }
            }
        }

        return { success: true, data: builtPrompt }
      } catch (error) {
        return {
          success: false,
          error: {
            code: 'PROMPT_BUILD_ERROR',
            message: error instanceof Error ? error.message : 'Unknown error'
          }
        }
      }
    }
  )

  // Validate prompt parameters
  ipcMain.handle(
    IPC_CHANNELS.AI_VALIDATE_PROMPT,
    async (_, params: unknown): Promise<IpcResponse<{ valid: boolean; errors?: string[] }>> => {
      try {
        const result = validatePromptParams(params)

        return {
          success: true,
          data: {
            valid: result.success,
            errors: result.errors
          }
        }
      } catch (error) {
        return {
          success: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: error instanceof Error ? error.message : 'Unknown error'
          }
        }
      }
    }
  )
}
