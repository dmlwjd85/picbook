export type StoryTextBlock = { type: 'h2' | 'p'; text: string }
export type StoryFigureBlock = {
  type: 'figure'
  file: string
  alt: string
  caption?: string
  kind: 'illustration' | 'screenshot'
}
export type StoryBlock = StoryTextBlock | StoryFigureBlock

export type FigureInsert = {
  after: 'subtitle' | 'end' | string
  file: string
  alt: string
  caption?: string
  kind: 'illustration' | 'screenshot'
}

export type ParsedEssay = {
  title: string
  subtitle: string
  blocks: StoryTextBlock[]
}

const TITLE = /^#\s+(.+)$/
const SUBTITLE = /^##\s+(.+)$/
const HEADING = /^###\s+(.+)$/

export function parseEssay(markdown: string): ParsedEssay {
  const lines = markdown.replace(/\r\n/g, '\n').split('\n')
  let title = ''
  let subtitle = ''
  const blocks: StoryTextBlock[] = []

  for (const raw of lines) {
    const line = raw.trimEnd()
    if (!line.trim()) continue
    const titleMatch = line.match(TITLE)
    if (titleMatch && !title) {
      title = titleMatch[1]
      continue
    }
    const subtitleMatch = line.match(SUBTITLE)
    if (subtitleMatch && !subtitle) {
      subtitle = subtitleMatch[1]
      continue
    }
    const headingMatch = line.match(HEADING)
    if (headingMatch) {
      blocks.push({ type: 'h2', text: headingMatch[1] })
      continue
    }
    blocks.push({ type: 'p', text: line })
  }

  if (!title || !subtitle) throw new Error('에세이에 제목과 부제가 필요합니다.')
  return { title, subtitle, blocks }
}

export function essayPlainText(markdown: string): string {
  const { title, subtitle, blocks } = parseEssay(markdown)
  return [title, subtitle, ...blocks.map((block) => block.text)].join('\n')
}

export function insertFigures(essay: ParsedEssay, figures: FigureInsert[]): StoryBlock[] {
  const remaining = [...figures]
  const take = (after: FigureInsert['after']) => {
    const index = remaining.findIndex((figure) => figure.after === after)
    if (index < 0) return []
    const [figure] = remaining.splice(index, 1)
    return [
      {
        type: 'figure' as const,
        file: figure.file,
        alt: figure.alt,
        caption: figure.caption,
        kind: figure.kind,
      },
    ]
  }

  const blocks: StoryBlock[] = [...take('subtitle')]
  for (const block of essay.blocks) {
    blocks.push(block)
    blocks.push(...take(block.text))
  }
  blocks.push(...take('end'))
  if (remaining.length) {
    throw new Error('본문에서 그림 위치를 찾지 못했습니다: ' + remaining.map((figure) => figure.after).join(' / '))
  }
  return blocks
}

export function articlePlainText(title: string, subtitle: string, blocks: StoryBlock[]): string {
  return [title, subtitle, ...blocks.filter((block) => block.type !== 'figure').map((block) => block.text)].join('\n')
}
