<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'

interface BreadcrumbItem {
  label: string
  path?: string
}

const props = defineProps<{
  items?: BreadcrumbItem[]
}>()

const route = useRoute()

/** Generate breadcrumbs from route if not provided */
const breadcrumbs = computed((): BreadcrumbItem[] => {
  if (props.items && props.items.length > 0) {
    return props.items
  }

  // Auto-generate from route
  const crumbs: BreadcrumbItem[] = [
    { label: 'Dashboard', path: '/project' }
  ]

  const pathSegments = route.path.split('/').filter(Boolean)

  if (pathSegments.length > 0) {
    // Map path segments to labels
    const labelMap: Record<string, string> = {
      characters: 'Characters',
      scenes: 'Scenes',
      compositions: 'Compositions',
      narrative: 'Narrative',
      project: 'Dashboard'
    }

    let currentPath = ''
    for (let i = 0; i < pathSegments.length; i++) {
      const segment = pathSegments[i]
      currentPath += `/${segment}`

      // Skip 'project' as we already have Dashboard
      if (segment === 'project') continue

      const label = labelMap[segment] || segment
      const isLast = i === pathSegments.length - 1

      crumbs.push({
        label,
        path: isLast ? undefined : currentPath
      })
    }
  }

  return crumbs
})
</script>

<template>
  <nav class="text-sm breadcrumbs py-0 overflow-hidden">
    <ul class="flex-nowrap">
      <li v-for="(crumb, index) in breadcrumbs" :key="index">
        <router-link
          v-if="crumb.path"
          :to="crumb.path"
          class="opacity-60 hover:opacity-100 transition-opacity"
        >
          {{ crumb.label }}
        </router-link>
        <span v-else class="font-medium">{{ crumb.label }}</span>
      </li>
    </ul>
  </nav>
</template>
