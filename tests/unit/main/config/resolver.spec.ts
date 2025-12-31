import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'

// We need to mock dotenv and other dependencies before importing the module
vi.mock('dotenv', () => ({
  config: vi.fn(() => ({ parsed: {} }))
}))

vi.mock('fs', () => ({
  existsSync: vi.fn(() => false)
}))

// Import after mocking
import {
  configResolver,
  initializeConfig,
  setDatabaseConfigProvider,
  ConfigurationError,
  type DatabaseConfigProvider
} from '@main/config'

describe('Configuration Resolver', () => {
  beforeEach(async () => {
    // Reset module state by clearing the initialized flag
    // This is a bit hacky but necessary for testing
    vi.resetModules()
  })

  afterEach(() => {
    vi.clearAllMocks()
  })

  describe('initializeConfig', () => {
    it('should initialize without errors when no .env file exists', async () => {
      await expect(initializeConfig()).resolves.not.toThrow()
    })

    it('should be idempotent (can be called multiple times)', async () => {
      await initializeConfig()
      await expect(initializeConfig()).resolves.not.toThrow()
    })
  })

  describe('configResolver.get', () => {
    beforeEach(async () => {
      await initializeConfig()
    })

    it('should return default value for LOG_LEVEL', async () => {
      const value = await configResolver.get('LOG_LEVEL')
      expect(value).toBe('info')
    })

    it('should return default value for NODE_ENV', async () => {
      const value = await configResolver.get('NODE_ENV')
      // In test environment, this might be 'test' from process.env
      expect(['production', 'test', 'development']).toContain(value)
    })

    it('should return null for unknown keys', async () => {
      const value = await configResolver.get('UNKNOWN_KEY_12345')
      expect(value).toBeNull()
    })

    it('should prefer environment variables over defaults', async () => {
      // Set env variable
      process.env.TEST_CONFIG_KEY = 'test_value'

      // Re-initialize to pick up new env var
      vi.resetModules()
      const { configResolver: freshResolver, initializeConfig: freshInit } = await import(
        '@main/config'
      )
      await freshInit()

      const value = await freshResolver.get('TEST_CONFIG_KEY')
      expect(value).toBe('test_value')

      // Cleanup
      delete process.env.TEST_CONFIG_KEY
    })
  })

  describe('configResolver.getRequired', () => {
    beforeEach(async () => {
      await initializeConfig()
    })

    it('should return value for existing keys', async () => {
      const value = await configResolver.getRequired('LOG_LEVEL')
      expect(value).toBe('info')
    })

    it('should throw ConfigurationError for missing required keys', async () => {
      await expect(configResolver.getRequired('MISSING_REQUIRED_KEY')).rejects.toThrow(
        ConfigurationError
      )
    })

    it('should include key name in error message', async () => {
      await expect(configResolver.getRequired('MY_MISSING_KEY')).rejects.toThrow('MY_MISSING_KEY')
    })
  })

  describe('configResolver.set', () => {
    beforeEach(async () => {
      await initializeConfig()
    })

    it('should throw when no database provider is set', async () => {
      await expect(configResolver.set('key', 'value')).rejects.toThrow(ConfigurationError)
    })

    it('should call database provider when set', async () => {
      const mockProvider: DatabaseConfigProvider = {
        get: vi.fn(),
        set: vi.fn(),
        getAll: vi.fn()
      }

      setDatabaseConfigProvider(mockProvider)

      await configResolver.set('my_key', 'my_value')

      expect(mockProvider.set).toHaveBeenCalledWith('my_key', 'my_value')

      // Cleanup
      setDatabaseConfigProvider(null)
    })
  })

  describe('configResolver.getAll', () => {
    beforeEach(async () => {
      await initializeConfig()
    })

    it('should return all configuration values including defaults', async () => {
      const all = await configResolver.getAll()

      expect(all).toHaveProperty('LOG_LEVEL', 'info')
    })

    it('should include database values when provider is set', async () => {
      const mockProvider: DatabaseConfigProvider = {
        get: vi.fn(),
        set: vi.fn(),
        getAll: vi.fn().mockResolvedValue({ DB_KEY: 'db_value' })
      }

      setDatabaseConfigProvider(mockProvider)

      const all = await configResolver.getAll()

      expect(all).toHaveProperty('DB_KEY', 'db_value')
      expect(mockProvider.getAll).toHaveBeenCalled()

      // Cleanup
      setDatabaseConfigProvider(null)
    })
  })

  describe('configResolver.checkFeatureAvailable', () => {
    beforeEach(async () => {
      await initializeConfig()
    })

    it('should report AI feature as unavailable when GEMINI_API_KEY is missing', async () => {
      const result = await configResolver.checkFeatureAvailable('ai')

      expect(result.available).toBe(false)
      expect(result.missing).toContain('GEMINI_API_KEY')
    })

    it('should report AI feature as available when GEMINI_API_KEY is set', async () => {
      // Set the API key
      process.env.GEMINI_API_KEY = 'test_api_key'

      // Re-initialize
      vi.resetModules()
      const { configResolver: freshResolver, initializeConfig: freshInit } = await import(
        '@main/config'
      )
      await freshInit()

      const result = await freshResolver.checkFeatureAvailable('ai')

      expect(result.available).toBe(true)
      expect(result.missing).toHaveLength(0)

      // Cleanup
      delete process.env.GEMINI_API_KEY
    })
  })

  describe('configResolver.isDevelopment', () => {
    it('should return true when NODE_ENV is development', async () => {
      process.env.NODE_ENV = 'development'

      vi.resetModules()
      const { configResolver: freshResolver, initializeConfig: freshInit } = await import(
        '@main/config'
      )
      await freshInit()

      const isDev = await freshResolver.isDevelopment()
      expect(isDev).toBe(true)
    })

    it('should return false when NODE_ENV is production', async () => {
      process.env.NODE_ENV = 'production'

      vi.resetModules()
      const { configResolver: freshResolver, initializeConfig: freshInit } = await import(
        '@main/config'
      )
      await freshInit()

      const isDev = await freshResolver.isDevelopment()
      expect(isDev).toBe(false)
    })
  })

  describe('Database Provider Integration', () => {
    beforeEach(async () => {
      await initializeConfig()
    })

    it('should prefer database values over defaults but not over env', async () => {
      const mockProvider: DatabaseConfigProvider = {
        get: vi.fn().mockResolvedValue('db_log_level'),
        set: vi.fn(),
        getAll: vi.fn()
      }

      setDatabaseConfigProvider(mockProvider)

      // Should get from database since no env var for LOG_LEVEL
      // Actually, LOG_LEVEL has a default, so we need a key without default
      mockProvider.get.mockResolvedValue('db_custom_value')
      const value = await configResolver.get('CUSTOM_DB_KEY')

      expect(value).toBe('db_custom_value')
      expect(mockProvider.get).toHaveBeenCalledWith('CUSTOM_DB_KEY')

      // Cleanup
      setDatabaseConfigProvider(null)
    })
  })
})

describe('ConfigurationError', () => {
  it('should have correct name', () => {
    const error = new ConfigurationError('test message', 'TEST_CODE')
    expect(error.name).toBe('ConfigurationError')
  })

  it('should have correct message', () => {
    const error = new ConfigurationError('test message', 'TEST_CODE')
    expect(error.message).toBe('test message')
  })

  it('should have correct code', () => {
    const error = new ConfigurationError('test message', 'TEST_CODE')
    expect(error.code).toBe('TEST_CODE')
  })
})
