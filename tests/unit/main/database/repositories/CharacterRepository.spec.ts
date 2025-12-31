import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import type { Kysely } from 'kysely'
import type { Database } from '@shared/types/database'
import {
  CharacterRepository,
  CharacterVersionRepository,
  SpriteVariantRepository
} from '@main/database/repositories/CharacterRepository'
import {
  createTestDatabase,
  destroyTestDatabase,
  createTestProject
} from '../../../../utils/testDb'

describe('CharacterRepository', () => {
  let db: Kysely<Database>
  let characterRepo: CharacterRepository
  let projectId: string

  beforeEach(async () => {
    db = await createTestDatabase()
    characterRepo = new CharacterRepository(db)

    const project = await createTestProject(db)
    projectId = project.id
  })

  afterEach(async () => {
    await destroyTestDatabase(db)
  })

  describe('createCharacter', () => {
    it('should create a character with auto-generated ID', async () => {
      const character = await characterRepo.createCharacter(projectId, 'Test Character')

      expect(character.id).toBeDefined()
      expect(character.id).toHaveLength(36) // UUID format
      expect(character.name).toBe('Test Character')
      expect(character.project_id).toBe(projectId)
    })

    it('should create a character with description', async () => {
      const character = await characterRepo.createCharacter(
        projectId,
        'Character With Description',
        'A test character description'
      )

      expect(character.description).toBe('A test character description')
    })
  })

  describe('findById', () => {
    it('should find character by ID', async () => {
      const created = await characterRepo.createCharacter(projectId, 'Findable Character')

      const found = await characterRepo.findById(created.id)

      expect(found).toBeDefined()
      expect(found?.id).toBe(created.id)
      expect(found?.name).toBe('Findable Character')
    })

    it('should return undefined for non-existent character', async () => {
      const found = await characterRepo.findById('non-existent-id')
      expect(found).toBeUndefined()
    })
  })

  describe('update', () => {
    it('should update a character', async () => {
      const character = await characterRepo.createCharacter(projectId, 'Original Name')

      const updated = await characterRepo.update(character.id, {
        name: 'Updated Name',
        description: 'New description'
      })

      expect(updated).toBeDefined()
      expect(updated?.name).toBe('Updated Name')
      expect(updated?.description).toBe('New description')
    })
  })

  describe('delete', () => {
    it('should delete a character', async () => {
      const character = await characterRepo.createCharacter(projectId, 'To Delete')

      const deleted = await characterRepo.delete(character.id)
      expect(deleted).toBe(true)

      const found = await characterRepo.findById(character.id)
      expect(found).toBeUndefined()
    })

    it('should return false when deleting non-existent character', async () => {
      const deleted = await characterRepo.delete('non-existent-id')
      expect(deleted).toBe(false)
    })
  })

  describe('findByProject', () => {
    it('should return all characters for a project', async () => {
      await characterRepo.createCharacter(projectId, 'Character 1')
      await characterRepo.createCharacter(projectId, 'Character 2')
      await characterRepo.createCharacter(projectId, 'Character 3')

      const characters = await characterRepo.findByProject(projectId)

      expect(characters).toHaveLength(3)
    })

    it('should return empty array for project with no characters', async () => {
      const characters = await characterRepo.findByProject(projectId)
      expect(characters).toHaveLength(0)
    })

    it('should only return characters from specified project', async () => {
      await characterRepo.createCharacter(projectId, 'Project 1 Character')

      const otherProject = await createTestProject(db, { id: 'other-project', name: 'Other' })
      await characterRepo.createCharacter(otherProject.id, 'Project 2 Character')

      const characters = await characterRepo.findByProject(projectId)

      expect(characters).toHaveLength(1)
      expect(characters[0].name).toBe('Project 1 Character')
    })
  })

  describe('findByProjectFiltered', () => {
    beforeEach(async () => {
      await characterRepo.createCharacter(projectId, 'Alice')
      await characterRepo.createCharacter(projectId, 'Bob')
      await characterRepo.createCharacter(projectId, 'Charlie')
    })

    it('should filter by search term in name', async () => {
      const result = await characterRepo.findByProjectFiltered(projectId, { search: 'ali' })

      expect(result.characters).toHaveLength(1)
      expect(result.characters[0].name).toBe('Alice')
    })

    it('should paginate results', async () => {
      const page1 = await characterRepo.findByProjectFiltered(projectId, {}, 1, 2)

      expect(page1.characters).toHaveLength(2)
      expect(page1.total).toBe(3)

      const page2 = await characterRepo.findByProjectFiltered(projectId, {}, 2, 2)

      expect(page2.characters).toHaveLength(1)
    })

    it('should sort by name ascending', async () => {
      const result = await characterRepo.findByProjectFiltered(
        projectId,
        { sortBy: 'name', sortOrder: 'asc' }
      )

      expect(result.characters[0].name).toBe('Alice')
      expect(result.characters[1].name).toBe('Bob')
      expect(result.characters[2].name).toBe('Charlie')
    })

    it('should sort by name descending', async () => {
      const result = await characterRepo.findByProjectFiltered(
        projectId,
        { sortBy: 'name', sortOrder: 'desc' }
      )

      expect(result.characters[0].name).toBe('Charlie')
      expect(result.characters[1].name).toBe('Bob')
      expect(result.characters[2].name).toBe('Alice')
    })
  })

  describe('countByProject', () => {
    it('should return correct count', async () => {
      await characterRepo.createCharacter(projectId, 'Char 1')
      await characterRepo.createCharacter(projectId, 'Char 2')

      const count = await characterRepo.countByProject(projectId)

      expect(count).toBe(2)
    })

    it('should return 0 for empty project', async () => {
      const count = await characterRepo.countByProject(projectId)
      expect(count).toBe(0)
    })
  })

  describe('getWithDetails', () => {
    it('should return character with variant count', async () => {
      const character = await characterRepo.createCharacter(projectId, 'Detailed Character')

      const details = await characterRepo.getWithDetails(character.id)

      expect(details).toBeDefined()
      expect(details?.name).toBe('Detailed Character')
      expect(details?.variantCount).toBe(0)
    })
  })
})

