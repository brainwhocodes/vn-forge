/**
 * Narrative Repositories
 *
 * Repository classes for narrative passages and bindings.
 */

import { Kysely } from 'kysely'
import { v4 as uuidv4 } from 'uuid'
import type { Database } from '@shared/types/database'
import type {
  Passage,
  PassageListFilter,
  PassageListResult,
  NarrativeBinding,
  BindingType,
  TriggerPoint
} from '@shared/types/narrative'

// ============================================================================
// Passage Repository
// ============================================================================

export class NarrativePassageRepository {
  constructor(private db: Kysely<Database>) {}

  /**
   * Create a new passage
   */
  async createPassage(
    projectId: string,
    name: string,
    content: string = '',
    tags: string[] = [],
    isStart: boolean = false
  ): Promise<Passage> {
    const id = uuidv4()
    const now = new Date().toISOString()

    await this.db
      .insertInto('narrative_passages')
      .values({
        id,
        project_id: projectId,
        name,
        content,
        tags: JSON.stringify(tags),
        is_start: isStart ? 1 : 0,
        created_at: now,
        updated_at: now
      })
      .execute()

    return this.mapToPassage({
      id,
      project_id: projectId,
      name,
      content,
      tags: JSON.stringify(tags),
      is_start: isStart ? 1 : 0,
      position_x: null,
      position_y: null,
      created_at: now,
      updated_at: now
    })
  }

  /**
   * Find passage by ID
   */
  async findById(id: string): Promise<Passage | undefined> {
    const result = await this.db
      .selectFrom('narrative_passages')
      .selectAll()
      .where('id', '=', id)
      .executeTakeFirst()

    return result ? this.mapToPassage(result) : undefined
  }

  /**
   * Find all passages for a project
   */
  async findByProject(projectId: string): Promise<Passage[]> {
    const results = await this.db
      .selectFrom('narrative_passages')
      .selectAll()
      .where('project_id', '=', projectId)
      .orderBy('name', 'asc')
      .execute()

    return results.map(r => this.mapToPassage(r))
  }

  /**
   * Find passages with filtering and pagination
   */
  async findByProjectFiltered(
    projectId: string,
    filter: PassageListFilter = {},
    page: number = 1,
    pageSize: number = 50
  ): Promise<PassageListResult> {
    let query = this.db
      .selectFrom('narrative_passages')
      .selectAll()
      .where('project_id', '=', projectId)

    // Apply search filter
    if (filter.search) {
      const search = `%${filter.search}%`
      query = query.where(eb =>
        eb.or([
          eb('name', 'like', search),
          eb('content', 'like', search)
        ])
      )
    }

    // Apply tag filter
    if (filter.tags && filter.tags.length > 0) {
      for (const tag of filter.tags) {
        query = query.where('tags', 'like', `%"${tag}"%`)
      }
    }

    // Get total count
    const countResult = await this.db
      .selectFrom('narrative_passages')
      .select(eb => eb.fn.count('id').as('count'))
      .where('project_id', '=', projectId)
      .executeTakeFirst()

    const total = Number(countResult?.count || 0)

    // Apply sorting
    const sortBy = filter.sortBy || 'name'
    const sortOrder = filter.sortOrder || 'asc'
    query = query.orderBy(sortBy, sortOrder)

    // Apply pagination
    const offset = (page - 1) * pageSize
    query = query.limit(pageSize).offset(offset)

    const results = await query.execute()

    return {
      passages: results.map(r => this.mapToPassage(r)),
      total,
      page,
      pageSize,
      hasMore: offset + results.length < total
    }
  }

