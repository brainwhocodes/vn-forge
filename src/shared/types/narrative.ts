/**
 * Narrative System Types
 *
 * Types for Twine/Chapbook compatible narrative passages and story format.
 */

// ============================================================================
// Story Format
// ============================================================================

/** Supported Twine story formats */
export type StoryFormat = 'chapbook' | 'harlowe' | 'sugarcube' | 'snowman'

/** Story metadata from Twee header */
export interface StoryData {
  name: string
  ifid?: string // Interactive Fiction ID (UUID)
  format?: StoryFormat
  formatVersion?: string
  start?: string // Name of starting passage
  tagColors?: Record<string, string>
  zoom?: number
}

// ============================================================================
// Passage Types
// ============================================================================

/** Passage position in visual editor */
export interface PassagePosition {
  x: number
  y: number
}

/** A narrative passage */
export interface Passage {
  id: string
  projectId: string
  name: string
  tags: string[]
  content: string
  position?: PassagePosition
  isStart: boolean
  createdAt: string
  updatedAt: string
}

/** Passage with parsed metadata */
export interface PassageWithDetails extends Passage {
  /** Links extracted from content */
  links: PassageLink[]
  /** Chapbook modifiers found in content */
  modifiers: ChapbookModifier[]
  /** Chapbook inserts found in content */
  inserts: ChapbookInsert[]
  /** Bindings to scenes/compositions */
  bindings: NarrativeBinding[]
}

/** Link between passages */
export interface PassageLink {
  text: string
  target: string
  type: 'direct' | 'conditional'
  condition?: string
}

// ============================================================================
// Chapbook-specific Types
// ============================================================================

/** Chapbook modifier types */
export type ChapbookModifierType =
  | 'if'
  | 'else'
  | 'unless'
  | 'after'
  | 'append'
  | 'continue'
  | 'note'
  | 'css'
  | 'javascript'
  | 'align'
  | 'font'
  | 'sound'
  | 'ambient'
  | 'reveal'
  | 'wait'

/** A Chapbook modifier block */
export interface ChapbookModifier {
  type: ChapbookModifierType
  condition?: string
  value?: string
  startLine: number
  endLine?: number
}

/** Chapbook insert types */
export type ChapbookInsertType =
  | 'back_link'
  | 'cycle_link'
  | 'dropdown_menu'
  | 'embed_image'
  | 'embed_passage'
  | 'embed_youtube'
  | 'link'
  | 'restart_link'
  | 'reveal_link'
  | 'text_input'
  | 'expression'

/** A Chapbook insert */
export interface ChapbookInsert {
  type: ChapbookInsertType
  expression?: string
  params?: Record<string, string>
  startIndex: number
  endIndex: number
  raw: string
}

/** Chapbook variable definition */
export interface ChapbookVariable {
  name: string
  value: string
  type: 'string' | 'number' | 'boolean' | 'lookup'
}

// ============================================================================
// Narrative Bindings
// ============================================================================

/** Binding type for linking passages to visual elements */
export type BindingType = 'scene' | 'composition' | 'character_entrance' | 'audio'

/** Trigger point for when binding activates */
export type TriggerPoint = 'start' | 'end' | 'custom'

/** A binding between a passage and a visual element */
export interface NarrativeBinding {
  id: string
  passageId: string
  bindingType: BindingType
  targetId: string
  triggerPoint: TriggerPoint
  customTrigger?: string
  transitionType?: string
  createdAt: string
}

// ============================================================================
// Parse Results
// ============================================================================

/** Result of parsing a Twee file */
export interface TweeParseResult {
  storyData: StoryData
  passages: ParsedPassage[]
  errors: ParseError[]
  warnings: ParseWarning[]
}

/** A passage as parsed from Twee (before DB insert) */
export interface ParsedPassage {
  name: string
  tags: string[]
  content: string
  position?: PassagePosition
  metadata?: Record<string, unknown>
}

/** Parse error */
export interface ParseError {
  line: number
  column?: number
  message: string
  severity: 'error'
}

/** Parse warning */
export interface ParseWarning {
  line: number
  column?: number
  message: string
  severity: 'warning'
}

// ============================================================================
// Export Types
// ============================================================================

/** Options for exporting to Twee format */
export interface TweeExportOptions {
  format: StoryFormat
  formatVersion?: string
  includePositions?: boolean
  includeBindings?: boolean
}

/** Twee export result */
export interface TweeExportResult {
  content: string
  filename: string
}

// ============================================================================
// Filter and List Types
// ============================================================================

/** Filter for listing passages */
export interface PassageListFilter {
  search?: string
  tags?: string[]
  hasBindings?: boolean
  sortBy?: 'name' | 'created_at' | 'updated_at'
  sortOrder?: 'asc' | 'desc'
}

/** Paginated passage list result */
export interface PassageListResult {
  passages: Passage[]
  total: number
  page: number
  pageSize: number
  hasMore: boolean
}

// ============================================================================
// Story Graph Types
// ============================================================================

/** Node in the story graph visualization */
export interface StoryGraphNode {
  id: string
  name: string
  tags: string[]
  position: PassagePosition
  isStart: boolean
  hasBindings: boolean
}

/** Edge in the story graph visualization */
export interface StoryGraphEdge {
  from: string
  to: string
  label?: string
  type: 'link' | 'conditional'
}

/** Complete story graph */
export interface StoryGraph {
  nodes: StoryGraphNode[]
  edges: StoryGraphEdge[]
}
