/**
 * Character Generation Job Handlers
 *
 * Job handlers for character reference sheet and sprite variant generation.
 * These handlers integrate with the AI system and character services.
 */

import type { Kysely } from 'kysely'
import type { Database } from '@shared/types/database'
import type {
  CharacterReferenceJobInput,
  CharacterReferenceJobOutput,
  SpriteVariantJobInput,
  SpriteVariantJobOutput,
  JobHandler
} from '@shared/types'
import { ReferenceSheetService } from '../../services/ReferenceSheetService'
import { SpriteVariantService } from '../../services/SpriteVariantService'

/**
 * Create a handler for character reference sheet generation
 */
export function createCharacterReferenceHandler(
  db: Kysely<Database>,
  projectPath: string,
  projectId: string
): JobHandler<CharacterReferenceJobInput, CharacterReferenceJobOutput> {
  const service = new ReferenceSheetService(db, projectPath, projectId)

  return async (input, onProgress) => {
    onProgress(0, 'Starting reference sheet generation...')

    // Validate input
    const validation = service.validatePromptParams(input.promptParams)
    if (!validation.valid) {
      throw new Error(`Invalid prompt parameters: ${validation.errors?.join(', ')}`)
    }

    onProgress(10, 'Building prompt...')

    // Generate the reference sheet
    onProgress(20, 'Generating image...')

    const result = await service.generate({
      characterId: input.characterId,
      promptParams: input.promptParams,
      generationSettings: input.generationSettings
    })

    if (!result.success) {
      throw new Error(result.error ?? 'Reference sheet generation failed')
    }

    onProgress(90, 'Saving generated image...')

    onProgress(100, 'Complete!')

    return {
      versionId: result.versionId!,
      assetId: result.versionId!, // The version ID can be used to retrieve the asset
      generationParams: result.generationParams!
    }
  }
}

/**
 * Create a handler for sprite variant generation
 */
export function createSpriteVariantHandler(
  db: Kysely<Database>,
  projectPath: string,
  projectId: string
): JobHandler<SpriteVariantJobInput, SpriteVariantJobOutput> {
  const service = new SpriteVariantService(db, projectPath, projectId)

  return async (input, onProgress) => {
    onProgress(0, 'Starting sprite variant generation...')

    // Validate input
    const validation = service.validatePromptParams(input.promptParams)
    if (!validation.valid) {
      throw new Error(`Invalid prompt parameters: ${validation.errors?.join(', ')}`)
    }

    onProgress(10, 'Building prompt...')

    // Generate the variant
    onProgress(20, 'Generating image...')

    const result = await service.generate({
      characterVersionId: input.characterVersionId,
      variantType: input.variantType,
      name: input.name,
      promptParams: input.promptParams,
      generationSettings: input.generationSettings
    })

    if (!result.success) {
      throw new Error(result.error ?? 'Sprite variant generation failed')
    }

    onProgress(90, 'Saving generated image...')

    onProgress(100, 'Complete!')

    return {
      variantId: result.variantId!,
      assetId: result.variantId!, // The variant ID can be used to retrieve the asset
      generationParams: result.generationParams!
    }
  }
}

/**
 * Register all character-related job handlers with a job runner
 */
export function registerCharacterJobHandlers(
  runner: {
    registerHandler: <TInput, TOutput>(
      type: string,
      handler: JobHandler<TInput, TOutput>
    ) => void
  },
  db: Kysely<Database>,
  projectPath: string,
  projectId: string
): void {
  runner.registerHandler(
    'character:generate_reference',
    createCharacterReferenceHandler(db, projectPath, projectId)
  )

  runner.registerHandler(
    'character:generate_variant',
    createSpriteVariantHandler(db, projectPath, projectId)
  )
}
