/**
 * Project Service
 *
 * Handles project lifecycle: creation, opening, closing, and management.
 */

import { promises as fs } from 'fs'
import { join, basename } from 'path'
import { app } from 'electron'
import type { Kysely } from 'kysely'
import type { Database, Project } from '@shared/types/database'
import type { ProjectInfo, RecentProject } from '@shared/types/ipc'
import {
  initializeProjectDatabase,
  openProjectDatabase,
  setActiveDatabase,
  closeActiveDatabase,
  getActiveDatabase,
  getActiveProjectPath,
  projectDatabaseExists,
  DatabaseError
} from '../database'
import { ProjectRepository, SettingsRepository } from '../database/repositories'
import { setDatabaseConfigProvider } from '../config'
import { AssetService } from './AssetService'

// Project file marker
const PROJECT_MARKER_FILE = '.vnforge'

// Recent projects storage key
const RECENT_PROJECTS_KEY = 'recent_projects'
const MAX_RECENT_PROJECTS = 10

// App-level settings storage (separate from project DB)
let appSettingsPath: string | null = null

export interface ProjectContext {
  db: Kysely<Database>
  projectPath: string
  projectId: string
  projectRepo: ProjectRepository
  settingsRepo: SettingsRepository
  assetService: AssetService
}

// Current project context
let currentContext: ProjectContext | null = null

export class ProjectService {
  /**
   * Create a new project
   */
  static async create(
    name: string,
    parentPath: string,
    description?: string
  ): Promise<ProjectInfo> {
    // Create project directory
    const projectPath = join(parentPath, this.sanitizeFolderName(name))

    // Check if directory already exists
    try {
      await fs.access(projectPath)
      throw new ProjectError(
        `Directory already exists: ${projectPath}`,
        'PROJECT_DIR_EXISTS'
      )
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') {
        throw error
      }
    }

    // Create directory structure
    await fs.mkdir(projectPath, { recursive: true })
    await fs.mkdir(join(projectPath, 'assets', 'images'), { recursive: true })
    await fs.mkdir(join(projectPath, 'assets', 'audio'), { recursive: true })

    // Create project marker file
    await fs.writeFile(
      join(projectPath, PROJECT_MARKER_FILE),
      JSON.stringify({ version: '1.0', createdAt: new Date().toISOString() })
    )

    // Initialize database
    const db = await initializeProjectDatabase(projectPath)

    // Create project record
    const projectRepo = new ProjectRepository(db)
    const project = await projectRepo.createProject(name, description, {
      version: '1.0',
      vnForgeVersion: app.getVersion()
    })

    // Set as active database
    await setActiveDatabase(projectPath, db)

    // Set up config provider
    const settingsRepo = new SettingsRepository(db)
    setDatabaseConfigProvider(settingsRepo)

    // Create asset service
    const assetService = new AssetService(db, projectPath, project.id)

    // Store context
    currentContext = {
      db,
      projectPath,
      projectId: project.id,
      projectRepo,
      settingsRepo,
      assetService
    }

    // Add to recent projects
    await this.addToRecentProjects(name, projectPath)

