/**
 * Scene Service
 *
 * Orchestrates scene operations including CRUD and versioning.
 * Coordinates between repositories and handles business logic.
 */

import type { Kysely } from 'kysely'
import type { Database, Scene, SceneVersion } from '@shared/types/database'
import type {
  SceneWithDetails,
  SceneVersionWithDetails,
  SceneListFilter,
  SceneListResult,
  CreateSceneInput,
  UpdateSceneInput,
  SceneGenerationParams
} from '@shared/types'
import type { ScenePromptParams } from '@shared/types/ai'
import { SceneRepository, SceneVersionRepository } from '../database/repositories/SceneRepository'
import { AssetService, type AssetInput } from './AssetService'

/**
 * Service for managing scenes
 */
export class SceneService {
  private sceneRepo: SceneRepository
  private versionRepo: SceneVersionRepository
  private assetService: AssetService
  private projectId: string

  constructor(
    db: Kysely<Database>,
    projectPath: string,
    projectId: string
  ) {
    this.sceneRepo = new SceneRepository(db)
    this.versionRepo = new SceneVersionRepository(db)
    this.assetService = new AssetService(db, projectPath, projectId)
    this.projectId = projectId
  }

  // ============================================================================
  // Scene CRUD Operations
  // ============================================================================

  /**
   * Create a new scene
   */
  async createScene(name: string, description?: string): Promise<Scene> {
    return this.sceneRepo.createScene(this.projectId, name, description)
  }

  /**
   * Get a scene by ID
   */
  async getScene(sceneId: string): Promise<Scene | undefined> {
    return this.sceneRepo.findById(sceneId)
  }

  /**
   * Get scene with full details
   */
  async getSceneWithDetails(
    sceneId: string,
    includeVersions = false
  ): Promise<SceneWithDetails | undefined> {
    return this.sceneRepo.getWithDetails(sceneId, includeVersions)
  }

  /**
   * List scenes with filtering and pagination
   */
  async listScenes(
    filter?: SceneListFilter,
    page = 1,
    pageSize = 20
  ): Promise<SceneListResult> {
    const result = await this.sceneRepo.findByProjectFiltered(
      this.projectId,
      filter,
      page,
      pageSize
    )

    // Enrich with details
    const scenesWithDetails: SceneWithDetails[] = []
    for (const scene of result.scenes) {
      const detailed = await this.sceneRepo.getWithDetails(scene.id, false)
      if (detailed) scenesWithDetails.push(detailed)
    }

    return {
      scenes: scenesWithDetails,
      total: result.total,
      page,
      pageSize,
      hasMore: page * pageSize < result.total
    }
  }

  /**
   * Get all scenes for the project
   */
  async getAllScenes(): Promise<Scene[]> {
    return this.sceneRepo.findByProject(this.projectId)
  }

  /**
   * Update a scene
   */
  async updateScene(
    sceneId: string,
    update: UpdateSceneInput
  ): Promise<Scene | undefined> {
    return this.sceneRepo.update(sceneId, update)
  }

  /**
   * Delete a scene and all associated data
   */
  async deleteScene(sceneId: string): Promise<boolean> {
    // Get all assets to clean up
    const scene = await this.getSceneWithDetails(sceneId, true)
    if (!scene) return false

    // Collect all asset IDs to delete
    const assetIds: string[] = []

    for (const version of scene.versions ?? []) {
      if (version.asset) {
        assetIds.push(version.asset.id)
      }
    }

    // Delete scene (cascades to versions in DB)
    const deleted = await this.sceneRepo.deleteScene(sceneId)

    // Clean up asset files
    if (deleted) {
      for (const assetId of assetIds) {
        await this.assetService.delete(assetId)
      }
    }

    return deleted
  }

  /**
   * Count scenes in the project
   */
  async countScenes(): Promise<number> {
    return this.sceneRepo.countByProject(this.projectId)
  }

  // ============================================================================
  // Version Operations
  // ============================================================================

