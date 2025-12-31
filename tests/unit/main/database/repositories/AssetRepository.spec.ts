import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import type { Kysely } from 'kysely'
import type { Database } from '@shared/types/database'
import { AssetRepository } from '@main/database/repositories/AssetRepository'
import {
  createTestDatabase,
  destroyTestDatabase,
  createTestProject
} from '../../../../utils/testDb'

describe('AssetRepository', () => {
  let db: Kysely<Database>
  let repo: AssetRepository
  let projectId: string

  beforeEach(async () => {
    db = await createTestDatabase()
    repo = new AssetRepository(db)

    // Create a test project for asset foreign key
    const project = await createTestProject(db)
    projectId = project.id
  })

  afterEach(async () => {
    await destroyTestDatabase(db)
  })

  describe('createAsset', () => {
    it('should create an asset with auto-generated ID', async () => {
      const asset = await repo.createAsset({
        projectId,
        filename: 'character.png',
        path: 'assets/images/abc123.png',
        hash: 'sha256hashvalue',
        mimeType: 'image/png',
        sizeBytes: 1024
      })

      expect(asset.id).toBeDefined()
      expect(asset.id).toHaveLength(36) // UUID format
      expect(asset.filename).toBe('character.png')
      expect(asset.path).toBe('assets/images/abc123.png')
      expect(asset.hash).toBe('sha256hashvalue')
      expect(asset.mime_type).toBe('image/png')
      expect(asset.size_bytes).toBe(1024)
      expect(asset.project_id).toBe(projectId)
    })

    it('should store metadata as JSON', async () => {
      const metadata = { width: 1920, height: 1080, format: 'png' }
      const asset = await repo.createAsset({
        projectId,
        filename: 'image.png',
        path: 'assets/images/xyz.png',
        hash: 'hash123',
        mimeType: 'image/png',
        sizeBytes: 2048,
        metadata
      })

      expect(asset.metadata).toBe(JSON.stringify(metadata))
    })
  })

  describe('findByHash', () => {
    it('should find asset by hash for deduplication', async () => {
      const hash = 'unique-hash-value'
      await repo.createAsset({
        projectId,
        filename: 'original.png',
        path: 'assets/images/original.png',
        hash,
        mimeType: 'image/png',
        sizeBytes: 1024
      })

      const found = await repo.findByHash(projectId, hash)

      expect(found).toBeDefined()
      expect(found?.hash).toBe(hash)
    })

    it('should return undefined for non-existent hash', async () => {
      const found = await repo.findByHash(projectId, 'non-existent-hash')
      expect(found).toBeUndefined()
    })

    it('should only find assets in the same project', async () => {
      const hash = 'shared-hash'

      // Create asset in test project
      await repo.createAsset({
        projectId,
        filename: 'file.png',
        path: 'assets/file.png',
        hash,
        mimeType: 'image/png',
        sizeBytes: 100
      })

      // Create another project and try to find
      const otherProject = await createTestProject(db, { id: 'other-project', name: 'Other' })

      const found = await repo.findByHash(otherProject.id, hash)
      expect(found).toBeUndefined()
    })
  })

  describe('findByProject', () => {
    it('should return all assets for a project', async () => {
      await repo.createAsset({
        projectId,
        filename: 'file1.png',
        path: 'assets/file1.png',
        hash: 'hash1',
        mimeType: 'image/png',
        sizeBytes: 100
      })
      await repo.createAsset({
        projectId,
        filename: 'file2.jpg',
        path: 'assets/file2.jpg',
        hash: 'hash2',
        mimeType: 'image/jpeg',
        sizeBytes: 200
      })

      const assets = await repo.findByProject(projectId)

      expect(assets).toHaveLength(2)
    })
  })

  describe('findByMimeType', () => {
    it('should filter assets by exact MIME type', async () => {
      await repo.createAsset({
        projectId,
        filename: 'image.png',
        path: 'assets/image.png',
        hash: 'hash1',
        mimeType: 'image/png',
        sizeBytes: 100
      })
      await repo.createAsset({
        projectId,
        filename: 'image.jpg',
        path: 'assets/image.jpg',
        hash: 'hash2',
        mimeType: 'image/jpeg',
        sizeBytes: 200
      })

      const pngAssets = await repo.findByMimeType(projectId, 'image/png')

      expect(pngAssets).toHaveLength(1)
      expect(pngAssets[0].mime_type).toBe('image/png')
    })
  })

  describe('findByMimeTypePrefix', () => {
    it('should filter assets by MIME type prefix', async () => {
      await repo.createAsset({
        projectId,
        filename: 'image.png',
        path: 'assets/image.png',
        hash: 'hash1',
        mimeType: 'image/png',
        sizeBytes: 100
      })
      await repo.createAsset({
        projectId,
        filename: 'image.jpg',
        path: 'assets/image.jpg',
        hash: 'hash2',
        mimeType: 'image/jpeg',
        sizeBytes: 200
      })
      await repo.createAsset({
        projectId,
        filename: 'audio.mp3',
        path: 'assets/audio.mp3',
        hash: 'hash3',
        mimeType: 'audio/mpeg',
        sizeBytes: 300
      })

      const imageAssets = await repo.findByMimeTypePrefix(projectId, 'image/')

      expect(imageAssets).toHaveLength(2)
      expect(imageAssets.every((a) => a.mime_type.startsWith('image/'))).toBe(true)
    })
  })

  describe('getTotalSize', () => {
    it('should return total size of all assets', async () => {
      await repo.createAsset({
        projectId,
        filename: 'file1.png',
        path: 'assets/file1.png',
        hash: 'hash1',
        mimeType: 'image/png',
        sizeBytes: 1000
      })
      await repo.createAsset({
        projectId,
        filename: 'file2.png',
        path: 'assets/file2.png',
        hash: 'hash2',
        mimeType: 'image/png',
        sizeBytes: 2000
      })
      await repo.createAsset({
        projectId,
        filename: 'file3.png',
        path: 'assets/file3.png',
        hash: 'hash3',
        mimeType: 'image/png',
        sizeBytes: 3000
      })

      const total = await repo.getTotalSize(projectId)

      expect(total).toBe(6000)
    })

    it('should return 0 for project with no assets', async () => {
      const total = await repo.getTotalSize(projectId)
      expect(total).toBe(0)
    })
  })

  describe('getCountsByMimeType', () => {
    it('should return counts grouped by MIME type', async () => {
      await repo.createAsset({
        projectId,
        filename: 'img1.png',
        path: 'a1.png',
        hash: 'h1',
        mimeType: 'image/png',
        sizeBytes: 100
      })
      await repo.createAsset({
        projectId,
        filename: 'img2.png',
        path: 'a2.png',
        hash: 'h2',
        mimeType: 'image/png',
        sizeBytes: 100
      })
      await repo.createAsset({
        projectId,
        filename: 'img3.jpg',
        path: 'a3.jpg',
        hash: 'h3',
        mimeType: 'image/jpeg',
        sizeBytes: 100
      })
      await repo.createAsset({
        projectId,
        filename: 'audio.mp3',
        path: 'a4.mp3',
        hash: 'h4',
        mimeType: 'audio/mpeg',
        sizeBytes: 100
      })

      const counts = await repo.getCountsByMimeType(projectId)

      expect(counts).toEqual({
        'image/png': 2,
        'image/jpeg': 1,
        'audio/mpeg': 1
      })
    })
  })

  describe('delete', () => {
    it('should delete an asset by ID', async () => {
      const asset = await repo.createAsset({
        projectId,
        filename: 'to-delete.png',
        path: 'assets/to-delete.png',
        hash: 'deletehash',
        mimeType: 'image/png',
        sizeBytes: 100
      })

      const deleted = await repo.delete(asset.id)
      expect(deleted).toBe(true)

      const found = await repo.findById(asset.id)
      expect(found).toBeUndefined()
    })
  })

  describe('getWithMetadata', () => {
    it('should return asset with parsed metadata', async () => {
      const metadata = { width: 800, height: 600 }
      const asset = await repo.createAsset({
        projectId,
        filename: 'image.png',
        path: 'assets/image.png',
        hash: 'hash123',
        mimeType: 'image/png',
        sizeBytes: 1024,
        metadata
      })

      const result = await repo.getWithMetadata(asset.id)

      expect(result).toBeDefined()
      expect(result?.parsedMetadata).toEqual(metadata)
    })
  })
})
