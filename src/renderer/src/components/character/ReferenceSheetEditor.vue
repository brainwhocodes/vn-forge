<script setup lang="ts">
import { ref, computed, watch, onMounted } from 'vue'
import type {
  CharacterPromptParams,
  CharacterReferencePromptParams,
  CharacterFullBodyPromptParams,
  CharacterWithDetails,
  CharacterDescription,
  ArtStyle,
  Expression
} from '@shared/types'
import { useProjectStore } from '@/stores/projectStore'

const props = defineProps<{
  character: CharacterWithDetails
  isGenerating?: boolean
}>()

const projectStore = useProjectStore()

const emit = defineEmits<{
  generate: [params: CharacterPromptParams, settings?: Record<string, unknown>]
  cancel: []
}>()

/** Generation type */
type GenerationType = 'reference' | 'fullbody'

/** Extract character description from any prompt params type */
function extractCharacterDescription(params: CharacterPromptParams | null | undefined): CharacterDescription | null {
  if (!params) return null
  return params.character
}

/** Form fields - mapped to CharacterPromptParams structure */
// Base params
const artStyle = ref<ArtStyle>('anime')
const qualityModifiers = ref<string[]>(['high_detail', 'clean_lines'])

// Character description fields
const gender = ref<'male' | 'female' | 'non_binary' | 'other' | ''>('')
const ageGroup = ref<'child' | 'teen' | 'young_adult' | 'adult' | 'middle_aged' | 'elderly'>('young_adult')
const bodyType = ref<'slim' | 'average' | 'athletic' | 'muscular' | 'heavyset'>('average')
const height = ref<'short' | 'average' | 'tall'>('average')
const hairColor = ref('')
const hairStyle = ref('')
const hairLength = ref<'bald' | 'very_short' | 'short' | 'medium' | 'long' | 'very_long'>('medium')
const eyeColor = ref('')
const skinTone = ref('')
const distinguishingFeatures = ref('')
const accessories = ref('')

// Outfit fields
const outfitStyle = ref<'casual' | 'formal' | 'school' | 'fantasy' | 'sci_fi' | 'historical' | 'custom'>('casual')
const topwear = ref('')
const bottomwear = ref('')
const footwear = ref('')

// Views and expressions (for reference sheet)
const selectedViews = ref<string[]>(['front'])
const selectedExpressions = ref<string[]>(['neutral'])

// Full body specific fields
const fullBodyPose = ref<'standing' | 'idle' | 'action'>('standing')
const fullBodyExpression = ref<Expression>('neutral')
const fullBodyBackground = ref<'solid_white' | 'solid_green' | 'solid_blue' | 'gradient'>('solid_white')

/** Generation settings */
const seed = ref<number | undefined>(undefined)
const useSeed = ref(false)

/** Art style options */
const artStyleOptions: { value: ArtStyle; label: string }[] = [
  { value: 'anime', label: 'Anime' },
  { value: 'manga', label: 'Manga' },
  { value: 'visual_novel', label: 'Visual Novel' },
  { value: 'semi_realistic', label: 'Semi-Realistic' },
  { value: 'painterly', label: 'Painterly' },
  { value: 'cel_shaded', label: 'Cel-Shaded' },
  { value: 'watercolor', label: 'Watercolor' },
  { value: 'line_art', label: 'Line Art' }
]

/** Gender options */
const genderOptions = [
  { value: '', label: 'Not specified' },
  { value: 'male', label: 'Male' },
  { value: 'female', label: 'Female' },
  { value: 'non_binary', label: 'Non-Binary' },
  { value: 'other', label: 'Other' }
]

/** Age group options */
const ageGroupOptions = [
  { value: 'child', label: 'Child' },
  { value: 'teen', label: 'Teen' },
  { value: 'young_adult', label: 'Young Adult' },
  { value: 'adult', label: 'Adult' },
  { value: 'middle_aged', label: 'Middle-Aged' },
  { value: 'elderly', label: 'Elderly' }
]

/** Body type options */
const bodyTypeOptions = [
  { value: 'slim', label: 'Slim' },
  { value: 'average', label: 'Average' },
  { value: 'athletic', label: 'Athletic' },
  { value: 'muscular', label: 'Muscular' },
  { value: 'heavyset', label: 'Heavyset' }
]

