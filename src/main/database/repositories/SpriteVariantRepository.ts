/**
 * Sprite Variant Repository
 *
 * Database operations for sprite variants with type-safe CRUD operations.
 */

import { Kysely, sql } from 'kysely'
import { v4 as uuidv4 } from 'uuid'
import { BaseRepository } from './BaseRepository'
import type { Database, SpriteVariant, SpriteVariantUpdate } from '@shared/types/database'
import type { SpriteVariantWithDetails, SpriteVariantType, SpriteVariantPromptParams } from '@shared/types'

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
  async findByType(characterVersionId: string, variantType: SpriteVariantType): Promise<SpriteVariant[]> {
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
  async getVariantsWithDetails(characterVersionId: string): Promise<SpriteVariantWithDetails[]> {
    const variants = await this.findByCharacterVersion(characterVersionId)
    return Promise.all(
      variants.map((variant) => this.getWithDetails(variant.id))
    ).then((results) => results.filter((r): r is SpriteVariantWithDetails => r !== undefined))
  }

  /**
   * Update variant's asset
   */
  async setAsset(variantId: string, assetId: string): Promise<SpriteVariant | undefined> {
    return this.db
      .updateTable('sprite_variants')
      .set({ asset_id: assetId })
      .where('id', '=', variantId)
      .returningAll()
      .executeTakeFirst()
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
  async countByType(characterVersionId: string, variantType: SpriteVariantType): Promise<number> {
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
  async update(id: string, data: SpriteVariantUpdate): Promise<SpriteVariant | undefined> {
    return this.db
      .updateTable('sprite_variants')
      .set(data as never)
      .where('id', '=', id)
      .returningAll()
      .executeTakeFirst()
  }
}