describe('CharacterVersionRepository', () => {
  let db: Kysely<Database>
  let characterRepo: CharacterRepository
  let versionRepo: CharacterVersionRepository
  let projectId: string
  let characterId: string

  beforeEach(async () => {
    db = await createTestDatabase()
    characterRepo = new CharacterRepository(db)
    versionRepo = new CharacterVersionRepository(db)

    const project = await createTestProject(db)
    projectId = project.id

    const character = await characterRepo.createCharacter(projectId, 'Test Character')
    characterId = character.id
  })

  afterEach(async () => {
    await destroyTestDatabase(db)
  })

  describe('createVersion', () => {
    it('should create a version with auto-generated ID', async () => {
      const version = await versionRepo.createVersion(
        characterId,
        { characterName: 'Test', visualStyle: 'anime' }
      )

      expect(version.id).toBeDefined()
      expect(version.id).toHaveLength(36)
      expect(version.character_id).toBe(characterId)
      expect(version.version_number).toBe(1)
    })

    it('should auto-increment version numbers', async () => {
      const v1 = await versionRepo.createVersion(characterId, { characterName: 'Test', visualStyle: 'anime' })
      const v2 = await versionRepo.createVersion(characterId, { characterName: 'Test', visualStyle: 'anime' })
      const v3 = await versionRepo.createVersion(characterId, { characterName: 'Test', visualStyle: 'anime' })

      expect(v1.version_number).toBe(1)
      expect(v2.version_number).toBe(2)
      expect(v3.version_number).toBe(3)
    })

    it('should store prompt params as JSON', async () => {
      const params = { characterName: 'Test', visualStyle: 'anime', hairColor: 'blue' }
      const version = await versionRepo.createVersion(characterId, params)

      expect(version.prompt_params).toBe(JSON.stringify(params))
    })
  })

  describe('findById', () => {
    it('should find version by ID', async () => {
      const created = await versionRepo.createVersion(characterId, { characterName: 'Test', visualStyle: 'anime' })

      const found = await versionRepo.findById(created.id)

      expect(found).toBeDefined()
      expect(found?.id).toBe(created.id)
    })
  })

  describe('delete', () => {
    it('should delete a version', async () => {
      const version = await versionRepo.createVersion(characterId, { characterName: 'Test', visualStyle: 'anime' })

      const deleted = await versionRepo.delete(version.id)
      expect(deleted).toBe(true)

      const found = await versionRepo.findById(version.id)
      expect(found).toBeUndefined()
    })
  })

  describe('findByCharacter', () => {
    it('should return versions for a character', async () => {
      await versionRepo.createVersion(characterId, { characterName: 'Test', visualStyle: 'anime' })
      await versionRepo.createVersion(characterId, { characterName: 'Test', visualStyle: 'realistic' })

      const versions = await versionRepo.findByCharacter(characterId)

      expect(versions).toHaveLength(2)
    })

    it('should return versions sorted by version_number descending', async () => {
      await versionRepo.createVersion(characterId, { characterName: 'Test', visualStyle: 'v1' })
      await versionRepo.createVersion(characterId, { characterName: 'Test', visualStyle: 'v2' })
      await versionRepo.createVersion(characterId, { characterName: 'Test', visualStyle: 'v3' })

      const versions = await versionRepo.findByCharacter(characterId)

      // Sorted by version_number desc
      expect(versions[0].version_number).toBe(3)
      expect(versions[1].version_number).toBe(2)
      expect(versions[2].version_number).toBe(1)
    })
  })

  describe('getLatestVersion', () => {
    it('should return the latest version', async () => {
      await versionRepo.createVersion(characterId, { characterName: 'Test', visualStyle: 'v1' })
      await versionRepo.createVersion(characterId, { characterName: 'Test', visualStyle: 'v2' })
      const latest = await versionRepo.createVersion(characterId, { characterName: 'Test', visualStyle: 'v3' })

      const found = await versionRepo.getLatestVersion(characterId)

      expect(found).toBeDefined()
      expect(found?.id).toBe(latest.id)
      expect(found?.version_number).toBe(3)
    })

    it('should return undefined when no versions', async () => {
      const found = await versionRepo.getLatestVersion(characterId)
      expect(found).toBeUndefined()
    })
  })

  describe('countByCharacter', () => {
    it('should return correct count', async () => {
      await versionRepo.createVersion(characterId, { characterName: 'Test', visualStyle: 'v1' })
      await versionRepo.createVersion(characterId, { characterName: 'Test', visualStyle: 'v2' })

      const count = await versionRepo.countByCharacter(characterId)

      expect(count).toBe(2)
    })

    it('should return 0 when no versions', async () => {
      const count = await versionRepo.countByCharacter(characterId)
      expect(count).toBe(0)
    })
  })

  describe('getWithDetails', () => {
    it('should return version with parsed params', async () => {
      const params = { characterName: 'Test', visualStyle: 'anime', hairColor: 'blue' }
      const version = await versionRepo.createVersion(characterId, params)

      const details = await versionRepo.getWithDetails(version.id)

      expect(details).toBeDefined()
      expect(details?.parsedPromptParams).toEqual(params)
    })
  })
})

