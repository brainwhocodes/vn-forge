/**
 * Asset Service
 *
 * Handles file storage, hashing, and deduplication for project assets.
 */

import { createHash } from 'crypto'
import { promises as fs } from 'fs'
import { join, extname, basename } from 'path'
import { v4 as uuidv4 } from 'uuid'
import type { Kysely } from 'kysely'
import type { Database, Asset } from '@shared/types/database'
import { AssetRepository } from '../database/repositories'

// Asset directory name within project folder
const ASSETS_DIR = 'assets'

// Subdirectories for organizing assets by type
const ASSET_SUBDIRS = {
  images: 'images',
  audio: 'audio',
  other: 'other'
} as const

export interface AssetInput {
  buffer: Buffer
  filename: string
  mimeType: string
  metadata?: Record<string, unknown>
  /** Optional subfolder path within the asset type directory (e.g., 'characters/{id}') */
  subfolder?: string
}

export interface StoredAsset {
  id: string
  filename: string
  path: string
  hash: string
  mimeType: string
  sizeBytes: number
  isNew: boolean // True if newly stored, false if deduplicated
}

export class AssetService {
  private repository: AssetRepository
  private projectPath: string
  private projectId: string

  constructor(
    db: Kysely<Database>,
    projectPath: string,
    projectId: string
  ) {
    this.repository = new AssetRepository(db)
    this.projectPath = projectPath
    this.projectId = projectId
  }

  /**
   * Store an asset, with automatic deduplication by hash
   */
  async store(input: AssetInput): Promise<StoredAsset> {
    const hash = this.computeHash(input.buffer)

    // Check for existing asset with same hash
    const existing = await this.repository.findByHash(this.projectId, hash)
    if (existing) {
      return {
        id: existing.id,
        filename: existing.filename,
        path: existing.path,
        hash: existing.hash,
        mimeType: existing.mime_type,
        sizeBytes: existing.size_bytes,
        isNew: false
      }
    }

    // Determine subdirectory based on MIME type and optional subfolder
    const typeDir = this.getSubdirectory(input.mimeType)
    const subdir = input.subfolder
      ? join(typeDir, input.subfolder)
      : typeDir
    const assetsDir = join(this.projectPath, ASSETS_DIR, subdir)

    // Ensure directory exists
    await fs.mkdir(assetsDir, { recursive: true })

    // Generate unique filename using hash prefix
    const ext = extname(input.filename) || this.getExtensionFromMimeType(input.mimeType)
    const storedFilename = `${hash.substring(0, 12)}${ext}`
    const relativePath = join(ASSETS_DIR, subdir, storedFilename)
    const absolutePath = join(this.projectPath, relativePath)

    // Write file
    await fs.writeFile(absolutePath, input.buffer)

    // Create database record
    const asset = await this.repository.createAsset({
      projectId: this.projectId,
      filename: input.filename,
      path: relativePath,
      hash,
      mimeType: input.mimeType,
      sizeBytes: input.buffer.length,
      metadata: input.metadata
    })

    return {
      id: asset.id,
      filename: asset.filename,
      path: asset.path,
      hash: asset.hash,
      mimeType: asset.mime_type,
      sizeBytes: asset.size_bytes,
      isNew: true
    }
  }

  /**
   * Store an asset from a file path
   */
  async storeFromFile(filePath: string, mimeType?: string): Promise<StoredAsset> {
    const buffer = await fs.readFile(filePath)
    const filename = basename(filePath)
    const detectedMimeType = mimeType ?? this.getMimeTypeFromExtension(extname(filename))

    return this.store({
      buffer,
      filename,
      mimeType: detectedMimeType
    })
  }

  /**
   * Get the absolute path to an asset
   */
  getAbsolutePath(relativePath: string): string {
    return join(this.projectPath, relativePath)
  }

  /**
   * Read an asset's contents
   */
  async read(assetId: string): Promise<Buffer | null> {
    const asset = await this.repository.findById(assetId)
    if (!asset) return null

    const absolutePath = this.getAbsolutePath(asset.path)
    try {
      return await fs.readFile(absolutePath)
    } catch (error) {
      console.error(`Failed to read asset ${assetId}:`, error)
      return null
    }
  }

