import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import type { Kysely } from 'kysely'
import type { Database } from '@shared/types/database'
import {
  SceneRepository,
  SceneVersionRepository
} from '@main/database/repositories/SceneRepository'
import {
  createTestDatabase,
  destroyTestDatabase,
  createTestProject
} from '../../../../utils/testDb'
import type { ScenePromptParams } from '@shared/types/ai'

describe('SceneRepository', () => {
  let db: Kysely<Database>
  let sceneRepo: SceneRepository
  let projectId: string

  beforeEach(async () => {
    db = await createTestDatabase()
    sceneRepo = new SceneRepository(db)

    const project = await createTestProject(db)
    projectId = project.id
  })

  afterEach(async () => {
    await destroyTestDatabase(db)
  })

  describe('createScene', () => {
    it('should create a scene with auto-generated ID', async () => {
      const scene = await sceneRepo.createScene(projectId, 'Test Scene')

      expect(scene.id).toBeDefined()
      expect(scene.id).toHaveLength(36) // UUID format
      expect(scene.name).toBe('Test Scene')
      expect(scene.project_id).toBe(projectId)
    })

    it('should create a scene with description', async () => {
      const scene = await sceneRepo.createScene(
        projectId,
        'Scene With Description',
        'A test scene description'
      )

      expect(scene.description).toBe('A test scene description')
    })
  })

  describe('findById', () => {
    it('should find scene by ID', async () => {
      const created = await sceneRepo.createScene(projectId, 'Findable Scene')

      const found = await sceneRepo.findById(created.id)

      expect(found).toBeDefined()
      expect(found?.id).toBe(created.id)
      expect(found?.name).toBe('Findable Scene')
    })

    it('should return undefined for non-existent scene', async () => {
      const found = await sceneRepo.findById('non-existent-id')
      expect(found).toBeUndefined()
    })
  })

  describe('update', () => {
    it('should update a scene', async () => {
      const scene = await sceneRepo.createScene(projectId, 'Original Name')

      const updated = await sceneRepo.update(scene.id, {
        name: 'Updated Name',
        description: 'New description'
      })

      expect(updated).toBeDefined()
      expect(updated?.name).toBe('Updated Name')
      expect(updated?.description).toBe('New description')
    })
  })

  describe('delete', () => {
    it('should delete a scene', async () => {
      const scene = await sceneRepo.createScene(projectId, 'To Delete')

      const deleted = await sceneRepo.delete(scene.id)
      expect(deleted).toBe(true)

      const found = await sceneRepo.findById(scene.id)
      expect(found).toBeUndefined()
    })

    it('should return false when deleting non-existent scene', async () => {
      const deleted = await sceneRepo.delete('non-existent-id')
      expect(deleted).toBe(false)
    })
  })

  describe('findByProject', () => {
    it('should return all scenes for a project', async () => {
      await sceneRepo.createScene(projectId, 'Scene 1')
      await sceneRepo.createScene(projectId, 'Scene 2')
      await sceneRepo.createScene(projectId, 'Scene 3')

      const scenes = await sceneRepo.findByProject(projectId)

      expect(scenes).toHaveLength(3)
    })

    it('should return empty array for project with no scenes', async () => {
      const scenes = await sceneRepo.findByProject(projectId)
      expect(scenes).toHaveLength(0)
    })

    it('should only return scenes from specified project', async () => {
      await sceneRepo.createScene(projectId, 'Project 1 Scene')

      const otherProject = await createTestProject(db, { id: 'other-project', name: 'Other' })
      await sceneRepo.createScene(otherProject.id, 'Project 2 Scene')

      const scenes = await sceneRepo.findByProject(projectId)

      expect(scenes).toHaveLength(1)
      expect(scenes[0].name).toBe('Project 1 Scene')
    })
  })

  describe('findByProjectFiltered', () => {
    beforeEach(async () => {
      await sceneRepo.createScene(projectId, 'School Courtyard')
      await sceneRepo.createScene(projectId, 'Beach Sunset')
      await sceneRepo.createScene(projectId, 'Forest Clearing')
    })

    it('should filter by search term in name', async () => {
      const result = await sceneRepo.findByProjectFiltered(projectId, { search: 'beach' })

      expect(result.scenes).toHaveLength(1)
      expect(result.scenes[0].name).toBe('Beach Sunset')
    })

    it('should paginate results', async () => {
      const page1 = await sceneRepo.findByProjectFiltered(projectId, {}, 1, 2)

      expect(page1.scenes).toHaveLength(2)
      expect(page1.total).toBe(3)

      const page2 = await sceneRepo.findByProjectFiltered(projectId, {}, 2, 2)

      expect(page2.scenes).toHaveLength(1)
    })

    it('should sort by name ascending', async () => {
      const result = await sceneRepo.findByProjectFiltered(
        projectId,
        { sortBy: 'name', sortOrder: 'asc' }
      )

      expect(result.scenes[0].name).toBe('Beach Sunset')
      expect(result.scenes[1].name).toBe('Forest Clearing')
      expect(result.scenes[2].name).toBe('School Courtyard')
    })

    it('should sort by name descending', async () => {
      const result = await sceneRepo.findByProjectFiltered(
        projectId,
        { sortBy: 'name', sortOrder: 'desc' }
      )

      expect(result.scenes[0].name).toBe('School Courtyard')
      expect(result.scenes[1].name).toBe('Forest Clearing')
      expect(result.scenes[2].name).toBe('Beach Sunset')
    })
  })

  describe('countByProject', () => {
    it('should return correct count', async () => {
      await sceneRepo.createScene(projectId, 'Scene 1')
      await sceneRepo.createScene(projectId, 'Scene 2')

      const count = await sceneRepo.countByProject(projectId)

      expect(count).toBe(2)
    })

    it('should return 0 for empty project', async () => {
      const count = await sceneRepo.countByProject(projectId)
      expect(count).toBe(0)
    })
  })

  describe('getWithDetails', () => {
    it('should return scene with composition count', async () => {
      const scene = await sceneRepo.createScene(projectId, 'Detailed Scene')

      const details = await sceneRepo.getWithDetails(scene.id)

      expect(details).toBeDefined()
      expect(details?.name).toBe('Detailed Scene')
      expect(details?.compositionCount).toBe(0)
    })
  })

  describe('setCurrentVersion', () => {
    it('should update scene current version', async () => {
      const scene = await sceneRepo.createScene(projectId, 'Scene')
      const versionRepo = new SceneVersionRepository(db)
      const promptParams: ScenePromptParams = {
        type: 'scene',
        locationType: 'school',
        timeOfDay: 'day',
        weather: 'clear',
        mood: 'calm'
      }
      const version = await versionRepo.createVersion(scene.id, promptParams)

      const updated = await sceneRepo.setCurrentVersion(scene.id, version.id)

      expect(updated).toBeDefined()
      expect(updated?.current_version_id).toBe(version.id)
    })
  })
})

