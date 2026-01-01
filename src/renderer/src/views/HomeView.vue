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
const showCreateForm = ref(false)
const successMessage = ref<string | null>(null)

/** Format date for display */
function formatDate(dateStr: string): string {
  const date = new Date(dateStr)
  const now = new Date()
  const diffMs = now.getTime() - date.getTime()
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24))

  if (diffDays === 0) return 'Today'
  if (diffDays === 1) return 'Yesterday'
  if (diffDays < 7) return `${diffDays} days ago`

  return date.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: date.getFullYear() !== now.getFullYear() ? 'numeric' : undefined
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

    successMessage.value = `Project "${project.name}" created!`

    // Clear form
    projectName.value = ''
    projectPath.value = ''
    projectDescription.value = ''
    showCreateForm.value = false

    // Navigate to project workspace after a brief delay
    setTimeout(() => {
      router.push({ name: 'characters' })
    }, 500)
  } catch (error) {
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
    const filePath = files[0]
    const projectPath = filePath.replace(/[/\\]\.vnforge$/, '')
    await openProjectByPath(projectPath)
  }
}

/** Open project by path */
async function openProjectByPath(path: string): Promise<void> {
  try {
    await projectStore.openProject(path)
    router.push({ name: 'characters' })
  } catch (error) {
    console.error('Failed to open project:', error)
  }
}

/** Dismiss error */
function dismissError(): void {
  projectStore.clearError()
}

/** Dismiss success message */
function dismissSuccess(): void {
  successMessage.value = null
}

/** Cancel create form */
function cancelCreate(): void {
  showCreateForm.value = false
  projectName.value = ''
  projectPath.value = ''
  projectDescription.value = ''
}

/** Load initial data */
onMounted(async () => {
  await projectStore.fetchRecentProjects()
  await projectStore.fetchCurrentProject()
})
</script>

