/**
 * Settings Repository
 *
 * Key-value storage for project settings.
 * Implements DatabaseConfigProvider interface for config resolution.
 */

import { Kysely } from 'kysely'
import type { Database, Setting, NewSetting } from '@shared/types/database'
import type { DatabaseConfigProvider } from '../../config'

export class SettingsRepository implements DatabaseConfigProvider {
  constructor(private db: Kysely<Database>) {}

  /**
   * Get a setting value by key
   */
  async get<T = unknown>(key: string): Promise<T | null> {
    const setting = await this.db
      .selectFrom('settings')
      .where('key', '=', key)
      .selectAll()
      .executeTakeFirst()

    if (!setting) return null

    try {
      return JSON.parse(setting.value) as T
    } catch {
      // If not valid JSON, return as string
      return setting.value as T
    }
  }

  /**
   * Set a setting value
   * Uses upsert (insert or update on conflict)
   */
  async set(key: string, value: unknown): Promise<void> {
    const serializedValue = typeof value === 'string' ? value : JSON.stringify(value)
    const now = new Date().toISOString()

    // Try to update first, then insert if not exists
    const updated = await this.db
      .updateTable('settings')
      .set({
        value: serializedValue,
        updated_at: now
      })
      .where('key', '=', key)
      .execute()

    if (Number(updated[0]?.numUpdatedRows ?? 0) === 0) {
      // Key doesn't exist, insert it
      await this.db
        .insertInto('settings')
        .values({
          key,
          value: serializedValue,
          encrypted: 0,
          updated_at: now
        })
        .execute()
    }
  }

  /**
   * Get all settings as a record
   */
  async getAll(): Promise<Record<string, unknown>> {
    const settings = await this.db
      .selectFrom('settings')
      .selectAll()
      .execute()

    const result: Record<string, unknown> = {}

    for (const setting of settings) {
      try {
        result[setting.key] = JSON.parse(setting.value)
      } catch {
        result[setting.key] = setting.value
      }
    }

    return result
  }

  /**
   * Delete a setting by key
   */
  async delete(key: string): Promise<boolean> {
    const result = await this.db
      .deleteFrom('settings')
      .where('key', '=', key)
      .execute()

    return Number(result[0]?.numDeletedRows ?? 0) > 0
  }

  /**
   * Check if a setting exists
   */
  async exists(key: string): Promise<boolean> {
    const result = await this.db
      .selectFrom('settings')
      .where('key', '=', key)
      .select('key')
      .executeTakeFirst()

    return result !== undefined
  }

  /**
   * Get multiple settings by keys
   */
  async getMany(keys: string[]): Promise<Record<string, unknown>> {
    if (keys.length === 0) return {}

    const settings = await this.db
      .selectFrom('settings')
      .where('key', 'in', keys)
      .selectAll()
      .execute()

    const result: Record<string, unknown> = {}

    for (const setting of settings) {
      try {
        result[setting.key] = JSON.parse(setting.value)
      } catch {
        result[setting.key] = setting.value
      }
    }

    return result
  }

  /**
   * Set multiple settings at once
   */
  async setMany(settings: Record<string, unknown>): Promise<void> {
    const now = new Date().toISOString()

    for (const [key, value] of Object.entries(settings)) {
      await this.set(key, value)
    }
  }

  /**
   * Clear all settings
   */
  async clear(): Promise<void> {
    await this.db.deleteFrom('settings').execute()
  }
}