/** Height options */
const heightOptions = [
  { value: 'short', label: 'Short' },
  { value: 'average', label: 'Average' },
  { value: 'tall', label: 'Tall' }
]

/** Hair length options */
const hairLengthOptions = [
  { value: 'bald', label: 'Bald' },
  { value: 'very_short', label: 'Very Short' },
  { value: 'short', label: 'Short' },
  { value: 'medium', label: 'Medium' },
  { value: 'long', label: 'Long' },
  { value: 'very_long', label: 'Very Long' }
]

/** Outfit style options */
const outfitStyleOptions = [
  { value: 'casual', label: 'Casual' },
  { value: 'formal', label: 'Formal' },
  { value: 'school', label: 'School' },
  { value: 'fantasy', label: 'Fantasy' },
  { value: 'sci_fi', label: 'Sci-Fi' },
  { value: 'historical', label: 'Historical' },
  { value: 'custom', label: 'Custom' }
]

/** View options */
const viewOptions = [
  { value: 'front', label: 'Front View' },
  { value: 'three_quarter', label: 'Three-Quarter View' },
  { value: 'side', label: 'Side View' },
  { value: 'back', label: 'Back View' }
]

/** Expression options */
const expressionOptions: { value: Expression; label: string }[] = [
  { value: 'neutral', label: 'Neutral' },
  { value: 'happy', label: 'Happy' },
  { value: 'sad', label: 'Sad' },
  { value: 'angry', label: 'Angry' },
  { value: 'surprised', label: 'Surprised' },
  { value: 'embarrassed', label: 'Embarrassed' },
  { value: 'determined', label: 'Determined' },
  { value: 'thinking', label: 'Thinking' }
]

/** Quality modifier options */
const qualityOptions = [
  { value: 'high_detail', label: 'High Detail' },
  { value: 'sharp_focus', label: 'Sharp Focus' },
  { value: 'clean_lines', label: 'Clean Lines' },
  { value: 'smooth_shading', label: 'Smooth Shading' },
  { value: 'vibrant_colors', label: 'Vibrant Colors' },
  { value: 'soft_lighting', label: 'Soft Lighting' }
]

/** Full body pose options */
const poseOptions = [
  { value: 'standing', label: 'Standing' },
  { value: 'idle', label: 'Idle/Relaxed' },
  { value: 'action', label: 'Action Pose' }
]

/** Background type options for full body */
const backgroundOptions = [
  { value: 'solid_white', label: 'Solid White (Recommended)' },
  { value: 'solid_green', label: 'Green Screen' },
  { value: 'solid_blue', label: 'Blue Screen' },
  { value: 'gradient', label: 'Simple Gradient' }
]

/** Whether the character already has a reference sheet */
const hasExistingReference = computed(() => !!props.character.referenceSheetAsset)

/** Existing reference sheet URL */
const existingReferenceUrl = computed(() => {
  if (props.character.referenceSheetAsset?.path) {
    // Use custom asset:// protocol which is handled by main process
    return `asset://project/${props.character.referenceSheetAsset.path}`
  }
  return null
})

/** Check if form is valid */
const isFormValid = computed(() => {
  return hairColor.value.trim() !== '' &&
         hairStyle.value.trim() !== '' &&
         eyeColor.value.trim() !== ''
})

/** Reset form to defaults */
function resetForm(): void {
  artStyle.value = 'anime'
  qualityModifiers.value = ['high_detail', 'clean_lines']
  gender.value = ''
  ageGroup.value = 'young_adult'
  bodyType.value = 'average'
  height.value = 'average'
  hairColor.value = ''
  hairStyle.value = ''
  hairLength.value = 'medium'
  eyeColor.value = ''
  skinTone.value = ''
  distinguishingFeatures.value = ''
  accessories.value = ''
  outfitStyle.value = 'casual'
  topwear.value = ''
  bottomwear.value = ''
  footwear.value = ''
  selectedViews.value = ['front']
  selectedExpressions.value = ['neutral']
  fullBodyPose.value = 'standing'
  fullBodyExpression.value = 'neutral'
  fullBodyBackground.value = 'solid_white'
  seed.value = undefined
  useSeed.value = false
}

