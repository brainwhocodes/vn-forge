/**
 * Twee Exporter
 *
 * Exports passages to Twee 3 format with Chapbook story format.
 * Follows the Twee 3 specification: https://github.com/iftechfoundation/twine-specs
 */

import { v4 as uuidv4 } from 'uuid'
import type {
  Passage,
  StoryData,
  TweeExportOptions,
  TweeExportResult,
  StoryFormat,
  NarrativeBinding
} from '@shared/types/narrative'

// ============================================================================
// Export Class
// ============================================================================

export class TweeExporter {
  /**
   * Export passages to Twee 3 format
   */
  export(
    passages: Passage[],
    storyData: Partial<StoryData> = {},
    bindings: Map<string, NarrativeBinding[]> = new Map(),
    options: TweeExportOptions = { format: 'chapbook' }
  ): TweeExportResult {
    const lines: string[] = []

    // Add StoryTitle
    const title = storyData.name || 'Untitled Story'
    lines.push(':: StoryTitle')
    lines.push(title)
    lines.push('')

    // Add StoryData
    const fullStoryData = this.buildStoryData(storyData, passages, options)
    lines.push(':: StoryData')
    lines.push(JSON.stringify(fullStoryData, null, 2))
    lines.push('')

    // Add passages
    for (const passage of passages) {
      const passageLines = this.exportPassage(
        passage,
        bindings.get(passage.id) || [],
        options
      )
      lines.push(...passageLines)
      lines.push('')
    }

    const content = lines.join('\n')
    const filename = this.sanitizeFilename(title) + '.twee'

    return { content, filename }
  }

  /**
   * Build complete StoryData object
   */
  private buildStoryData(
    partial: Partial<StoryData>,
    passages: Passage[],
    options: TweeExportOptions
  ): Record<string, unknown> {
    // Find start passage
    const startPassage = passages.find(p => p.isStart) ||
                         passages.find(p => p.tags.includes('startup')) ||
                         passages.find(p => p.name === 'Start') ||
                         passages[0]

    return {
      ifid: partial.ifid || uuidv4().toUpperCase(),
      format: this.getFormatName(options.format),
      'format-version': options.formatVersion || this.getDefaultFormatVersion(options.format),
      start: partial.start || startPassage?.name || 'Start',
      ...(partial.tagColors && { 'tag-colors': partial.tagColors }),
      ...(partial.zoom && { zoom: partial.zoom })
    }
  }

  /**
   * Export a single passage
   */
  private exportPassage(
    passage: Passage,
    bindings: NarrativeBinding[],
    options: TweeExportOptions
  ): string[] {
    const lines: string[] = []

    // Build header
    let header = `:: ${passage.name}`

    // Add tags
    if (passage.tags.length > 0 || passage.isStart) {
      const tags = [...passage.tags]
      if (passage.isStart && !tags.includes('startup')) {
        tags.unshift('startup')
      }
      header += ` [${tags.join(' ')}]`
    }

    // Add position metadata
    if (options.includePositions && passage.position) {
      const metadata = {
        position: `${passage.position.x},${passage.position.y}`
      }
      header += ` ${JSON.stringify(metadata)}`
    }

    lines.push(header)

    // Add binding comments if requested
    if (options.includeBindings && bindings.length > 0) {
      lines.push('[note]')
      lines.push('VN Forge bindings:')
      for (const binding of bindings) {
        lines.push(`  ${binding.bindingType}: ${binding.targetId} (${binding.triggerPoint})`)
      }
      lines.push('')
    }

    // Add content
    if (passage.content) {
      lines.push(passage.content)
    }

    return lines
  }

  /**
   * Get the official format name
   */
  private getFormatName(format: StoryFormat): string {
    switch (format) {
      case 'chapbook':
        return 'Chapbook'
      case 'harlowe':
        return 'Harlowe'
      case 'sugarcube':
        return 'SugarCube'
      case 'snowman':
        return 'Snowman'
      default:
        return 'Chapbook'
    }
  }

  /**
   * Get default format version
   */
  private getDefaultFormatVersion(format: StoryFormat): string {
    switch (format) {
      case 'chapbook':
        return '2.2.0'
      case 'harlowe':
        return '3.3.9'
      case 'sugarcube':
        return '2.37.3'
      case 'snowman':
        return '2.0.2'
      default:
        return '1.0.0'
    }
  }

  /**
   * Sanitize story name for use as filename
   */
  private sanitizeFilename(name: string): string {
    return name
      .replace(/[<>:"/\\|?*]/g, '')
      .replace(/\s+/g, '_')
      .substring(0, 100)
  }

  /**
   * Export passages to JSON format (alternative export)
   */
  exportJson(
    passages: Passage[],
    storyData: Partial<StoryData> = {},
    bindings: Map<string, NarrativeBinding[]> = new Map()
  ): TweeExportResult {
    const data = {
      storyData: {
        name: storyData.name || 'Untitled Story',
        ifid: storyData.ifid || uuidv4().toUpperCase(),
        format: storyData.format || 'chapbook',
        start: storyData.start
      },
      passages: passages.map(p => ({
        name: p.name,
        tags: p.tags,
        content: p.content,
        position: p.position,
        isStart: p.isStart,
        bindings: bindings.get(p.id) || []
      }))
    }

    const content = JSON.stringify(data, null, 2)
    const filename = this.sanitizeFilename(storyData.name || 'story') + '.json'

    return { content, filename }
  }
}

// Export singleton
export const tweeExporter = new TweeExporter()
