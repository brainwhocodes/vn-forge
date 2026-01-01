/**
 * Character IPC Handlers
 *
 * Handles character-related IPC requests from the renderer process.
 */

import { IPC_CHANNELS } from '@shared/types/ipc'
import type {
  CharacterListFilter,
  UpdateCharacterInput,
  CharacterPromptParams,
  SpriteVariantPromptParams,
  SpriteVariantType
} from '@shared/types'
import { registerHandler } from '../utils/HandlerUtils'
import {
  requireCharacterServices,
  clearProjectServices as clearServices
} from '../../services/utils/ServiceContext'

// Re-export for use by ProjectService when closing
export const clearProjectServices = clearServices

export function registerCharacterHandlers(): void {
  // ==========================================================================
  // Character CRUD
  // ==========================================================================

  registerHandler(
    IPC_CHANNELS.CHARACTER_LIST,
    async (filter?: CharacterListFilter, page?: number, pageSize?: number) => {
      const { characterService } = requireCharacterServices()
      return characterService.listCharacters(filter, page, pageSize)
    },
    'CHARACTER_LIST_ERROR'
  )

  registerHandler(
    IPC_CHANNELS.CHARACTER_GET,
    async (characterId: string, includeVersions?: boolean, includeVariants?: boolean) => {
      const { characterService } = requireCharacterServices()
      return characterService.getCharacterWithDetails(characterId, includeVersions, includeVariants) ?? null
    },
    'CHARACTER_GET_ERROR'
  )

  registerHandler(
    IPC_CHANNELS.CHARACTER_CREATE,
    async (name: string, description?: string) => {
      const { characterService } = requireCharacterServices()
      return characterService.createCharacter(name, description)
    },
    'CHARACTER_CREATE_ERROR'
  )

  registerHandler(
    IPC_CHANNELS.CHARACTER_UPDATE,
    async (characterId: string, update: UpdateCharacterInput) => {
      const { characterService } = requireCharacterServices()
      return characterService.updateCharacter(characterId, update) ?? null
    },
    'CHARACTER_UPDATE_ERROR'
  )

  registerHandler(
    IPC_CHANNELS.CHARACTER_DELETE,
    async (characterId: string) => {
      const { characterService } = requireCharacterServices()
      return characterService.deleteCharacter(characterId)
    },
    'CHARACTER_DELETE_ERROR'
  )

  // ==========================================================================
  // Reference Sheet Generation
  // ==========================================================================

  registerHandler(
    IPC_CHANNELS.CHARACTER_GENERATE_REFERENCE,
    async (
      characterId: string,
      promptParams: CharacterPromptParams,
      generationSettings?: Record<string, unknown>
    ) => {
      const { referenceSheetService } = requireCharacterServices()
      const result = await referenceSheetService.generate({
        characterId,
        promptParams,
        generationSettings
      })
      return {
        versionId: result.versionId ?? '',
        success: result.success,
        error: result.error
      }
    },
    'REFERENCE_GENERATE_ERROR'
  )

  // ==========================================================================
  // Version Management
  // ==========================================================================

  registerHandler(
    IPC_CHANNELS.CHARACTER_GET_VERSIONS,
    async (characterId: string, includeVariants?: boolean) => {
      const { characterService } = requireCharacterServices()
      const character = await characterService.getCharacterWithDetails(
        characterId,
        true,
        includeVariants ?? false
      )
      return character?.versions ?? []
    },
    'VERSION_LIST_ERROR'
  )

  registerHandler(
    IPC_CHANNELS.CHARACTER_DELETE_VERSION,
    async (versionId: string) => {
      const { characterService } = requireCharacterServices()
      return characterService.deleteVersion(versionId)
    },
    'VERSION_DELETE_ERROR'
  )

  // ==========================================================================
  // Sprite Variant Management
  // ==========================================================================

  registerHandler(
    IPC_CHANNELS.VARIANT_LIST,
    async (characterVersionId: string, variantType?: SpriteVariantType) => {
      const { characterService } = requireCharacterServices()

      const variants = variantType
        ? await characterService.getVariantsByType(characterVersionId, variantType)
        : await characterService.getVariants(characterVersionId)

      // Get details for each variant
      const detailed = await Promise.all(
        variants.map((v) => characterService.getVariantWithDetails(v.id))
      )
      return detailed.filter((v) => v !== undefined)
    },
    'VARIANT_LIST_ERROR'
  )

  registerHandler(
    IPC_CHANNELS.VARIANT_GET,
    async (variantId: string) => {
      const { characterService } = requireCharacterServices()
      return characterService.getVariantWithDetails(variantId) ?? null
    },
    'VARIANT_GET_ERROR'
  )

  registerHandler(
    IPC_CHANNELS.VARIANT_GENERATE,
    async (
      characterVersionId: string,
      variantType: SpriteVariantType,
      name: string,
      promptParams: SpriteVariantPromptParams,
      generationSettings?: Record<string, unknown>
    ) => {
      const { spriteVariantService } = requireCharacterServices()
      const result = await spriteVariantService.generate({
        characterVersionId,
        variantType,
        name,
        promptParams,
        generationSettings
      })
      return {
        variantId: result.variantId ?? '',
        success: result.success,
        error: result.error
      }
    },
    'VARIANT_GENERATE_ERROR'
  )

  registerHandler(
    IPC_CHANNELS.VARIANT_DELETE,
    async (variantId: string) => {
      const { characterService } = requireCharacterServices()
      return characterService.deleteVariant(variantId)
    },
    'VARIANT_DELETE_ERROR'
  )
}
