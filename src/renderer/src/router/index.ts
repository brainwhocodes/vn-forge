import { createRouter, createWebHashHistory } from 'vue-router'
import type { RouteRecordRaw } from 'vue-router'

// Views (lazy loaded)
const HomeView = () => import('@/views/HomeView.vue')
const ProjectDashboardView = () => import('@/views/project/ProjectDashboardView.vue')
const CharacterListView = () => import('@/views/characters/CharacterListView.vue')
const CharacterDetailView = () => import('@/views/characters/CharacterDetailView.vue')
const ScenesView = () => import('@/views/scenes/ScenesView.vue')
const SceneDetailView = () => import('@/views/scenes/SceneDetailView.vue')
const CompositionsView = () => import('@/views/compositions/CompositionsView.vue')
const NarrativeView = () => import('@/views/narrative/NarrativeView.vue')

const routes: RouteRecordRaw[] = [
  {
    path: '/',
    name: 'home',
    component: HomeView,
    meta: {
      title: 'Home',
      requiresProject: false
    }
  },

  // Project dashboard
  {
    path: '/project',
    name: 'project',
    component: ProjectDashboardView,
    meta: {
      title: 'Dashboard',
      requiresProject: true
    }
  },

  // Character routes
  {
    path: '/characters',
    name: 'characters',
    component: CharacterListView,
    meta: {
      title: 'Characters',
      requiresProject: true
    }
  },
  {
    path: '/characters/:characterId',
    name: 'character-detail',
    component: CharacterDetailView,
    meta: {
      title: 'Character',
      requiresProject: true
    }
  },

  // Scene routes
  {
    path: '/scenes',
    name: 'scenes',
    component: ScenesView,
    meta: {
      title: 'Scenes',
      requiresProject: true
    }
  },
  {
    path: '/scenes/:sceneId',
    name: 'scene-detail',
    component: SceneDetailView,
    meta: {
      title: 'Scene',
      requiresProject: true
    }
  },

  // Composition routes
  {
    path: '/compositions',
    name: 'compositions',
    component: CompositionsView,
    meta: {
      title: 'Compositions',
      requiresProject: true
    }
  },

  // Narrative routes
  {
    path: '/narrative',
    name: 'narrative',
    component: NarrativeView,
    meta: {
      title: 'Narrative',
      requiresProject: true
    }
  },

  // Catch-all redirect
  {
    path: '/:pathMatch(.*)*',
    redirect: '/'
  }
]

const router = createRouter({
  // Use hash history for Electron file:// protocol compatibility
  history: createWebHashHistory(),
  routes
})

// Update document title on navigation
router.beforeEach((to, _from, next) => {
  const title = to.meta.title as string | undefined
  document.title = title ? `${title} - VN Forge` : 'VN Forge'
  next()
})

export default router
