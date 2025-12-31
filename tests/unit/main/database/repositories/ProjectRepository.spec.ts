import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import type { Kysely } from 'kysely'
import type { Database } from '@shared/types/database'
import { ProjectRepository } from '@main/database/repositories/ProjectRepository'
import { createTestDatabase, destroyTestDatabase, clearTestDatabase } from '../../../../utils/testDb'

describe('ProjectRepository', () => {
  let db: Kysely<Database>
  let repo: ProjectRepository

  beforeEach(async () => {
    db = await createTestDatabase()
    repo = new ProjectRepository(db)
  })

  afterEach(async () => {
    await destroyTestDatabase(db)
  })

  describe('createProject', () => {
    it('should create a project with auto-generated ID', async () => {
      const project = await repo.createProject('My Novel', 'A great story')

      expect(project.id).toBeDefined()
      expect(project.id).toHaveLength(36) // UUID format
      expect(project.name).toBe('My Novel')
      expect(project.description).toBe('A great story')
      expect(project.created_at).toBeDefined()
      expect(project.updated_at).toBeDefined()
    })

    it('should create a project without description', async () => {
      const project = await repo.createProject('My Novel')

      expect(project.name).toBe('My Novel')
      expect(project.description).toBeNull()
    })

    it('should store metadata as JSON', async () => {
      const metadata = { version: '1.0', author: 'Test' }
      const project = await repo.createProject('My Novel', undefined, metadata)

      expect(project.metadata).toBe(JSON.stringify(metadata))
    })
  })

  describe('findById', () => {
    it('should find a project by ID', async () => {
      const created = await repo.createProject('Test')
      const found = await repo.findById(created.id)

      expect(found).toBeDefined()
      expect(found?.id).toBe(created.id)
      expect(found?.name).toBe('Test')
    })

    it('should return undefined for non-existent ID', async () => {
      const found = await repo.findById('non-existent-id')
      expect(found).toBeUndefined()
    })
  })

  describe('update', () => {
    it('should update project name', async () => {
      const created = await repo.createProject('Original')
      const updated = await repo.update(created.id, { name: 'Updated' })

      expect(updated).toBeDefined()
      expect(updated?.name).toBe('Updated')
    })

    it('should update project description', async () => {
      const created = await repo.createProject('Test')
      const updated = await repo.update(created.id, { description: 'New description' })

      expect(updated?.description).toBe('New description')
    })

    it('should update updated_at timestamp', async () => {
      const created = await repo.createProject('Test')

      // Wait a bit to ensure timestamp difference
      await new Promise((resolve) => setTimeout(resolve, 10))

      const updated = await repo.update(created.id, { name: 'Updated' })

      expect(updated?.updated_at).not.toBe(created.updated_at)
    })
  })

  describe('delete', () => {
    it('should delete a project by ID', async () => {
      const created = await repo.createProject('Test')
      const deleted = await repo.delete(created.id)

      expect(deleted).toBe(true)

      const found = await repo.findById(created.id)
      expect(found).toBeUndefined()
    })

    it('should return false for non-existent ID', async () => {
      const deleted = await repo.delete('non-existent-id')
      expect(deleted).toBe(false)
    })
  })

  describe('findAll', () => {
    it('should return all projects', async () => {
      await repo.createProject('Project 1')
      await repo.createProject('Project 2')
      await repo.createProject('Project 3')

      const all = await repo.findAll()

      expect(all).toHaveLength(3)
    })

    it('should return empty array when no projects', async () => {
      const all = await repo.findAll()
      expect(all).toHaveLength(0)
    })
  })

  describe('getProjectWithMetadata', () => {
    it('should return project with parsed metadata', async () => {
      const metadata = { version: '1.0', tags: ['fantasy', 'romance'] }
      const created = await repo.createProject('Test', undefined, metadata)

      const result = await repo.getProjectWithMetadata(created.id)

      expect(result).toBeDefined()
      expect(result?.parsedMetadata).toEqual(metadata)
    })

    it('should return null parsedMetadata when no metadata', async () => {
      const created = await repo.createProject('Test')

      const result = await repo.getProjectWithMetadata(created.id)

      expect(result?.parsedMetadata).toBeNull()
    })
  })

  describe('count', () => {
    it('should return correct count', async () => {
      expect(await repo.count()).toBe(0)

      await repo.createProject('Project 1')
      expect(await repo.count()).toBe(1)

      await repo.createProject('Project 2')
      expect(await repo.count()).toBe(2)
    })
  })

  describe('exists', () => {
    it('should return true for existing project', async () => {
      const created = await repo.createProject('Test')
      expect(await repo.exists(created.id)).toBe(true)
    })

    it('should return false for non-existent project', async () => {
      expect(await repo.exists('non-existent')).toBe(false)
    })
  })
})
