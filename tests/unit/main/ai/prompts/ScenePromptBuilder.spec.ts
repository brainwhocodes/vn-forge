/**
 * ScenePromptBuilder Unit Tests
 */

import { describe, it, expect } from 'vitest'
import {
  ScenePromptBuilder,
  createScenePromptBuilder
} from '../../../../../src/main/ai/prompts/ScenePromptBuilder'
import type { ScenePromptParams } from '../../../../../src/shared/types'

describe('ScenePromptBuilder', () => {
  const createMinimalParams = (): ScenePromptParams => ({
    type: 'scene',
    style: 'anime',
    scene: {
      name: 'Test Scene',
      locationType: 'interior_home',
      setting: 'A cozy living room with warm lighting'
    }
  })

  describe('build', () => {
    it('should build a prompt from minimal parameters', () => {
      const builder = createScenePromptBuilder()
      const params = createMinimalParams()

      const result = builder.build(params)

      expect(result.prompt).toContain('anime art style')
      expect(result.prompt).toContain('background illustration')
      expect(result.prompt).toContain('interior home scene')
      expect(result.prompt).toContain('A cozy living room')
      expect(result.negativePrompt).toContain('characters')
      expect(result.negativePrompt).toContain('people')
      expect(result.metadata.promptType).toBe('scene')
      expect(result.metadata.paramHash).toBeDefined()
    })

    it('should include quality modifiers when provided', () => {
      const builder = new ScenePromptBuilder()
      const params: ScenePromptParams = {
        ...createMinimalParams(),
        qualityModifiers: ['high_detail', 'sharp_focus']
      }

      const result = builder.build(params)

      expect(result.prompt).toContain('high_detail')
      expect(result.prompt).toContain('sharp_focus')
    })

    it('should include time of day', () => {
      const builder = new ScenePromptBuilder()
      const params: ScenePromptParams = {
        ...createMinimalParams(),
        timeOfDay: 'sunset'
      }

      const result = builder.build(params)

      expect(result.prompt).toContain('sunset lighting')
      expect(result.prompt).toContain('orange and red sky')
    })

    it('should include weather', () => {
      const builder = new ScenePromptBuilder()
      const params: ScenePromptParams = {
        ...createMinimalParams(),
        weather: 'rainy'
      }

      const result = builder.build(params)

      expect(result.prompt).toContain('rainy weather')
      expect(result.prompt).toContain('rain drops')
    })

    it('should include mood', () => {
      const builder = new ScenePromptBuilder()
      const params: ScenePromptParams = {
        ...createMinimalParams(),
        mood: 'mysterious'
      }

      const result = builder.build(params)

      expect(result.prompt).toContain('mysterious atmosphere')
    })

    it('should include scene elements', () => {
      const builder = new ScenePromptBuilder()
      const params: ScenePromptParams = {
        ...createMinimalParams(),
        scene: {
          ...createMinimalParams().scene,
          elements: ['fireplace', 'bookshelf', 'armchair']
        }
      }

      const result = builder.build(params)

      expect(result.prompt).toContain('featuring fireplace')
      expect(result.prompt).toContain('bookshelf')
      expect(result.prompt).toContain('armchair')
    })

    it('should include perspective', () => {
      const builder = new ScenePromptBuilder()
      const params: ScenePromptParams = {
        ...createMinimalParams(),
        scene: {
          ...createMinimalParams().scene,
          perspective: 'low_angle'
        }
      }

      const result = builder.build(params)

      expect(result.prompt).toContain('low angle perspective')
    })

    it('should include depth of field', () => {
      const builder = new ScenePromptBuilder()
      const params: ScenePromptParams = {
        ...createMinimalParams(),
        scene: {
          ...createMinimalParams().scene,
          depth: 'shallow'
        }
      }

      const result = builder.build(params)

      expect(result.prompt).toContain('shallow depth of field')
    })

    it('should include lighting when provided', () => {
      const builder = new ScenePromptBuilder()
      const params: ScenePromptParams = {
        ...createMinimalParams(),
        lighting: 'ambient'
      }

      const result = builder.build(params)

      expect(result.prompt).toContain('ambient lighting')
    })

    it('should include color palette when provided', () => {
      const builder = new ScenePromptBuilder()
      const params: ScenePromptParams = {
        ...createMinimalParams(),
        colorPalette: 'cool'
      }

      const result = builder.build(params)

      expect(result.prompt).toContain('cool color palette')
    })

    it('should throw on invalid parameters', () => {
      const builder = new ScenePromptBuilder()
      const invalidParams = {
        type: 'scene',
        style: 'anime',
        scene: {
          name: 'Test',
          locationType: 'invalid_location',
          setting: 'Test'
        }
      }

      expect(() => builder.build(invalidParams as ScenePromptParams)).toThrow()
    })
  })

  describe('buildFromInput', () => {
    it('should validate and build from unknown input', () => {
      const builder = new ScenePromptBuilder()
      const input = createMinimalParams()

      const result = builder.buildFromInput(input)

      expect(result.prompt).toBeDefined()
      expect(result.metadata.promptType).toBe('scene')
    })

    it('should throw on invalid input', () => {
      const builder = new ScenePromptBuilder()

      expect(() => builder.buildFromInput({ invalid: 'data' })).toThrow()
    })
  })

  describe('Location types', () => {
    const locations = [
      { type: 'interior_home', expected: 'interior home scene' },
      { type: 'interior_school', expected: 'interior school scene' },
      { type: 'interior_office', expected: 'interior office scene' },
      { type: 'interior_shop', expected: 'interior shop scene' },
      { type: 'interior_restaurant', expected: 'interior restaurant' },
      { type: 'interior_fantasy', expected: 'interior fantasy location' },
      { type: 'exterior_urban', expected: 'exterior urban cityscape' },
      { type: 'exterior_suburban', expected: 'exterior suburban' },
      { type: 'exterior_rural', expected: 'exterior rural scene' },
      { type: 'exterior_nature', expected: 'exterior natural landscape' },
      { type: 'exterior_fantasy', expected: 'exterior fantasy landscape' },
      { type: 'abstract', expected: 'abstract background' }
    ] as const

    it.each(locations)('should handle $type location type', ({ type, expected }) => {
      const builder = new ScenePromptBuilder()
      const params: ScenePromptParams = {
        type: 'scene',
        style: 'anime',
        scene: {
          name: 'Test',
          locationType: type,
          setting: 'Test setting'
        }
      }

      const result = builder.build(params)

      expect(result.prompt).toContain(expected)
    })
  })

  describe('Art styles', () => {
    const styles = [
      { style: 'anime', expected: 'anime art style' },
      { style: 'manga', expected: 'manga art style' },
      { style: 'visual_novel', expected: 'visual novel background' },
      { style: 'semi_realistic', expected: 'semi-realistic art style' },
      { style: 'painterly', expected: 'painterly art style' },
      { style: 'cel_shaded', expected: 'cel-shaded art style' },
      { style: 'watercolor', expected: 'watercolor art style' },
      { style: 'line_art', expected: 'architectural line art' }
    ] as const

    it.each(styles)('should generate prompt for $style style', ({ style, expected }) => {
      const builder = new ScenePromptBuilder()
      const params: ScenePromptParams = {
        ...createMinimalParams(),
        style
      }

      const result = builder.build(params)

      expect(result.prompt).toContain(expected)
    })
  })

  describe('Time of day', () => {
    const times = [
      { time: 'dawn', expected: 'dawn lighting' },
      { time: 'morning', expected: 'morning light' },
      { time: 'noon', expected: 'midday lighting' },
      { time: 'afternoon', expected: 'afternoon light' },
      { time: 'sunset', expected: 'sunset lighting' },
      { time: 'dusk', expected: 'dusk lighting' },
      { time: 'evening', expected: 'evening lighting' },
      { time: 'night', expected: 'night scene' },
      { time: 'midnight', expected: 'midnight scene' }
    ] as const

    it.each(times)('should include $time time of day', ({ time, expected }) => {
      const builder = new ScenePromptBuilder()
      const params: ScenePromptParams = {
        ...createMinimalParams(),
        timeOfDay: time
      }

      const result = builder.build(params)

      expect(result.prompt).toContain(expected)
    })
  })

  describe('Weather conditions', () => {
    const weathers = [
      { weather: 'clear', expected: 'clear sky' },
      { weather: 'cloudy', expected: 'partly cloudy' },
      { weather: 'overcast', expected: 'overcast sky' },
      { weather: 'rainy', expected: 'rainy weather' },
      { weather: 'stormy', expected: 'stormy weather' },
      { weather: 'snowy', expected: 'snowy weather' },
      { weather: 'foggy', expected: 'foggy atmosphere' },
      { weather: 'windy', expected: 'windy conditions' }
    ] as const

    it.each(weathers)('should include $weather weather', ({ weather, expected }) => {
      const builder = new ScenePromptBuilder()
      const params: ScenePromptParams = {
        ...createMinimalParams(),
        weather
      }

      const result = builder.build(params)

      expect(result.prompt).toContain(expected)
    })
  })

  describe('Mood', () => {
    const moods = [
      { mood: 'peaceful', expected: 'peaceful atmosphere' },
      { mood: 'cheerful', expected: 'cheerful atmosphere' },
      { mood: 'romantic', expected: 'romantic atmosphere' },
      { mood: 'melancholic', expected: 'melancholic atmosphere' },
      { mood: 'tense', expected: 'tense atmosphere' },
      { mood: 'mysterious', expected: 'mysterious atmosphere' },
      { mood: 'ominous', expected: 'ominous atmosphere' },
      { mood: 'energetic', expected: 'energetic atmosphere' },
      { mood: 'nostalgic', expected: 'nostalgic atmosphere' }
    ] as const

    it.each(moods)('should include $mood mood', ({ mood, expected }) => {
      const builder = new ScenePromptBuilder()
      const params: ScenePromptParams = {
        ...createMinimalParams(),
        mood
      }

      const result = builder.build(params)

      expect(result.prompt).toContain(expected)
    })
  })

  describe('Aspect ratio recommendation', () => {
    it('should recommend 16:9 for interior scenes', () => {
      const builder = new ScenePromptBuilder()
      const params: ScenePromptParams = {
        ...createMinimalParams(),
        scene: {
          name: 'Test',
          locationType: 'interior_home',
          setting: 'Test'
        }
      }

      const result = builder.build(params)

      expect(result.recommendedAspectRatio).toBe('16:9')
    })

    it('should recommend 16:9 for exterior scenes', () => {
      const builder = new ScenePromptBuilder()
      const params: ScenePromptParams = {
        ...createMinimalParams(),
        scene: {
          name: 'Test',
          locationType: 'exterior_nature',
          setting: 'Test'
        }
      }

      const result = builder.build(params)

      expect(result.recommendedAspectRatio).toBe('16:9')
    })

    it('should recommend 9:16 for worm eye perspective', () => {
      const builder = new ScenePromptBuilder()
      const params: ScenePromptParams = {
        ...createMinimalParams(),
        scene: {
          name: 'Test',
          locationType: 'exterior_urban',
          setting: 'Test',
          perspective: 'worm_eye'
        }
      }

      const result = builder.build(params)

      expect(result.recommendedAspectRatio).toBe('9:16')
    })

    it('should recommend 1:1 for abstract scenes', () => {
      const builder = new ScenePromptBuilder()
      const params: ScenePromptParams = {
        ...createMinimalParams(),
        scene: {
          name: 'Test',
          locationType: 'abstract',
          setting: 'Test'
        }
      }

      const result = builder.build(params)

      expect(result.recommendedAspectRatio).toBe('1:1')
    })
  })

  describe('Hash generation', () => {
    it('should generate consistent hashes for same parameters', () => {
      const builder = new ScenePromptBuilder()
      const params = createMinimalParams()

      const result1 = builder.build(params)
      const result2 = builder.build(params)

      expect(result1.metadata.paramHash).toBe(result2.metadata.paramHash)
    })

    it('should generate different hashes for different parameters', () => {
      const builder = new ScenePromptBuilder()
      const params1 = createMinimalParams()
      const params2: ScenePromptParams = {
        ...createMinimalParams(),
        mood: 'mysterious'
      }

      const result1 = builder.build(params1)
      const result2 = builder.build(params2)

      expect(result1.metadata.paramHash).not.toBe(result2.metadata.paramHash)
    })
  })

  describe('Negative prompt', () => {
    it('should exclude characters and people', () => {
      const builder = new ScenePromptBuilder()
      const params = createMinimalParams()

      const result = builder.build(params)

      expect(result.negativePrompt).toContain('characters')
      expect(result.negativePrompt).toContain('people')
      expect(result.negativePrompt).toContain('humans')
    })

    it('should include quality negatives', () => {
      const builder = new ScenePromptBuilder()
      const params = createMinimalParams()

      const result = builder.build(params)

      expect(result.negativePrompt).toContain('low quality')
      expect(result.negativePrompt).toContain('blurry')
      expect(result.negativePrompt).toContain('watermark')
    })
  })

  describe('createScenePromptBuilder factory', () => {
    it('should create a new builder instance', () => {
      const builder = createScenePromptBuilder()

      expect(builder).toBeInstanceOf(ScenePromptBuilder)
    })
  })
})
