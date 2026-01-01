/**
 * Scene Version Repository
 *
 * Database operations for scene versions with type-safe CRUD operations.
 */

import { Kysely } from 'kysely'
import { v4 as uuidv4 } from 'uuid'
import { BaseRepository } from './BaseRepository'
import type {
  Database,
  SceneVersion,
  SceneVersionUpdate
} from '@shared/types/database'
import type {
  SceneVersionWithDetails,
  SceneGenerationParams
} from '@shared/types'
import type { ScenePromptParams } from '@shared/types/ai'

/**
 * Repository for scene version operations
 */
export class SceneVersionRepository extends BaseRepository<'scene_versions', SceneVersion> {
  constructor(db: Kysely<Database>) {
    super(db, 'scene_versions')
  }

  /**
   * Create a new scene version
   */
  async createVersion(
    sceneId: string,
    promptParams: ScenePromptParams,
    generationParams?: SceneGenerationParams,
    assetId?: string
  ): Promise<SceneVersion> {
    // Get next version number
    const latestVersion = await this.db
      .selectFrom('scene_versions')
      .where('scene_id', '=', sceneId)
      .select('version_number')
      .orderBy('version_number', 'desc')
      .executeTakeFirst()

    const versionNumber = (latestVersion?.version_number ?? 0) + 1

    const id = uuidv4()
    return this.create({
      id,
      scene_id: sceneId,
      version_number: versionNumber,
      prompt_params: JSON.stringify(promptParams),
      generation_params: generationParams ? JSON.stringify(generationParams) : null,
      asset_id: assetId ?? null
    })
  }

  /**
   * Find all versions for a scene
   */
  async findByScene(sceneId: string): Promise<SceneVersion[]> {
    return this.db
      .selectFrom('scene_versions')
      .where('scene_id', '=', sceneId)
      .selectAll()
      .orderBy('version_number', 'desc')
      .execute()
  }

  /**
   * Get version with parsed params and asset
   */
  async getWithDetails(versionId: string): Promise<SceneVersionWithDetails | undefined> {
    const version = await this.findById(versionId)
    if (!version) return undefined

    const result: SceneVersionWithDetails = {
      ...version,
      parsedPromptParams: JSON.parse(version.prompt_params) as ScenePromptParams,
      parsedGenerationParams: version.generation_params
        ? (JSON.parse(version.generation_params) as SceneGenerationParams)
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

    return result
  }

  /**
   * Get all versions for a scene with details
   */
  async getVersionsWithDetails(sceneId: string): Promise<SceneVersionWithDetails[]> {
    const versions = await this.findByScene(sceneId)
    return Promise.all(
      versions.map(async (version) => {
        const detailed = await this.getWithDetails(version.id)
        return detailed!
      })
    ).then((results) => results.filter(Boolean))
  }

  /**
   * Update version's asset
   */
  async setAsset(versionId: string, assetId: string): Promise<SceneVersion | undefined> {
    return this.db
      .updateTable('scene_versions')
      .set({ asset_id: assetId })
      .where('id', '=', versionId)
      .returningAll()
      .executeTakeFirst()
  }

  /**
   * Get latest version for a scene
   */
  async getLatestVersion(sceneId: string): Promise<SceneVersion | undefined> {
    return this.db
      .selectFrom('scene_versions')
      .where('scene_id', '=', sceneId)
      .selectAll()
      .orderBy('version_number', 'desc')
      .executeTakeFirst()
  }

  /**
   * Count versions for a scene
   */
  async countByScene(sceneId: string): Promise<number> {
    return this.countWhere('scene_id', sceneId)
  }

  /**
   * Override update to not add updated_at (table doesn't have it)
   */
  async update(id: string, data: SceneVersionUpdate): Promise<SceneVersion | undefined> {
    return this.db
      .updateTable('scene_versions')
      .set(data as never)
      .where('id', '=', id)
      .returningAll()
      .executeTakeFirst()
  }
}