  /**
   * Create a new version for a scene
   */
  async createVersion(
    sceneId: string,
    promptParams: ScenePromptParams,
    generationParams?: SceneGenerationParams,
    imageData?: Buffer
  ): Promise<SceneVersion> {
    let assetId: string | undefined

    // Store image if provided - organized in per-scene folder
    if (imageData) {
      const assetInput: AssetInput = {
        buffer: imageData,
        filename: `scene.png`,
        mimeType: 'image/png',
        metadata: {
          type: 'scene_background',
          sceneId,
          promptParams
        },
        // Store in scene-specific subfolder: assets/images/scenes/{sceneId}/
        subfolder: `scenes/${sceneId}`
      }
      const storedAsset = await this.assetService.store(assetInput)
      assetId = storedAsset.id
    }

    // Create version
    const version = await this.versionRepo.createVersion(
      sceneId,
      promptParams,
      generationParams,
      assetId
    )

    // Update scene's current version
    await this.sceneRepo.setCurrentVersion(sceneId, version.id)

    return version
  }

  /**
   * Get a version by ID
   */
  async getVersion(versionId: string): Promise<SceneVersion | undefined> {
    return this.versionRepo.findById(versionId)
  }

  /**
   * Get version with full details
   */
  async getVersionWithDetails(
    versionId: string
  ): Promise<SceneVersionWithDetails | undefined> {
    return this.versionRepo.getWithDetails(versionId)
  }

  /**
   * Get all versions for a scene
   */
  async getVersions(sceneId: string): Promise<SceneVersion[]> {
    return this.versionRepo.findByScene(sceneId)
  }

  /**
   * Get latest version for a scene
   */
  async getLatestVersion(sceneId: string): Promise<SceneVersion | undefined> {
    return this.versionRepo.getLatestVersion(sceneId)
  }

  /**
   * Update a version's asset (after generation completes)
   */
  async updateVersionAsset(
    versionId: string,
    imageData: Buffer,
    generationParams?: SceneGenerationParams
  ): Promise<SceneVersion | undefined> {
    const version = await this.versionRepo.findById(versionId)
    if (!version) return undefined

    // Store the image
    const assetInput: AssetInput = {
      buffer: imageData,
      filename: `scene-${version.scene_id}-v${version.version_number}.png`,
      mimeType: 'image/png',
      metadata: {
        type: 'scene_background',
        sceneId: version.scene_id,
        versionId,
        generationParams
      },
      subfolder: `scenes/${version.scene_id}`
    }
    const storedAsset = await this.assetService.store(assetInput)

    // Update version
    await this.versionRepo.setAsset(versionId, storedAsset.id)

    // Update generation params if provided
    if (generationParams) {
      await this.versionRepo.update(versionId, {
        generation_params: JSON.stringify(generationParams)
      })
    }

    return this.versionRepo.findById(versionId)
  }

  /**
   * Delete a version
   */
  async deleteVersion(versionId: string): Promise<boolean> {
    const version = await this.versionRepo.getWithDetails(versionId)
    if (!version) return false

    // Check if this is the current version
    const scene = await this.sceneRepo.findById(version.scene_id)
    if (scene?.current_version_id === versionId) {
      // Find the previous version to set as current
      const versions = await this.versionRepo.findByScene(version.scene_id)
      const otherVersions = versions.filter(v => v.id !== versionId)

      if (otherVersions.length > 0) {
        // Set the newest other version as current
        await this.sceneRepo.setCurrentVersion(
          version.scene_id,
          otherVersions[0].id
        )
      } else {
        // No other versions, clear current version
        await this.sceneRepo.update(version.scene_id, {
          current_version_id: null
        })
      }
    }

    // Collect assets to delete
    const assetIds: string[] = []
    if (version.asset) {
      assetIds.push(version.asset.id)
    }

    // Delete version
    const deleted = await this.versionRepo.delete(versionId)

    // Clean up assets
    if (deleted) {
      for (const assetId of assetIds) {
        await this.assetService.delete(assetId)
      }
    }

    return deleted
  }

  // ============================================================================
  // Utility Methods
  // ============================================================================

  /**
   * Get the asset service for direct asset operations
   */
  getAssetService(): AssetService {
    return this.assetService
  }

  /**
   * Check if a scene exists
   */
  async sceneExists(sceneId: string): Promise<boolean> {
    return this.sceneRepo.exists(sceneId)
  }

  /**
   * Check if a version exists
   */
  async versionExists(versionId: string): Promise<boolean> {
    return this.versionRepo.exists(versionId)
  }
}