describe('SceneVersionRepository', () => {
  let db: Kysely<Database>
  let sceneRepo: SceneRepository
  let versionRepo: SceneVersionRepository
  let projectId: string
  let sceneId: string

  const defaultPromptParams: ScenePromptParams = {
    type: 'scene',
    locationType: 'school',
    timeOfDay: 'day',
    weather: 'clear',
    mood: 'calm'
  }

  beforeEach(async () => {
    db = await createTestDatabase()
    sceneRepo = new SceneRepository(db)
    versionRepo = new SceneVersionRepository(db)

    const project = await createTestProject(db)
    projectId = project.id

    const scene = await sceneRepo.createScene(projectId, 'Test Scene')
    sceneId = scene.id
  })

  afterEach(async () => {
    await destroyTestDatabase(db)
  })

  describe('createVersion', () => {
    it('should create a version with auto-generated ID', async () => {
      const version = await versionRepo.createVersion(sceneId, defaultPromptParams)

      expect(version.id).toBeDefined()
      expect(version.id).toHaveLength(36)
      expect(version.scene_id).toBe(sceneId)
      expect(version.version_number).toBe(1)
    })

    it('should auto-increment version numbers', async () => {
      const v1 = await versionRepo.createVersion(sceneId, defaultPromptParams)
      const v2 = await versionRepo.createVersion(sceneId, defaultPromptParams)
      const v3 = await versionRepo.createVersion(sceneId, defaultPromptParams)

      expect(v1.version_number).toBe(1)
      expect(v2.version_number).toBe(2)
      expect(v3.version_number).toBe(3)
    })

    it('should store prompt params as JSON', async () => {
      const params: ScenePromptParams = {
        type: 'scene',
        locationType: 'outdoor',
        timeOfDay: 'sunset',
        weather: 'cloudy',
        mood: 'romantic',
        locationDetails: 'A beach with palm trees'
      }
      const version = await versionRepo.createVersion(sceneId, params)

      expect(version.prompt_params).toBe(JSON.stringify(params))
    })
  })

  describe('findById', () => {
    it('should find version by ID', async () => {
      const created = await versionRepo.createVersion(sceneId, defaultPromptParams)

      const found = await versionRepo.findById(created.id)

      expect(found).toBeDefined()
      expect(found?.id).toBe(created.id)
    })
  })

  describe('delete', () => {
    it('should delete a version', async () => {
      const version = await versionRepo.createVersion(sceneId, defaultPromptParams)

      const deleted = await versionRepo.delete(version.id)
      expect(deleted).toBe(true)

      const found = await versionRepo.findById(version.id)
      expect(found).toBeUndefined()
    })
  })

  describe('findByScene', () => {
    it('should return versions for a scene', async () => {
      await versionRepo.createVersion(sceneId, defaultPromptParams)
      await versionRepo.createVersion(sceneId, { ...defaultPromptParams, timeOfDay: 'night' })

      const versions = await versionRepo.findByScene(sceneId)

      expect(versions).toHaveLength(2)
    })

    it('should return versions sorted by version_number descending', async () => {
      await versionRepo.createVersion(sceneId, defaultPromptParams)
      await versionRepo.createVersion(sceneId, { ...defaultPromptParams, timeOfDay: 'morning' })
      await versionRepo.createVersion(sceneId, { ...defaultPromptParams, timeOfDay: 'night' })

      const versions = await versionRepo.findByScene(sceneId)

      // Sorted by version_number desc
      expect(versions[0].version_number).toBe(3)
      expect(versions[1].version_number).toBe(2)
      expect(versions[2].version_number).toBe(1)
    })
  })

  describe('getLatestVersion', () => {
    it('should return the latest version', async () => {
      await versionRepo.createVersion(sceneId, defaultPromptParams)
      await versionRepo.createVersion(sceneId, { ...defaultPromptParams, timeOfDay: 'morning' })
      const latest = await versionRepo.createVersion(sceneId, { ...defaultPromptParams, timeOfDay: 'night' })

      const found = await versionRepo.getLatestVersion(sceneId)

      expect(found).toBeDefined()
      expect(found?.id).toBe(latest.id)
      expect(found?.version_number).toBe(3)
    })

    it('should return undefined when no versions', async () => {
      const found = await versionRepo.getLatestVersion(sceneId)
      expect(found).toBeUndefined()
    })
  })

  describe('countByScene', () => {
    it('should return correct count', async () => {
      await versionRepo.createVersion(sceneId, defaultPromptParams)
      await versionRepo.createVersion(sceneId, { ...defaultPromptParams, timeOfDay: 'night' })

      const count = await versionRepo.countByScene(sceneId)

      expect(count).toBe(2)
    })

    it('should return 0 when no versions', async () => {
      const count = await versionRepo.countByScene(sceneId)
      expect(count).toBe(0)
    })
  })

  describe('getWithDetails', () => {
    it('should return version with parsed params', async () => {
      const params: ScenePromptParams = {
        type: 'scene',
        locationType: 'outdoor',
        timeOfDay: 'sunset',
        weather: 'clear',
        mood: 'romantic'
      }
      const version = await versionRepo.createVersion(sceneId, params)

      const details = await versionRepo.getWithDetails(version.id)

      expect(details).toBeDefined()
      expect(details?.parsedPromptParams).toEqual(params)
    })
  })

  describe('getVersionsWithDetails', () => {
    it('should return all versions with parsed details', async () => {
      await versionRepo.createVersion(sceneId, defaultPromptParams)
      await versionRepo.createVersion(sceneId, { ...defaultPromptParams, timeOfDay: 'night' })

      const versions = await versionRepo.getVersionsWithDetails(sceneId)

      expect(versions).toHaveLength(2)
      expect(versions[0].parsedPromptParams).toBeDefined()
      expect(versions[1].parsedPromptParams).toBeDefined()
    })
  })
})
