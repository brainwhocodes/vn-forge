import { config as loadDotenv } from 'dotenv'
import { app } from 'electron'
import { join } from 'path'
import { existsSync } from 'fs'

/**
 * Configuration Resolution System
 *
 * Resolution order (from PRD):
 * 1. .env file (local dev & testing only)
 * 2. SQLite settings table (not implemented until Phase 2)
 * 3. Hard failure with descriptive error
 *
 * Rules:
 * - .env is optional
 * - CI & tests must never require real API keys
 */

// Config keys that are required for certain operations
const REQUIRED_FOR_AI = ['GEMINI_API_KEY'] as const

// Default values for optional config
const DEFAULTS: Record<string, unknown> = {
  LOG_LEVEL: 'info',
  NODE_ENV: 'production'
}

// In-memory cache of loaded configuration
let envConfig: Record<string, string> = {}
let isInitialized = false

// Database config provider (will be set in Phase 2)
let dbConfigProvider: DatabaseConfigProvider | null = null

export interface DatabaseConfigProvider {
  get(key: string): Promise<unknown | null>
  set(key: string, value: unknown): Promise<void>
  getAll(): Promise<Record<string, unknown>>
}

/**
 * Initialize the configuration system
 * Must be called before any config access
 */
export async function initializeConfig(): Promise<void> {
  if (isInitialized) return

  // Load .env file if it exists
  // Check multiple paths for different runtime contexts
  const appPath = app.getAppPath()
  const envPaths = [
    join(process.cwd(), '.env'),
    join(appPath, '.env'),
    // When running from out/main/index.js, project root is ../../
    join(appPath, '..', '..', '.env'),
    // When packaged, check resources
    join(appPath, '..', '.env')
  ]

  let envLoaded = false
  for (const envPath of envPaths) {
    if (existsSync(envPath)) {
      const result = loadDotenv({ path: envPath })
      if (result.parsed) {
        envConfig = { ...envConfig, ...result.parsed }
        envLoaded = true
        console.log(`[Config] Loaded .env from: ${envPath}`)
      }
      break
    }
  }

  if (!envLoaded) {
    console.log(`[Config] No .env file found. Checked: ${envPaths.join(', ')}`)
  }

  // Also include process.env (for CI/testing)
  for (const [key, value] of Object.entries(process.env)) {
    if (value !== undefined && !key.startsWith('npm_')) {
      envConfig[key] = value
    }
  }

  isInitialized = true
}

/**
 * Set the database config provider
 * Called when a project database is opened
 */
export function setDatabaseConfigProvider(provider: DatabaseConfigProvider | null): void {
  dbConfigProvider = provider
}

/**
 * Configuration resolver with hierarchical lookup
 */
export const configResolver = {
  /**
   * Get a configuration value
   * Resolution: env -> database -> default -> null
   */
  async get<T = unknown>(key: string): Promise<T | null> {
    if (!isInitialized) {
      await initializeConfig()
    }

    // 1. Check environment config
    if (key in envConfig) {
      return parseValue(envConfig[key]) as T
    }

    // 2. Check database settings (if provider available)
    if (dbConfigProvider) {
      const dbValue = await dbConfigProvider.get(key)
      if (dbValue !== null) {
        return dbValue as T
      }
    }

    // 3. Check defaults
    if (key in DEFAULTS) {
      return DEFAULTS[key] as T
    }

    // 4. Return null (not found)
    return null
  },

  /**
   * Get a required configuration value
   * Throws if not found
   */
  async getRequired<T = unknown>(key: string): Promise<T> {
    const value = await this.get<T>(key)
    if (value === null) {
      throw new ConfigurationError(
        `Required configuration key "${key}" not found. ` +
          `Set it in .env file or app settings.`,
        'CONFIG_REQUIRED_MISSING'
      )
    }
    return value
  },

  /**
   * Set a configuration value in the database
   * Note: Cannot set env values, only database
   */
  async set(key: string, value: unknown): Promise<void> {
    if (!dbConfigProvider) {
      throw new ConfigurationError(
        'Cannot set configuration: no project is open.',
        'CONFIG_NO_PROJECT'
      )
    }
    await dbConfigProvider.set(key, value)
  },

  /**
   * Get all configuration values
   */
  async getAll(): Promise<Record<string, unknown>> {
    if (!isInitialized) {
      await initializeConfig()
    }

    const result: Record<string, unknown> = { ...DEFAULTS }

    // Add database values
    if (dbConfigProvider) {
      const dbValues = await dbConfigProvider.getAll()
      Object.assign(result, dbValues)
    }

    // Add env values (highest priority)
    for (const [key, value] of Object.entries(envConfig)) {
      result[key] = parseValue(value)
    }

    return result
  },

  /**
   * Check if a required config for a feature is available
   */
  async checkFeatureAvailable(feature: 'ai'): Promise<{ available: boolean; missing: string[] }> {
    const requiredKeys = feature === 'ai' ? REQUIRED_FOR_AI : []
    const missing: string[] = []

    for (const key of requiredKeys) {
      const value = await this.get(key)
      if (value === null || value === '') {
        missing.push(key)
      }
    }

    return {
      available: missing.length === 0,
      missing
    }
  },

  /**
   * Check if running in development mode
   */
  async isDevelopment(): Promise<boolean> {
    const env = await this.get<string>('NODE_ENV')
    return env === 'development'
  }
}

/**
 * Parse a string value to its appropriate type
 */
function parseValue(value: string): unknown {
  // Boolean
  if (value === 'true') return true
  if (value === 'false') return false

  // Number
  if (/^-?\d+$/.test(value)) return parseInt(value, 10)
  if (/^-?\d+\.\d+$/.test(value)) return parseFloat(value)

  // String
  return value
}

/**
 * Configuration error with code
 */
export class ConfigurationError extends Error {
  constructor(
    message: string,
    public code: string
  ) {
    super(message)
    this.name = 'ConfigurationError'
  }
}