/** Generate random seed */
function generateRandomSeed(): void {
  seed.value = Math.floor(Math.random() * 2147483647)
  useSeed.value = true
}

/** Build character description from form */
function buildCharacterDescription(): CharacterReferencePromptParams['character'] {
  const characterDesc: CharacterReferencePromptParams['character'] = {
    name: props.character.name,
    ageGroup: ageGroup.value,
    hairColor: hairColor.value.trim(),
    hairStyle: hairStyle.value.trim(),
    eyeColor: eyeColor.value.trim()
  }

  // Add optional fields if provided
  if (gender.value) {
    characterDesc.gender = gender.value as 'male' | 'female' | 'non_binary' | 'other'
  }
  if (bodyType.value !== 'average') {
    characterDesc.bodyType = bodyType.value
  }
  if (height.value !== 'average') {
    characterDesc.height = height.value
  }
  if (hairLength.value !== 'medium') {
    characterDesc.hairLength = hairLength.value
  }
  if (skinTone.value.trim()) {
    characterDesc.skinTone = skinTone.value.trim()
  }
  if (distinguishingFeatures.value.trim()) {
    characterDesc.distinguishingFeatures = distinguishingFeatures.value.split(',').map(s => s.trim()).filter(Boolean)
  }
  if (accessories.value.trim()) {
    characterDesc.accessories = accessories.value.split(',').map(s => s.trim()).filter(Boolean)
  }

  // Add outfit if any clothing specified
  if (topwear.value.trim() || bottomwear.value.trim() || footwear.value.trim()) {
    characterDesc.defaultOutfit = {
      name: `${props.character.name}'s outfit`,
      style: outfitStyle.value,
      topwear: topwear.value.trim() || undefined,
      bottomwear: bottomwear.value.trim() || undefined,
      footwear: footwear.value.trim() || undefined
    }
  }

  return characterDesc
}

/** Build reference sheet prompt params */
function buildReferenceParams(): CharacterReferencePromptParams {
  const params: CharacterReferencePromptParams = {
    type: 'character_reference',
    style: artStyle.value,
    character: buildCharacterDescription()
  }

  // Add optional arrays - use spread to convert Vue reactive arrays to plain arrays
  if (qualityModifiers.value.length > 0) {
    params.qualityModifiers = [...qualityModifiers.value] as CharacterReferencePromptParams['qualityModifiers']
  }
  if (selectedViews.value.length > 0) {
    params.views = [...selectedViews.value] as CharacterReferencePromptParams['views']
  }
  if (selectedExpressions.value.length > 0) {
    params.expressions = [...selectedExpressions.value] as CharacterReferencePromptParams['expressions']
  }

  // Return a plain object copy to ensure no Vue reactivity proxies leak through IPC
  return JSON.parse(JSON.stringify(params))
}

/** Build full body sprite prompt params */
function buildFullBodyParams(): CharacterFullBodyPromptParams {
  const params: CharacterFullBodyPromptParams = {
    type: 'character_full_body',
    style: artStyle.value,
    character: buildCharacterDescription(),
    pose: fullBodyPose.value,
    expression: fullBodyExpression.value,
    backgroundType: fullBodyBackground.value
  }

  // Add optional quality modifiers
  if (qualityModifiers.value.length > 0) {
    params.qualityModifiers = [...qualityModifiers.value] as CharacterFullBodyPromptParams['qualityModifiers']
  }

  // Return a plain object copy to ensure no Vue reactivity proxies leak through IPC
  return JSON.parse(JSON.stringify(params))
}

/** Handle generate reference sheet */
function handleGenerateReference(): void {
  if (!isFormValid.value) return

  const params = buildReferenceParams()
  const settings: Record<string, unknown> = {}

  if (useSeed.value && seed.value !== undefined) {
    settings.seed = seed.value
  }

  emit('generate', params, Object.keys(settings).length > 0 ? settings : undefined)
}

/** Handle generate full body sprite */
function handleGenerateFullBody(): void {
  if (!isFormValid.value) return

  const params = buildFullBodyParams()
  const settings: Record<string, unknown> = {}

  if (useSeed.value && seed.value !== undefined) {
    settings.seed = seed.value
  }

  emit('generate', params, Object.keys(settings).length > 0 ? settings : undefined)
}

