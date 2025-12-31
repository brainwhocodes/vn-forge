<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { useProjectStore } from '@/stores/projectStore'

const router = useRouter()
const projectStore = useProjectStore()

/** Form state */
const projectName = ref('')
const projectPath = ref('')
const projectDescription = ref('')

/** UI state */
const showAdvanced = ref(false)
const successMessage = ref<string | null>(null)

/** Format date for display */
function formatDate(dateStr: string): string {
  const date = new Date(dateStr)
  return date.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric'
  })
}

/** Select project directory */
async function selectProjectPath(): Promise<void> {
  const path = await window.electronAPI.dialog.openDirectory({
    title: 'Select Project Location',
    buttonLabel: 'Select'
  })
  if (path) {
    projectPath.value = path
  }
}

/** Create new project */
async function createProject(): Promise<void> {
  if (!projectName.value || !projectPath.value) return

  try {
    const project = await projectStore.createProject(
      projectName.value,
      projectPath.value,
      projectDescription.value || undefined
    )

    // Show success and navigate
    successMessage.value = `Project "${project.name}" created successfully!`

    // Clear form
    projectName.value = ''
    projectPath.value = ''
    projectDescription.value = ''

    // Navigate to project workspace after a brief delay
    setTimeout(() => {
      router.push({ name: 'characters' })
    }, 500)
  } catch (error) {
    // Error is handled by store
    console.error('Failed to create project:', error)
  }
}

/** Open existing project via file picker */
async function browseForProject(): Promise<void> {
  const files = await window.electronAPI.dialog.openFile({
    title: 'Open VN Forge Project',
    filters: [
      { name: 'VN Forge Project', extensions: ['vnforge'] },
      { name: 'All Files', extensions: ['*'] }
    ]
  })

  if (files && files.length > 0) {
    // Extract directory from file path (the .vnforge marker file)
    const filePath = files[0]
    // The project path is the directory containing .vnforge
    const projectPath = filePath.replace(/[/\\]\.vnforge$/, '')

    await openProjectByPath(projectPath)
  }
}

/** Open project by path */
async function openProjectByPath(path: string): Promise<void> {
  try {
    await projectStore.openProject(path)

    // Navigate to project workspace
    router.push({ name: 'characters' })
  } catch (error) {
    console.error('Failed to open project:', error)
  }
}

/** Open recent project */
async function openRecentProject(path: string): Promise<void> {
  await openProjectByPath(path)
}

/** Dismiss error */
function dismissError(): void {
  projectStore.clearError()
}

/** Dismiss success message */
function dismissSuccess(): void {
  successMessage.value = null
}

/** Load initial data */
onMounted(async () => {
  // Fetch recent projects
  await projectStore.fetchRecentProjects()

  // Check if a project is already open
  await projectStore.fetchCurrentProject()
})
</script>

