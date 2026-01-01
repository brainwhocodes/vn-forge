/**
 * Character Version Repository
 *
 * Database operations for character versions with type-safe CRUD operations.
 */

import { Kysely } from 'kysely'
import { v4 as uuidv4 } from 'uuid'
import { BaseRepository } from './BaseRepository'
import type {
  Database,
  CharacterVersion,
  CharacterVersionUpdate
} from '@shared/types/database'
import type {
  CharacterVersionWithDetails,
  CharacterPromptParams,
  GenerationParams
} from '@shared/types'
import { SpriteVariantRepository } from './SpriteVariantRepository'

/**
 * Repository for character version operations
 */
export class CharacterVersionRepository extends BaseRepository<'character_versions', CharacterVersion> {
  constructor(db: Kysely<Database>) {
    super(db, 'character_versions')
  }

  /**
   * Create a new character version
   */
  async createVersion(
    characterId: string,
    promptParams: CharacterPromptParams,
    generationParams?: GenerationParams,
    assetId?: string
  ): Promise<CharacterVersion> {
    // Get next version number
    const latestVersion = await this.db
      .selectFrom('character_versions')
      .where('character_id', '=', characterId)
      .select('version_number')
      .orderBy('version_number', 'desc')
      .executeTakeFirst()

    const versionNumber = (latestVersion?.version_number ?? 0) + 1

    const id = uuidv4()
    return this.create({
      id,
      character_id: characterId,
      version_number: versionNumber,
      prompt_params: JSON.stringify(promptParams),
      generation_params: generationParams ? JSON.stringify(generationParams) : null,
      asset_id: assetId ?? null
    })
  }

  /**
   * Find all versions for a character
   */
  async findByCharacter(characterId: string): Promise<CharacterVersion[]> {
    return this.db
      .selectFrom('character_versions')
      .where('character_id', '=', characterId)
      .selectAll()
      .orderBy('version_number', 'desc')
      .execute()
  }

  /**
   * Get version with parsed params and asset
   */
  async getWithDetails(
    versionId: string,
    includeVariants = false
  ): Promise<CharacterVersionWithDetails | undefined> {
    const version = await this.findById(versionId)
    if (!version) return undefined

    const result: CharacterVersionWithDetails = {
      ...version,
      parsedPromptParams: JSON.parse(version.prompt_params) as CharacterPromptParams,
      parsedGenerationParams: version.generation_params
        ? (JSON.parse(version.generation_params) as GenerationParams)
        : undefined
    }

    // Get asset
    if (version.asset_id) {
      const asset = await this.db
        .selectFrom('assets')
        .where('id', '=', version.asset_id)
        .selectAll()
        .executeTakeFirst()
      result.asset = asset
    }

    // Get variants if requested
    if (includeVariants) {
      const variantRepo = new SpriteVariantRepository(this.db)
      result.variants = await variantRepo.getVariantsWithDetails(versionId)
    }

    return result
  }

  /**
   * Get all versions for a character with details
   */
  async getVersionsWithDetails(
    characterId: string,
    includeVariants = false
  ): Promise<CharacterVersionWithDetails[]> {
    const versions = await this.findByCharacter(characterId)
    return Promise.all(
      versions.map(async (version) => {
        const detailed = await this.getWithDetails(version.id, includeVariants)
        return detailed!
      })
    ).then((results) => results.filter(Boolean))
  }

  /**
   * Update version's asset
   */
  async setAsset(versionId: string, assetId: string): Promise<CharacterVersion | undefined> {
    return this.db
      .updateTable('character_versions')
      .set({ asset_id: assetId })
      .where('id', '=', versionId)
      .returningAll()
      .executeTakeFirst()
  }

  /**
   * Get latest version for a character
   */
  async getLatestVersion(characterId: string): Promise<CharacterVersion | undefined> {
    return this.db
      .selectFrom('character_versions')
      .where('character_id', '=', characterId)
      .selectAll()
      .orderBy('version_number', 'desc')
      .executeTakeFirst()
  }

  /**
   * Count versions for a character
   */
  async countByCharacter(characterId: string): Promise<number> {
    return this.countWhere('character_id', characterId)
  }

  /**
   * Override update to not add updated_at (table doesn't have it)
   */
  async update(id: string, data: CharacterVersionUpdate): Promise<CharacterVersion | undefined> {
    return this.db
      .updateTable('character_versions')
      .set(data as never)
      .where('id', '=', id)
      .returningAll()
      .executeTakeFirst()
  }
}
