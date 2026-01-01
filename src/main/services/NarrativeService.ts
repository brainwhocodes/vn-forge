/**
 * Narrative Service
 *
 * Business logic for narrative passages, Twee import/export, and bindings.
 */

import type { Kysely } from 'kysely'
import type { Database } from '@shared/types/database'
import type {
  Passage,
  PassageWithDetails,
  PassageListFilter,
  PassageListResult,
  NarrativeBinding,
  BindingType,
  TriggerPoint,
  TweeParseResult,
  TweeExportOptions,
  TweeExportResult,
  StoryData,
  StoryGraph,
  StoryGraphNode,
  StoryGraphEdge
} from '@shared/types/narrative'
import {
  NarrativePassageRepository,
  NarrativeBindingRepository
} from '@main/database/repositories/NarrativeRepository'
import { ChapbookParser, chapbookParser } from '@main/narrative/ChapbookParser'
import { TweeExporter, tweeExporter } from '@main/narrative/TweeExporter'

export class NarrativeService {
  private passageRepo: NarrativePassageRepository
  private bindingRepo: NarrativeBindingRepository

  constructor(db: Kysely<Database>) {
    this.passageRepo = new NarrativePassageRepository(db)
    this.bindingRepo = new NarrativeBindingRepository(db)
  }

