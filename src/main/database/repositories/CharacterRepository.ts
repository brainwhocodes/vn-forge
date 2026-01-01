/**
 * Character Repository
 *
 * Database operations for characters with type-safe CRUD operations.
 */

import { Kysely, sql } from 'kysely'
import { v4 as uuidv4 } from 'uuid'
import { BaseRepository } from './BaseRepository'
import type { Database, Character } from '@shared/types/database'
import type { CharacterWithDetails, CharacterListFilter } from '@shared/types'
import { CharacterVersionRepository } from './CharacterVersionRepository'

// Re-export for backward compatibility
export { CharacterVersionRepository } from './CharacterVersionRepository'
export { SpriteVariantRepository } from './SpriteVariantRepository'

/**
 * Repository for character CRUD operations
 */
export class CharacterRepository extends BaseRepository<'characters', Character> {
  constructor(db: Kysely<Database>) {
    super(db, 'characters')
  }

  /**
   * Create a new character
   */
  async createCharacter(projectId: string, name: string, description?: string): Promise<Character> {
    const id = uuidv4()
    return this.create({
      id,
      project_id: projectId,
      name,
      description: description ?? null,
      reference_sheet_asset_id: null,
      current_version_id: null
    })
  }

  /**
   * Find all characters for a project
   */
  async findByProject(projectId: string): Promise<Character[]> {
    return this.findWhere('project_id', projectId)
  }

  /**
   * Find characters with filtering and pagination
   */
  async findByProjectFiltered(
    projectId: string,
    filter?: CharacterListFilter,
    page = 1,
    pageSize = 20
  ): Promise<{ characters: Character[]; total: number }> {
    let query = this.db.selectFrom('characters').where('project_id', '=', projectId)

    // Apply search filter
    if (filter?.search) {
      query = query.where('name', 'like', `%${filter.search}%`)
    }

    // Apply reference sheet filter
    if (filter?.hasReferenceSheet !== undefined) {
      query = filter.hasReferenceSheet
        ? query.where('reference_sheet_asset_id', 'is not', null)
        : query.where('reference_sheet_asset_id', 'is', null)
    }

    // Get total count
    const countResult = await query.select(sql<number>`count(*)`.as('count')).executeTakeFirst()
    const total = Number(countResult?.count ?? 0)

    // Apply sorting and pagination
    const sortBy = filter?.sortBy ?? 'created_at'
    const sortOrder = filter?.sortOrder ?? 'desc'
    const offset = (page - 1) * pageSize

    const characters = await query
      .selectAll()
      .orderBy(sortBy, sortOrder)
      .limit(pageSize)
      .offset(offset)
      .execute()

    return { characters, total }
  }

  /**
   * Get character with full details including versions and variants
   */
  async getWithDetails(
    characterId: string,
    includeVersions = false,
    includeVariants = false
  ): Promise<CharacterWithDetails | undefined> {
    const character = await this.findById(characterId)
    if (!character) return undefined

    const result: CharacterWithDetails = { ...character }

    // Get reference sheet asset
    if (character.reference_sheet_asset_id) {
      result.referenceSheetAsset = await this.db
        .selectFrom('assets')
        .where('id', '=', character.reference_sheet_asset_id)
        .selectAll()
        .executeTakeFirst()
    }

    // Get current version and all versions
    if (character.current_version_id || includeVersions) {
      const versionRepo = new CharacterVersionRepository(this.db)

      if (character.current_version_id) {
        result.currentVersion = await versionRepo.getWithDetails(
          character.current_version_id,
          includeVariants
        )
      }

      if (includeVersions) {
        result.versions = await versionRepo.getVersionsWithDetails(characterId, includeVariants)
      }
    }

    // Get variant count
    const variantCount = await this.db
      .selectFrom('sprite_variants')
      .innerJoin('character_versions', 'character_versions.id', 'sprite_variants.character_version_id')
      .where('character_versions.character_id', '=', characterId)
      .select(sql<number>`count(*)`.as('count'))
      .executeTakeFirst()
    result.variantCount = Number(variantCount?.count ?? 0)

    return result
  }

  /**
   * Update character's current version
   */
  async setCurrentVersion(characterId: string, versionId: string): Promise<Character | undefined> {
    return this.update(characterId, { current_version_id: versionId })
  }

  /**
   * Update character's reference sheet asset
   */
  async setReferenceSheet(characterId: string, assetId: string): Promise<Character | undefined> {
    return this.update(characterId, { reference_sheet_asset_id: assetId })
  }

  /**
   * Count characters in a project
   */
  async countByProject(projectId: string): Promise<number> {
    return this.countWhere('project_id', projectId)
  }

  /**
   * Delete character and all related data
   */
  async deleteCharacter(characterId: string): Promise<boolean> {
    return this.delete(characterId)
  }
}
