/**
 * Chapbook Parser
 *
 * Parses Twee 3 files with Chapbook story format syntax.
 * Follows the Twee 3 specification: https://github.com/iftechfoundation/twine-specs
 */

import type {
  TweeParseResult,
  ParsedPassage,
  ParseError,
  ParseWarning,
  StoryData,
  PassageLink,
  ChapbookModifier,
  ChapbookModifierType,
  ChapbookInsert,
  ChapbookInsertType,
  ChapbookVariable,
  PassagePosition
} from '@shared/types/narrative'

// ============================================================================
// Constants
// ============================================================================

/** Regex to match passage headers: :: PassageName [tags] {"position":"100,200"} */
const PASSAGE_HEADER_REGEX = /^::\s*([^[\]{]+?)\s*(?:\[([^\]]*)\])?\s*(\{.*\})?\s*$/

/** Regex to match StoryData passage metadata */
const STORY_DATA_REGEX = /^::\s*StoryData\s*$/i

/** Regex to match StoryTitle passage */
const STORY_TITLE_REGEX = /^::\s*StoryTitle\s*$/i

/** Regex to match Chapbook links: [[text->target]] or [[target<-text]] or [[target]] */
const LINK_REGEX = /\[\[([^\]|]+?)(?:->|<-)([^\]]+?)\]\]|\[\[([^\]|]+?)\]\]/g

/** Regex to match Chapbook modifiers: [modifier] or [modifier condition] or [modifier; condition] */
const MODIFIER_REGEX = /^\[([a-z_]+)(?:\s+(.+)|;\s*(.+))?\]\s*$/i

/** Regex to match Chapbook inserts: {insert name, 'param'} or {expression} */
const INSERT_REGEX = /\{([^}]+)\}/g

/** Regex to match Chapbook variable assignments in vars section */
const VAR_ASSIGNMENT_REGEX = /^([a-zA-Z_][a-zA-Z0-9_]*)\s*:\s*(.+)$/

/** Known Chapbook modifier types */
const MODIFIER_TYPES: Set<string> = new Set([
  'if', 'else', 'unless', 'after', 'append', 'continue',
  'note', 'css', 'javascript', 'align', 'font',
  'sound', 'ambient', 'reveal', 'wait'
])

/** Known Chapbook insert types */
const INSERT_TYPES: Record<string, ChapbookInsertType> = {
  'back link': 'back_link',
  'cycle link': 'cycle_link',
  'dropdown menu': 'dropdown_menu',
  'embed image': 'embed_image',
  'embed passage': 'embed_passage',
  'embed youtube': 'embed_youtube',
  'link to': 'link',
  'restart link': 'restart_link',
  'reveal link': 'reveal_link',
  'text input': 'text_input'
}

// ============================================================================
// Parser Class
// ============================================================================

export class ChapbookParser {
  private lines: string[] = []
  private currentLine = 0
  private errors: ParseError[] = []
  private warnings: ParseWarning[] = []

  /**
   * Parse a Twee 3 file with Chapbook format
   */
  parse(content: string): TweeParseResult {
    this.lines = content.split(/\r?\n/)
    this.currentLine = 0
    this.errors = []
    this.warnings = []

    const passages: ParsedPassage[] = []
    let storyData: StoryData = { name: 'Untitled Story' }
    let storyTitle: string | null = null

    while (this.currentLine < this.lines.length) {
      const line = this.lines[this.currentLine]

      // Check for StoryData passage
      if (STORY_DATA_REGEX.test(line)) {
        this.currentLine++
        const parsedData = this.parseStoryData()
        storyData = {
          ...storyData,
          ...parsedData
        }
        continue
      }

      // Check for StoryTitle passage
      if (STORY_TITLE_REGEX.test(line)) {
        this.currentLine++
        storyTitle = this.parsePassageContent().trim()
        continue
      }

      // Check for regular passage header
      const headerMatch = line.match(PASSAGE_HEADER_REGEX)
      if (headerMatch) {
        const passage = this.parsePassage(headerMatch)
        if (passage) {
          passages.push(passage)
        }
        continue
      }

      // Skip non-passage lines at the start
      this.currentLine++
    }

    // Apply StoryTitle if found (takes precedence over StoryData name)
    if (storyTitle) {
      storyData.name = storyTitle
    }

    // Find starting passage
    const startPassage = passages.find(p => p.tags.includes('startup') || p.name === 'Start')
    if (startPassage && !storyData.start) {
      storyData.start = startPassage.name
    }

    return {
      storyData,
      passages,
      errors: this.errors,
      warnings: this.warnings
    }
  }