/** Handle cancel */
function handleCancel(): void {
  emit('cancel')
}

/** Watch for seed checkbox changes */
watch(useSeed, (useIt) => {
  if (useIt && seed.value === undefined) {
    generateRandomSeed()
  }
})

/** Pre-populate form from existing version's prompt params */
function populateFromExistingParams(): void {
  const existingParams = props.character.currentVersion?.parsedPromptParams
  if (!existingParams) return

  // Extract character description (works for both reference and full body)
  const charDesc = extractCharacterDescription(existingParams)
  if (!charDesc) return

  // Style from base params
  if (existingParams.style) {
    artStyle.value = existingParams.style
  }
  if (existingParams.qualityModifiers) {
    qualityModifiers.value = [...existingParams.qualityModifiers]
  }

  // Character description
  if (charDesc.gender) {
    gender.value = charDesc.gender
  }
  if (charDesc.ageGroup) {
    ageGroup.value = charDesc.ageGroup
  }
  if (charDesc.bodyType) {
    bodyType.value = charDesc.bodyType
  }
  if (charDesc.height) {
    height.value = charDesc.height
  }
  if (charDesc.hairColor) {
    hairColor.value = charDesc.hairColor
  }
  if (charDesc.hairStyle) {
    hairStyle.value = charDesc.hairStyle
  }
  if (charDesc.hairLength) {
    hairLength.value = charDesc.hairLength
  }
  if (charDesc.eyeColor) {
    eyeColor.value = charDesc.eyeColor
  }
  if (charDesc.skinTone) {
    skinTone.value = charDesc.skinTone
  }
  if (charDesc.distinguishingFeatures?.length) {
    distinguishingFeatures.value = charDesc.distinguishingFeatures.join(', ')
  }
  if (charDesc.accessories?.length) {
    accessories.value = charDesc.accessories.join(', ')
  }

  // Outfit
  if (charDesc.defaultOutfit) {
    if (charDesc.defaultOutfit.style) {
      outfitStyle.value = charDesc.defaultOutfit.style
    }
    if (charDesc.defaultOutfit.topwear) {
      topwear.value = charDesc.defaultOutfit.topwear
    }
    if (charDesc.defaultOutfit.bottomwear) {
      bottomwear.value = charDesc.defaultOutfit.bottomwear
    }
    if (charDesc.defaultOutfit.footwear) {
      footwear.value = charDesc.defaultOutfit.footwear
    }
  }

  // Reference-specific params
  if (existingParams.type === 'character_reference') {
    const refParams = existingParams as CharacterReferencePromptParams
    if (refParams.views?.length) {
      selectedViews.value = [...refParams.views]
    }
    if (refParams.expressions?.length) {
      selectedExpressions.value = [...refParams.expressions]
    }
  }

  // Full body-specific params
  if (existingParams.type === 'character_full_body') {
    const fbParams = existingParams as CharacterFullBodyPromptParams
    if (fbParams.pose) {
      fullBodyPose.value = fbParams.pose
    }
    if (fbParams.expression) {
      fullBodyExpression.value = fbParams.expression
    }
    if (fbParams.backgroundType) {
      fullBodyBackground.value = fbParams.backgroundType
    }
  }
}

/** Watch for character changes and pre-populate form */
watch(() => props.character.currentVersion?.id, () => {
  populateFromExistingParams()
}, { immediate: true })

/** Also populate on mount */
onMounted(() => {
  populateFromExistingParams()
})
</script>

