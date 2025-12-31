/**
 * Character Repository
 *
 * Database operations for characters, versions, and sprite variants.
 * Provides type-safe CRUD and query operations.
 */

import { Kysely, sql } from 'kysely'
import { v4 as uuidv4 } from 'uuid'
import { BaseRepository } from './BaseRepository'
import type {
  Database,
  Character,
  NewCharacter,
  CharacterUpdate,
  CharacterVersion,
  NewCharacterVersion,
  CharacterVersionUpdate,
  SpriteVariant,
  NewSpriteVariant,
  SpriteVariantUpdate,
  Asset
} from '@shared/types/database'
import type {
  CharacterWithDetails,
  CharacterVersionWithDetails,
  SpriteVariantWithDetails,
  CharacterListFilter,
  SpriteVariantType,
  CharacterPromptParams,
  SpriteVariantPromptParams,
  GenerationParams
} from '@shared/types'

// ============================================================================
// Character Repository
// ============================================================================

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
  async createCharacter(
    projectId: string,
    name: string,
    description?: string
  ): Promise<Character> {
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
    let query = this.db
      .selectFrom('characters')
      .where('project_id', '=', projectId)

    // Apply search filter
    if (filter?.search) {
      query = query.where('name', 'like', `%${filter.search}%`)
    }

    // Apply reference sheet filter
    if (filter?.hasReferenceSheet !== undefined) {
      if (filter.hasReferenceSheet) {
        query = query.where('reference_sheet_asset_id', 'is not', null)
      } else {
        query = query.where('reference_sheet_asset_id', 'is', null)
      }
    }

    // Get total count
    const countResult = await query
      .select(sql<number>`count(*)`.as('count'))
      .executeTakeFirst()
    const total = Number(countResult?.count ?? 0)

    // Apply sorting
    const sortBy = filter?.sortBy ?? 'created_at'
    const sortOrder = filter?.sortOrder ?? 'desc'
    query = query.orderBy(sortBy, sortOrder)

    // Apply pagination
    const offset = (page - 1) * pageSize
    const characters = await query
      .selectAll()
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
      const asset = await this.db
        .selectFrom('assets')
        .where('id', '=', character.reference_sheet_asset_id)
        .selectAll()
        .executeTakeFirst()
      result.referenceSheetAsset = asset
    }

    // Get current version
    if (character.current_version_id) {
      const versionRepo = new CharacterVersionRepository(this.db)
      result.currentVersion = await versionRepo.getWithDetails(
        character.current_version_id,
        includeVariants
      )
    }

    // Get all versions if requested
    if (includeVersions) {
      const versionRepo = new CharacterVersionRepository(this.db)
      result.versions = await versionRepo.getVersionsWithDetails(
        characterId,
        includeVariants
      )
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
  async setCurrentVersion(
    characterId: string,
    versionId: string
  ): Promise<Character | undefined> {
    return this.update(characterId, { current_version_id: versionId })
  }

  /**
   * Update character's reference sheet asset
   */
  async setReferenceSheet(
    characterId: string,
    assetId: string
  ): Promise<Character | undefined> {
    return this.update(characterId, { reference_sheet_asset_id: assetId })
  }

  /**
   * Count characters in a project
   */
  async countByProject(projectId: string): Promise<number> {
    return this.countWhere('project_id', projectId)
  }

  /**
   * Delete character and all related data (versions, variants)
   * Note: Cascading deletes are handled by foreign keys
   */
  async deleteCharacter(characterId: string): Promise<boolean> {
    return this.delete(characterId)
  }
}

// ============================================================================
// Character Version Repository
// ============================================================================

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
    const results: CharacterVersionWithDetails[] = []

    for (const version of versions) {
      const detailed = await this.getWithDetails(version.id, includeVariants)
      if (detailed) results.push(detailed)
    }

    return results
  }

  /**
   * Update version's asset
   */
  async setAsset(
    versionId: string,
    assetId: string
  ): Promise<CharacterVersion | undefined> {
    // Override update since character_versions doesn't have updated_at
    const result = await this.db
      .updateTable('character_versions')
      .set({ asset_id: assetId })
      .where('id', '=', versionId)
      .returningAll()
      .executeTakeFirst()
    return result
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
  async update(
    id: string,
    data: CharacterVersionUpdate
  ): Promise<CharacterVersion | undefined> {
    const result = await this.db
      .updateTable('character_versions')
      .set(data as never)
      .where('id', '=', id)
      .returningAll()
      .executeTakeFirst()
    return result
  }
}

