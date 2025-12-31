/**
 * Base Repository
 *
 * Generic CRUD operations for all database tables.
 * Provides type-safe database access using Kysely.
 */

import { Kysely, Insertable, Updateable, sql } from 'kysely'
import type { Database } from '@shared/types/database'

// Table names that exist in our database
export type TableName = keyof Database

// Helper types for extracting row types from table
export type TableRow<T extends TableName> = Database[T] extends { id: string | number }
  ? Database[T]
  : never

/**
 * Base repository class with common CRUD operations
 */
export abstract class BaseRepository<
  TTable extends TableName,
  TRow extends TableRow<TTable> = TableRow<TTable>
> {
  constructor(
    protected db: Kysely<Database>,
    protected tableName: TTable
  ) {}

  /**
   * Find a record by ID
   */
  async findById(id: string): Promise<TRow | undefined> {
    const result = await this.db
      .selectFrom(this.tableName)
      .where('id' as never, '=', id as never)
      .selectAll()
      .executeTakeFirst()

    return result as TRow | undefined
  }

  /**
   * Find all records
   */
  async findAll(): Promise<TRow[]> {
    const results = await this.db
      .selectFrom(this.tableName)
      .selectAll()
      .execute()

    return results as TRow[]
  }

  /**
   * Find records matching a condition
   */
  async findWhere(
    column: keyof TRow & string,
    value: unknown
  ): Promise<TRow[]> {
    const results = await this.db
      .selectFrom(this.tableName)
      .where(column as never, '=', value as never)
      .selectAll()
      .execute()

    return results as TRow[]
  }

  /**
   * Find a single record matching a condition
   */
  async findOneWhere(
    column: keyof TRow & string,
    value: unknown
  ): Promise<TRow | undefined> {
    const result = await this.db
      .selectFrom(this.tableName)
      .where(column as never, '=', value as never)
      .selectAll()
      .executeTakeFirst()

    return result as TRow | undefined
  }

  /**
   * Create a new record
   */
  async create(data: Insertable<Database[TTable]>): Promise<TRow> {
    const result = await this.db
      .insertInto(this.tableName)
      .values(data as never)
      .returningAll()
      .executeTakeFirstOrThrow()

    return result as TRow
  }

  /**
   * Create multiple records
   */
  async createMany(data: Insertable<Database[TTable]>[]): Promise<TRow[]> {
    if (data.length === 0) return []

    const results = await this.db
      .insertInto(this.tableName)
      .values(data as never[])
      .returningAll()
      .execute()

    return results as TRow[]
  }

  /**
   * Update a record by ID
   */
  async update(
    id: string,
    data: Updateable<Database[TTable]>
  ): Promise<TRow | undefined> {
    // Add updated_at if the table has it
    const updateData = {
      ...data,
      updated_at: new Date().toISOString()
    } as Updateable<Database[TTable]>

    const result = await this.db
      .updateTable(this.tableName)
      .set(updateData as never)
      .where('id' as never, '=', id as never)
      .returningAll()
      .executeTakeFirst()

    return result as TRow | undefined
  }

  /**
   * Update records matching a condition
   */
  async updateWhere(
    column: keyof TRow & string,
    value: unknown,
    data: Updateable<Database[TTable]>
  ): Promise<number> {
    const updateData = {
      ...data,
      updated_at: new Date().toISOString()
    } as Updateable<Database[TTable]>

    const result = await this.db
      .updateTable(this.tableName)
      .set(updateData as never)
      .where(column as never, '=', value as never)
      .execute()

    return Number(result[0]?.numUpdatedRows ?? 0)
  }

  /**
   * Delete a record by ID
   */
  async delete(id: string): Promise<boolean> {
    const result = await this.db
      .deleteFrom(this.tableName)
      .where('id' as never, '=', id as never)
      .execute()

    return Number(result[0]?.numDeletedRows ?? 0) > 0
  }

  /**
   * Delete records matching a condition
   */
  async deleteWhere(
    column: keyof TRow & string,
    value: unknown
  ): Promise<number> {
    const result = await this.db
      .deleteFrom(this.tableName)
      .where(column as never, '=', value as never)
      .execute()

    return Number(result[0]?.numDeletedRows ?? 0)
  }

  /**
   * Count all records
   */
  async count(): Promise<number> {
    const result = await this.db
      .selectFrom(this.tableName)
      .select(sql<number>`count(*)`.as('count'))
      .executeTakeFirst()

    return Number(result?.count ?? 0)
  }

  /**
   * Count records matching a condition
   */
  async countWhere(
    column: keyof TRow & string,
    value: unknown
  ): Promise<number> {
    const result = await this.db
      .selectFrom(this.tableName)
      .where(column as never, '=', value as never)
      .select(sql<number>`count(*)`.as('count'))
      .executeTakeFirst()

    return Number(result?.count ?? 0)
  }

  /**
   * Check if a record exists by ID
   */
  async exists(id: string): Promise<boolean> {
    const result = await this.db
      .selectFrom(this.tableName)
      .where('id' as never, '=', id as never)
      .select(sql<number>`1`.as('exists'))
      .executeTakeFirst()

    return result !== undefined
  }
}