<template>
  <div class="flex-1 flex items-center justify-center p-8">
    <div class="max-w-2xl w-full">
      <!-- Welcome header -->
      <div class="text-center mb-12">
        <h1 class="text-4xl font-bold text-primary mb-4">Welcome to VN Forge</h1>
        <p class="text-lg opacity-70">
          Create stunning visual novels with AI-powered tools
        </p>
      </div>

      <!-- Success toast -->
      <div v-if="successMessage" class="alert alert-success mb-6">
        <svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7" />
        </svg>
        <span>{{ successMessage }}</span>
        <button class="btn btn-ghost btn-xs" @click="dismissSuccess">Dismiss</button>
      </div>

      <!-- Error toast -->
      <div v-if="projectStore.error" class="alert alert-error mb-6">
        <svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" />
        </svg>
        <span>{{ projectStore.error }}</span>
        <button class="btn btn-ghost btn-xs" @click="dismissError">Dismiss</button>
      </div>

      <!-- Action cards -->
      <div class="grid md:grid-cols-2 gap-6">
        <!-- New Project Card -->
        <div class="card bg-base-200 shadow-xl">
          <div class="card-body">
            <h2 class="card-title">
              <svg
                xmlns="http://www.w3.org/2000/svg"
                class="h-6 w-6"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  stroke-width="2"
                  d="M12 4v16m8-8H4"
                />
              </svg>
              New Project
            </h2>
            <p class="opacity-70">Start a new visual novel project from scratch</p>

            <!-- Project form -->
            <div class="form-control mt-4">
              <label class="label">
                <span class="label-text">Project Name <span class="text-error">*</span></span>
              </label>
              <input
                v-model="projectName"
                type="text"
                placeholder="My Visual Novel"
                class="input input-bordered w-full"
                :disabled="projectStore.isCreating"
              />
            </div>

            <div class="form-control mt-2">
              <label class="label">
                <span class="label-text">Location <span class="text-error">*</span></span>
              </label>
              <div class="join w-full">
                <input
                  v-model="projectPath"
                  type="text"
                  placeholder="Select folder..."
                  class="input input-bordered join-item flex-1"
                  readonly
                />
                <button
                  class="btn btn-neutral join-item"
                  :disabled="projectStore.isCreating"
                  @click="selectProjectPath"
                >
                  Browse
                </button>
              </div>
            </div>

            <!-- Advanced options toggle -->
            <div class="form-control mt-3">
              <label class="label cursor-pointer justify-start gap-2">
                <input
                  v-model="showAdvanced"
                  type="checkbox"
                  class="checkbox checkbox-sm"
                />
                <span class="label-text opacity-70">Show advanced options</span>
              </label>
            </div>

            <!-- Advanced options -->
            <div v-if="showAdvanced" class="form-control mt-2">
              <label class="label">
                <span class="label-text">Description</span>
                <span class="label-text-alt opacity-60">Optional</span>
              </label>
              <textarea
                v-model="projectDescription"
                class="textarea textarea-bordered h-20"
                placeholder="Brief description of your project..."
                :disabled="projectStore.isCreating"
              ></textarea>
            </div>

            <div class="card-actions justify-end mt-4">
              <button
                class="btn btn-primary"
                :disabled="!projectName || !projectPath || projectStore.isCreating"
                @click="createProject"
              >
                <span v-if="projectStore.isCreating" class="loading loading-spinner loading-sm"></span>
                {{ projectStore.isCreating ? 'Creating...' : 'Create Project' }}
              </button>
            </div>
          </div>
        </div>

        <!-- Open Project Card -->
        <div class="card bg-base-200 shadow-xl">
          <div class="card-body">
            <h2 class="card-title">
              <svg
                xmlns="http://www.w3.org/2000/svg"
                class="h-6 w-6"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  stroke-width="2"
                  d="M5 19a2 2 0 01-2-2V7a2 2 0 012-2h4l2 2h4a2 2 0 012 2v1M5 19h14a2 2 0 002-2v-5a2 2 0 00-2-2H9a2 2 0 00-2 2v5a2 2 0 01-2 2z"
                />
              </svg>
              Open Project
            </h2>
            <p class="opacity-70">Continue working on an existing project</p>

            <div class="flex-1 flex flex-col justify-center py-4">
              <button
                class="btn btn-outline btn-primary"
                :disabled="projectStore.isOpening"
                @click="browseForProject"
              >
                <span v-if="projectStore.isOpening" class="loading loading-spinner loading-sm"></span>
                <svg
                  v-else
                  xmlns="http://www.w3.org/2000/svg"
                  class="h-5 w-5 mr-2"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                >
                  <path
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    stroke-width="2"
                    d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12"
                  />
                </svg>
                {{ projectStore.isOpening ? 'Opening...' : 'Browse for Project' }}
              </button>
            </div>

            <!-- Recent projects -->
            <div class="divider text-xs opacity-50">Recent Projects</div>
            <div v-if="projectStore.recentProjects.length === 0" class="text-center opacity-50 py-4">
              <p class="text-sm">No recent projects</p>
            </div>
            <ul v-else class="menu menu-sm bg-base-300 rounded-lg max-h-40 overflow-auto">
              <li v-for="project in projectStore.recentProjects" :key="project.path">
                <a
                  class="flex justify-between"
                  @click="openRecentProject(project.path)"
                >
                  <div class="flex flex-col">
                    <span class="font-medium">{{ project.name }}</span>
                    <span class="text-xs opacity-60 truncate max-w-48">{{ project.path }}</span>
                  </div>
                  <span class="text-xs opacity-50">{{ formatDate(project.lastOpenedAt) }}</span>
                </a>
              </li>
            </ul>
          </div>
        </div>
      </div>

      <!-- Features preview -->
      <div class="mt-12">
        <h3 class="text-lg font-semibold mb-4 text-center">Features</h3>
        <div class="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div class="text-center p-4 rounded-lg bg-base-200">
            <div class="text-2xl mb-2">🎭</div>
            <div class="text-sm font-medium">Characters</div>
          </div>
          <div class="text-center p-4 rounded-lg bg-base-200">
            <div class="text-2xl mb-2">🎨</div>
            <div class="text-sm font-medium">Scenes</div>
          </div>
          <div class="text-center p-4 rounded-lg bg-base-200">
            <div class="text-2xl mb-2">🖼️</div>
            <div class="text-sm font-medium">Compositions</div>
          </div>
          <div class="text-center p-4 rounded-lg bg-base-200">
            <div class="text-2xl mb-2">📖</div>
            <div class="text-sm font-medium">Narrative</div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>