  /**
   * Parse the StoryData JSON block
   */
  private parseStoryData(): StoryData {
    const content = this.parsePassageContent()
    try {
      const data = JSON.parse(content)
      return {
        name: data.name || 'Untitled Story',
        ifid: data.ifid,
        format: data.format?.toLowerCase() || 'chapbook',
        formatVersion: data['format-version'],
        start: data.start,
        tagColors: data['tag-colors'],
        zoom: data.zoom
      }
    } catch {
      this.errors.push({
        line: this.currentLine,
        message: 'Invalid JSON in StoryData passage',
        severity: 'error'
      })
      return { name: 'Untitled Story' }
    }
  }

  /**
   * Parse a passage from its header match
   */
  private parsePassage(headerMatch: RegExpMatchArray): ParsedPassage | null {
    const name = headerMatch[1].trim()
    const tagString = headerMatch[2] || ''
    const metadataString = headerMatch[3]

    if (!name) {
      this.errors.push({
        line: this.currentLine + 1,
        message: 'Passage must have a name',
        severity: 'error'
      })
      this.currentLine++
      return null
    }

    // Parse tags
    const tags = tagString
      .split(/\s+/)
      .map(t => t.trim())
      .filter(t => t.length > 0)

    // Parse metadata (position, etc.)
    let position: PassagePosition | undefined
    let metadata: Record<string, unknown> | undefined
    if (metadataString) {
      try {
        metadata = JSON.parse(metadataString)
        if (metadata?.position) {
          const posStr = metadata.position as string
          const [x, y] = posStr.split(',').map(Number)
          if (!isNaN(x) && !isNaN(y)) {
            position = { x, y }
          }
        }
      } catch {
        this.warnings.push({
          line: this.currentLine + 1,
          message: `Invalid metadata JSON for passage "${name}"`,
          severity: 'warning'
        })
      }
    }

    this.currentLine++
    const content = this.parsePassageContent()

    return {
      name,
      tags,
      content,
      position,
      metadata
    }
  }

  /**
   * Parse passage content until next passage header or EOF
   */
  private parsePassageContent(): string {
    const contentLines: string[] = []

    while (this.currentLine < this.lines.length) {
      const line = this.lines[this.currentLine]

      // Check if this is a new passage header
      if (PASSAGE_HEADER_REGEX.test(line) ||
          STORY_DATA_REGEX.test(line) ||
          STORY_TITLE_REGEX.test(line)) {
        break
      }

      contentLines.push(line)
      this.currentLine++
    }

    return contentLines.join('\n').trim()
  }

  /**
   * Extract links from passage content
   */
  static extractLinks(content: string): PassageLink[] {
    const links: PassageLink[] = []
    let match: RegExpExecArray | null

    // Reset regex
    LINK_REGEX.lastIndex = 0

    while ((match = LINK_REGEX.exec(content)) !== null) {
      if (match[3]) {
        // Simple link: [[target]]
        links.push({
          text: match[3].trim(),
          target: match[3].trim(),
          type: 'direct'
        })
      } else if (match[1] && match[2]) {
        // Arrow link: [[text->target]] or [[target<-text]]
        const isReverse = content.substring(match.index, match.index + match[0].length).includes('<-')
        links.push({
          text: isReverse ? match[2].trim() : match[1].trim(),
          target: isReverse ? match[1].trim() : match[2].trim(),
          type: 'direct'
        })
      }
    }

    return links
  }

  /**
   * Extract Chapbook modifiers from passage content
   */
  static extractModifiers(content: string): ChapbookModifier[] {
    const modifiers: ChapbookModifier[] = []
    const lines = content.split(/\r?\n/)

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i].trim()
      const match = line.match(MODIFIER_REGEX)

