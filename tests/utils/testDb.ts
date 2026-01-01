/**
 * Test Database Utilities
 *
 * Provides in-memory SQLite database for testing repositories.
 */

import { Kysely, SqliteDialect } from 'kysely'
import Database from 'better-sqlite3'
import type { Database as DatabaseSchema } from '@shared/types/database'
import { runMigrations as dbRunMigrations } from '@main/database/migrations'

export interface TestDb {
  db: Kysely<DatabaseSchema>
  sqliteDb: Database.Database
}

/**
 * Create an in-memory test database (synchronous, no migrations)
 */
export function createTestDb(): TestDb {
  const sqliteDb = new Database(':memory:')

  // Enable foreign keys
  sqliteDb.pragma('foreign_keys = ON')

  const db = new Kysely<DatabaseSchema>({
    dialect: new SqliteDialect({
      database: sqliteDb
    })
  })

  return { db, sqliteDb }
}

/**
 * Run migrations on a test database
 */
export async function runMigrations(db: Kysely<DatabaseSchema>): Promise<void> {
  await dbRunMigrations(db)
}

/**
 * Close and destroy a test database
 */
export async function closeTestDb(testDb: TestDb): Promise<void> {
  await testDb.db.destroy()
}

/**
 * Create an in-memory test database (async, with migrations)
 */
export async function createTestDatabase(): Promise<Kysely<DatabaseSchema>> {
  const sqliteDb = new Database(':memory:')

  // Enable foreign keys
  sqliteDb.pragma('foreign_keys = ON')

  const db = new Kysely<DatabaseSchema>({
    dialect: new SqliteDialect({
      database: sqliteDb
    })
  })

  // Run migrations
  await dbRunMigrations(db)

  return db
}

/**
 * Close and destroy a test database
 */
export async function destroyTestDatabase(db: Kysely<DatabaseSchema> | undefined): Promise<void> {
  if (db) {
    await db.destroy()
  }
}

/**
 * Clear all data from a test database (but keep schema)
 */
export async function clearTestDatabase(db: Kysely<DatabaseSchema>): Promise<void> {
  // Delete in reverse order of foreign key dependencies
  await db.deleteFrom('logs').execute()
  await db.deleteFrom('jobs').execute()
  await db.deleteFrom('settings').execute()
  await db.deleteFrom('narrative_bindings').execute()
  await db.deleteFrom('narrative_passages').execute()
  await db.deleteFrom('composition_layers').execute()
  await db.deleteFrom('compositions').execute()
  await db.deleteFrom('scene_versions').execute()
  await db.deleteFrom('scenes').execute()
  await db.deleteFrom('sprite_variants').execute()
  await db.deleteFrom('character_versions').execute()
  await db.deleteFrom('characters').execute()
  await db.deleteFrom('assets').execute()
  await db.deleteFrom('projects').execute()
}

/**
 * Helper to create a test project
 */
export async function createTestProject(
  db: Kysely<DatabaseSchema>,
  data?: Partial<{ id: string; name: string; description: string }>
): Promise<{ id: string; name: string }> {
  const id = data?.id ?? 'test-project-id'
  const name = data?.name ?? 'Test Project'

  await db
    .insertInto('projects')
    .values({
      id,
      name,
      description: data?.description ?? null,
      metadata: null
    })
    .execute()

  return { id, name }
}