<template>
  <div class="min-h-full bg-gradient-to-br from-base-300 via-base-100 to-base-200">
    <div class="flex-1 flex flex-col items-center justify-center p-8 min-h-full">
      <!-- Floating alerts -->
      <div class="fixed top-4 right-4 z-50 flex flex-col gap-2">
        <div
          v-if="successMessage"
          class="alert alert-success shadow-lg animate-in slide-in-from-right"
        >
          <svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7" />
          </svg>
          <span>{{ successMessage }}</span>
          <button class="btn btn-ghost btn-xs btn-circle" @click="dismissSuccess">
            <svg xmlns="http://www.w3.org/2000/svg" class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>
        <div
          v-if="projectStore.error"
          class="alert alert-error shadow-lg"
        >
          <svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
          </svg>
          <span>{{ projectStore.error }}</span>
          <button class="btn btn-ghost btn-xs btn-circle" @click="dismissError">
            <svg xmlns="http://www.w3.org/2000/svg" class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>
      </div>

      <div class="max-w-4xl w-full">
        <!-- Hero header -->
        <div class="text-center mb-12">
          <div class="inline-flex items-center justify-center w-20 h-20 rounded-2xl bg-primary/10 mb-6">
            <svg xmlns="http://www.w3.org/2000/svg" class="h-10 w-10 text-primary" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" />
            </svg>
          </div>
          <h1 class="text-5xl font-bold bg-gradient-to-r from-primary to-secondary bg-clip-text text-transparent mb-4">
            VN Forge
          </h1>
          <p class="text-xl text-base-content/60 max-w-md mx-auto">
            Create stunning visual novels with AI-powered character and scene generation
          </p>
        </div>

        <!-- Create form overlay -->
        <div
          v-if="showCreateForm"
          class="card bg-base-100 shadow-2xl border border-base-300 mb-8"
        >
          <div class="card-body">
            <div class="flex items-center justify-between mb-4">
              <h2 class="card-title text-2xl">Create New Project</h2>
              <button class="btn btn-ghost btn-sm btn-circle" @click="cancelCreate">
                <svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            <div class="grid md:grid-cols-2 gap-6">
              <div class="form-control">
                <label class="label">
                  <span class="label-text font-medium">Project Name</span>
                </label>
                <input
                  v-model="projectName"
                  type="text"
                  placeholder="My Visual Novel"
                  class="input input-bordered w-full"
                  :disabled="projectStore.isCreating"
                  autofocus
                />
              </div>

              <div class="form-control">
                <label class="label">
                  <span class="label-text font-medium">Location</span>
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
                    <svg xmlns="http://www.w3.org/2000/svg" class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-6l-2-2H5a2 2 0 00-2 2z" />
                    </svg>
                  </button>
                </div>
              </div>

              <div class="form-control md:col-span-2">
                <label class="label">
                  <span class="label-text font-medium">Description</span>
                  <span class="label-text-alt text-base-content/50">Optional</span>
                </label>
                <textarea
                  v-model="projectDescription"
                  class="textarea textarea-bordered h-20 resize-none"
                  placeholder="A brief description of your visual novel..."
                  :disabled="projectStore.isCreating"
                ></textarea>
              </div>
            </div>

            <div class="card-actions justify-end mt-6 pt-4 border-t border-base-200">
              <button class="btn btn-ghost" @click="cancelCreate">Cancel</button>
              <button
                class="btn btn-primary min-w-32"
                :disabled="!projectName || !projectPath || projectStore.isCreating"
                @click="createProject"
              >
                <span v-if="projectStore.isCreating" class="loading loading-spinner loading-sm"></span>
                <svg v-else xmlns="http://www.w3.org/2000/svg" class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4v16m8-8H4" />
                </svg>
                {{ projectStore.isCreating ? 'Creating...' : 'Create Project' }}
              </button>
            </div>
          </div>
        </div>

        <!-- Main action buttons -->
        <div v-else class="flex flex-col sm:flex-row gap-4 justify-center mb-12">
          <button
            class="btn btn-primary btn-lg gap-3 shadow-lg hover:shadow-xl transition-shadow"
            @click="showCreateForm = true"
          >
            <svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4v16m8-8H4" />
            </svg>
            New Project
          </button>
          <button
            class="btn btn-outline btn-lg gap-3"
            :disabled="projectStore.isOpening"
            @click="browseForProject"
          >
            <span v-if="projectStore.isOpening" class="loading loading-spinner loading-sm"></span>
            <svg v-else xmlns="http://www.w3.org/2000/svg" class="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 19a2 2 0 01-2-2V7a2 2 0 012-2h4l2 2h4a2 2 0 012 2v1M5 19h14a2 2 0 002-2v-5a2 2 0 00-2-2H9a2 2 0 00-2 2v5a2 2 0 01-2 2z" />
            </svg>
            {{ projectStore.isOpening ? 'Opening...' : 'Open Project' }}
          </button>
        </div>

        <!-- Recent projects -->
        <div v-if="projectStore.recentProjects.length > 0 && !showCreateForm" class="mb-12">
          <h3 class="text-sm font-medium text-base-content/50 uppercase tracking-wider mb-4 text-center">
            Recent Projects
          </h3>
          <div class="grid gap-3 max-w-2xl mx-auto">
            <button
              v-for="project in projectStore.recentProjects.slice(0, 5)"
              :key="project.path"
              class="group flex items-center gap-4 p-4 rounded-xl bg-base-100 border border-base-300 hover:border-primary/50 hover:bg-base-100/80 transition-all text-left"
              :disabled="projectStore.isOpening"
              @click="openProjectByPath(project.path)"
            >
              <div class="flex-shrink-0 w-12 h-12 rounded-lg bg-primary/10 flex items-center justify-center group-hover:bg-primary/20 transition-colors">
                <svg xmlns="http://www.w3.org/2000/svg" class="h-6 w-6 text-primary" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-6l-2-2H5a2 2 0 00-2 2z" />
                </svg>
              </div>
              <div class="flex-1 min-w-0">
                <div class="font-semibold text-base-content group-hover:text-primary transition-colors">
                  {{ project.name }}
                </div>
                <div class="text-sm text-base-content/50 truncate">
                  {{ project.path }}
                </div>
              </div>
              <div class="flex-shrink-0 text-sm text-base-content/40">
                {{ formatDate(project.lastOpenedAt) }}
              </div>
              <svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5 text-base-content/30 group-hover:text-primary transition-colors" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 5l7 7-7 7" />
              </svg>
            </button>
          </div>
        </div>

        <!-- Features grid -->
        <div v-if="!showCreateForm" class="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div class="group p-6 rounded-xl bg-base-100/50 border border-base-300 hover:border-primary/30 transition-all text-center">
            <div class="w-12 h-12 mx-auto mb-3 rounded-xl bg-purple-500/10 flex items-center justify-center group-hover:scale-110 transition-transform">
              <svg xmlns="http://www.w3.org/2000/svg" class="h-6 w-6 text-purple-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
              </svg>
            </div>
            <div class="font-medium">Characters</div>
            <div class="text-xs text-base-content/50 mt-1">AI-generated sprites</div>
          </div>

          <div class="group p-6 rounded-xl bg-base-100/50 border border-base-300 hover:border-primary/30 transition-all text-center">
            <div class="w-12 h-12 mx-auto mb-3 rounded-xl bg-blue-500/10 flex items-center justify-center group-hover:scale-110 transition-transform">
              <svg xmlns="http://www.w3.org/2000/svg" class="h-6 w-6 text-blue-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
              </svg>
            </div>
            <div class="font-medium">Scenes</div>
            <div class="text-xs text-base-content/50 mt-1">Beautiful backgrounds</div>
          </div>

          <div class="group p-6 rounded-xl bg-base-100/50 border border-base-300 hover:border-primary/30 transition-all text-center">
            <div class="w-12 h-12 mx-auto mb-3 rounded-xl bg-green-500/10 flex items-center justify-center group-hover:scale-110 transition-transform">
              <svg xmlns="http://www.w3.org/2000/svg" class="h-6 w-6 text-green-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
              </svg>
            </div>
            <div class="font-medium">Compositions</div>
            <div class="text-xs text-base-content/50 mt-1">Layer-based editor</div>
          </div>

          <div class="group p-6 rounded-xl bg-base-100/50 border border-base-300 hover:border-primary/30 transition-all text-center">
            <div class="w-12 h-12 mx-auto mb-3 rounded-xl bg-orange-500/10 flex items-center justify-center group-hover:scale-110 transition-transform">
              <svg xmlns="http://www.w3.org/2000/svg" class="h-6 w-6 text-orange-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
              </svg>
            </div>
            <div class="font-medium">Narrative</div>
            <div class="text-xs text-base-content/50 mt-1">Twine compatible</div>
          </div>
        </div>

        <!-- Footer -->
        <div v-if="!showCreateForm" class="text-center mt-12 text-sm text-base-content/40">
          <p>VN Forge v0.1.0</p>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
@keyframes slide-in-from-right {
  from {
    transform: translateX(100%);
    opacity: 0;
  }
  to {
    transform: translateX(0);
    opacity: 1;
  }
}

.animate-in {
  animation: slide-in-from-right 0.3s ease-out;
}
</style>
