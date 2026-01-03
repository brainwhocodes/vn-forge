/**
 * Service Context Utilities
 *
 * Manages service instances per project to avoid recreating them on each request.
 */

import { CharacterService } from '../CharacterService'
import { ReferenceSheetService } from '../ReferenceSheetService'
import { SpriteVariantService } from '../SpriteVariantService'
import { SceneService } from '../SceneService'
import { SceneGenerationService } from '../SceneGenerationService'
import { SceneObjectService } from '../SceneObjectService'
import { NarrativeService } from '../NarrativeService'
import { ProjectService, type ProjectContext } from '../ProjectService'
import { ServiceError } from '../../errors/AppError'

export interface CharacterServices {
  characterService: CharacterService
  referenceSheetService: ReferenceSheetService
  spriteVariantService: SpriteVariantService
}

export interface SceneServices {
  sceneService: SceneService
  sceneGenerationService: SceneGenerationService
  sceneObjectService: SceneObjectService
}

/** Wrapper for NarrativeService that binds projectId */
export interface BoundNarrativeService {
  listPassages: NarrativeService['listPassages'] extends (projectId: string, ...args: infer A) => infer R
    ? (...args: A) => R
    : never
  getPassage: NarrativeService['getPassage']
  getPassageWithDetails: NarrativeService['getPassageWithDetails']
  createPassage: (name: string, content?: string, tags?: string[], isStart?: boolean) => ReturnType<NarrativeService['createPassage']>
  updatePassage: NarrativeService['updatePassage']
  deletePassage: NarrativeService['deletePassage']
  setStartPassage: (passageId: string) => Promise<void>
  getPassageCount: () => ReturnType<NarrativeService['getPassageCount']>
  getAllTags: () => ReturnType<NarrativeService['getAllTags']>
  createBinding: NarrativeService['createBinding']
  getBindings: NarrativeService['getBindings']
  updateBinding: NarrativeService['updateBinding']
  deleteBinding: NarrativeService['deleteBinding']
  importTwee: (content: string) => ReturnType<NarrativeService['importTwee']>
  exportTwee: (storyData?: Parameters<NarrativeService['exportTwee']>[1], options?: Parameters<NarrativeService['exportTwee']>[2]) => ReturnType<NarrativeService['exportTwee']>
  exportJson: (storyData?: Parameters<NarrativeService['exportJson']>[1]) => ReturnType<NarrativeService['exportJson']>
  buildStoryGraph: () => ReturnType<NarrativeService['buildStoryGraph']>
  validateStory: () => ReturnType<NarrativeService['validateStory']>
}

// Store active services per project
const characterServicesCache = new Map<string, CharacterServices>()
const sceneServicesCache = new Map<string, SceneServices>()
const narrativeServicesCache = new Map<string, NarrativeService>()

/**
 * Get or create character services for the current project
 */
export function getCharacterServices(ctx: ProjectContext): CharacterServices {
  let services = characterServicesCache.get(ctx.projectId)
  if (!services) {
    services = {
      characterService: new CharacterService(ctx.db, ctx.projectPath, ctx.projectId),
      referenceSheetService: new ReferenceSheetService(ctx.db, ctx.projectPath, ctx.projectId),
      spriteVariantService: new SpriteVariantService(ctx.db, ctx.projectPath, ctx.projectId)
    }
    characterServicesCache.set(ctx.projectId, services)
  }
  return services
}

/**
 * Get or create scene services for the current project
 */
export function getSceneServices(ctx: ProjectContext): SceneServices {
  let services = sceneServicesCache.get(ctx.projectId)
  if (!services) {
    services = {
      sceneService: new SceneService(ctx.db, ctx.projectPath, ctx.projectId),
      sceneGenerationService: new SceneGenerationService(ctx.db, ctx.projectPath, ctx.projectId),
      sceneObjectService: new SceneObjectService(ctx.db, ctx.projectPath, ctx.projectId)
    }
    sceneServicesCache.set(ctx.projectId, services)
  }
  return services
}

/**
 * Get or create narrative service for the current project
 */
export function getNarrativeService(ctx: ProjectContext): NarrativeService {
  let service = narrativeServicesCache.get(ctx.projectId)
  if (!service) {
    service = new NarrativeService(ctx.db)
    narrativeServicesCache.set(ctx.projectId, service)
  }
  return service
}

/**
 * Create a bound narrative service that automatically passes projectId
 */
function createBoundNarrativeService(ctx: ProjectContext): BoundNarrativeService {
  const service = getNarrativeService(ctx)
  const projectId = ctx.projectId

  return {
    listPassages: (filter, page, pageSize) => service.listPassages(projectId, filter, page, pageSize),
    getPassage: (id) => service.getPassage(id),
    getPassageWithDetails: (id) => service.getPassageWithDetails(id),
    createPassage: (name, content, tags, isStart) => service.createPassage(projectId, name, content, tags, isStart),
    updatePassage: (id, updates) => service.updatePassage(id, updates),
    deletePassage: (id) => service.deletePassage(id),
    setStartPassage: (passageId) => service.setStartPassage(projectId, passageId),
    getPassageCount: () => service.getPassageCount(projectId),
    getAllTags: () => service.getAllTags(projectId),
    createBinding: (passageId, bindingType, targetId, triggerPoint, customTrigger, transitionType) =>
      service.createBinding(passageId, bindingType, targetId, triggerPoint, customTrigger, transitionType),
    getBindings: (passageId) => service.getBindings(passageId),
    updateBinding: (id, updates) => service.updateBinding(id, updates),
    deleteBinding: (id) => service.deleteBinding(id),
    importTwee: (content) => service.importTwee(projectId, content),
    exportTwee: (storyData, options) => service.exportTwee(projectId, storyData, options),
    exportJson: (storyData) => service.exportJson(projectId, storyData),
    buildStoryGraph: () => service.buildStoryGraph(projectId),
    validateStory: () => service.validateStory(projectId)
  }
}

/**
 * Clear cached services for a project (call when project is closed)
 */
export function clearProjectServices(projectId: string): void {
  characterServicesCache.delete(projectId)
  sceneServicesCache.delete(projectId)
  narrativeServicesCache.delete(projectId)
}

/**
 * Require an active project context, throws if none
 */
export function requireProjectContext(): ProjectContext {
  const ctx = ProjectService.getContext()
  if (!ctx) {
    throw new ServiceError('NO_PROJECT', 'No project is open')
  }
  return ctx
}

/**
 * Get character services for the current project, throws if no project
 */
export function requireCharacterServices(): CharacterServices {
  return getCharacterServices(requireProjectContext())
}

/**
 * Get scene services for the current project, throws if no project
 */
export function requireSceneServices(): SceneServices {
  return getSceneServices(requireProjectContext())
}

/**
 * Get narrative service for the current project, throws if no project
 */
export function requireNarrativeService(): BoundNarrativeService {
  return createBoundNarrativeService(requireProjectContext())
}
