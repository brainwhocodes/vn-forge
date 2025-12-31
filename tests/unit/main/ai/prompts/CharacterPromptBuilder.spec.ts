/**
 * CharacterPromptBuilder Unit Tests
 */

import { describe, it, expect } from 'vitest'
import {
  CharacterPromptBuilder,
  createCharacterPromptBuilder
} from '../../../../../src/main/ai/prompts/CharacterPromptBuilder'
import type { CharacterPromptParams } from '../../../../../src/shared/types'

describe('CharacterPromptBuilder', () => {
  const createMinimalParams = (): CharacterPromptParams => ({
    type: 'character_reference',
    style: 'anime',
    character: {
      name: 'Test Character',
      ageGroup: 'young_adult',
      hairColor: 'black',
      hairStyle: 'short',
      eyeColor: 'brown'
    }
  })

  describe('build', () => {
    it('should build a prompt from minimal parameters', () => {
      const builder = createCharacterPromptBuilder()
      const params = createMinimalParams()

      const result = builder.build(params)

      expect(result.prompt).toContain('anime art style')
      expect(result.prompt).toContain('character reference sheet')
      expect(result.prompt).toContain('black')
      expect(result.prompt).toContain('short')
      expect(result.prompt).toContain('brown eyes')
      expect(result.negativePrompt).toContain('low quality')
      expect(result.metadata.promptType).toBe('character_reference')
      expect(result.metadata.paramHash).toBeDefined()
    })

    it('should include quality modifiers when provided', () => {
      const builder = new CharacterPromptBuilder()
      const params: CharacterPromptParams = {
        ...createMinimalParams(),
        qualityModifiers: ['high_detail', 'sharp_focus']
      }

      const result = builder.build(params)

      expect(result.prompt).toContain('high_detail')
      expect(result.prompt).toContain('sharp_focus')
    })

    it('should include views in the prompt', () => {
      const builder = new CharacterPromptBuilder()
      const params: CharacterPromptParams = {
        ...createMinimalParams(),
        views: ['front', 'side', 'back']
      }

      const result = builder.build(params)

      expect(result.prompt).toContain('front view')
      expect(result.prompt).toContain('side profile')
      expect(result.prompt).toContain('back view')
    })

    it('should include expressions in the prompt', () => {
      const builder = new CharacterPromptBuilder()
      const params: CharacterPromptParams = {
        ...createMinimalParams(),
        expressions: ['happy', 'sad', 'angry']
      }

      const result = builder.build(params)

      expect(result.prompt).toContain('happy expression')
      expect(result.prompt).toContain('sad expression')
      expect(result.prompt).toContain('angry expression')
    })

    it('should include lighting when provided', () => {
      const builder = new CharacterPromptBuilder()
      const params: CharacterPromptParams = {
        ...createMinimalParams(),
        lighting: 'dramatic'
      }

      const result = builder.build(params)

      expect(result.prompt).toContain('dramatic lighting')
    })

    it('should include color palette when provided', () => {
      const builder = new CharacterPromptBuilder()
      const params: CharacterPromptParams = {
        ...createMinimalParams(),
        colorPalette: 'warm'
      }

      const result = builder.build(params)

      expect(result.prompt).toContain('warm color palette')
    })

    it('should include full character details', () => {
      const builder = new CharacterPromptBuilder()
      const params: CharacterPromptParams = {
        type: 'character_reference',
        style: 'visual_novel',
        character: {
          name: 'Hero',
          gender: 'male',
          ageGroup: 'adult',
          bodyType: 'athletic',
          height: 'tall',
          hairColor: 'brown',
          hairStyle: 'spiky',
          hairLength: 'short',
          eyeColor: 'blue',
          skinTone: 'fair',
          distinguishingFeatures: ['scar on cheek'],
          accessories: ['necklace'],
          defaultOutfit: {
            name: 'Casual',
            topwear: 'white t-shirt',
            bottomwear: 'jeans',
            footwear: 'sneakers',
            style: 'casual'
          }
        }
      }

      const result = builder.build(params)

      expect(result.prompt).toContain('male')
      expect(result.prompt).toContain('adult character')
      expect(result.prompt).toContain('athletic build')
      expect(result.prompt).toContain('tall height')
      expect(result.prompt).toContain('short brown spiky hair')
      expect(result.prompt).toContain('blue eyes')
      expect(result.prompt).toContain('fair skin')
      expect(result.prompt).toContain('scar on cheek')
      expect(result.prompt).toContain('wearing necklace')
      expect(result.prompt).toContain('casual style')
      expect(result.prompt).toContain('white t-shirt')
    })

    it('should throw on invalid parameters', () => {
      const builder = new CharacterPromptBuilder()
      const invalidParams = {
        type: 'character_reference',
        style: 'anime',
        character: {
          name: '' // Empty name is invalid
        }
      }

      expect(() => builder.build(invalidParams as CharacterPromptParams)).toThrow()
    })
  })

  describe('buildFromInput', () => {
    it('should validate and build from unknown input', () => {
      const builder = new CharacterPromptBuilder()
      const input = createMinimalParams()

      const result = builder.buildFromInput(input)

      expect(result.prompt).toBeDefined()
      expect(result.metadata.promptType).toBe('character_reference')
    })

    it('should throw on invalid input', () => {
      const builder = new CharacterPromptBuilder()

      expect(() => builder.buildFromInput({ invalid: 'data' })).toThrow()
    })
  })

  describe('Art styles', () => {
    const styles = [
      { style: 'anime', expected: 'anime art style' },
      { style: 'manga', expected: 'manga art style' },
      { style: 'visual_novel', expected: 'visual novel art style' },
      { style: 'semi_realistic', expected: 'semi-realistic art style' },
      { style: 'painterly', expected: 'painterly art style' },
      { style: 'cel_shaded', expected: 'cel-shaded art style' },
      { style: 'watercolor', expected: 'watercolor art style' },
      { style: 'line_art', expected: 'clean line art' }
    ] as const

    it.each(styles)('should generate prompt for $style style', ({ style, expected }) => {
      const builder = new CharacterPromptBuilder()
      const params: CharacterPromptParams = {
        ...createMinimalParams(),
        style
      }

      const result = builder.build(params)

      expect(result.prompt).toContain(expected)
    })
  })

  describe('Aspect ratio recommendation', () => {
    it('should recommend 16:9 for many views', () => {
      const builder = new CharacterPromptBuilder()
      const params: CharacterPromptParams = {
        ...createMinimalParams(),
        views: ['front', 'side', 'back', 'three_quarter']
      }

      const result = builder.build(params)

      expect(result.recommendedAspectRatio).toBe('16:9')
    })

    it('should recommend 16:9 for many expressions', () => {
      const builder = new CharacterPromptBuilder()
      const params: CharacterPromptParams = {
        ...createMinimalParams(),
        expressions: ['happy', 'sad', 'angry', 'surprised']
      }

      const result = builder.build(params)

      expect(result.recommendedAspectRatio).toBe('16:9')
    })

    it('should recommend 4:3 for moderate views', () => {
      const builder = new CharacterPromptBuilder()
      const params: CharacterPromptParams = {
        ...createMinimalParams(),
        views: ['front', 'side']
      }

      const result = builder.build(params)

      expect(result.recommendedAspectRatio).toBe('4:3')
    })

    it('should recommend 3:4 for single character', () => {
      const builder = new CharacterPromptBuilder()
      const params = createMinimalParams()

      const result = builder.build(params)

      expect(result.recommendedAspectRatio).toBe('3:4')
    })
  })

  describe('Hash generation', () => {
    it('should generate consistent hashes for same parameters', () => {
      const builder = new CharacterPromptBuilder()
      const params = createMinimalParams()

      const result1 = builder.build(params)
      const result2 = builder.build(params)

      expect(result1.metadata.paramHash).toBe(result2.metadata.paramHash)
    })

    it('should generate different hashes for different parameters', () => {
      const builder = new CharacterPromptBuilder()
      const params1 = createMinimalParams()
      const params2: CharacterPromptParams = {
        ...createMinimalParams(),
        character: {
          ...createMinimalParams().character,
          hairColor: 'red'
        }
      }

      const result1 = builder.build(params1)
      const result2 = builder.build(params2)

      expect(result1.metadata.paramHash).not.toBe(result2.metadata.paramHash)
    })
  })

  describe('Negative prompt', () => {
    it('should include standard quality negatives', () => {
      const builder = new CharacterPromptBuilder()
      const params = createMinimalParams()

      const result = builder.build(params)

      expect(result.negativePrompt).toContain('low quality')
      expect(result.negativePrompt).toContain('blurry')
      expect(result.negativePrompt).toContain('distorted')
      expect(result.negativePrompt).toContain('bad anatomy')
      expect(result.negativePrompt).toContain('watermark')
    })
  })

  describe('createCharacterPromptBuilder factory', () => {
    it('should create a new builder instance', () => {
      const builder = createCharacterPromptBuilder()

      expect(builder).toBeInstanceOf(CharacterPromptBuilder)
    })
  })
})
