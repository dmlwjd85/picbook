import { readers } from './familyProfile'

// Keep the child's private edition outside the public catalog, editing and share flows.
export function planetProfile(value: unknown, id: string) {
  const profile = readers(value).find(child => child.id === id)
  if (!profile) return
  const child = (value as Record<string, Record<string, unknown>>)[id]
  const source = Object.hasOwn(child, 'bookV2') ? 'bookV2' : 'book'
  const week = (child[source] as { week?: Record<string, unknown> } | undefined)?.week
  const steps = week?.steps
  if (!week || !Array.isArray(steps)) return
  for (let i = 0; i < 100; i++) if (steps[i] !== 6) return
  const { planetV1, planetName, albumV1, editionV1, repliesV1 } = week
  const { worldV1, keepsakesV1 } = child
  const mail = child.mailV1 as Record<string, unknown> | undefined
  const letter = child.parentLetterV1 as Record<string, unknown> | undefined
  return {
    name: profile.name, worldV1, keepsakesV1, parentSent: letter?.source === source,
    mailV1: { source: mail?.source, repliesV1: mail?.repliesV1 },
    [source]: { week: { steps, planetV1, planetName, albumV1, editionV1, repliesV1 } },
  }
}

export async function planetReader() {
  const response = await fetch('/wordverse/release.json', { cache: 'no-store' })
  if (!response.ok) throw Error('offline')
  const { reader } = await response.json()
  if (typeof reader !== 'string' || !/^assets\/planetBook-[a-zA-Z0-9_-]+\.js$/.test(reader))
    throw Error('reader')
  const url = '/wordverse/' + reader
  return (await import(/* @vite-ignore */ url)).mountHundred as
    (child: object, close: () => void, send: (letter: ParentDraft) => Promise<'sent' | 'exists'>) => () => void
}

type ParentDraft = { at: number; text: string; picture: Record<string, unknown> }
