/**
 * Character IPC Handlers
 *
 * Handles character-related IPC requests from the renderer process.
 */

import { ipcMain } from 'electron'
import {
  IPC_CHANNELS,
  type IpcResponse
} from '@shared/types/ipc'
import type {
  Character,
  SpriteVariant
} from '@shared/types/database'
import type {
  CharacterWithDetails,
  CharacterVersionWithDetails,
  SpriteVariantWithDetails,
  CharacterListFilter,
  CharacterListResult,
  UpdateCharacterInput,
  CharacterPromptParams,
  SpriteVariantPromptParams,
  SpriteVariantType
} from '@shared/types'
import { CharacterService } from '../../services/CharacterService'
import { ReferenceSheetService } from '../../services/ReferenceSheetService'
import { SpriteVariantService } from '../../services/SpriteVariantService'

import { ProjectService, type ProjectContext } from '../../services/ProjectService'

// Store active services per project
const projectServices = new Map<string, {
  characterService: CharacterService
  referenceSheetService: ReferenceSheetService
  spriteVariantService: SpriteVariantService
}>()

/**
 * Get or create services for a project
 */
function getServices(ctx: ProjectContext) {
  let services = projectServices.get(ctx.projectId)
  if (!services) {
    services = {
      characterService: new CharacterService(ctx.db, ctx.projectPath, ctx.projectId),
      referenceSheetService: new ReferenceSheetService(ctx.db, ctx.projectPath, ctx.projectId),
      spriteVariantService: new SpriteVariantService(ctx.db, ctx.projectPath, ctx.projectId)
    }
    projectServices.set(ctx.projectId, services)
  }
  return services
}

/**
 * Clear services for a project (call when project is closed)
 */
export function clearProjectServices(projectId: string): void {
  projectServices.delete(projectId)
}

/**
 * Register character IPC handlers
 * Note: These handlers require an active project context
 */
