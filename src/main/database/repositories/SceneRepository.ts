/**
 * Scene Repository
 *
 * Database operations for scenes with type-safe CRUD operations.
 */

import { Kysely, sql } from 'kysely'
import { v4 as uuidv4 } from 'uuid'
import { BaseRepository } from './BaseRepository'
import type { Database, Scene } from '@shared/types/database'
import type { SceneWithDetails, SceneListFilter } from '@shared/types'
import { SceneVersionRepository } from './SceneVersionRepository'

// Re-export for convenience
export { SceneVersionRepository } from './SceneVersionRepository'

/**
 * Repository for scene CRUD operations
 */
export class SceneRepository extends BaseRepository<'scenes', Scene> {
  constructor(db: Kysely<Database>) {
    super(db, 'scenes')
  }

  /**
   * Create a new scene
   */
  async createScene(projectId: string, name: string, description?: string): Promise<Scene> {
    const id = uuidv4()
    return this.create({
      id,
      project_id: projectId,
      name,
      description: description ?? null,
      current_version_id: null
    })
  }

  /**
   * Find all scenes for a project
   */
  async findByProject(projectId: string): Promise<Scene[]> {
    return this.findWhere('project_id', projectId)
  }

  /**
   * Find scenes with filtering and pagination
   */
  async findByProjectFiltered(
    projectId: string,
    filter?: SceneListFilter,
    page = 1,
    pageSize = 20
  ): Promise<{ scenes: Scene[]; total: number }> {
    let query = this.db.selectFrom('scenes').where('project_id', '=', projectId)

    // Apply search filter
    if (filter?.search) {
      query = query.where('name', 'like', `%${filter.search}%`)
    }

    // Apply has image filter
    if (filter?.hasImage !== undefined) {
      query = filter.hasImage
        ? query.where('current_version_id', 'is not', null)
        : query.where('current_version_id', 'is', null)
    }

    // Get total count
    const countResult = await query.select(sql<number>`count(*)`.as('count')).executeTakeFirst()
    const total = Number(countResult?.count ?? 0)

    // Apply sorting and pagination
    const sortBy = filter?.sortBy ?? 'created_at'
    const sortOrder = filter?.sortOrder ?? 'desc'
    const offset = (page - 1) * pageSize

    const scenes = await query
      .selectAll()
      .orderBy(sortBy, sortOrder)
      .limit(pageSize)
      .offset(offset)
      .execute()

    return { scenes, total }
  }

  /**
   * Get scene with full details including versions
   */
  async getWithDetails(
    sceneId: string,
    includeVersions = false
  ): Promise<SceneWithDetails | undefined> {
    const scene = await this.findById(sceneId)
    if (!scene) return undefined

    const result: SceneWithDetails = { ...scene }

    // Get current version and all versions
    if (scene.current_version_id || includeVersions) {
      const versionRepo = new SceneVersionRepository(this.db)

      if (scene.current_version_id) {
        result.currentVersion = await versionRepo.getWithDetails(scene.current_version_id)
      }

      if (includeVersions) {
        result.versions = await versionRepo.getVersionsWithDetails(sceneId)
      }
    }

    // Get composition count
    const compositionCount = await this.db
      .selectFrom('compositions')
      .innerJoin('scene_versions', 'scene_versions.id', 'compositions.scene_version_id')
      .where('scene_versions.scene_id', '=', sceneId)
      .select(sql<number>`count(*)`.as('count'))
      .executeTakeFirst()
    result.compositionCount = Number(compositionCount?.count ?? 0)

    return result
  }

  /**
   * Update scene's current version
   */
  async setCurrentVersion(sceneId: string, versionId: string): Promise<Scene | undefined> {
    return this.update(sceneId, { current_version_id: versionId })
  }

  /**
   * Count scenes in a project
   */
  async countByProject(projectId: string): Promise<number> {
    return this.countWhere('project_id', projectId)
  }

  /**
   * Delete scene and all related data
   */
  async deleteScene(sceneId: string): Promise<boolean> {
    return this.delete(sceneId)
  }
}
