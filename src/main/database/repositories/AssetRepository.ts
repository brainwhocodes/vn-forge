/**
 * Asset Repository
 *
 * Database operations for the assets table.
 */

import { Kysely, sql } from 'kysely'
import { v4 as uuidv4 } from 'uuid'
import type { Database, Asset, NewAsset, AssetUpdate } from '@shared/types/database'
import { BaseRepository } from './BaseRepository'

export class AssetRepository extends BaseRepository<'assets', Asset> {
  constructor(db: Kysely<Database>) {
    super(db, 'assets')
  }

  /**
   * Create a new asset record
   */
  async createAsset(data: {
    projectId: string
    filename: string
    path: string
    hash: string
    mimeType: string
    sizeBytes: number
    metadata?: Record<string, unknown>
  }): Promise<Asset> {
    const newAsset: NewAsset = {
      id: uuidv4(),
      project_id: data.projectId,
      filename: data.filename,
      path: data.path,
      hash: data.hash,
      mime_type: data.mimeType,
      size_bytes: data.sizeBytes,
      metadata: data.metadata ? JSON.stringify(data.metadata) : null
    }

    return this.create(newAsset)
  }

  /**
   * Find an asset by its hash (for deduplication)
   */
  async findByHash(projectId: string, hash: string): Promise<Asset | undefined> {
    const result = await this.db
      .selectFrom('assets')
      .where('project_id', '=', projectId)
      .where('hash', '=', hash)
      .selectAll()
      .executeTakeFirst()

    return result
  }

  /**
   * Find all assets for a project
   */
  async findByProject(projectId: string): Promise<Asset[]> {
    return this.findWhere('project_id', projectId)
  }

  /**
   * Find assets by MIME type
   */
  async findByMimeType(projectId: string, mimeType: string): Promise<Asset[]> {
    const results = await this.db
      .selectFrom('assets')
      .where('project_id', '=', projectId)
      .where('mime_type', '=', mimeType)
      .selectAll()
      .execute()

    return results
  }

  /**
   * Find assets by MIME type prefix (e.g., 'image/' for all images)
   */
  async findByMimeTypePrefix(projectId: string, prefix: string): Promise<Asset[]> {
    const results = await this.db
      .selectFrom('assets')
      .where('project_id', '=', projectId)
      .where('mime_type', 'like', `${prefix}%`)
      .selectAll()
      .execute()

    return results
  }

  /**
   * Get total size of all assets in a project
   */
  async getTotalSize(projectId: string): Promise<number> {
    const result = await this.db
      .selectFrom('assets')
      .where('project_id', '=', projectId)
      .select(sql<number>`sum(size_bytes)`.as('total'))
      .executeTakeFirst()

    return Number(result?.total ?? 0)
  }

  /**
   * Get asset counts by MIME type
   */
  async getCountsByMimeType(projectId: string): Promise<Record<string, number>> {
    const results = await this.db
      .selectFrom('assets')
      .where('project_id', '=', projectId)
      .groupBy('mime_type')
      .select(['mime_type', sql<number>`count(*)`.as('count')])
      .execute()

    const counts: Record<string, number> = {}
    for (const row of results) {
      counts[row.mime_type] = Number(row.count)
    }

    return counts
  }

  /**
   * Find orphaned assets (not referenced by any entity)
   */
  async findOrphaned(projectId: string): Promise<Asset[]> {
    // Find assets not referenced by characters, character_versions, sprite_variants, or scene_versions
    const results = await this.db
      .selectFrom('assets')
      .where('project_id', '=', projectId)
      .where(({ not, exists, selectFrom }) =>
        not(
          exists(
            selectFrom('characters')
              .whereRef('characters.reference_sheet_asset_id', '=', 'assets.id')
              .select(sql`1`.as('x'))
          )
        )
      )
      .where(({ not, exists, selectFrom }) =>
        not(
          exists(
            selectFrom('character_versions')
              .whereRef('character_versions.asset_id', '=', 'assets.id')
              .select(sql`1`.as('x'))
          )
        )
      )
      .where(({ not, exists, selectFrom }) =>
        not(
          exists(
            selectFrom('sprite_variants')
              .whereRef('sprite_variants.asset_id', '=', 'assets.id')
              .select(sql`1`.as('x'))
          )
        )
      )
      .where(({ not, exists, selectFrom }) =>
        not(
          exists(
            selectFrom('scene_versions')
              .whereRef('scene_versions.asset_id', '=', 'assets.id')
              .select(sql`1`.as('x'))
          )
        )
      )
      .selectAll()
      .execute()

    return results
  }

  /**
   * Update asset metadata
   */
  async updateMetadata(
    id: string,
    metadata: Record<string, unknown>
  ): Promise<Asset | undefined> {
    return this.update(id, {
      metadata: JSON.stringify(metadata)
    })
  }

  /**
   * Get asset with parsed metadata
   */
  async getWithMetadata(id: string): Promise<(Asset & { parsedMetadata: Record<string, unknown> | null }) | undefined> {
    const asset = await this.findById(id)
    if (!asset) return undefined

    return {
      ...asset,
      parsedMetadata: asset.metadata ? JSON.parse(asset.metadata) : null
    }
  }
}
