/**
 * Character Service
 *
 * Orchestrates character operations including CRUD, versioning, and variants.
 * Coordinates between repositories and handles business logic.
 */

import type { Kysely } from 'kysely'
import type { Database, Character, CharacterVersion, SpriteVariant } from '@shared/types/database'
import type {
  CharacterWithDetails,
  CharacterVersionWithDetails,
  SpriteVariantWithDetails,
  CharacterListFilter,
  CharacterListResult,
  CreateCharacterInput,
  UpdateCharacterInput,
  SpriteVariantType,
  CharacterPromptParams,
  SpriteVariantPromptParams,
  GenerationParams
} from '@shared/types'
import {
  CharacterRepository,
  CharacterVersionRepository,
  SpriteVariantRepository
} from '../database/repositories/CharacterRepository'
import { AssetService, type AssetInput } from './AssetService'

/**
 * Service for managing characters
 */
export class CharacterService {
  private characterRepo: CharacterRepository
  private versionRepo: CharacterVersionRepository
  private variantRepo: SpriteVariantRepository
  private assetService: AssetService
  private projectId: string

  constructor(
    db: Kysely<Database>,
    projectPath: string,
    projectId: string
  ) {
    this.characterRepo = new CharacterRepository(db)
    this.versionRepo = new CharacterVersionRepository(db)
    this.variantRepo = new SpriteVariantRepository(db)
    this.assetService = new AssetService(db, projectPath, projectId)
    this.projectId = projectId
  }

  // ============================================================================
  // Character CRUD Operations
  // ============================================================================

  /**
   * Create a new character
   */
  async createCharacter(
    name: string,
    description?: string
  ): Promise<Character> {
    return this.characterRepo.createCharacter(
      this.projectId,
      name,
      description
    )
  }

  /**
   * Get a character by ID
   */
  async getCharacter(characterId: string): Promise<Character | undefined> {
    return this.characterRepo.findById(characterId)
  }

  /**
   * Get character with full details
   */
  async getCharacterWithDetails(
    characterId: string,
    includeVersions = false,
    includeVariants = false
  ): Promise<CharacterWithDetails | undefined> {
    return this.characterRepo.getWithDetails(
      characterId,
      includeVersions,
      includeVariants
    )
  }

  /**
   * List characters with filtering and pagination
   */
  async listCharacters(
    filter?: CharacterListFilter,
    page = 1,
    pageSize = 20
  ): Promise<CharacterListResult> {
    const result = await this.characterRepo.findByProjectFiltered(
      this.projectId,
      filter,
      page,
      pageSize
    )

    // Enrich with details
    const charactersWithDetails: CharacterWithDetails[] = []
    for (const char of result.characters) {
      const detailed = await this.characterRepo.getWithDetails(char.id, false, false)
      if (detailed) charactersWithDetails.push(detailed)
    }

    return {
      characters: charactersWithDetails,
      total: result.total,
      page,
      pageSize,
      hasMore: page * pageSize < result.total
    }
  }

  /**
   * Get all characters for the project
   */
  async getAllCharacters(): Promise<Character[]> {
    return this.characterRepo.findByProject(this.projectId)
  }

  /**
   * Update a character
   */
  async updateCharacter(
    characterId: string,
    update: UpdateCharacterInput
  ): Promise<Character | undefined> {
    return this.characterRepo.update(characterId, update)
  }

  /**
   * Delete a character and all associated data
   */
  async deleteCharacter(characterId: string): Promise<boolean> {
    // Get all assets to clean up
    const character = await this.getCharacterWithDetails(characterId, true, true)
    if (!character) return false

    // Collect all asset IDs to delete
    const assetIds: string[] = []

    if (character.referenceSheetAsset) {
      assetIds.push(character.referenceSheetAsset.id)
    }

    for (const version of character.versions ?? []) {
      if (version.asset) {
        assetIds.push(version.asset.id)
      }
      for (const variant of version.variants ?? []) {
        if (variant.asset) {
          assetIds.push(variant.asset.id)
        }
      }
    }

    // Delete character (cascades to versions and variants in DB)
    const deleted = await this.characterRepo.deleteCharacter(characterId)

    // Clean up asset files
    if (deleted) {
      for (const assetId of assetIds) {
        await this.assetService.delete(assetId)
      }
    }

    return deleted
  }

  /**
   * Count characters in the project
   */
  async countCharacters(): Promise<number> {
    return this.characterRepo.countByProject(this.projectId)
  }