// ============================================================================
// Sprite Variant Repository
// ============================================================================

/**
 * Repository for sprite variant operations
 */
export class SpriteVariantRepository extends BaseRepository<'sprite_variants', SpriteVariant> {
  constructor(db: Kysely<Database>) {
    super(db, 'sprite_variants')
  }

  /**
   * Create a new sprite variant
   */
  async createVariant(
    characterVersionId: string,
    variantType: SpriteVariantType,
    name: string,
    promptParams: SpriteVariantPromptParams,
    assetId?: string
  ): Promise<SpriteVariant> {
    const id = uuidv4()
    return this.create({
      id,
      character_version_id: characterVersionId,
      variant_type: variantType,
      name,
      prompt_params: JSON.stringify(promptParams),
      asset_id: assetId ?? null
    })
  }

  /**
   * Find all variants for a character version
   */
  async findByCharacterVersion(characterVersionId: string): Promise<SpriteVariant[]> {
    return this.findWhere('character_version_id', characterVersionId)
  }

  /**
   * Find variants by type
   */
  async findByType(
    characterVersionId: string,
    variantType: SpriteVariantType
  ): Promise<SpriteVariant[]> {
    return this.db
      .selectFrom('sprite_variants')
      .where('character_version_id', '=', characterVersionId)
      .where('variant_type', '=', variantType)
      .selectAll()
      .execute()
  }

  /**
   * Get variant with parsed params and asset
   */
  async getWithDetails(variantId: string): Promise<SpriteVariantWithDetails | undefined> {
    const variant = await this.findById(variantId)
    if (!variant) return undefined

    const result: SpriteVariantWithDetails = {
      ...variant,
      parsedPromptParams: JSON.parse(variant.prompt_params) as SpriteVariantPromptParams
    }

    // Get asset
    if (variant.asset_id) {
      const asset = await this.db
        .selectFrom('assets')
        .where('id', '=', variant.asset_id)
        .selectAll()
        .executeTakeFirst()
      result.asset = asset
    }

    return result
  }

  /**
   * Get all variants for a version with details
   */
  async getVariantsWithDetails(
    characterVersionId: string
  ): Promise<SpriteVariantWithDetails[]> {
    const variants = await this.findByCharacterVersion(characterVersionId)
    const results: SpriteVariantWithDetails[] = []

    for (const variant of variants) {
      const detailed = await this.getWithDetails(variant.id)
      if (detailed) results.push(detailed)
    }

    return results
  }

  /**
   * Update variant's asset
   */
  async setAsset(
    variantId: string,
    assetId: string
  ): Promise<SpriteVariant | undefined> {
    // Override update since sprite_variants doesn't have updated_at
    const result = await this.db
      .updateTable('sprite_variants')
      .set({ asset_id: assetId })
      .where('id', '=', variantId)
      .returningAll()
      .executeTakeFirst()
    return result
  }

  /**
   * Count variants for a character version
   */
  async countByCharacterVersion(characterVersionId: string): Promise<number> {
    return this.countWhere('character_version_id', characterVersionId)
  }

  /**
   * Count variants by type for a character version
   */
  async countByType(
    characterVersionId: string,
    variantType: SpriteVariantType
  ): Promise<number> {
    const result = await this.db
      .selectFrom('sprite_variants')
      .where('character_version_id', '=', characterVersionId)
      .where('variant_type', '=', variantType)
      .select(sql<number>`count(*)`.as('count'))
      .executeTakeFirst()
    return Number(result?.count ?? 0)
  }

  /**
   * Get variant statistics for a character version
   */
  async getStats(characterVersionId: string): Promise<Record<SpriteVariantType, number>> {
    const results = await this.db
      .selectFrom('sprite_variants')
      .where('character_version_id', '=', characterVersionId)
      .select(['variant_type'])
      .select(sql<number>`count(*)`.as('count'))
      .groupBy('variant_type')
      .execute()

    const stats: Record<SpriteVariantType, number> = {
      outfit: 0,
      emotion: 0,
      action: 0
    }

    for (const row of results) {
      stats[row.variant_type as SpriteVariantType] = Number(row.count)
    }

    return stats
  }

  /**
   * Override update to not add updated_at (table doesn't have it)
   */
  async update(
    id: string,
    data: SpriteVariantUpdate
  ): Promise<SpriteVariant | undefined> {
    const result = await this.db
      .updateTable('sprite_variants')
      .set(data as never)
      .where('id', '=', id)
      .returningAll()
      .executeTakeFirst()
    return result
  }
}
