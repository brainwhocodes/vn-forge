/**
 * Scene Objects Migration
 *
 * Adds scene_objects table for interactive AI-generated objects
 * that can be placed on scene backgrounds.
 */

import { Kysely, sql } from 'kysely'

export async function up(db: Kysely<unknown>): Promise<void> {
  await db.schema
    .createTable('scene_objects')
    .addColumn('id', 'text', (col) => col.primaryKey())
    .addColumn('scene_version_id', 'text', (col) =>
      col.references('scene_versions.id').onDelete('cascade').notNull()
    )
    .addColumn('asset_id', 'text', (col) =>
      col.references('assets.id').onDelete('cascade').notNull()
    )
    .addColumn('name', 'text', (col) => col.notNull())
    .addColumn('description', 'text')
    .addColumn('tags', 'text') // JSON array of string tags
    .addColumn('position_x', 'real', (col) => col.defaultTo(0.5).notNull()) // 0-1 normalized
    .addColumn('position_y', 'real', (col) => col.defaultTo(0.5).notNull())
    .addColumn('scale', 'real', (col) => col.defaultTo(1.0).notNull())
    .addColumn('z_index', 'integer', (col) => col.defaultTo(0).notNull())
    .addColumn('tooltip_text', 'text')
    .addColumn('interaction_data', 'text') // JSON for future VN engine integration
    .addColumn('prompt_params', 'text') // JSON - generation params for reproducibility
    .addColumn('created_at', 'text', (col) =>
      col.defaultTo(sql`CURRENT_TIMESTAMP`).notNull()
    )
    .addColumn('updated_at', 'text', (col) =>
      col.defaultTo(sql`CURRENT_TIMESTAMP`).notNull()
    )
    .execute()

  await db.schema
    .createIndex('idx_scene_objects_scene_version_id')
    .on('scene_objects')
    .column('scene_version_id')
    .execute()
}

export async function down(db: Kysely<unknown>): Promise<void> {
  await db.schema.dropTable('scene_objects').ifExists().execute()
}
