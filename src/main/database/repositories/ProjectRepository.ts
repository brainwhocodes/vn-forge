/**
 * Project Repository
 *
 * Database operations for the projects table.
 */

import { Kysely } from 'kysely'
import { v4 as uuidv4 } from 'uuid'
import type { Database, Project, NewProject, ProjectUpdate } from '@shared/types/database'
import { BaseRepository } from './BaseRepository'

export class ProjectRepository extends BaseRepository<'projects', Project> {
  constructor(db: Kysely<Database>) {
    super(db, 'projects')
  }

  /**
   * Create a new project with auto-generated ID
   */
  async createProject(
    name: string,
    description?: string,
    metadata?: Record<string, unknown>
  ): Promise<Project> {
    const newProject: NewProject = {
      id: uuidv4(),
      name,
      description: description ?? null,
      metadata: metadata ? JSON.stringify(metadata) : null
    }

    return this.create(newProject)
  }

  /**
   * Get project with parsed metadata
   */
  async getProjectWithMetadata(id: string): Promise<(Project & { parsedMetadata: Record<string, unknown> | null }) | undefined> {
    const project = await this.findById(id)
    if (!project) return undefined

    return {
      ...project,
      parsedMetadata: project.metadata ? JSON.parse(project.metadata) : null
    }
  }

  /**
   * Update project metadata
   */
  async updateMetadata(
    id: string,
    metadata: Record<string, unknown>
  ): Promise<Project | undefined> {
    return this.update(id, {
      metadata: JSON.stringify(metadata)
    })
  }

  /**
   * Get project statistics (character count, scene count, etc.)
   */
  async getProjectStats(projectId: string): Promise<{
    characterCount: number
    sceneCount: number
    compositionCount: number
    passageCount: number
    assetCount: number
  }> {
    const [characters, scenes, compositions, passages, assets] = await Promise.all([
      this.db
        .selectFrom('characters')
        .where('project_id', '=', projectId)
        .select(this.db.fn.countAll<number>().as('count'))
        .executeTakeFirst(),
      this.db
        .selectFrom('scenes')
        .where('project_id', '=', projectId)
        .select(this.db.fn.countAll<number>().as('count'))
        .executeTakeFirst(),
      this.db
        .selectFrom('compositions')
        .where('project_id', '=', projectId)
        .select(this.db.fn.countAll<number>().as('count'))
        .executeTakeFirst(),
      this.db
        .selectFrom('narrative_passages')
        .where('project_id', '=', projectId)
        .select(this.db.fn.countAll<number>().as('count'))
        .executeTakeFirst(),
      this.db
        .selectFrom('assets')
        .where('project_id', '=', projectId)
        .select(this.db.fn.countAll<number>().as('count'))
        .executeTakeFirst()
    ])

    return {
      characterCount: Number(characters?.count ?? 0),
      sceneCount: Number(scenes?.count ?? 0),
      compositionCount: Number(compositions?.count ?? 0),
      passageCount: Number(passages?.count ?? 0),
      assetCount: Number(assets?.count ?? 0)
    }
  }
}
