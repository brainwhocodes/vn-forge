/**
 * Application Error Hierarchy
 *
 * Standardized error classes for consistent error handling across the application.
 */

/**
 * Base application error with error code support
 */
export class AppError extends Error {
  constructor(
    public readonly code: string,
    message: string,
    public readonly cause?: unknown
  ) {
    super(message)
    this.name = 'AppError'
  }
}

/**
 * Service layer errors (business logic failures)
 */
export class ServiceError extends AppError {
  constructor(code: string, message: string, cause?: unknown) {
    super(code, message, cause)
    this.name = 'ServiceError'
  }
}

/**
 * Validation errors (invalid input)
 */
export class ValidationError extends AppError {
  constructor(message: string, cause?: unknown) {
    super('VALIDATION_ERROR', message, cause)
    this.name = 'ValidationError'
  }
}

/**
 * Storage/file system errors
 */
export class StorageError extends AppError {
  constructor(message: string, cause?: unknown) {
    super('STORAGE_ERROR', message, cause)
    this.name = 'StorageError'
  }
}

/**
 * Database errors
 */
export class DatabaseError extends AppError {
  constructor(message: string, cause?: unknown) {
    super('DATABASE_ERROR', message, cause)
    this.name = 'DatabaseError'
  }
}

/**
 * Entity not found errors
 */
export class NotFoundError extends AppError {
  constructor(entity: string, id?: string) {
    const message = id ? `${entity} not found: ${id}` : `${entity} not found`
    super('NOT_FOUND', message)
    this.name = 'NotFoundError'
  }
}

/**
 * Extract error code from unknown error
 */
export function getErrorCode(error: unknown, fallback: string): string {
  if (error instanceof AppError) {
    return error.code
  }
  if (error && typeof error === 'object' && 'code' in error) {
    return String((error as { code: unknown }).code)
  }
  return fallback
}

/**
 * Extract error message from unknown error
 */
export function getErrorMessage(error: unknown): string {
  if (error instanceof Error) {
    return error.message
  }
  if (typeof error === 'string') {
    return error
  }
  return 'Unknown error'
}
