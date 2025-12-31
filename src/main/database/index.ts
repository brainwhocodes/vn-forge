/**
 * Database Connection Factory
 *
 * Manages SQLite database connections using Kysely.
 * Each VN Forge project has its own SQLite database file.
 */

import { Kysely, SqliteDialect } from 'kysely'
import Database from 'better-sqlite3'
import { join } from 'path'
import { existsSync, mkdirSync } from 'fs'
import type { Database as DatabaseSchema } from '@shared/types/database'
import { runMigrations } from './migrations'

// Database filename used in each project directory
const PROJECT_DB_FILENAME = 'project.db'

// Active database connection (one project at a time)
let activeDb: Kysely<DatabaseSchema> | null = null
let activeProjectPath: string | null = null

/**
 * Create a new database connection for a project
 */
export function createDatabase(dbPath: string): Kysely<DatabaseSchema> {
  const sqliteDb = new Database(dbPath)

  // Enable foreign keys
  sqliteDb.pragma('foreign_keys = ON')

  // Enable WAL mode for better concurrency
  sqliteDb.pragma('journal_mode = WAL')

  return new Kysely<DatabaseSchema>({
    dialect: new SqliteDialect({
      database: sqliteDb
    })
  })
}

/**
 * Initialize a new project database
 * Creates the database file and runs all migrations
 */
export async function initializeProjectDatabase(projectPath: string): Promise<Kysely<DatabaseSchema>> {
  // Ensure project directory exists
  if (!existsSync(projectPath)) {
    mkdirSync(projectPath, { recursive: true })
  }

  const dbPath = join(projectPath, PROJECT_DB_FILENAME)
  const db = createDatabase(dbPath)

  // Run migrations
  await runMigrations(db)

  return db
}

/**
 * Open an existing project database
 * Validates the database exists and runs any pending migrations
 */
export async function openProjectDatabase(projectPath: string): Promise<Kysely<DatabaseSchema>> {
  const dbPath = join(projectPath, PROJECT_DB_FILENAME)

  if (!existsSync(dbPath)) {
    throw new DatabaseError(
      `Project database not found at: ${dbPath}`,
      'DB_NOT_FOUND'
    )
  }

  const db = createDatabase(dbPath)

  // Run any pending migrations
  await runMigrations(db)

  return db
}

/**
 * Get the active database connection
 * Throws if no project is open
 */
export function getActiveDatabase(): Kysely<DatabaseSchema> {
  if (!activeDb) {
    throw new DatabaseError(
      'No project database is open. Open or create a project first.',
      'NO_ACTIVE_DB'
    )
  }
  return activeDb
}

/**
 * Get the active project path
 */
export function getActiveProjectPath(): string | null {
  return activeProjectPath
}

/**
 * Set the active database connection
 * Used when opening or creating a project
 */
export async function setActiveDatabase(
  projectPath: string,
  db: Kysely<DatabaseSchema>
): Promise<void> {
  // Close existing connection if any
  await closeActiveDatabase()

  activeDb = db
  activeProjectPath = projectPath
}

/**
 * Close the active database connection
 */
export async function closeActiveDatabase(): Promise<void> {
  if (activeDb) {
    await activeDb.destroy()
    activeDb = null
    activeProjectPath = null
  }
}

/**
 * Check if a project database exists at the given path
 */
export function projectDatabaseExists(projectPath: string): boolean {
  const dbPath = join(projectPath, PROJECT_DB_FILENAME)
  return existsSync(dbPath)
}

/**
 * Database error with code
 */
export class DatabaseError extends Error {
  constructor(
    message: string,
    public code: string
  ) {
    super(message)
    this.name = 'DatabaseError'
  }
}

// Export types
export type { DatabaseSchema }
