/**
 * Character Store
 *
 * Pinia store for managing character state in the renderer process.
 */

import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import type {
  Character,
  CharacterWithDetails,
  CharacterVersionWithDetails,
  SpriteVariantWithDetails,
  CharacterListFilter,
  CharacterListResult,
  UpdateCharacterInput,
  CharacterPromptParams,
  SpriteVariantPromptParams,
  SpriteVariantType
} from '@shared/types'

export const useCharacterStore = defineStore('character', () => {
  // ==========================================================================
  // State
  // ==========================================================================

  /** Map of characters by ID */
  const characters = ref<Map<string, CharacterWithDetails>>(new Map())

  /** Currently selected character ID */
  const selectedCharacterId = ref<string | null>(null)

  /** List pagination state */
  const listState = ref({
    page: 1,
    pageSize: 20,
    total: 0,
    hasMore: false
  })

  /** Current filter */
  const currentFilter = ref<CharacterListFilter>({})

  /** Loading states */
  const isLoading = ref(false)
  const isGenerating = ref(false)

  /** Error state */
  const error = ref<string | null>(null)

  // ==========================================================================
  // Getters
  // ==========================================================================

  /** All characters as array */
  const allCharacters = computed(() => Array.from(characters.value.values()))

  /** Characters sorted by name */
  const charactersSortedByName = computed(() =>
    allCharacters.value.sort((a, b) => a.name.localeCompare(b.name))
  )

  /** Characters sorted by last updated */
  const charactersSortedByUpdated = computed(() =>
    allCharacters.value.sort(
      (a, b) => new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime()
    )
  )

  /** Currently selected character */
  const selectedCharacter = computed(() =>
    selectedCharacterId.value ? characters.value.get(selectedCharacterId.value) : null
  )

  /** Characters with reference sheets */
  const charactersWithReference = computed(() =>
    allCharacters.value.filter((c) => c.referenceSheetAsset !== undefined)
  )

  /** Characters without reference sheets */
  const charactersWithoutReference = computed(() =>
    allCharacters.value.filter((c) => c.referenceSheetAsset === undefined)
  )

  /** Character count */
  const characterCount = computed(() => characters.value.size)

  // ==========================================================================
  // Actions
  // ==========================================================================

  /**
   * Fetch characters from the API
   */
  async function fetchCharacters(
    filter?: CharacterListFilter,
    page = 1,
    pageSize = 20
  ): Promise<void> {
    isLoading.value = true
    error.value = null

    try {
      const result = await window.electronAPI.character.list(filter, page, pageSize)

      // Update state
      if (page === 1) {
        // Clear and repopulate on first page
        characters.value.clear()
      }

      for (const character of result.characters) {
        characters.value.set(character.id, character)
      }

      listState.value = {
        page: result.page,
        pageSize: result.pageSize,
        total: result.total,
        hasMore: result.hasMore
      }

      if (filter) {
        currentFilter.value = filter
      }
    } catch (e) {
      error.value = e instanceof Error ? e.message : 'Failed to fetch characters'
      throw e
    } finally {
      isLoading.value = false
    }
  }

  /**
   * Load more characters (next page)
   */
  async function loadMore(): Promise<void> {
    if (!listState.value.hasMore || isLoading.value) return

    await fetchCharacters(
      currentFilter.value,
      listState.value.page + 1,
      listState.value.pageSize
    )
  }

  /**
   * Get a single character with full details
   */
  async function getCharacter(
    characterId: string,
    includeVersions = false,
    includeVariants = false
  ): Promise<CharacterWithDetails | null> {
    isLoading.value = true
    error.value = null

    try {
      const character = await window.electronAPI.character.get(
        characterId,
        includeVersions,
        includeVariants
      )

      if (character) {
        characters.value.set(character.id, character)
      }

      return character
    } catch (e) {
      error.value = e instanceof Error ? e.message : 'Failed to get character'
      throw e
    } finally {
      isLoading.value = false
    }
  }

  /**
   * Create a new character
   */
  async function createCharacter(
    name: string,
    description?: string
  ): Promise<Character> {
    isLoading.value = true
    error.value = null

    try {
      const character = await window.electronAPI.character.create(name, description)

      // Add to local state
      characters.value.set(character.id, {
        ...character,
        variantCount: 0
      })

      return character
    } catch (e) {
      error.value = e instanceof Error ? e.message : 'Failed to create character'
      throw e
    } finally {
      isLoading.value = false
    }
  }

  /**
   * Update a character
   */
  async function updateCharacter(
    characterId: string,
    update: UpdateCharacterInput
  ): Promise<Character | null> {
    isLoading.value = true
    error.value = null

    try {
      const character = await window.electronAPI.character.update(characterId, update)

      if (character) {
        // Update local state
        const existing = characters.value.get(characterId)
        if (existing) {
          characters.value.set(characterId, { ...existing, ...character })
        }
      }

      return character
    } catch (e) {
      error.value = e instanceof Error ? e.message : 'Failed to update character'
      throw e
    } finally {
      isLoading.value = false
    }
  }

  /**
   * Delete a character
   */
  async function deleteCharacter(characterId: string): Promise<boolean> {
    isLoading.value = true
    error.value = null

    try {
      const deleted = await window.electronAPI.character.delete(characterId)

      if (deleted) {
        characters.value.delete(characterId)
        if (selectedCharacterId.value === characterId) {
          selectedCharacterId.value = null
        }
      }

      return deleted
    } catch (e) {
      error.value = e instanceof Error ? e.message : 'Failed to delete character'
      throw e
    } finally {
      isLoading.value = false
    }
  }

  /**
   * Generate a reference sheet for a character
   */
  async function generateReference(
    characterId: string,
    promptParams: CharacterPromptParams,
    generationSettings?: Record<string, unknown>
  ): Promise<{ versionId: string; success: boolean; error?: string }> {
    isGenerating.value = true
    error.value = null

    try {
      const result = await window.electronAPI.character.generateReference(
        characterId,
        promptParams,
        generationSettings
      )

      if (result.success) {
        // Refresh character to get updated version
        await getCharacter(characterId, true)
      } else if (result.error) {
        error.value = result.error
      }

      return result
    } catch (e) {
      error.value = e instanceof Error ? e.message : 'Failed to generate reference'
      throw e
    } finally {
      isGenerating.value = false
    }
  }

  /**
   * Get versions for a character
   */
  async function getVersions(
    characterId: string,
    includeVariants = false
  ): Promise<CharacterVersionWithDetails[]> {
    isLoading.value = true
    error.value = null

    try {
      const versions = await window.electronAPI.character.getVersions(
        characterId,
        includeVariants
      )

      // Update local character with versions
      const character = characters.value.get(characterId)
      if (character) {
        characters.value.set(characterId, { ...character, versions })
      }

      return versions
    } catch (e) {
      error.value = e instanceof Error ? e.message : 'Failed to get versions'
      throw e
    } finally {
      isLoading.value = false
    }
  }

  /**
   * Delete a version
   */
  async function deleteVersion(
    characterId: string,
    versionId: string
  ): Promise<boolean> {
    isLoading.value = true
    error.value = null

    try {
      const deleted = await window.electronAPI.character.deleteVersion(versionId)

      if (deleted) {
        // Refresh character
        await getCharacter(characterId, true)
      }

      return deleted
    } catch (e) {
      error.value = e instanceof Error ? e.message : 'Failed to delete version'
      throw e
    } finally {
      isLoading.value = false
    }
  }

  /**
   * Get variants for a version
   */
  async function getVariants(
    characterVersionId: string,
    variantType?: SpriteVariantType
  ): Promise<SpriteVariantWithDetails[]> {
    isLoading.value = true
    error.value = null

    try {
      return await window.electronAPI.variant.list(characterVersionId, variantType)
    } catch (e) {
      error.value = e instanceof Error ? e.message : 'Failed to get variants'
      throw e
    } finally {
      isLoading.value = false
    }
  }

  /**
   * Generate a sprite variant
   */
  async function generateVariant(
    characterVersionId: string,
    variantType: SpriteVariantType,
    name: string,
    promptParams: SpriteVariantPromptParams,
    generationSettings?: Record<string, unknown>
  ): Promise<{ variantId: string; success: boolean; error?: string }> {
    isGenerating.value = true
    error.value = null

    try {
      const result = await window.electronAPI.variant.generate(
        characterVersionId,
        variantType,
        name,
        promptParams,
        generationSettings
      )

      if (!result.success && result.error) {
        error.value = result.error
      }

      return result
    } catch (e) {
      error.value = e instanceof Error ? e.message : 'Failed to generate variant'
      throw e
    } finally {
      isGenerating.value = false
    }
  }

  /**
   * Delete a variant
   */
  async function deleteVariant(variantId: string): Promise<boolean> {
    isLoading.value = true
    error.value = null

    try {
      return await window.electronAPI.variant.delete(variantId)
    } catch (e) {
      error.value = e instanceof Error ? e.message : 'Failed to delete variant'
      throw e
    } finally {
      isLoading.value = false
    }
  }

  /**
   * Select a character
   */
  function selectCharacter(characterId: string | null): void {
    selectedCharacterId.value = characterId
  }

  /**
   * Clear all state (call when project is closed)
   */
  function clearState(): void {
    characters.value.clear()
    selectedCharacterId.value = null
    listState.value = {
      page: 1,
      pageSize: 20,
      total: 0,
      hasMore: false
    }
    currentFilter.value = {}
    error.value = null
  }

  /**
   * Clear error
   */
  function clearError(): void {
    error.value = null
  }

  // ==========================================================================
  // Return Store
  // ==========================================================================

  return {
    // State
    characters,
    selectedCharacterId,
    listState,
    currentFilter,
    isLoading,
    isGenerating,
    error,

    // Getters
    allCharacters,
    charactersSortedByName,
    charactersSortedByUpdated,
    selectedCharacter,
    charactersWithReference,
    charactersWithoutReference,
    characterCount,

    // Actions
    fetchCharacters,
    loadMore,
    getCharacter,
    createCharacter,
    updateCharacter,
    deleteCharacter,
    generateReference,
    getVersions,
    deleteVersion,
    getVariants,
    generateVariant,
    deleteVariant,
    selectCharacter,
    clearState,
    clearError
  }
})
