import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import type { Kysely } from 'kysely'
import type { Database } from '@shared/types/database'
import { SettingsRepository } from '@main/database/repositories/SettingsRepository'
import { createTestDatabase, destroyTestDatabase } from '../../../../utils/testDb'

describe('SettingsRepository', () => {
  let db: Kysely<Database>
  let repo: SettingsRepository

  beforeEach(async () => {
    db = await createTestDatabase()
    repo = new SettingsRepository(db)
  })

  afterEach(async () => {
    await destroyTestDatabase(db)
  })

  describe('set and get', () => {
    it('should store and retrieve a string value', async () => {
      await repo.set('api_key', 'my-secret-key')
      const value = await repo.get<string>('api_key')

      expect(value).toBe('my-secret-key')
    })

    it('should store and retrieve a number value', async () => {
      await repo.set('max_retries', 5)
      const value = await repo.get<number>('max_retries')

      expect(value).toBe(5)
    })

    it('should store and retrieve a boolean value', async () => {
      await repo.set('enabled', true)
      const value = await repo.get<boolean>('enabled')

      expect(value).toBe(true)
    })

    it('should store and retrieve an object value', async () => {
      const config = { theme: 'dark', fontSize: 14, autoSave: true }
      await repo.set('ui_config', config)
      const value = await repo.get<typeof config>('ui_config')

      expect(value).toEqual(config)
    })

    it('should store and retrieve an array value', async () => {
      const tags = ['fantasy', 'romance', 'adventure']
      await repo.set('tags', tags)
      const value = await repo.get<string[]>('tags')

      expect(value).toEqual(tags)
    })

    it('should return null for non-existent key', async () => {
      const value = await repo.get('non_existent')
      expect(value).toBeNull()
    })

    it('should update existing value', async () => {
      await repo.set('counter', 1)
      await repo.set('counter', 2)

      const value = await repo.get<number>('counter')
      expect(value).toBe(2)
    })
  })

  describe('getAll', () => {
    it('should return all settings', async () => {
      await repo.set('key1', 'value1')
      await repo.set('key2', 42)
      await repo.set('key3', { nested: true })

      const all = await repo.getAll()

      expect(all).toEqual({
        key1: 'value1',
        key2: 42,
        key3: { nested: true }
      })
    })

    it('should return empty object when no settings', async () => {
      const all = await repo.getAll()
      expect(all).toEqual({})
    })
  })

  describe('delete', () => {
    it('should delete an existing setting', async () => {
      await repo.set('to_delete', 'value')
      const deleted = await repo.delete('to_delete')

      expect(deleted).toBe(true)

      const value = await repo.get('to_delete')
      expect(value).toBeNull()
    })

    it('should return false for non-existent key', async () => {
      const deleted = await repo.delete('non_existent')
      expect(deleted).toBe(false)
    })
  })

  describe('exists', () => {
    it('should return true for existing key', async () => {
      await repo.set('existing', 'value')
      expect(await repo.exists('existing')).toBe(true)
    })

    it('should return false for non-existent key', async () => {
      expect(await repo.exists('non_existent')).toBe(false)
    })
  })

  describe('getMany', () => {
    it('should return multiple settings at once', async () => {
      await repo.set('key1', 'value1')
      await repo.set('key2', 'value2')
      await repo.set('key3', 'value3')

      const values = await repo.getMany(['key1', 'key3'])

      expect(values).toEqual({
        key1: 'value1',
        key3: 'value3'
      })
    })

    it('should only return existing keys', async () => {
      await repo.set('existing', 'value')

      const values = await repo.getMany(['existing', 'non_existent'])

      expect(values).toEqual({
        existing: 'value'
      })
    })

    it('should return empty object for empty keys array', async () => {
      const values = await repo.getMany([])
      expect(values).toEqual({})
    })
  })

  describe('setMany', () => {
    it('should set multiple settings at once', async () => {
      await repo.setMany({
        setting1: 'value1',
        setting2: 42,
        setting3: true
      })

      expect(await repo.get('setting1')).toBe('value1')
      expect(await repo.get('setting2')).toBe(42)
      expect(await repo.get('setting3')).toBe(true)
    })
  })

  describe('clear', () => {
    it('should remove all settings', async () => {
      await repo.set('key1', 'value1')
      await repo.set('key2', 'value2')

      await repo.clear()

      const all = await repo.getAll()
      expect(all).toEqual({})
    })
  })

  describe('DatabaseConfigProvider interface', () => {
    it('should work as a config provider', async () => {
      // This tests that SettingsRepository implements DatabaseConfigProvider
      await repo.set('GEMINI_API_KEY', 'test-key')

      const key = await repo.get('GEMINI_API_KEY')
      expect(key).toBe('test-key')
    })
  })
})
