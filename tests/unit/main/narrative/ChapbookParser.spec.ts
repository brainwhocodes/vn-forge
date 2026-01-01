import { describe, it, expect } from 'vitest'
import { ChapbookParser, chapbookParser } from '@main/narrative/ChapbookParser'

describe('ChapbookParser', () => {
  describe('parse', () => {
    it('should parse a simple Twee file', () => {
      const twee = `:: StoryTitle
My Test Story

:: StoryData
{
  "ifid": "12345678-1234-1234-1234-123456789012",
  "format": "Chapbook",
  "format-version": "2.2.0",
  "start": "Start"
}

:: Start
Welcome to my story!

[[Continue->Next]]

:: Next
The end.`

      const result = chapbookParser.parse(twee)

      expect(result.storyData.name).toBe('My Test Story')
      expect(result.storyData.format).toBe('chapbook')
      expect(result.storyData.start).toBe('Start')
      expect(result.passages).toHaveLength(2)
      expect(result.passages[0].name).toBe('Start')
      expect(result.passages[1].name).toBe('Next')
      expect(result.errors).toHaveLength(0)
    })

    it('should parse passage with tags', () => {
      const twee = `:: MyPassage [tag1 tag2 special]
Content here`

      const result = chapbookParser.parse(twee)

      expect(result.passages).toHaveLength(1)
      expect(result.passages[0].tags).toEqual(['tag1', 'tag2', 'special'])
    })

    it('should parse passage with position metadata', () => {
      const twee = `:: MyPassage {"position":"100,200"}
Content here`

      const result = chapbookParser.parse(twee)

      expect(result.passages).toHaveLength(1)
      expect(result.passages[0].position).toEqual({ x: 100, y: 200 })
    })

    it('should handle passage with both tags and metadata', () => {
      const twee = `:: MyPassage [startup] {"position":"50,75"}
Content here`

      const result = chapbookParser.parse(twee)

      expect(result.passages[0].tags).toEqual(['startup'])
      expect(result.passages[0].position).toEqual({ x: 50, y: 75 })
    })

    it('should find startup passage as start', () => {
      const twee = `:: First
Not the start

:: Intro [startup]
This is the start`

      const result = chapbookParser.parse(twee)

      expect(result.storyData.start).toBe('Intro')
    })

    it('should handle empty passages', () => {
      const twee = `:: EmptyPassage

:: NextPassage
Has content`

      const result = chapbookParser.parse(twee)

      expect(result.passages).toHaveLength(2)
      expect(result.passages[0].content).toBe('')
      expect(result.passages[1].content).toBe('Has content')
    })

    it('should report error for invalid StoryData JSON', () => {
      const twee = `:: StoryData
{ invalid json }

:: Start
Content`

      const result = chapbookParser.parse(twee)

      expect(result.errors.length).toBeGreaterThan(0)
      expect(result.errors[0].message).toContain('Invalid JSON')
    })
  })

  describe('extractLinks', () => {
    it('should extract simple links', () => {
      const content = 'Click [[here]] to continue.'
      const links = ChapbookParser.extractLinks(content)

      expect(links).toHaveLength(1)
      expect(links[0].text).toBe('here')
      expect(links[0].target).toBe('here')
      expect(links[0].type).toBe('direct')
    })

    it('should extract arrow links (->)', () => {
      const content = 'Go to [[the next room->NextRoom]].'
      const links = ChapbookParser.extractLinks(content)

      expect(links).toHaveLength(1)
      expect(links[0].text).toBe('the next room')
      expect(links[0].target).toBe('NextRoom')
    })

    it('should extract reverse arrow links (<-)', () => {
      const content = 'Go to [[NextRoom<-the next room]].'
      const links = ChapbookParser.extractLinks(content)

      expect(links).toHaveLength(1)
      expect(links[0].text).toBe('the next room')
      expect(links[0].target).toBe('NextRoom')
    })

    it('should extract multiple links', () => {
      const content = `
You can [[go left->LeftPath]] or [[go right->RightPath]].
Or just [[stay here]].`

      const links = ChapbookParser.extractLinks(content)

      expect(links).toHaveLength(3)
      expect(links[0].target).toBe('LeftPath')
      expect(links[1].target).toBe('RightPath')
      expect(links[2].target).toBe('stay here')
    })
  })

  describe('extractModifiers', () => {
    it('should extract if modifier', () => {
      const content = `[if hasKey]
You have the key!`

      const modifiers = ChapbookParser.extractModifiers(content)

      expect(modifiers).toHaveLength(1)
      expect(modifiers[0].type).toBe('if')
      expect(modifiers[0].condition).toBe('hasKey')
    })

    it('should extract modifier without condition', () => {
      const content = `[else]
Otherwise show this.`

      const modifiers = ChapbookParser.extractModifiers(content)

      expect(modifiers).toHaveLength(1)
      expect(modifiers[0].type).toBe('else')
      expect(modifiers[0].condition).toBeUndefined()
    })

    it('should extract multiple modifiers', () => {
      const content = `[if score > 10]
Great job!
[else]
Try again.
[after 2s]
Time passed.`

      const modifiers = ChapbookParser.extractModifiers(content)

      expect(modifiers).toHaveLength(3)
      expect(modifiers[0].type).toBe('if')
      expect(modifiers[1].type).toBe('else')
      expect(modifiers[2].type).toBe('after')
    })

    it('should extract note modifier', () => {
      const content = `[note]
This is a comment that won't display.`

      const modifiers = ChapbookParser.extractModifiers(content)

      expect(modifiers).toHaveLength(1)
      expect(modifiers[0].type).toBe('note')
    })
  })

  describe('extractInserts', () => {
    it('should extract expression inserts', () => {
      const content = 'Your score is {score}.'
      const inserts = ChapbookParser.extractInserts(content)

      expect(inserts).toHaveLength(1)
      expect(inserts[0].type).toBe('expression')
      expect(inserts[0].expression).toBe('score')
    })

    it('should extract embed passage insert', () => {
      const content = '{embed passage: "StatusBar"}'
      const inserts = ChapbookParser.extractInserts(content)

      expect(inserts).toHaveLength(1)
      expect(inserts[0].type).toBe('embed_passage')
    })

    it('should extract link insert', () => {
      const content = '{link to: "NextPage", label: "Click here"}'
      const inserts = ChapbookParser.extractInserts(content)

      expect(inserts).toHaveLength(1)
      expect(inserts[0].type).toBe('link')
    })

    it('should extract reveal link insert', () => {
      const content = '{reveal link: "Show more", text: "Hidden content"}'
      const inserts = ChapbookParser.extractInserts(content)

      expect(inserts).toHaveLength(1)
      expect(inserts[0].type).toBe('reveal_link')
    })

    it('should extract multiple inserts', () => {
      const content = 'Name: {playerName}, Score: {score}'
      const inserts = ChapbookParser.extractInserts(content)

      expect(inserts).toHaveLength(2)
      expect(inserts[0].expression).toBe('playerName')
      expect(inserts[1].expression).toBe('score')
    })
  })

  describe('parseVarsSection', () => {
    it('should parse vars section with separator', () => {
      const content = `playerName: "Hero"
score: 100
hasKey: true
--
Welcome, {playerName}!`

      const { vars, textContent } = ChapbookParser.parseVarsSection(content)

      expect(vars).toHaveLength(3)
      expect(vars[0]).toEqual({ name: 'playerName', value: '"Hero"', type: 'string' })
      expect(vars[1]).toEqual({ name: 'score', value: '100', type: 'number' })
      expect(vars[2]).toEqual({ name: 'hasKey', value: 'true', type: 'boolean' })
      expect(textContent).toBe('Welcome, {playerName}!')
    })

    it('should handle content without vars section', () => {
      const content = 'Just regular content here.'

      const { vars, textContent } = ChapbookParser.parseVarsSection(content)

      expect(vars).toHaveLength(0)
      expect(textContent).toBe('Just regular content here.')
    })

    it('should infer lookup type for var references', () => {
      const content = `currentHealth: maxHealth
--
Your health is low.`

      const { vars } = ChapbookParser.parseVarsSection(content)

      expect(vars[0].type).toBe('lookup')
    })
  })

  describe('validateContent', () => {
    it('should warn about unclosed braces', () => {
      const content = 'Your score is {score'
      const warnings = ChapbookParser.validateContent(content)

      expect(warnings.some(w => w.message.includes('braces'))).toBe(true)
    })

    it('should warn about unclosed link brackets', () => {
      const content = 'Click [[here to continue.'
      const warnings = ChapbookParser.validateContent(content)

      expect(warnings.some(w => w.message.includes('brackets'))).toBe(true)
    })

    it('should warn about else without if', () => {
      const content = `[else]
This has no matching if.`

      const warnings = ChapbookParser.validateContent(content)

      expect(warnings.some(w => w.message.includes('[else]') && w.message.includes('[if]'))).toBe(true)
    })

    it('should return no warnings for valid content', () => {
      const content = `[if hasKey]
You have the key!
[else]
You need a key.

Go to [[the door->Door]].`

      const warnings = ChapbookParser.validateContent(content)

      expect(warnings).toHaveLength(0)
    })
  })
})

// TweeExporter tests will be added in a separate file
