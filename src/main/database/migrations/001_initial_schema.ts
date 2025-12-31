/**
 * Initial Schema Migration
 *
 * Creates all tables for VN Forge project database.
 * Note: Use Kysely<any> in migrations - they must be "frozen in time"
 */

import { Kysely, sql } from 'kysely'

export async function up(db: Kysely<unknown>): Promise<void> {
  // ============================================================================
  // Projects Table
  // ============================================================================
  await db.schema
    .createTable('projects')
    .addColumn('id', 'text', (col) => col.primaryKey())
    .addColumn('name', 'text', (col) => col.notNull())
    .addColumn('description', 'text')
    .addColumn('created_at', 'text', (col) =>
      col.defaultTo(sql`CURRENT_TIMESTAMP`).notNull()
    )
    .addColumn('updated_at', 'text', (col) =>
      col.defaultTo(sql`CURRENT_TIMESTAMP`).notNull()
    )
    .addColumn('metadata', 'text') // JSON
    .execute()

  // ============================================================================
  // Assets Table (needed early for foreign keys)
  // ============================================================================
  await db.schema
    .createTable('assets')
    .addColumn('id', 'text', (col) => col.primaryKey())
    .addColumn('project_id', 'text', (col) =>
      col.references('projects.id').onDelete('cascade').notNull()
    )
    .addColumn('filename', 'text', (col) => col.notNull())
    .addColumn('path', 'text', (col) => col.notNull())
    .addColumn('hash', 'text', (col) => col.notNull())
    .addColumn('mime_type', 'text', (col) => col.notNull())
    .addColumn('size_bytes', 'integer', (col) => col.notNull())
    .addColumn('metadata', 'text') // JSON
    .addColumn('created_at', 'text', (col) =>
      col.defaultTo(sql`CURRENT_TIMESTAMP`).notNull()
    )
    .execute()

  await db.schema
    .createIndex('idx_assets_project_id')
    .on('assets')
    .column('project_id')
    .execute()

  await db.schema
    .createIndex('idx_assets_hash')
    .on('assets')
    .column('hash')
    .execute()

  // ============================================================================
  // Characters Table
  // ============================================================================
  await db.schema
    .createTable('characters')
    .addColumn('id', 'text', (col) => col.primaryKey())
    .addColumn('project_id', 'text', (col) =>
      col.references('projects.id').onDelete('cascade').notNull()
    )
    .addColumn('name', 'text', (col) => col.notNull())
    .addColumn('description', 'text')
    .addColumn('reference_sheet_asset_id', 'text', (col) =>
      col.references('assets.id').onDelete('set null')
    )
    .addColumn('current_version_id', 'text') // Set after version created
    .addColumn('created_at', 'text', (col) =>
      col.defaultTo(sql`CURRENT_TIMESTAMP`).notNull()
    )
    .addColumn('updated_at', 'text', (col) =>
      col.defaultTo(sql`CURRENT_TIMESTAMP`).notNull()
    )
    .execute()

  await db.schema
    .createIndex('idx_characters_project_id')
    .on('characters')
    .column('project_id')
    .execute()

  // ============================================================================
  // Character Versions Table
  // ============================================================================
  await db.schema
    .createTable('character_versions')
    .addColumn('id', 'text', (col) => col.primaryKey())
    .addColumn('character_id', 'text', (col) =>
      col.references('characters.id').onDelete('cascade').notNull()
    )
    .addColumn('version_number', 'integer', (col) => col.notNull())
    .addColumn('prompt_params', 'text', (col) => col.notNull()) // JSON
    .addColumn('generation_params', 'text') // JSON
    .addColumn('asset_id', 'text', (col) =>
      col.references('assets.id').onDelete('set null')
    )
    .addColumn('created_at', 'text', (col) =>
      col.defaultTo(sql`CURRENT_TIMESTAMP`).notNull()
    )
    .execute()

  await db.schema
    .createIndex('idx_character_versions_character_id')
    .on('character_versions')
    .column('character_id')
    .execute()

  // ============================================================================
  // Sprite Variants Table
  // ============================================================================
  await db.schema
    .createTable('sprite_variants')
    .addColumn('id', 'text', (col) => col.primaryKey())
    .addColumn('character_version_id', 'text', (col) =>
      col.references('character_versions.id').onDelete('cascade').notNull()
    )
    .addColumn('variant_type', 'text', (col) => col.notNull()) // 'outfit' | 'emotion' | 'action'
    .addColumn('name', 'text', (col) => col.notNull())
    .addColumn('prompt_params', 'text', (col) => col.notNull()) // JSON
    .addColumn('asset_id', 'text', (col) =>
      col.references('assets.id').onDelete('set null')
    )
    .addColumn('created_at', 'text', (col) =>
      col.defaultTo(sql`CURRENT_TIMESTAMP`).notNull()
    )
    .execute()

  await db.schema
    .createIndex('idx_sprite_variants_character_version_id')
    .on('sprite_variants')
    .column('character_version_id')
    .execute()

  // ============================================================================
  // Scenes Table
  // ============================================================================
  await db.schema
    .createTable('scenes')
    .addColumn('id', 'text', (col) => col.primaryKey())
    .addColumn('project_id', 'text', (col) =>
      col.references('projects.id').onDelete('cascade').notNull()
    )
    .addColumn('name', 'text', (col) => col.notNull())
    .addColumn('description', 'text')
    .addColumn('current_version_id', 'text')
    .addColumn('created_at', 'text', (col) =>
      col.defaultTo(sql`CURRENT_TIMESTAMP`).notNull()
    )
    .addColumn('updated_at', 'text', (col) =>
      col.defaultTo(sql`CURRENT_TIMESTAMP`).notNull()
    )
    .execute()

  await db.schema
    .createIndex('idx_scenes_project_id')
    .on('scenes')
    .column('project_id')
    .execute()

  // ============================================================================
  // Scene Versions Table
  // ============================================================================
  await db.schema
    .createTable('scene_versions')
    .addColumn('id', 'text', (col) => col.primaryKey())
    .addColumn('scene_id', 'text', (col) =>
      col.references('scenes.id').onDelete('cascade').notNull()
    )
    .addColumn('version_number', 'integer', (col) => col.notNull())
    .addColumn('prompt_params', 'text', (col) => col.notNull()) // JSON
    .addColumn('generation_params', 'text') // JSON
    .addColumn('asset_id', 'text', (col) =>
      col.references('assets.id').onDelete('set null')
    )
    .addColumn('created_at', 'text', (col) =>
      col.defaultTo(sql`CURRENT_TIMESTAMP`).notNull()
    )
    .execute()

  await db.schema
    .createIndex('idx_scene_versions_scene_id')
    .on('scene_versions')
    .column('scene_id')
    .execute()

  // ============================================================================
  // Compositions Table
  // ============================================================================
  await db.schema
    .createTable('compositions')
    .addColumn('id', 'text', (col) => col.primaryKey())
    .addColumn('project_id', 'text', (col) =>
      col.references('projects.id').onDelete('cascade').notNull()
    )
    .addColumn('name', 'text', (col) => col.notNull())
    .addColumn('description', 'text')
    .addColumn('width', 'integer', (col) => col.defaultTo(1920).notNull())
    .addColumn('height', 'integer', (col) => col.defaultTo(1080).notNull())
    .addColumn('background_color', 'text', (col) => col.defaultTo('#000000').notNull())
    .addColumn('scene_version_id', 'text', (col) =>
      col.references('scene_versions.id').onDelete('set null')
    )
    .addColumn('created_at', 'text', (col) =>
      col.defaultTo(sql`CURRENT_TIMESTAMP`).notNull()
    )
    .addColumn('updated_at', 'text', (col) =>
      col.defaultTo(sql`CURRENT_TIMESTAMP`).notNull()
    )
    .execute()

  await db.schema
    .createIndex('idx_compositions_project_id')
    .on('compositions')
    .column('project_id')
    .execute()

  // ============================================================================
  // Composition Layers Table
  // ============================================================================
  await db.schema
    .createTable('composition_layers')
    .addColumn('id', 'text', (col) => col.primaryKey())
    .addColumn('composition_id', 'text', (col) =>
      col.references('compositions.id').onDelete('cascade').notNull()
    )
    .addColumn('layer_order', 'integer', (col) => col.notNull())
    .addColumn('layer_type', 'text', (col) => col.notNull()) // 'background' | 'character' | 'effect' | 'text'
    .addColumn('name', 'text', (col) => col.notNull())
    .addColumn('visible', 'integer', (col) => col.defaultTo(1).notNull())
    .addColumn('locked', 'integer', (col) => col.defaultTo(0).notNull())
    .addColumn('opacity', 'real', (col) => col.defaultTo(1.0).notNull())
    .addColumn('blend_mode', 'text', (col) => col.defaultTo('normal').notNull())
    // Transform properties
    .addColumn('transform_x', 'real', (col) => col.defaultTo(0).notNull())
    .addColumn('transform_y', 'real', (col) => col.defaultTo(0).notNull())
    .addColumn('transform_scale_x', 'real', (col) => col.defaultTo(1.0).notNull())
    .addColumn('transform_scale_y', 'real', (col) => col.defaultTo(1.0).notNull())
    .addColumn('transform_rotation', 'real', (col) => col.defaultTo(0).notNull())
    .addColumn('transform_anchor_x', 'real', (col) => col.defaultTo(0.5).notNull())
    .addColumn('transform_anchor_y', 'real', (col) => col.defaultTo(0.5).notNull())
    // Source reference
    .addColumn('source_type', 'text', (col) => col.notNull()) // 'asset' | 'character_variant' | 'scene_version'
    .addColumn('source_id', 'text', (col) => col.notNull())
    .addColumn('created_at', 'text', (col) =>
      col.defaultTo(sql`CURRENT_TIMESTAMP`).notNull()
    )
    .addColumn('updated_at', 'text', (col) =>
      col.defaultTo(sql`CURRENT_TIMESTAMP`).notNull()
    )
    .execute()

  await db.schema
    .createIndex('idx_composition_layers_composition_id')
    .on('composition_layers')
    .column('composition_id')
    .execute()

  // ============================================================================
  // Narrative Passages Table
  // ============================================================================
  await db.schema
    .createTable('narrative_passages')
    .addColumn('id', 'text', (col) => col.primaryKey())
    .addColumn('project_id', 'text', (col) =>
      col.references('projects.id').onDelete('cascade').notNull()
    )
    .addColumn('name', 'text', (col) => col.notNull())
    .addColumn('tags', 'text') // JSON array
    .addColumn('content', 'text', (col) => col.defaultTo('').notNull())
    .addColumn('position_x', 'real')
    .addColumn('position_y', 'real')
    .addColumn('is_start', 'integer', (col) => col.defaultTo(0).notNull())
    .addColumn('created_at', 'text', (col) =>
      col.defaultTo(sql`CURRENT_TIMESTAMP`).notNull()
    )
    .addColumn('updated_at', 'text', (col) =>
      col.defaultTo(sql`CURRENT_TIMESTAMP`).notNull()
    )
    .execute()

  await db.schema
    .createIndex('idx_narrative_passages_project_id')
    .on('narrative_passages')
    .column('project_id')
    .execute()

  // ============================================================================
  // Narrative Bindings Table
  // ============================================================================
  await db.schema
    .createTable('narrative_bindings')
    .addColumn('id', 'text', (col) => col.primaryKey())
    .addColumn('passage_id', 'text', (col) =>
      col.references('narrative_passages.id').onDelete('cascade').notNull()
    )
    .addColumn('binding_type', 'text', (col) => col.notNull()) // 'scene' | 'composition' | 'character_entrance' | 'audio'
    .addColumn('target_id', 'text', (col) => col.notNull())
    .addColumn('trigger_point', 'text', (col) => col.defaultTo('start').notNull()) // 'start' | 'end' | 'custom'
    .addColumn('custom_trigger', 'text')
    .addColumn('transition_type', 'text')
    .addColumn('created_at', 'text', (col) =>
      col.defaultTo(sql`CURRENT_TIMESTAMP`).notNull()
    )
    .execute()

  await db.schema
    .createIndex('idx_narrative_bindings_passage_id')
    .on('narrative_bindings')
    .column('passage_id')
    .execute()

  // ============================================================================
  // Settings Table
  // ============================================================================
  await db.schema
    .createTable('settings')
    .addColumn('key', 'text', (col) => col.primaryKey())
    .addColumn('value', 'text', (col) => col.notNull()) // JSON-serialized
    .addColumn('encrypted', 'integer', (col) => col.defaultTo(0).notNull())
    .addColumn('updated_at', 'text', (col) =>
      col.defaultTo(sql`CURRENT_TIMESTAMP`).notNull()
    )
    .execute()

  // ============================================================================
  // Jobs Table
  // ============================================================================
  await db.schema
    .createTable('jobs')
    .addColumn('id', 'text', (col) => col.primaryKey())
    .addColumn('project_id', 'text', (col) =>
      col.references('projects.id').onDelete('cascade').notNull()
    )
    .addColumn('type', 'text', (col) => col.notNull())
    .addColumn('status', 'text', (col) => col.defaultTo('pending').notNull())
    .addColumn('progress', 'integer', (col) => col.defaultTo(0).notNull())
    .addColumn('input_params', 'text', (col) => col.notNull()) // JSON
    .addColumn('output_data', 'text') // JSON
    .addColumn('error_message', 'text')
    .addColumn('created_at', 'text', (col) =>
      col.defaultTo(sql`CURRENT_TIMESTAMP`).notNull()
    )
    .addColumn('started_at', 'text')
    .addColumn('completed_at', 'text')
    .execute()

  await db.schema
    .createIndex('idx_jobs_project_id')
    .on('jobs')
    .column('project_id')
    .execute()

  await db.schema
    .createIndex('idx_jobs_status')
    .on('jobs')
    .column('status')
    .execute()

  // ============================================================================
  // Logs Table
  // ============================================================================
  await db.schema
    .createTable('logs')
    .addColumn('id', 'integer', (col) => col.primaryKey().autoIncrement())
    .addColumn('project_id', 'text', (col) =>
      col.references('projects.id').onDelete('cascade')
    )
    .addColumn('level', 'text', (col) => col.defaultTo('info').notNull())
    .addColumn('message', 'text', (col) => col.notNull())
    .addColumn('context', 'text') // JSON
    .addColumn('created_at', 'text', (col) =>
      col.defaultTo(sql`CURRENT_TIMESTAMP`).notNull()
    )
    .execute()

  await db.schema
    .createIndex('idx_logs_project_id')
    .on('logs')
    .column('project_id')
    .execute()

  await db.schema
    .createIndex('idx_logs_level')
    .on('logs')
    .column('level')
    .execute()
}

export async function down(db: Kysely<unknown>): Promise<void> {
  // Drop tables in reverse order of creation (respecting foreign keys)
  await db.schema.dropTable('logs').ifExists().execute()
  await db.schema.dropTable('jobs').ifExists().execute()
  await db.schema.dropTable('settings').ifExists().execute()
  await db.schema.dropTable('narrative_bindings').ifExists().execute()
  await db.schema.dropTable('narrative_passages').ifExists().execute()
  await db.schema.dropTable('composition_layers').ifExists().execute()
  await db.schema.dropTable('compositions').ifExists().execute()
  await db.schema.dropTable('scene_versions').ifExists().execute()
  await db.schema.dropTable('scenes').ifExists().execute()
  await db.schema.dropTable('sprite_variants').ifExists().execute()
  await db.schema.dropTable('character_versions').ifExists().execute()
  await db.schema.dropTable('characters').ifExists().execute()
  await db.schema.dropTable('assets').ifExists().execute()
  await db.schema.dropTable('projects').ifExists().execute()
}
