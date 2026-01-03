/**
 * Scene Object Repository
 *
 * Database operations for scene objects with type-safe CRUD operations.
 * Scene objects are interactive elements placed on scene backgrounds.
 */

import { Kysely } from 'kysely'
import { v4 as uuidv4 } from 'uuid'
import { BaseRepository } from './BaseRepository'
import type {
  Database,
  SceneObject,
  Asset
} from '@shared/types/database'
import type { SceneObjectPromptParams } from '@shared/types/ai'

/**
 * Scene object with parsed data and asset
 */
export interface SceneObjectWithDetails extends SceneObject {
  parsedTags: string[]
  parsedPromptParams?: SceneObjectPromptParams
  asset?: Asset
}

/**
 * Input for creating a scene object
 */
export interface CreateSceneObjectInput {
  sceneVersionId: string
  assetId: string
  name: string
  description?: string
  tags?: string[]
  positionX?: number
  positionY?: number
  scale?: number
  zIndex?: number
  tooltipText?: string
  promptParams?: SceneObjectPromptParams
}

/**
 * Input for updating a scene object
 */
export interface UpdateSceneObjectInput {
  name?: string
  description?: string
  tags?: string[]
  positionX?: number
  positionY?: number
  scale?: number
  zIndex?: number
  tooltipText?: string
  interactionData?: Record<string, unknown>
}

/**
 * Repository for scene object operations
 */
export class SceneObjectRepository extends BaseRepository<'scene_objects', SceneObject> {
  constructor(db: Kysely<Database>) {
    super(db, 'scene_objects')
  }

  /**
   * Create a new scene object
   */
  async createObject(input: CreateSceneObjectInput): Promise<SceneObject> {
    const id = uuidv4()
    return this.create({
      id,
      scene_version_id: input.sceneVersionId,
      asset_id: input.assetId,
      name: input.name,
      description: input.description ?? null,
      tags: input.tags ? JSON.stringify(input.tags) : null,
      position_x: input.positionX ?? 0.5,
      position_y: input.positionY ?? 0.5,
      scale: input.scale ?? 1.0,
      z_index: input.zIndex ?? 0,
      tooltip_text: input.tooltipText ?? null,
      interaction_data: null,
      prompt_params: input.promptParams ? JSON.stringify(input.promptParams) : null
    })
  }

  /**
   * Find all objects for a scene version
   */
  async findBySceneVersion(sceneVersionId: string): Promise<SceneObject[]> {
    return this.db
      .selectFrom('scene_objects')
      .where('scene_version_id', '=', sceneVersionId)
      .selectAll()
      .orderBy('z_index', 'asc')
      .orderBy('created_at', 'asc')
      .execute()
  }

  /**
   * Get object with parsed data and asset
   */
  async getWithDetails(objectId: string): Promise<SceneObjectWithDetails | undefined> {
    const object = await this.findById(objectId)
    if (!object) return undefined

    const result: SceneObjectWithDetails = {
      ...object,
      parsedTags: object.tags ? JSON.parse(object.tags) : [],
      parsedPromptParams: object.prompt_params
        ? (JSON.parse(object.prompt_params) as SceneObjectPromptParams)
        : undefined
    }

    // Get asset
    if (object.asset_id) {
      const asset = await this.db
        .selectFrom('assets')
        .where('id', '=', object.asset_id)
        .selectAll()
        .executeTakeFirst()
      result.asset = asset
    }

    return result
  }

  /**
   * Get all objects for a scene version with details
   */
  async getObjectsWithDetails(sceneVersionId: string): Promise<SceneObjectWithDetails[]> {
    const objects = await this.findBySceneVersion(sceneVersionId)
    return Promise.all(
      objects.map(async (object) => {
        const detailed = await this.getWithDetails(object.id)
        return detailed!
      })
    ).then((results) => results.filter(Boolean))
  }

  /**
   * Update object position
   */
  async updatePosition(
    objectId: string,
    positionX: number,
    positionY: number
  ): Promise<SceneObject | undefined> {
    return this.update(objectId, {
      position_x: positionX,
      position_y: positionY
    })
  }

  /**
   * Update object scale
   */
  async updateScale(objectId: string, scale: number): Promise<SceneObject | undefined> {
    return this.update(objectId, { scale })
  }

  /**
   * Update object z-index
   */
  async updateZIndex(objectId: string, zIndex: number): Promise<SceneObject | undefined> {
    return this.update(objectId, { z_index: zIndex })
  }

  /**
   * Update object properties
   */
  async updateObject(
    objectId: string,
    input: UpdateSceneObjectInput
  ): Promise<SceneObject | undefined> {
    const updateData: Record<string, unknown> = {}

    if (input.name !== undefined) updateData.name = input.name
    if (input.description !== undefined) updateData.description = input.description
    if (input.tags !== undefined) updateData.tags = JSON.stringify(input.tags)
    if (input.positionX !== undefined) updateData.position_x = input.positionX
    if (input.positionY !== undefined) updateData.position_y = input.positionY
    if (input.scale !== undefined) updateData.scale = input.scale
    if (input.zIndex !== undefined) updateData.z_index = input.zIndex
    if (input.tooltipText !== undefined) updateData.tooltip_text = input.tooltipText
    if (input.interactionData !== undefined) {
      updateData.interaction_data = JSON.stringify(input.interactionData)
    }

    return this.update(objectId, updateData)
  }

  /**
   * Delete all objects for a scene version
   */
  async deleteBySceneVersion(sceneVersionId: string): Promise<number> {
    return this.deleteWhere('scene_version_id', sceneVersionId)
  }

  /**
   * Count objects for a scene version
   */
  async countBySceneVersion(sceneVersionId: string): Promise<number> {
    return this.countWhere('scene_version_id', sceneVersionId)
  }

  /**
   * Get maximum z-index for a scene version
   */
  async getMaxZIndex(sceneVersionId: string): Promise<number> {
    const result = await this.db
      .selectFrom('scene_objects')
      .where('scene_version_id', '=', sceneVersionId)
      .select('z_index')
      .orderBy('z_index', 'desc')
      .executeTakeFirst()

    return result?.z_index ?? -1
  }
}