    return this.toProjectInfo(project, projectPath)
  }

  /**
   * Open an existing project
   */
  static async open(projectPath: string): Promise<ProjectInfo> {
    // Validate project exists
    if (!projectDatabaseExists(projectPath)) {
      throw new ProjectError(
        `Not a valid VN Forge project: ${projectPath}`,
        'PROJECT_INVALID'
      )
    }

    // Close any currently open project
    await this.close()

    // Open database
    const db = await openProjectDatabase(projectPath)

    // Get project record
    const projectRepo = new ProjectRepository(db)
    const projects = await projectRepo.findAll()

    if (projects.length === 0) {
      await db.destroy()
      throw new ProjectError(
        'Project database is corrupted: no project record found',
        'PROJECT_CORRUPTED'
      )
    }

    const project = projects[0]

    // Set as active database
    await setActiveDatabase(projectPath, db)

    // Set up config provider
    const settingsRepo = new SettingsRepository(db)
    setDatabaseConfigProvider(settingsRepo)

    // Create asset service
    const assetService = new AssetService(db, projectPath, project.id)

    // Store context
    currentContext = {
      db,
      projectPath,
      projectId: project.id,
      projectRepo,
      settingsRepo,
      assetService
    }

    // Update recent projects
    await this.addToRecentProjects(project.name, projectPath)

    return this.toProjectInfo(project, projectPath)
  }

  /**
   * Close the current project
   */
  static async close(): Promise<void> {
    if (currentContext) {
      setDatabaseConfigProvider(null)
      await closeActiveDatabase()
      currentContext = null
    }
  }

  /**
   * Get current project info
   */
  static async getInfo(): Promise<ProjectInfo | null> {
    if (!currentContext) return null

    const project = await currentContext.projectRepo.findById(currentContext.projectId)
    if (!project) return null

    return this.toProjectInfo(project, currentContext.projectPath)
  }

  /**
   * Get current project context
   */
  static getContext(): ProjectContext | null {
    return currentContext
  }

  /**
   * Check if a project is open
   */
  static isOpen(): boolean {
    return currentContext !== null
  }

  /**
   * Get project statistics
   */
  static async getStats(): Promise<{
    characterCount: number
    sceneCount: number
    compositionCount: number
    passageCount: number
    assetCount: number
    totalAssetSize: number
  } | null> {
    if (!currentContext) return null

    const stats = await currentContext.projectRepo.getProjectStats(currentContext.projectId)
    const totalAssetSize = await currentContext.assetService.getTotalSize()

    return {
      ...stats,
      totalAssetSize
    }
  }

  /**
   * Update project info
   */
  static async update(
    name?: string,
    description?: string
  ): Promise<ProjectInfo | null> {
    if (!currentContext) return null

    const update: Partial<{ name: string; description: string | null }> = {}
    if (name !== undefined) update.name = name
    if (description !== undefined) update.description = description

    const project = await currentContext.projectRepo.update(
      currentContext.projectId,
      update
    )

    if (!project) return null

    return this.toProjectInfo(project, currentContext.projectPath)
  }

  /**
   * Get list of recent projects
   */
  static async getRecentProjects(): Promise<RecentProject[]> {
    const recentData = await this.getAppSetting<RecentProject[]>(RECENT_PROJECTS_KEY)
    if (!recentData) return []

    // Filter out projects that no longer exist
    const validProjects: RecentProject[] = []
    for (const project of recentData) {
      if (projectDatabaseExists(project.path)) {
        validProjects.push(project)
      }
    }

    // Update list if some were removed
    if (validProjects.length !== recentData.length) {
      await this.setAppSetting(RECENT_PROJECTS_KEY, validProjects)
    }

    return validProjects
  }

  /**
   * Add project to recent list
   */
  private static async addToRecentProjects(name: string, path: string): Promise<void> {
    let recent = await this.getRecentProjects()

    // Remove if already exists
    recent = recent.filter((p) => p.path !== path)

    // Add to front
    recent.unshift({
      name,
      path,
      lastOpenedAt: new Date().toISOString()
    })

    // Limit size
    if (recent.length > MAX_RECENT_PROJECTS) {
      recent = recent.slice(0, MAX_RECENT_PROJECTS)
    }

    await this.setAppSetting(RECENT_PROJECTS_KEY, recent)
  }

  /**
   * Get app-level setting (not project-specific)
   */
  private static async getAppSetting<T>(key: string): Promise<T | null> {
    const settingsPath = this.getAppSettingsPath()
    try {
      const data = await fs.readFile(settingsPath, 'utf-8')
      const settings = JSON.parse(data)
      return settings[key] ?? null
    } catch {
      return null
    }
  }

  /**
   * Set app-level setting
   */
  private static async setAppSetting(key: string, value: unknown): Promise<void> {
    const settingsPath = this.getAppSettingsPath()
    let settings: Record<string, unknown> = {}

    try {
      const data = await fs.readFile(settingsPath, 'utf-8')
      settings = JSON.parse(data)
    } catch {
      // File doesn't exist, start fresh
    }

    settings[key] = value

    // Ensure directory exists
    const dir = join(app.getPath('userData'))
    await fs.mkdir(dir, { recursive: true })

    await fs.writeFile(settingsPath, JSON.stringify(settings, null, 2))
  }

  /**
   * Get path to app-level settings file
   */
  private static getAppSettingsPath(): string {
    if (!appSettingsPath) {
      appSettingsPath = join(app.getPath('userData'), 'settings.json')
    }
    return appSettingsPath
  }

  /**
   * Convert Project entity to ProjectInfo
   */
  private static toProjectInfo(project: Project, path: string): ProjectInfo {
    return {
      id: project.id,
      name: project.name,
      path,
      description: project.description,
      createdAt: project.created_at,
      updatedAt: project.updated_at
    }
  }

  /**
   * Sanitize folder name (remove invalid characters)
   */
  private static sanitizeFolderName(name: string): string {
    return name
      .replace(/[<>:"/\\|?*]/g, '') // Remove invalid chars
      .replace(/\s+/g, '_') // Replace spaces with underscores
      .substring(0, 100) // Limit length
  }
}

/**
 * Project-related error
 */
export class ProjectError extends Error {
  constructor(
    message: string,
    public code: string
  ) {
    super(message)
    this.name = 'ProjectError'
  }
}