describe('SpriteVariantRepository', () => {
  let db: Kysely<Database>
  let characterRepo: CharacterRepository
  let versionRepo: CharacterVersionRepository
  let variantRepo: SpriteVariantRepository
  let projectId: string
  let versionId: string

  beforeEach(async () => {
    db = await createTestDatabase()
    characterRepo = new CharacterRepository(db)
    versionRepo = new CharacterVersionRepository(db)
    variantRepo = new SpriteVariantRepository(db)

    const project = await createTestProject(db)
    projectId = project.id

    const character = await characterRepo.createCharacter(projectId, 'Test Character')
    const version = await versionRepo.createVersion(character.id, { characterName: 'Test', visualStyle: 'anime' })
    versionId = version.id
  })

  afterEach(async () => {
    await destroyTestDatabase(db)
  })

  describe('createVariant', () => {
    it('should create a variant with auto-generated ID', async () => {
      const variant = await variantRepo.createVariant(
        versionId,
        'emotion',
        'Happy',
        { variantType: 'emotion', description: 'Happy expression' }
      )

      expect(variant.id).toBeDefined()
      expect(variant.id).toHaveLength(36)
      expect(variant.character_version_id).toBe(versionId)
      expect(variant.name).toBe('Happy')
      expect(variant.variant_type).toBe('emotion')
    })

    it('should store prompt params as JSON', async () => {
      const params = { variantType: 'outfit' as const, description: 'Casual wear' }
      const variant = await variantRepo.createVariant(versionId, 'outfit', 'Casual', params)

      expect(variant.prompt_params).toBe(JSON.stringify(params))
    })
  })

  describe('findById', () => {
    it('should find variant by ID', async () => {
      const created = await variantRepo.createVariant(
        versionId,
        'emotion',
        'Sad',
        { variantType: 'emotion' }
      )

      const found = await variantRepo.findById(created.id)

      expect(found).toBeDefined()
      expect(found?.id).toBe(created.id)
    })
  })

  describe('delete', () => {
    it('should delete a variant', async () => {
      const variant = await variantRepo.createVariant(
        versionId,
        'outfit',
        'To Delete',
        { variantType: 'outfit' }
      )

      const deleted = await variantRepo.delete(variant.id)
      expect(deleted).toBe(true)

      const found = await variantRepo.findById(variant.id)
      expect(found).toBeUndefined()
    })
  })

  describe('findByCharacterVersion', () => {
    it('should return variants for a version', async () => {
      await variantRepo.createVariant(versionId, 'emotion', 'Happy', { variantType: 'emotion' })
      await variantRepo.createVariant(versionId, 'outfit', 'Uniform', { variantType: 'outfit' })

      const variants = await variantRepo.findByCharacterVersion(versionId)

      expect(variants).toHaveLength(2)
    })
  })

  describe('findByType', () => {
    beforeEach(async () => {
      await variantRepo.createVariant(versionId, 'emotion', 'Happy', { variantType: 'emotion' })
      await variantRepo.createVariant(versionId, 'emotion', 'Sad', { variantType: 'emotion' })
      await variantRepo.createVariant(versionId, 'outfit', 'Uniform', { variantType: 'outfit' })
    })

    it('should filter by variant type', async () => {
      const emotions = await variantRepo.findByType(versionId, 'emotion')
      const outfits = await variantRepo.findByType(versionId, 'outfit')

      expect(emotions).toHaveLength(2)
      expect(outfits).toHaveLength(1)
    })
  })

  describe('countByCharacterVersion', () => {
    it('should return correct count', async () => {
      await variantRepo.createVariant(versionId, 'emotion', 'Var1', { variantType: 'emotion' })
      await variantRepo.createVariant(versionId, 'outfit', 'Var2', { variantType: 'outfit' })

      const count = await variantRepo.countByCharacterVersion(versionId)

      expect(count).toBe(2)
    })

    it('should return 0 for version with no variants', async () => {
      const count = await variantRepo.countByCharacterVersion(versionId)
      expect(count).toBe(0)
    })
  })

  describe('countByType', () => {
    beforeEach(async () => {
      await variantRepo.createVariant(versionId, 'emotion', 'Happy', { variantType: 'emotion' })
      await variantRepo.createVariant(versionId, 'emotion', 'Sad', { variantType: 'emotion' })
      await variantRepo.createVariant(versionId, 'outfit', 'Uniform', { variantType: 'outfit' })
    })

    it('should return correct count by type', async () => {
      const emotionCount = await variantRepo.countByType(versionId, 'emotion')
      const outfitCount = await variantRepo.countByType(versionId, 'outfit')
      const actionCount = await variantRepo.countByType(versionId, 'action')

      expect(emotionCount).toBe(2)
      expect(outfitCount).toBe(1)
      expect(actionCount).toBe(0)
    })
  })

  describe('getStats', () => {
    it('should return variant counts by type', async () => {
      await variantRepo.createVariant(versionId, 'emotion', 'Happy', { variantType: 'emotion' })
      await variantRepo.createVariant(versionId, 'emotion', 'Sad', { variantType: 'emotion' })
      await variantRepo.createVariant(versionId, 'outfit', 'Uniform', { variantType: 'outfit' })
      await variantRepo.createVariant(versionId, 'action', 'Running', { variantType: 'action' })

      const stats = await variantRepo.getStats(versionId)

      expect(stats).toEqual({
        emotion: 2,
        outfit: 1,
        action: 1
      })
    })
  })

  describe('getWithDetails', () => {
    it('should return variant with parsed params', async () => {
      const params = { variantType: 'emotion' as const, description: 'Happy face' }
      const variant = await variantRepo.createVariant(versionId, 'emotion', 'Happy', params)

      const details = await variantRepo.getWithDetails(variant.id)

      expect(details).toBeDefined()
      expect(details?.parsedPromptParams).toEqual(params)
    })
  })
})
