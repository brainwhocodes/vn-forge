/**
 * Migration Runner
 *
 * Handles database migrations using Kysely's built-in migration system.
 * Migrations are defined as objects with up/down methods.
 */

import { Kysely, Migrator, FileMigrationProvider } from 'kysely'
import { promises as fs } from 'fs'
import { join, dirname } from 'path'
import { fileURLToPath } from 'url'

// Import migrations directly for bundled app
import * as migration001 from './001_initial_schema'
import * as migration002 from './002_add_scene_objects'

// Get current directory for file-based migration loading
const __filename = fileURLToPath(import.meta.url)
const __dirname = dirname(__filename)

/**
 * Migration provider that uses bundled migrations
 * This works better with electron-vite bundling
 */
class BundledMigrationProvider {
  private migrations: Record<string, { up: (db: Kysely<unknown>) => Promise<void>; down: (db: Kysely<unknown>) => Promise<void> }>

  constructor() {
    // Register all migrations here
    this.migrations = {
      '001_initial_schema': migration001,
      '002_add_scene_objects': migration002
    }
  }

  async getMigrations(): Promise<Record<string, { up: (db: Kysely<unknown>) => Promise<void>; down: (db: Kysely<unknown>) => Promise<void> }>> {
    return this.migrations
  }
}

/**
 * Run all pending migrations
 */
export async function runMigrations(db: Kysely<unknown>): Promise<void> {
  const migrator = new Migrator({
    db,
    provider: new BundledMigrationProvider()
  })

  const { error, results } = await migrator.migrateToLatest()

  if (results) {
    for (const result of results) {
      if (result.status === 'Success') {
        console.log(`Migration "${result.migrationName}" executed successfully`)
      } else if (result.status === 'Error') {
        console.error(`Migration "${result.migrationName}" failed`)
      }
    }
  }

  if (error) {
    console.error('Migration failed:', error)
    throw error
  }
}

/**
 * Rollback the last migration
 */
export async function rollbackMigration(db: Kysely<unknown>): Promise<void> {
  const migrator = new Migrator({
    db,
    provider: new BundledMigrationProvider()
  })

  const { error, results } = await migrator.migrateDown()

  if (results) {
    for (const result of results) {
      if (result.status === 'Success') {
        console.log(`Migration "${result.migrationName}" rolled back successfully`)
      } else if (result.status === 'Error') {
        console.error(`Rollback of "${result.migrationName}" failed`)
      }
    }
  }

  if (error) {
    console.error('Rollback failed:', error)
    throw error
  }
}

/**
 * Get migration status
 */
export async function getMigrationStatus(db: Kysely<unknown>): Promise<{
  executed: string[]
  pending: string[]
}> {
  const migrator = new Migrator({
    db,
    provider: new BundledMigrationProvider()
  })

  const migrations = await migrator.getMigrations()

  const executed: string[] = []
  const pending: string[] = []

  for (const migration of migrations) {
    if (migration.executedAt) {
      executed.push(migration.name)
    } else {
      pending.push(migration.name)
    }
  }

  return { executed, pending }
}
