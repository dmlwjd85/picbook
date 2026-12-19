import {expect,it,vi} from 'vitest'
import { startFeed } from '../../malbitFeed'
import { schoolLine } from '../../school'
import { readingLine,malbitLine } from '../malbit'
import { reviewed } from '../../data/bookRoots'
import { rareReadings } from '../discoveries'

it('preserves reviewed targets, handles spaced text and never awards guesses',async()=>{
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(null,{status:204})))
  try { await startFeed() } finally { vi.unstubAllGlobals() }
  const text=Object.keys(reviewed['science-6'])[0]
  const spy=vi.fn(schoolLine)
  expect(readingLine('science-6',text,spy)).toEqual(malbitLine('science-6',text))
  expect(spy).not.toHaveBeenCalled()
  const line=readingLine('new','전자기 유도를 공부해요.',spy)!
  expect(line.marks.has(3)).toBe(false)
  expect(line.marks.has(4)).toBe(true)
  expect(line.marks.has(6)).toBe(false)
  expect(line.terms[0].word).toBe('전자기 유도')
  expect(rareReadings(line.terms)).toEqual([])
  expect(readingLine('new','분수',spy)).toBeUndefined()
})

it('applies collocations only as suggestions on unreviewed lines',async()=>{
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(null,{status:204})))
  try { await startFeed() } finally { vi.unstubAllGlobals() }
  const line=readingLine('new','발목 부상을 입었어요. 부상으로 상금을 받았어요.',schoolLine)!
  const terms=line.terms.filter(t=>t.word==='부상')
  expect(terms.map(t=>t.parts.map(p=>p?.key))).toEqual([['부負','상傷'],['부副','상賞']])
  expect(terms.every(t=>t.suggested)).toBe(true)
  expect(rareReadings(terms)).toEqual([])
  expect(readingLine('new','부상',schoolLine)).toBeUndefined()
})

it('keeps 2.1 recommendations out of reviewed text and discovery rewards',async()=>{
  const {recommendedLine}=await import('../../school/recommend')
  const spy=vi.fn(recommendedLine)
  const text=Object.keys(reviewed['science-6'])[0]
  expect(readingLine('science-6',text,spy)).toEqual(malbitLine('science-6',text))
  expect(spy).not.toHaveBeenCalled()
  const sample=readingLine('new','증시',spy)!
  expect(sample.terms[0]).toMatchObject({word:'증시',suggested:true,provisional:true})
  expect(sample.terms[0].parts.map(p=>p?.key)).toEqual(['증證','시市'])
  expect(rareReadings(sample.terms)).toEqual([])
})
