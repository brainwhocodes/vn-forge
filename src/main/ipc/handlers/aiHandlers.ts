/**
 * AI IPC Handlers
 *
 * Handles AI-related IPC requests from the renderer process.
 */

import { IPC_CHANNELS } from '@shared/types/ipc'
import type {
  ImageGenerationRequest,
  BuiltPrompt,
  PromptParams
} from '@shared/types/ai'
import {
  getImageGenerator,
  createCharacterPromptBuilder,
  createScenePromptBuilder,
  validatePromptParams
} from '../../ai'
import { registerHandler } from '../utils/HandlerUtils'
import { ServiceError } from '../../errors/AppError'

export function registerAiHandlers(): void {
  // Get AI service status
  registerHandler(
    IPC_CHANNELS.AI_GET_STATUS,
    async () => {
      const generator = getImageGenerator()
      if (!generator) {
        return {
          available: false,
          provider: 'mock',
          model: 'none',
          hasApiKey: false
        }
      }
      return generator.getStatus()
    },
    'AI_STATUS_ERROR'
  )

  // Generate an image
  registerHandler(
    IPC_CHANNELS.AI_GENERATE_IMAGE,
    async (request: ImageGenerationRequest) => {
      const generator = getImageGenerator()
      if (!generator) {
        throw new ServiceError('AI_NOT_INITIALIZED', 'Image generator is not initialized')
      }
      return generator.generate(request)
    },
    'AI_GENERATE_ERROR'
  )

  // Build a prompt from parameters
  registerHandler(
    IPC_CHANNELS.AI_BUILD_PROMPT,
    async (params: PromptParams): Promise<BuiltPrompt> => {
      switch (params.type) {
        case 'character_reference':
          return createCharacterPromptBuilder().build(params)

        case 'scene':
          return createScenePromptBuilder().build(params)

        case 'sprite_variant':
          return {
            prompt: `sprite variant: ${params.variantType}`,
            negativePrompt: 'low quality, blurry',
            recommendedAspectRatio: '3:4',
            metadata: {
              promptType: 'sprite_variant',
              paramHash: 'todo'
            }
          }

        default:
          throw new ServiceError(
            'INVALID_PROMPT_TYPE',
            `Unknown prompt type: ${(params as { type: string }).type}`
          )
      }
    },
    'PROMPT_BUILD_ERROR'
  )

  // Validate prompt parameters
  registerHandler(
    IPC_CHANNELS.AI_VALIDATE_PROMPT,
    async (params: unknown) => {
      const result = validatePromptParams(params)
      return {
        valid: result.success,
        errors: result.errors
      }
    },
    'VALIDATION_ERROR'
  )
}