  /**
   * Update a passage
   */
  async update(
    id: string,
    updates: Partial<Pick<Passage, 'name' | 'content' | 'tags' | 'position' | 'isStart'>>
  ): Promise<Passage | undefined> {
    const updateData: Record<string, unknown> = {
      updated_at: new Date().toISOString()
    }

    if (updates.name !== undefined) updateData.name = updates.name
    if (updates.content !== undefined) updateData.content = updates.content
    if (updates.tags !== undefined) updateData.tags = JSON.stringify(updates.tags)
    if (updates.isStart !== undefined) updateData.is_start = updates.isStart ? 1 : 0
    if (updates.position !== undefined) {
      updateData.position_x = updates.position.x
      updateData.position_y = updates.position.y
    }

    await this.db
      .updateTable('narrative_passages')
      .set(updateData)
      .where('id', '=', id)
      .execute()

    return this.findById(id)
  }

  /**
   * Delete a passage
   */
  async delete(id: string): Promise<boolean> {
    const result = await this.db
      .deleteFrom('narrative_passages')
      .where('id', '=', id)
      .execute()

    return result.length > 0 && Number(result[0].numDeletedRows) > 0
  }

  /**
   * Set the start passage for a project
   */
  async setStartPassage(projectId: string, passageId: string): Promise<void> {
    // Clear existing start flags
    await this.db
      .updateTable('narrative_passages')
      .set({ is_start: 0 })
      .where('project_id', '=', projectId)
      .execute()

    // Set new start
    await this.db
      .updateTable('narrative_passages')
      .set({ is_start: 1 })
      .where('id', '=', passageId)
      .execute()
  }

  /**
   * Get the start passage for a project
   */
  async getStartPassage(projectId: string): Promise<Passage | undefined> {
    const result = await this.db
      .selectFrom('narrative_passages')
      .selectAll()
      .where('project_id', '=', projectId)
      .where('is_start', '=', 1)
      .executeTakeFirst()

    return result ? this.mapToPassage(result) : undefined
  }

  /**
   * Count passages in a project
   */
  async countByProject(projectId: string): Promise<number> {
    const result = await this.db
      .selectFrom('narrative_passages')
      .select(eb => eb.fn.count('id').as('count'))
      .where('project_id', '=', projectId)
      .executeTakeFirst()

    return Number(result?.count || 0)
  }

  /**
   * Get all unique tags used in a project
   */
  async getAllTags(projectId: string): Promise<string[]> {
    const results = await this.db
      .selectFrom('narrative_passages')
      .select('tags')
      .where('project_id', '=', projectId)
      .where('tags', 'is not', null)
      .execute()

    const tagSet = new Set<string>()
    for (const row of results) {
      if (row.tags) {
        try {
          const tags = JSON.parse(row.tags) as string[]
          tags.forEach(t => tagSet.add(t))
        } catch {
          // Ignore parse errors
        }
      }
    }

    return Array.from(tagSet).sort()
  }

  /**
   * Map database row to Passage type
   */
  private mapToPassage(row: {
    id: string
    project_id: string
    name: string
    content: string
    tags: string | null
    position_x: number | null
    position_y: number | null
    is_start: number
    created_at: string
    updated_at: string
  }): Passage {
    let tags: string[] = []
    if (row.tags) {
      try {
        tags = JSON.parse(row.tags)
      } catch {
        tags = []
      }
    }

    return {
      id: row.id,
      projectId: row.project_id,
      name: row.name,
      content: row.content,
      tags,
      position: row.position_x !== null && row.position_y !== null
        ? { x: row.position_x, y: row.position_y }
        : undefined,
      isStart: row.is_start === 1,
      createdAt: row.created_at,
      updatedAt: row.updated_at
    }
  }
}

// ============================================================================
// Binding Repository
// ============================================================================

export class NarrativeBindingRepository {
  constructor(private db: Kysely<Database>) {}

  /**
   * Create a new binding
   */
  async createBinding(
    passageId: string,
    bindingType: BindingType,
    targetId: string,
    triggerPoint: TriggerPoint = 'start',
    customTrigger?: string,
    transitionType?: string
  ): Promise<NarrativeBinding> {
    const id = uuidv4()
    const now = new Date().toISOString()

    await this.db
      .insertInto('narrative_bindings')
      .values({
        id,
        passage_id: passageId,
        binding_type: bindingType,
        target_id: targetId,
        trigger_point: triggerPoint,
        custom_trigger: customTrigger ?? null,
        transition_type: transitionType ?? null,
        created_at: now
      })
      .execute()

    return {
      id,
      passageId,
      bindingType,
      targetId,
      triggerPoint,
      customTrigger,
      transitionType,
      createdAt: now
    }
  }