  // ============================================================================
  // Version Operations
  // ============================================================================

  /**
   * Create a new version for a character
   */
  async createVersion(
    characterId: string,
    promptParams: CharacterPromptParams,
    generationParams?: GenerationParams,
    imageData?: Buffer
  ): Promise<CharacterVersion> {
    let assetId: string | undefined

    // Store image if provided - organized in per-character folder
    if (imageData) {
      const assetInput: AssetInput = {
        buffer: imageData,
        filename: `reference.png`,
        mimeType: 'image/png',
        metadata: {
          type: 'character_reference',
          characterId,
          promptParams
        },
        // Store in character-specific subfolder: assets/images/characters/{characterId}/
        subfolder: `characters/${characterId}`
      }
      const storedAsset = await this.assetService.store(assetInput)
      assetId = storedAsset.id
    }

    // Create version
    const version = await this.versionRepo.createVersion(
      characterId,
      promptParams,
      generationParams,
      assetId
    )

    // Update character's current version
    await this.characterRepo.setCurrentVersion(characterId, version.id)

    // Update reference sheet if this is the first version with an asset
    if (assetId) {
      const character = await this.characterRepo.findById(characterId)
      if (character && !character.reference_sheet_asset_id) {
        await this.characterRepo.setReferenceSheet(characterId, assetId)
      }
    }

    return version
  }

  /**
   * Get a version by ID
   */
  async getVersion(versionId: string): Promise<CharacterVersion | undefined> {
    return this.versionRepo.findById(versionId)
  }

  /**
   * Get version with full details
   */
  async getVersionWithDetails(
    versionId: string,
    includeVariants = false
  ): Promise<CharacterVersionWithDetails | undefined> {
    return this.versionRepo.getWithDetails(versionId, includeVariants)
  }

  /**
   * Get all versions for a character
   */
  async getVersions(characterId: string): Promise<CharacterVersion[]> {
    return this.versionRepo.findByCharacter(characterId)
  }

  /**
   * Get latest version for a character
   */
  async getLatestVersion(characterId: string): Promise<CharacterVersion | undefined> {
    return this.versionRepo.getLatestVersion(characterId)
  }

