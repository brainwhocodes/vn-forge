import { createRouter, createWebHashHistory } from 'vue-router'
import type { RouteRecordRaw } from 'vue-router'

// Views (lazy loaded)
const HomeView = () => import('@/views/HomeView.vue')
const CharacterListView = () => import('@/views/characters/CharacterListView.vue')
const CharacterDetailView = () => import('@/views/characters/CharacterDetailView.vue')

const routes: RouteRecordRaw[] = [
  {
    path: '/',
    name: 'home',
    component: HomeView,
    meta: {
      title: 'Home'
    }
  },

  // Character routes
  {
    path: '/characters',
    name: 'characters',
    component: CharacterListView,
    meta: {
      title: 'Characters'
    }
  },
  {
    path: '/characters/:characterId',
    name: 'character-detail',
    component: CharacterDetailView,
    meta: {
      title: 'Character'
    }
  },

  // Future routes will be added here:
  // - /project/:id - Project editor
  // - /project/:id/scenes - Scene list
  // - /project/:id/compositions - Composition editor
  // - /project/:id/narrative - Narrative editor
  // - /settings - App settings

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