<template>
  <div class="space-y-6">
    <!-- Header -->
    <div class="flex items-center justify-between">
      <h3 class="text-lg font-semibold">Reference Sheet Generator</h3>
      <button
        type="button"
        class="btn btn-ghost btn-sm"
        @click="resetForm"
      >
        Reset
      </button>
    </div>

    <!-- Existing reference info -->
    <div v-if="hasExistingReference" class="alert alert-info">
      <svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
      </svg>
      <div>
        <p>
          <strong>Existing {{ character.currentVersion?.parsedPromptParams?.type === 'character_full_body' ? 'Full Body' : 'Reference' }} found.</strong>
          Form pre-populated with saved attributes.
        </p>
        <p class="text-sm opacity-80 mt-1">
          You can generate the other type using the same character details, or modify and regenerate.
        </p>
      </div>
    </div>

    <!-- Current reference preview -->
    <div v-if="existingReferenceUrl" class="flex justify-center">
      <div class="w-48 h-48 rounded-lg overflow-hidden bg-base-300">
        <img
          :src="existingReferenceUrl"
          alt="Current reference sheet"
          class="w-full h-full object-cover"
        />
      </div>
    </div>

    <!-- Art Style Section -->
    <div class="card bg-base-200">
      <div class="card-body p-4">
        <h4 class="font-medium mb-3">Art Style</h4>
        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div class="form-control">
            <label class="label">
              <span class="label-text">Style</span>
            </label>
            <select v-model="artStyle" class="select select-bordered w-full" :disabled="isGenerating">
              <option v-for="opt in artStyleOptions" :key="opt.value" :value="opt.value">
                {{ opt.label }}
              </option>
            </select>
          </div>
          <div class="form-control">
            <label class="label">
              <span class="label-text">Quality Modifiers</span>
            </label>
            <div class="flex flex-wrap gap-2">
              <label
                v-for="opt in qualityOptions"
                :key="opt.value"
                class="label cursor-pointer gap-2"
              >
                <input
                  type="checkbox"
                  :value="opt.value"
                  v-model="qualityModifiers"
                  class="checkbox checkbox-sm"
                  :disabled="isGenerating"
                />
                <span class="label-text text-sm">{{ opt.label }}</span>
              </label>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- Character Description Section -->
    <div class="card bg-base-200">
      <div class="card-body p-4">
        <h4 class="font-medium mb-3">Character Description</h4>
        <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
          <!-- Gender -->
          <div class="form-control">
            <label class="label">
              <span class="label-text">Gender</span>
            </label>
            <select v-model="gender" class="select select-bordered w-full" :disabled="isGenerating">
              <option v-for="opt in genderOptions" :key="opt.value" :value="opt.value">
                {{ opt.label }}
              </option>
            </select>
          </div>

          <!-- Age Group -->
          <div class="form-control">
            <label class="label">
              <span class="label-text">Age Group</span>
            </label>
            <select v-model="ageGroup" class="select select-bordered w-full" :disabled="isGenerating">
              <option v-for="opt in ageGroupOptions" :key="opt.value" :value="opt.value">
                {{ opt.label }}
              </option>
            </select>
          </div>

          <!-- Body Type -->
          <div class="form-control">
            <label class="label">
              <span class="label-text">Body Type</span>
            </label>
            <select v-model="bodyType" class="select select-bordered w-full" :disabled="isGenerating">
              <option v-for="opt in bodyTypeOptions" :key="opt.value" :value="opt.value">
                {{ opt.label }}
              </option>
            </select>
          </div>

          <!-- Height -->
          <div class="form-control">
            <label class="label">
              <span class="label-text">Height</span>
            </label>
            <select v-model="height" class="select select-bordered w-full" :disabled="isGenerating">
              <option v-for="opt in heightOptions" :key="opt.value" :value="opt.value">
                {{ opt.label }}
              </option>
            </select>
          </div>

          <!-- Skin Tone -->
          <div class="form-control">
            <label class="label">
              <span class="label-text">Skin Tone</span>
            </label>
            <input
              v-model="skinTone"
              type="text"
              placeholder="e.g., fair, olive, tan"
              class="input input-bordered w-full"
              :disabled="isGenerating"
            />
          </div>
        </div>
      </div>
    </div>

    <!-- Hair Section -->
    <div class="card bg-base-200">
      <div class="card-body p-4">
        <h4 class="font-medium mb-3">Hair</h4>
        <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div class="form-control">
            <label class="label">
              <span class="label-text">Hair Color <span class="text-error">*</span></span>
            </label>
            <input
              v-model="hairColor"
              type="text"
              placeholder="e.g., blonde, dark brown, silver"
              class="input input-bordered w-full"
              :class="{ 'input-error': !hairColor.trim() }"
              :disabled="isGenerating"
            />
          </div>

          <div class="form-control">
            <label class="label">
              <span class="label-text">Hair Style <span class="text-error">*</span></span>
            </label>
            <input
              v-model="hairStyle"
              type="text"
              placeholder="e.g., long wavy, short spiky"
              class="input input-bordered w-full"
              :class="{ 'input-error': !hairStyle.trim() }"
              :disabled="isGenerating"
            />
          </div>

          <div class="form-control">
            <label class="label">
              <span class="label-text">Hair Length</span>
            </label>
            <select v-model="hairLength" class="select select-bordered w-full" :disabled="isGenerating">
              <option v-for="opt in hairLengthOptions" :key="opt.value" :value="opt.value">
                {{ opt.label }}
              </option>
            </select>
          </div>
        </div>
      </div>
    </div>

    <!-- Eyes Section -->
    <div class="card bg-base-200">
      <div class="card-body p-4">
        <h4 class="font-medium mb-3">Eyes</h4>
        <div class="form-control max-w-md">
          <label class="label">
            <span class="label-text">Eye Color <span class="text-error">*</span></span>
          </label>
          <input
            v-model="eyeColor"
            type="text"
            placeholder="e.g., blue, amber, heterochromatic"
            class="input input-bordered w-full"
            :class="{ 'input-error': !eyeColor.trim() }"
            :disabled="isGenerating"
          />
        </div>
      </div>
    </div>

    <!-- Outfit Section -->
    <div class="card bg-base-200">
      <div class="card-body p-4">
        <h4 class="font-medium mb-3">Default Outfit</h4>
        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div class="form-control">
            <label class="label">
              <span class="label-text">Style</span>
            </label>
            <select v-model="outfitStyle" class="select select-bordered w-full" :disabled="isGenerating">
              <option v-for="opt in outfitStyleOptions" :key="opt.value" :value="opt.value">
                {{ opt.label }}
              </option>
            </select>
          </div>

          <div class="form-control">
            <label class="label">
              <span class="label-text">Top</span>
            </label>
            <input
              v-model="topwear"
              type="text"
              placeholder="e.g., white t-shirt, blazer"
              class="input input-bordered w-full"
              :disabled="isGenerating"
            />
          </div>

          <div class="form-control">
            <label class="label">
              <span class="label-text">Bottom</span>
            </label>
            <input
              v-model="bottomwear"
              type="text"
              placeholder="e.g., blue jeans, skirt"
              class="input input-bordered w-full"
              :disabled="isGenerating"
            />
          </div>

          <div class="form-control">
            <label class="label">
              <span class="label-text">Footwear</span>
            </label>
            <input
              v-model="footwear"
              type="text"
              placeholder="e.g., sneakers, boots"
              class="input input-bordered w-full"
              :disabled="isGenerating"
            />
          </div>
        </div>
      </div>
    </div>

    <!-- Additional Details Section -->
    <div class="card bg-base-200">
      <div class="card-body p-4">
        <h4 class="font-medium mb-3">Additional Details</h4>
        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div class="form-control">
            <label class="label">
              <span class="label-text">Distinguishing Features</span>
            </label>
            <input
              v-model="distinguishingFeatures"
              type="text"
              placeholder="Comma-separated: scar, mole, tattoo"
              class="input input-bordered w-full"
              :disabled="isGenerating"
            />
          </div>

          <div class="form-control">
            <label class="label">
              <span class="label-text">Accessories</span>
            </label>
            <input
              v-model="accessories"
              type="text"
              placeholder="Comma-separated: glasses, earrings"
              class="input input-bordered w-full"
              :disabled="isGenerating"
            />
          </div>
        </div>
      </div>
    </div>

    <!-- Views and Expressions (for Reference Sheet) -->
    <div class="card bg-base-200">
      <div class="card-body p-4">
        <h4 class="font-medium mb-3">Reference Sheet Options</h4>
        <p class="text-sm opacity-70 mb-3">These settings apply to reference sheet generation only.</p>
        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div class="form-control">
            <label class="label">
              <span class="label-text">Character Views</span>
            </label>
            <div class="flex flex-wrap gap-2">
              <label
                v-for="opt in viewOptions"
                :key="opt.value"
                class="label cursor-pointer gap-2"
              >
                <input
                  type="checkbox"
                  :value="opt.value"
                  v-model="selectedViews"
                  class="checkbox checkbox-sm"
                  :disabled="isGenerating"
                />
                <span class="label-text text-sm">{{ opt.label }}</span>
              </label>
            </div>
          </div>

          <div class="form-control">
            <label class="label">
              <span class="label-text">Expressions</span>
            </label>
            <div class="flex flex-wrap gap-2">
              <label
                v-for="opt in expressionOptions"
                :key="opt.value"
                class="label cursor-pointer gap-2"
              >
                <input
                  type="checkbox"
                  :value="opt.value"
                  v-model="selectedExpressions"
                  class="checkbox checkbox-sm"
                  :disabled="isGenerating"
                />
                <span class="label-text text-sm">{{ opt.label }}</span>
              </label>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- Full Body Sprite Options -->
    <div class="card bg-base-200">
      <div class="card-body p-4">
        <h4 class="font-medium mb-3">Full Body Sprite Options</h4>
        <p class="text-sm opacity-70 mb-3">These settings apply to full body sprite generation. The solid background makes it easy to remove for transparent sprites.</p>
        <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div class="form-control">
            <label class="label">
              <span class="label-text">Pose</span>
            </label>
            <select v-model="fullBodyPose" class="select select-bordered w-full" :disabled="isGenerating">
              <option v-for="opt in poseOptions" :key="opt.value" :value="opt.value">
                {{ opt.label }}
              </option>
            </select>
          </div>

          <div class="form-control">
            <label class="label">
              <span class="label-text">Expression</span>
            </label>
            <select v-model="fullBodyExpression" class="select select-bordered w-full" :disabled="isGenerating">
              <option v-for="opt in expressionOptions" :key="opt.value" :value="opt.value">
                {{ opt.label }}
              </option>
            </select>
          </div>

          <div class="form-control">
            <label class="label">
              <span class="label-text">Background</span>
            </label>
            <select v-model="fullBodyBackground" class="select select-bordered w-full" :disabled="isGenerating">
              <option v-for="opt in backgroundOptions" :key="opt.value" :value="opt.value">
                {{ opt.label }}
              </option>
            </select>
          </div>
        </div>
      </div>
    </div>

    <!-- Generation Settings -->
    <div class="collapse collapse-arrow bg-base-200 rounded-lg">
      <input type="checkbox" />
      <div class="collapse-title font-medium">
        Advanced Settings
      </div>
      <div class="collapse-content">
        <div class="form-control">
          <label class="label cursor-pointer justify-start gap-3">
            <input
              v-model="useSeed"
              type="checkbox"
              class="checkbox checkbox-sm"
              :disabled="isGenerating"
            />
            <span class="label-text">Use specific seed for reproducibility</span>
          </label>
        </div>
        <div v-if="useSeed" class="flex gap-2 mt-2">
          <input
            v-model.number="seed"
            type="number"
            placeholder="Seed value"
            class="input input-bordered input-sm flex-1"
            :disabled="isGenerating"
          />
          <button
            type="button"
            class="btn btn-ghost btn-sm"
            :disabled="isGenerating"
            @click="generateRandomSeed"
          >
            Random
          </button>
        </div>
      </div>
    </div>

    <!-- Actions -->
    <div class="flex flex-col gap-4 pt-4 border-t border-base-300">
      <div class="flex flex-col sm:flex-row justify-end gap-2">
        <button
          type="button"
          class="btn btn-ghost"
          :disabled="isGenerating"
          @click="handleCancel"
        >
          Cancel
        </button>
        <button
          type="button"
          class="btn btn-secondary"
          :disabled="isGenerating || !isFormValid"
          @click="handleGenerateFullBody"
        >
          <span v-if="isGenerating" class="loading loading-spinner loading-sm"></span>
          <svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
          </svg>
          {{ isGenerating ? 'Generating...' : 'Generate Full Body' }}
        </button>
        <button
          type="button"
          class="btn btn-primary"
          :disabled="isGenerating || !isFormValid"
          @click="handleGenerateReference"
        >
          <span v-if="isGenerating" class="loading loading-spinner loading-sm"></span>
          <svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
          </svg>
          {{ isGenerating ? 'Generating...' : 'Generate Reference' }}
        </button>
      </div>
      <p class="text-xs opacity-60 text-right">
        <strong>Full Body:</strong> Single sprite with solid background for transparency.
        <strong>Reference:</strong> Multi-view concept sheet.
      </p>
    </div>
  </div>
</template>