  /**
   * Delete an asset (file and database record)
   */
  async delete(assetId: string): Promise<boolean> {
    const asset = await this.repository.findById(assetId)
    if (!asset) return false

    // Delete file
    const absolutePath = this.getAbsolutePath(asset.path)
    try {
      await fs.unlink(absolutePath)
    } catch (error) {
      // File might already be deleted, continue with DB cleanup
      console.warn(`Failed to delete file for asset ${assetId}:`, error)
    }

    // Delete database record
    return this.repository.delete(assetId)
  }

  /**
   * Get asset by ID
   */
  async getById(assetId: string): Promise<Asset | undefined> {
    return this.repository.findById(assetId)
  }

  /**
   * Get all assets for the project
   */
  async getAll(): Promise<Asset[]> {
    return this.repository.findByProject(this.projectId)
  }

  /**
   * Get all image assets
   */
  async getImages(): Promise<Asset[]> {
    return this.repository.findByMimeTypePrefix(this.projectId, 'image/')
  }

  /**
   * Get total storage used by assets
   */
  async getTotalSize(): Promise<number> {
    return this.repository.getTotalSize(this.projectId)
  }

  /**
   * Find and optionally clean up orphaned assets
   */
  async findOrphaned(): Promise<Asset[]> {
    return this.repository.findOrphaned(this.projectId)
  }

  /**
   * Clean up orphaned assets
   */
  async cleanupOrphaned(): Promise<number> {
    const orphaned = await this.findOrphaned()
    let deleted = 0

    for (const asset of orphaned) {
      if (await this.delete(asset.id)) {
        deleted++
      }
    }

    return deleted
  }

  /**
   * Verify asset integrity (file exists and hash matches)
   */
  async verifyIntegrity(assetId: string): Promise<{
    exists: boolean
    hashMatch: boolean
  }> {
    const asset = await this.repository.findById(assetId)
    if (!asset) {
      return { exists: false, hashMatch: false }
    }

    const absolutePath = this.getAbsolutePath(asset.path)

    try {
      const buffer = await fs.readFile(absolutePath)
      const currentHash = this.computeHash(buffer)
      return {
        exists: true,
        hashMatch: currentHash === asset.hash
      }
    } catch {
      return { exists: false, hashMatch: false }
    }
  }

  /**
   * Compute SHA-256 hash of a buffer
   */
  private computeHash(buffer: Buffer): string {
    return createHash('sha256').update(buffer).digest('hex')
  }

  /**
   * Get subdirectory based on MIME type
   */
  private getSubdirectory(mimeType: string): string {
    if (mimeType.startsWith('image/')) {
      return ASSET_SUBDIRS.images
    }
    if (mimeType.startsWith('audio/')) {
      return ASSET_SUBDIRS.audio
    }
    return ASSET_SUBDIRS.other
  }

  /**
   * Get file extension from MIME type
   */
  private getExtensionFromMimeType(mimeType: string): string {
    const mimeToExt: Record<string, string> = {
      'image/png': '.png',
      'image/jpeg': '.jpg',
      'image/gif': '.gif',
      'image/webp': '.webp',
      'image/svg+xml': '.svg',
      'audio/mpeg': '.mp3',
      'audio/wav': '.wav',
      'audio/ogg': '.ogg',
      'application/json': '.json',
      'text/plain': '.txt'
    }

    return mimeToExt[mimeType] ?? ''
  }

  /**
   * Get MIME type from file extension
   */
  private getMimeTypeFromExtension(ext: string): string {
    const extToMime: Record<string, string> = {
      '.png': 'image/png',
      '.jpg': 'image/jpeg',
      '.jpeg': 'image/jpeg',
      '.gif': 'image/gif',
      '.webp': 'image/webp',
      '.svg': 'image/svg+xml',
      '.mp3': 'audio/mpeg',
      '.wav': 'audio/wav',
      '.ogg': 'audio/ogg',
      '.json': 'application/json',
      '.txt': 'text/plain'
    }

    return extToMime[ext.toLowerCase()] ?? 'application/octet-stream'
  }
}