export function registerCharacterHandlers(): void {
  // ============================================================================
  // Character CRUD
  // ============================================================================

  // List characters
  ipcMain.handle(
    IPC_CHANNELS.CHARACTER_LIST,
    async (
      _,
      filter?: CharacterListFilter,
      page?: number,
      pageSize?: number
    ): Promise<IpcResponse<CharacterListResult>> => {
      try {
        const ctx = ProjectService.getContext()
        if (!ctx) {
          return {
            success: false,
            error: { code: 'NO_PROJECT', message: 'No project is open' }
          }
        }

        const { characterService } = getServices(ctx)
        const result = await characterService.listCharacters(filter, page, pageSize)

        return { success: true, data: result }
      } catch (error) {
        return {
          success: false,
          error: {
            code: 'CHARACTER_LIST_ERROR',
            message: error instanceof Error ? error.message : 'Unknown error'
          }
        }
      }
    }
  )

  // Get character by ID
  ipcMain.handle(
    IPC_CHANNELS.CHARACTER_GET,
    async (
      _,
      characterId: string,
      includeVersions?: boolean,
      includeVariants?: boolean
    ): Promise<IpcResponse<CharacterWithDetails | null>> => {
      try {
        const ctx = ProjectService.getContext()
        if (!ctx) {
          return {
            success: false,
            error: { code: 'NO_PROJECT', message: 'No project is open' }
          }
        }

        const { characterService } = getServices(ctx)
        const character = await characterService.getCharacterWithDetails(
          characterId,
          includeVersions,
          includeVariants
        )

        return { success: true, data: character ?? null }
      } catch (error) {
        return {
          success: false,
          error: {
            code: 'CHARACTER_GET_ERROR',
            message: error instanceof Error ? error.message : 'Unknown error'
          }
        }
      }
    }
  )

  // Create character
  ipcMain.handle(
    IPC_CHANNELS.CHARACTER_CREATE,
    async (
      _,
      name: string,
      description?: string
    ): Promise<IpcResponse<Character>> => {
      try {
        const ctx = ProjectService.getContext()
        if (!ctx) {
          return {
            success: false,
            error: { code: 'NO_PROJECT', message: 'No project is open' }
          }
        }

        const { characterService } = getServices(ctx)
        const character = await characterService.createCharacter(name, description)

        return { success: true, data: character }
      } catch (error) {
        return {
          success: false,
          error: {
            code: 'CHARACTER_CREATE_ERROR',
            message: error instanceof Error ? error.message : 'Unknown error'
          }
        }
      }
    }
  )

  // Update character
  ipcMain.handle(
    IPC_CHANNELS.CHARACTER_UPDATE,
    async (
      _,
      characterId: string,
      update: UpdateCharacterInput
    ): Promise<IpcResponse<Character | null>> => {
      try {
        const ctx = ProjectService.getContext()
        if (!ctx) {
          return {
            success: false,
            error: { code: 'NO_PROJECT', message: 'No project is open' }
          }
        }

        const { characterService } = getServices(ctx)
        const character = await characterService.updateCharacter(characterId, update)

        return { success: true, data: character ?? null }
      } catch (error) {
        return {
          success: false,
          error: {
            code: 'CHARACTER_UPDATE_ERROR',
            message: error instanceof Error ? error.message : 'Unknown error'
          }
        }
      }
    }
  )

  // Delete character
  ipcMain.handle(
    IPC_CHANNELS.CHARACTER_DELETE,
    async (_, characterId: string): Promise<IpcResponse<boolean>> => {
      try {
        const ctx = ProjectService.getContext()
        if (!ctx) {
          return {
            success: false,
            error: { code: 'NO_PROJECT', message: 'No project is open' }
          }
        }

        const { characterService } = getServices(ctx)
        const deleted = await characterService.deleteCharacter(characterId)

        return { success: true, data: deleted }
      } catch (error) {
        return {
          success: false,
          error: {
            code: 'CHARACTER_DELETE_ERROR',
            message: error instanceof Error ? error.message : 'Unknown error'
          }
        }
      }
    }
  )

  // ============================================================================
  // Reference Sheet Generation
  // ============================================================================

  // Generate reference sheet
  ipcMain.handle(
    IPC_CHANNELS.CHARACTER_GENERATE_REFERENCE,
    async (
      _,
      characterId: string,
      promptParams: CharacterPromptParams,
      generationSettings?: Record<string, unknown>
    ): Promise<IpcResponse<{ versionId: string; success: boolean; error?: string }>> => {
      try {
        const ctx = ProjectService.getContext()
        if (!ctx) {
          return {
            success: false,
            error: { code: 'NO_PROJECT', message: 'No project is open' }
          }
        }

        const { referenceSheetService } = getServices(ctx)
        const result = await referenceSheetService.generate({
          characterId,
          promptParams,
          generationSettings
        })

        return {
          success: true,
          data: {
            versionId: result.versionId ?? '',
            success: result.success,
            error: result.error
          }
        }
      } catch (error) {
        return {
          success: false,
          error: {
            code: 'REFERENCE_GENERATE_ERROR',
            message: error instanceof Error ? error.message : 'Unknown error'
          }
        }
      }
    }
  )

  // ============================================================================
  // Version Management
  // ============================================================================

  // Get versions for a character
  ipcMain.handle(
    IPC_CHANNELS.CHARACTER_GET_VERSIONS,
    async (
      _,
      characterId: string,
      includeVariants?: boolean
    ): Promise<IpcResponse<CharacterVersionWithDetails[]>> => {
      try {
        const ctx = ProjectService.getContext()
        if (!ctx) {
          return {
            success: false,
            error: { code: 'NO_PROJECT', message: 'No project is open' }
          }
        }

        const { characterService } = getServices(ctx)
        const character = await characterService.getCharacterWithDetails(
          characterId,
          true,
          includeVariants ?? false
        )

        return { success: true, data: character?.versions ?? [] }
      } catch (error) {
        return {
          success: false,
          error: {
            code: 'VERSION_LIST_ERROR',
            message: error instanceof Error ? error.message : 'Unknown error'
          }
        }
      }
    }
  )

  // Delete version
  ipcMain.handle(
    IPC_CHANNELS.CHARACTER_DELETE_VERSION,
    async (_, versionId: string): Promise<IpcResponse<boolean>> => {
      try {
        const ctx = ProjectService.getContext()
        if (!ctx) {
          return {
            success: false,
            error: { code: 'NO_PROJECT', message: 'No project is open' }
          }
        }

        const { characterService } = getServices(ctx)
        const deleted = await characterService.deleteVersion(versionId)

        return { success: true, data: deleted }
      } catch (error) {
        return {
          success: false,
          error: {
            code: 'VERSION_DELETE_ERROR',
            message: error instanceof Error ? error.message : 'Unknown error'
          }
        }
      }
    }
  )

  // ============================================================================
  // Sprite Variant Management
  // ============================================================================

  // List variants for a version
  ipcMain.handle(
    IPC_CHANNELS.VARIANT_LIST,
    async (
      _,
      characterVersionId: string,
      variantType?: SpriteVariantType
    ): Promise<IpcResponse<SpriteVariantWithDetails[]>> => {
      try {
        const ctx = ProjectService.getContext()
        if (!ctx) {
          return {
            success: false,
            error: { code: 'NO_PROJECT', message: 'No project is open' }
          }
        }

        const { characterService } = getServices(ctx)

        let variants: SpriteVariant[]
        if (variantType) {
          variants = await characterService.getVariantsByType(characterVersionId, variantType)
        } else {
          variants = await characterService.getVariants(characterVersionId)
        }

        // Get details for each variant
        const detailedVariants: SpriteVariantWithDetails[] = []
        for (const variant of variants) {
          const detailed = await characterService.getVariantWithDetails(variant.id)
          if (detailed) detailedVariants.push(detailed)
        }

        return { success: true, data: detailedVariants }
      } catch (error) {
        return {
          success: false,
          error: {
            code: 'VARIANT_LIST_ERROR',
            message: error instanceof Error ? error.message : 'Unknown error'
          }
        }
      }
    }
  )

  // Get variant by ID
  ipcMain.handle(
    IPC_CHANNELS.VARIANT_GET,
    async (_, variantId: string): Promise<IpcResponse<SpriteVariantWithDetails | null>> => {
      try {
        const ctx = ProjectService.getContext()
        if (!ctx) {
          return {
            success: false,
            error: { code: 'NO_PROJECT', message: 'No project is open' }
          }
        }

        const { characterService } = getServices(ctx)
        const variant = await characterService.getVariantWithDetails(variantId)

        return { success: true, data: variant ?? null }
      } catch (error) {
        return {
          success: false,
          error: {
            code: 'VARIANT_GET_ERROR',
            message: error instanceof Error ? error.message : 'Unknown error'
          }
        }
      }
    }
  )

  // Generate variant
  ipcMain.handle(
    IPC_CHANNELS.VARIANT_GENERATE,
    async (
      _,
      characterVersionId: string,
      variantType: SpriteVariantType,
      name: string,
      promptParams: SpriteVariantPromptParams,
      generationSettings?: Record<string, unknown>
    ): Promise<IpcResponse<{ variantId: string; success: boolean; error?: string }>> => {
      try {
        const ctx = ProjectService.getContext()
        if (!ctx) {
          return {
            success: false,
            error: { code: 'NO_PROJECT', message: 'No project is open' }
          }
        }

        const { spriteVariantService } = getServices(ctx)
        const result = await spriteVariantService.generate({
          characterVersionId,
          variantType,
          name,
          promptParams,
          generationSettings
        })

        return {
          success: true,
          data: {
            variantId: result.variantId ?? '',
            success: result.success,
            error: result.error
          }
        }
      } catch (error) {
        return {
          success: false,
          error: {
            code: 'VARIANT_GENERATE_ERROR',
            message: error instanceof Error ? error.message : 'Unknown error'
          }
        }
      }
    }
  )

  // Delete variant
  ipcMain.handle(
    IPC_CHANNELS.VARIANT_DELETE,
    async (_, variantId: string): Promise<IpcResponse<boolean>> => {
      try {
        const ctx = ProjectService.getContext()
        if (!ctx) {
          return {
            success: false,
            error: { code: 'NO_PROJECT', message: 'No project is open' }
          }
        }

        const { characterService } = getServices(ctx)
        const deleted = await characterService.deleteVariant(variantId)

        return { success: true, data: deleted }
      } catch (error) {
        return {
          success: false,
          error: {
            code: 'VARIANT_DELETE_ERROR',
            message: error instanceof Error ? error.message : 'Unknown error'
          }
        }
      }
    }
  )
}