      if (match) {
        const type = match[1].toLowerCase()
        if (MODIFIER_TYPES.has(type)) {
          // Condition can be in capture group 2 (space-separated) or 3 (semicolon-separated)
          const condition = (match[2] || match[3])?.trim()
          modifiers.push({
            type: type as ChapbookModifierType,
            condition: condition || undefined,
            startLine: i
          })
        }
      }
    }

    return modifiers
  }

  /**
   * Extract Chapbook inserts from passage content
   */
  static extractInserts(content: string): ChapbookInsert[] {
    const inserts: ChapbookInsert[] = []
    let match: RegExpExecArray | null

    // Reset regex
    INSERT_REGEX.lastIndex = 0

    while ((match = INSERT_REGEX.exec(content)) !== null) {
      const inner = match[1].trim()
      const insert = ChapbookParser.parseInsert(inner, match.index, match.index + match[0].length, match[0])

      if (insert) {
        inserts.push(insert)
      }
    }

    return inserts
  }

  /**
   * Parse a single insert expression
   */
  private static parseInsert(inner: string, startIndex: number, endIndex: number, raw: string): ChapbookInsert | null {
    // Check for known insert types
    for (const [pattern, type] of Object.entries(INSERT_TYPES)) {
      if (inner.toLowerCase().startsWith(pattern)) {
        const rest = inner.substring(pattern.length).trim()
        return {
          type,
          expression: rest.replace(/^[,:]?\s*/, ''),
          startIndex,
          endIndex,
          raw
        }
      }
    }

    // Default to expression insert
    return {
      type: 'expression',
      expression: inner,
      startIndex,
      endIndex,
      raw
    }
  }

  /**
   * Parse Chapbook vars section (lines before --)
   */
  static parseVarsSection(content: string): { vars: ChapbookVariable[]; textContent: string } {
    const lines = content.split(/\r?\n/)
    const vars: ChapbookVariable[] = []
    let separatorIndex = -1

    // Find the -- separator
    for (let i = 0; i < lines.length; i++) {
      if (lines[i].trim() === '--') {
        separatorIndex = i
        break
      }
    }

    if (separatorIndex === -1) {
      return { vars: [], textContent: content }
    }

    // Parse vars before separator
    for (let i = 0; i < separatorIndex; i++) {
      const line = lines[i].trim()
      if (!line) continue

      const match = line.match(VAR_ASSIGNMENT_REGEX)
      if (match) {
        const name = match[1]
        const value = match[2].trim()
        vars.push({
          name,
          value,
          type: ChapbookParser.inferVarType(value)
        })
      }
    }

    // Return text content after separator
    const textContent = lines.slice(separatorIndex + 1).join('\n').trim()

    return { vars, textContent }
  }

  /**
   * Infer variable type from value string
   */
  private static inferVarType(value: string): 'string' | 'number' | 'boolean' | 'lookup' {
    // Boolean
    if (value === 'true' || value === 'false') {
      return 'boolean'
    }

    // Number
    if (/^-?\d+(\.\d+)?$/.test(value)) {
      return 'number'
    }

    // Lookup (references another var)
    if (/^[a-zA-Z_][a-zA-Z0-9_]*$/.test(value) && !value.startsWith("'") && !value.startsWith('"')) {
      return 'lookup'
    }

    return 'string'
  }

  /**
   * Validate passage content for Chapbook syntax issues
   */
  static validateContent(content: string): ParseWarning[] {
    const warnings: ParseWarning[] = []
    const lines = content.split(/\r?\n/)

    // Check for unclosed modifiers
    const openModifiers: string[] = []
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i].trim()
      const match = line.match(MODIFIER_REGEX)

      if (match) {
        const type = match[1].toLowerCase()
        if (type === 'if' || type === 'unless') {
          openModifiers.push(type)
        } else if (type === 'else' && openModifiers.length === 0) {
          warnings.push({
            line: i + 1,
            message: '[else] modifier without matching [if]',
            severity: 'warning'
          })
        }
      }
    }

    // Check for unclosed inserts
    let braceDepth = 0
    for (let i = 0; i < content.length; i++) {
      if (content[i] === '{') braceDepth++
      else if (content[i] === '}') braceDepth--
    }
    if (braceDepth !== 0) {
      warnings.push({
        line: 1,
        message: 'Unclosed insert braces in passage',
        severity: 'warning'
      })
    }

    // Check for unclosed links
    let bracketDepth = 0
    for (let i = 0; i < content.length; i++) {
      if (content[i] === '[' && content[i + 1] === '[') {
        bracketDepth++
        i++
      } else if (content[i] === ']' && content[i + 1] === ']') {
        bracketDepth--
        i++
      }
    }
    if (bracketDepth !== 0) {
      warnings.push({
        line: 1,
        message: 'Unclosed link brackets in passage',
        severity: 'warning'
      })
    }

    return warnings
  }
}

// Export singleton for convenience
export const chapbookParser = new ChapbookParser()