  // ==========================================================================
  // Passage Operations
  // ==========================================================================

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
    return this.passageRepo.createPassage(projectId, name, content, tags, isStart)
  }

  /**
   * Get passage by ID
   */
  async getPassage(id: string): Promise<Passage | undefined> {
    return this.passageRepo.findById(id)
  }

  /**
   * Get passage with full details (links, modifiers, inserts, bindings)
   */
  async getPassageWithDetails(id: string): Promise<PassageWithDetails | undefined> {
    const passage = await this.passageRepo.findById(id)
    if (!passage) return undefined

    const bindings = await this.bindingRepo.findByPassage(id)

    return {
      ...passage,
      links: ChapbookParser.extractLinks(passage.content),
      modifiers: ChapbookParser.extractModifiers(passage.content),
      inserts: ChapbookParser.extractInserts(passage.content),
      bindings
    }
  }

  /**
   * List passages for a project
   */
  async listPassages(
    projectId: string,
    filter: PassageListFilter = {},
    page: number = 1,
    pageSize: number = 50
  ): Promise<PassageListResult> {
    return this.passageRepo.findByProjectFiltered(projectId, filter, page, pageSize)
  }

  /**
   * Get all passages for a project
   */
  async getAllPassages(projectId: string): Promise<Passage[]> {
    return this.passageRepo.findByProject(projectId)
  }

  /**
   * Update a passage
   */
  async updatePassage(
    id: string,
    updates: Partial<Pick<Passage, 'name' | 'content' | 'tags' | 'position' | 'isStart'>>
  ): Promise<Passage | undefined> {
    return this.passageRepo.update(id, updates)
  }

  /**
   * Delete a passage
   */
  async deletePassage(id: string): Promise<boolean> {
    // Bindings are deleted via CASCADE
    return this.passageRepo.delete(id)
  }

  /**
   * Set the start passage
   */
  async setStartPassage(projectId: string, passageId: string): Promise<void> {
    return this.passageRepo.setStartPassage(projectId, passageId)
  }

  /**
   * Get passage count for a project
   */
  async getPassageCount(projectId: string): Promise<number> {
    return this.passageRepo.countByProject(projectId)
  }

  /**
   * Get all unique tags in a project
   */
  async getAllTags(projectId: string): Promise<string[]> {
    return this.passageRepo.getAllTags(projectId)
  }

  // ==========================================================================
  // Binding Operations
  // ==========================================================================

  /**
   * Create a binding
   */
  async createBinding(
    passageId: string,
    bindingType: BindingType,
    targetId: string,
    triggerPoint: TriggerPoint = 'start',
    customTrigger?: string,
    transitionType?: string
  ): Promise<NarrativeBinding> {
    return this.bindingRepo.createBinding(
      passageId,
      bindingType,
      targetId,
      triggerPoint,
      customTrigger,
      transitionType
    )
  }

  /**
   * Get bindings for a passage
   */
  async getBindings(passageId: string): Promise<NarrativeBinding[]> {
    return this.bindingRepo.findByPassage(passageId)
  }

  /**
   * Update a binding
   */
  async updateBinding(
    id: string,
    updates: Partial<Pick<NarrativeBinding, 'targetId' | 'triggerPoint' | 'customTrigger' | 'transitionType'>>
  ): Promise<NarrativeBinding | undefined> {
    return this.bindingRepo.update(id, updates)
  }

  /**
   * Delete a binding
   */
  async deleteBinding(id: string): Promise<boolean> {
    return this.bindingRepo.delete(id)
  }

  // ==========================================================================
  // Import/Export Operations
  // ==========================================================================

  /**
   * Import passages from Twee content
   */
  async importTwee(projectId: string, content: string): Promise<{
    imported: number
    errors: TweeParseResult['errors']
    warnings: TweeParseResult['warnings']
  }> {
    const result = chapbookParser.parse(content)

    if (result.errors.length > 0) {
      return {
        imported: 0,
        errors: result.errors,
        warnings: result.warnings
      }
    }

    let imported = 0
    for (const parsed of result.passages) {
      // Check if passage with this name already exists
      const existing = await this.findPassageByName(projectId, parsed.name)
      if (existing) {
        // Update existing passage
        await this.passageRepo.update(existing.id, {
          content: parsed.content,
          tags: parsed.tags,
          position: parsed.position
        })
      } else {
        // Create new passage
        const isStart = parsed.name === result.storyData.start ||
                        parsed.tags.includes('startup')
        await this.passageRepo.createPassage(
          projectId,
          parsed.name,
          parsed.content,
          parsed.tags,
          isStart
        )
      }
      imported++
    }

    return {
      imported,
      errors: [],
      warnings: result.warnings
    }
  }

  /**
   * Export passages to Twee format
   */
  async exportTwee(
    projectId: string,
    storyData: Partial<StoryData> = {},
    options: TweeExportOptions = { format: 'chapbook' }
  ): Promise<TweeExportResult> {
    const passages = await this.passageRepo.findByProject(projectId)
    const passageIds = passages.map(p => p.id)
    const bindingsMap = await this.bindingRepo.findByPassages(passageIds)

    return tweeExporter.export(passages, storyData, bindingsMap, options)
  }

  /**
   * Export passages to JSON format
   */
  async exportJson(
    projectId: string,
    storyData: Partial<StoryData> = {}
  ): Promise<TweeExportResult> {
    const passages = await this.passageRepo.findByProject(projectId)
    const passageIds = passages.map(p => p.id)
    const bindingsMap = await this.bindingRepo.findByPassages(passageIds)

    return tweeExporter.exportJson(passages, storyData, bindingsMap)
  }

  /**
   * Find passage by name in a project
   */
  private async findPassageByName(projectId: string, name: string): Promise<Passage | undefined> {
    const passages = await this.passageRepo.findByProject(projectId)
    return passages.find(p => p.name === name)
  }

  // ==========================================================================
  // Story Graph
  // ==========================================================================

  /**
   * Build the story graph for visualization
   */
  async buildStoryGraph(projectId: string): Promise<StoryGraph> {
    const passages = await this.passageRepo.findByProject(projectId)
    const passageIds = passages.map(p => p.id)
    const bindingsMap = await this.bindingRepo.findByPassages(passageIds)

    // Create passage name -> id map for resolving links
    const nameToId = new Map<string, string>()
    for (const passage of passages) {
      nameToId.set(passage.name, passage.id)
    }

    const nodes: StoryGraphNode[] = passages.map(p => ({
      id: p.id,
      name: p.name,
      tags: p.tags,
      position: p.position || { x: 0, y: 0 },
      isStart: p.isStart,
      hasBindings: (bindingsMap.get(p.id)?.length || 0) > 0
    }))

    const edges: StoryGraphEdge[] = []

    for (const passage of passages) {
      const links = ChapbookParser.extractLinks(passage.content)

      for (const link of links) {
        const targetId = nameToId.get(link.target)
        if (targetId) {
          edges.push({
            from: passage.id,
            to: targetId,
            label: link.text !== link.target ? link.text : undefined,
            type: link.type === 'conditional' ? 'conditional' : 'link'
          })
        }
      }
    }

    return { nodes, edges }
  }

  /**
   * Validate story for issues
   */
  async validateStory(projectId: string): Promise<{
    valid: boolean
    issues: Array<{ passageId: string; passageName: string; message: string; severity: 'error' | 'warning' }>
  }> {
    const passages = await this.passageRepo.findByProject(projectId)
    const issues: Array<{ passageId: string; passageName: string; message: string; severity: 'error' | 'warning' }> = []

    // Check for start passage
    const hasStart = passages.some(p => p.isStart)
    if (!hasStart && passages.length > 0) {
      issues.push({
        passageId: '',
        passageName: '',
        message: 'No start passage defined. Mark one passage as the starting point.',
        severity: 'warning'
      })
    }

    // Check for broken links
    const passageNames = new Set(passages.map(p => p.name))
    for (const passage of passages) {
      const links = ChapbookParser.extractLinks(passage.content)
      for (const link of links) {
        if (!passageNames.has(link.target)) {
          issues.push({
            passageId: passage.id,
            passageName: passage.name,
            message: `Broken link to non-existent passage: "${link.target}"`,
            severity: 'error'
          })
        }
      }

      // Validate Chapbook syntax
      const warnings = ChapbookParser.validateContent(passage.content)
      for (const warning of warnings) {
        issues.push({
          passageId: passage.id,
          passageName: passage.name,
          message: warning.message,
          severity: 'warning'
        })
      }
    }

    // Check for orphan passages (not reachable from start)
    if (hasStart && passages.length > 1) {
      const reachable = new Set<string>()
      const startPassage = passages.find(p => p.isStart)
      if (startPassage) {
        this.findReachablePassages(startPassage, passages, passageNames, reachable)

        for (const passage of passages) {
          if (!reachable.has(passage.name) && !passage.isStart) {
            issues.push({
              passageId: passage.id,
              passageName: passage.name,
              message: 'Orphan passage: not reachable from start',
              severity: 'warning'
            })
          }
        }
      }
    }

    return {
      valid: issues.filter(i => i.severity === 'error').length === 0,
      issues
    }
  }

  /**
   * Find all passages reachable from a starting passage
   */
  private findReachablePassages(
    passage: Passage,
    allPassages: Passage[],
    passageNames: Set<string>,
    reachable: Set<string>
  ): void {
    if (reachable.has(passage.name)) return
    reachable.add(passage.name)

    const links = ChapbookParser.extractLinks(passage.content)
    for (const link of links) {
      if (passageNames.has(link.target)) {
        const targetPassage = allPassages.find(p => p.name === link.target)
        if (targetPassage) {
          this.findReachablePassages(targetPassage, allPassages, passageNames, reachable)
        }
      }
    }
  }
}