  /**
   * Find binding by ID
   */
  async findById(id: string): Promise<NarrativeBinding | undefined> {
    const result = await this.db
      .selectFrom('narrative_bindings')
      .selectAll()
      .where('id', '=', id)
      .executeTakeFirst()

    return result ? this.mapToBinding(result) : undefined
  }

  /**
   * Find all bindings for a passage
   */
  async findByPassage(passageId: string): Promise<NarrativeBinding[]> {
    const results = await this.db
      .selectFrom('narrative_bindings')
      .selectAll()
      .where('passage_id', '=', passageId)
      .orderBy('created_at', 'asc')
      .execute()

    return results.map(r => this.mapToBinding(r))
  }

  /**
   * Find all bindings for multiple passages
   */
  async findByPassages(passageIds: string[]): Promise<Map<string, NarrativeBinding[]>> {
    if (passageIds.length === 0) {
      return new Map()
    }

    const results = await this.db
      .selectFrom('narrative_bindings')
      .selectAll()
      .where('passage_id', 'in', passageIds)
      .orderBy('created_at', 'asc')
      .execute()

    const bindingMap = new Map<string, NarrativeBinding[]>()
    for (const row of results) {
      const binding = this.mapToBinding(row)
      const existing = bindingMap.get(row.passage_id) || []
      existing.push(binding)
      bindingMap.set(row.passage_id, existing)
    }

    return bindingMap
  }

  /**
   * Update a binding
   */
  async update(
    id: string,
    updates: Partial<Pick<NarrativeBinding, 'targetId' | 'triggerPoint' | 'customTrigger' | 'transitionType'>>
  ): Promise<NarrativeBinding | undefined> {
    const updateData: Record<string, unknown> = {}

    if (updates.targetId !== undefined) updateData.target_id = updates.targetId
    if (updates.triggerPoint !== undefined) updateData.trigger_point = updates.triggerPoint
    if (updates.customTrigger !== undefined) updateData.custom_trigger = updates.customTrigger
    if (updates.transitionType !== undefined) updateData.transition_type = updates.transitionType

    if (Object.keys(updateData).length === 0) {
      return this.findById(id)
    }

    await this.db
      .updateTable('narrative_bindings')
      .set(updateData)
      .where('id', '=', id)
      .execute()

    return this.findById(id)
  }

  /**
   * Delete a binding
   */
  async delete(id: string): Promise<boolean> {
    const result = await this.db
      .deleteFrom('narrative_bindings')
      .where('id', '=', id)
      .execute()

    return result.length > 0 && Number(result[0].numDeletedRows) > 0
  }

  /**
   * Delete all bindings for a passage
   */
  async deleteByPassage(passageId: string): Promise<number> {
    const result = await this.db
      .deleteFrom('narrative_bindings')
      .where('passage_id', '=', passageId)
      .execute()

    return Number(result[0]?.numDeletedRows || 0)
  }

  /**
   * Map database row to NarrativeBinding type
   */
  private mapToBinding(row: {
    id: string
    passage_id: string
    binding_type: string
    target_id: string
    trigger_point: string
    custom_trigger: string | null
    transition_type: string | null
    created_at: string
  }): NarrativeBinding {
    return {
      id: row.id,
      passageId: row.passage_id,
      bindingType: row.binding_type as BindingType,
      targetId: row.target_id,
      triggerPoint: row.trigger_point as TriggerPoint,
      customTrigger: row.custom_trigger ?? undefined,
      transitionType: row.transition_type ?? undefined,
      createdAt: row.created_at
    }
  }
}
