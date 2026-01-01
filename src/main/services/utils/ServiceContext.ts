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
}

// Store active services per project
const characterServicesCache = new Map<string, CharacterServices>()
const sceneServicesCache = new Map<string, SceneServices>()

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
      sceneGenerationService: new SceneGenerationService(ctx.db, ctx.projectPath, ctx.projectId)
    }
    sceneServicesCache.set(ctx.projectId, services)
  }
  return services
}

/**
 * Clear cached services for a project (call when project is closed)
 */
export function clearProjectServices(projectId: string): void {
  characterServicesCache.delete(projectId)
  sceneServicesCache.delete(projectId)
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