  /**
   * Update a version's asset (after generation completes)
   */
  async updateVersionAsset(
    versionId: string,
    imageData: Buffer,
    generationParams?: GenerationParams
  ): Promise<CharacterVersion | undefined> {
    const version = await this.versionRepo.findById(versionId)
    if (!version) return undefined

    // Store the image
    const assetInput: AssetInput = {
      buffer: imageData,
      filename: `character-${version.character_id}-v${version.version_number}.png`,
      mimeType: 'image/png',
      metadata: {
        type: 'character_reference',
        characterId: version.character_id,
        versionId,
        generationParams
      },
      subfolder: `characters/${version.character_id}`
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

    // Check if character needs reference sheet updated
    const character = await this.characterRepo.findById(version.character_id)
    if (character && !character.reference_sheet_asset_id) {
      await this.characterRepo.setReferenceSheet(version.character_id, storedAsset.id)
    }

    return this.versionRepo.findById(versionId)
  }

  /**
   * Delete a version
   */
  async deleteVersion(versionId: string): Promise<boolean> {
    const version = await this.versionRepo.getWithDetails(versionId, true)
    if (!version) return false

    // Check if this is the current version
    const character = await this.characterRepo.findById(version.character_id)
    if (character?.current_version_id === versionId) {
      // Find the previous version to set as current
      const versions = await this.versionRepo.findByCharacter(version.character_id)
      const otherVersions = versions.filter(v => v.id !== versionId)

      if (otherVersions.length > 0) {
        // Set the newest other version as current
        await this.characterRepo.setCurrentVersion(
          version.character_id,
          otherVersions[0].id
        )
      } else {
        // No other versions, clear current version
        await this.characterRepo.update(version.character_id, {
          current_version_id: null
        })
      }
    }

    // Collect assets to delete
    const assetIds: string[] = []
    if (version.asset) {
      assetIds.push(version.asset.id)
    }
    for (const variant of version.variants ?? []) {
      if (variant.asset) {
        assetIds.push(variant.asset.id)
      }
    }

    // Delete version (cascades to variants)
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
  // Variant Operations
  // ============================================================================

  /**
   * Create a new sprite variant
   */
  async createVariant(
    characterVersionId: string,
    variantType: SpriteVariantType,
    name: string,
    promptParams: SpriteVariantPromptParams,
    imageData?: Buffer
  ): Promise<SpriteVariant> {
    let assetId: string | undefined

    // Store image if provided - organized in per-character folder with type-specific subfolders
    if (imageData) {
      const version = await this.versionRepo.findById(characterVersionId)
      if (!version) {
        throw new Error(`Character version not found: ${characterVersionId}`)
      }

      // Determine subfolder based on variant type:
      // - emotions: characters/{id}/emotions/
      // - actions: characters/{id}/actions/
      // - outfits: characters/{id}/outfits/
      const variantSubfolder = variantType === 'emotion' ? 'emotions'
        : variantType === 'action' ? 'actions'
        : 'outfits'

      const assetInput: AssetInput = {
        buffer: imageData,
        filename: `${name}.png`,
        mimeType: 'image/png',
        metadata: {
          type: 'sprite_variant',
          characterVersionId,
          variantType,
          name,
          promptParams
        },
        // Store in type-specific subfolder: assets/images/characters/{characterId}/{type}/
        subfolder: `characters/${version.character_id}/${variantSubfolder}`
      }
      const storedAsset = await this.assetService.store(assetInput)
      assetId = storedAsset.id
    }

    return this.variantRepo.createVariant(
      characterVersionId,
      variantType,
      name,
      promptParams,
      assetId
    )
  }

  /**
   * Get a variant by ID
   */
  async getVariant(variantId: string): Promise<SpriteVariant | undefined> {
    return this.variantRepo.findById(variantId)
  }

  /**
   * Get variant with full details
   */
  async getVariantWithDetails(
    variantId: string
  ): Promise<SpriteVariantWithDetails | undefined> {
    return this.variantRepo.getWithDetails(variantId)
  }

  /**
   * Get all variants for a version
   */
  async getVariants(characterVersionId: string): Promise<SpriteVariant[]> {
    return this.variantRepo.findByCharacterVersion(characterVersionId)
  }

  /**
   * Get variants by type
   */
  async getVariantsByType(
    characterVersionId: string,
    variantType: SpriteVariantType
  ): Promise<SpriteVariant[]> {
    return this.variantRepo.findByType(characterVersionId, variantType)
  }

  /**
   * Update variant's asset (after generation completes)
   */
  async updateVariantAsset(
    variantId: string,
    imageData: Buffer
  ): Promise<SpriteVariant | undefined> {
    const variant = await this.variantRepo.findById(variantId)
    if (!variant) return undefined

    // Get version to determine character_id for subfolder
    const version = await this.versionRepo.findById(variant.character_version_id)
    if (!version) return undefined

    // Determine subfolder based on variant type
    const variantSubfolder = variant.variant_type === 'emotion' ? 'emotions'
      : variant.variant_type === 'action' ? 'actions'
      : 'outfits'

    // Store the image
    const assetInput: AssetInput = {
      buffer: imageData,
      filename: `${variant.name}.png`,
      mimeType: 'image/png',
      metadata: {
        type: 'sprite_variant',
        variantId,
        variantType: variant.variant_type,
        name: variant.name
      },
      subfolder: `characters/${version.character_id}/${variantSubfolder}`
    }
    const storedAsset = await this.assetService.store(assetInput)

    // Update variant
    await this.variantRepo.setAsset(variantId, storedAsset.id)

    return this.variantRepo.findById(variantId)
  }

  /**
   * Delete a variant
   */
  async deleteVariant(variantId: string): Promise<boolean> {
    const variant = await this.variantRepo.getWithDetails(variantId)
    if (!variant) return false

    // Delete variant from DB
    const deleted = await this.variantRepo.delete(variantId)

    // Clean up asset
    if (deleted && variant.asset) {
      await this.assetService.delete(variant.asset.id)
    }

    return deleted
  }

  /**
   * Get variant statistics for a version
   */
  async getVariantStats(
    characterVersionId: string
  ): Promise<Record<SpriteVariantType, number>> {
    return this.variantRepo.getStats(characterVersionId)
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
   * Check if a character exists
   */
  async characterExists(characterId: string): Promise<boolean> {
    return this.characterRepo.exists(characterId)
  }

  /**
   * Check if a version exists
   */
  async versionExists(versionId: string): Promise<boolean> {
    return this.versionRepo.exists(versionId)
  }

  /**
   * Check if a variant exists
   */
  async variantExists(variantId: string): Promise<boolean> {
    return this.variantRepo.exists(variantId)
  }
}
