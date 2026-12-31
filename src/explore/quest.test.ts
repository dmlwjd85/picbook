import { expect, it } from 'vitest'
import {
  animals,
  combo,
  fresh,
  ids,
  invite,
  journey,
  question,
  restore,
  scores,
  shareAddress,
  skills,
  stories,
  type Animal,
} from './quest'
import approved from '../data/malbitApproved.json'
import { classify } from '../lib/inflow'

it('offers a second six-scene route with a unique answer, real clues and approved colour entries', () => {
  expect(stories).toHaveLength(6)
  expect(new Set(stories.flat().map((q) => q.story)).size).toBe(12)
  for (const pair of stories) {
    expect(pair).toHaveLength(2)
    for (const q of pair) {
      expect(q.story).toContain('[' + q.clue + ']')
      expect(new Set([q.right, ...q.wrong]).size).toBe(3)
      if (q.word) {
        const [hangul, hanja] = q.word
        expect(hangul.length).toBe(hanja.length)
        for (let i = 0; i < hangul.length; i++) {
          const k = (hangul[i] + hanja[i]) as keyof typeof approved.entries
          expect(approved.entries[k]?.hun).toBeTruthy()
          expect(approved.entries[k]?.color).toBeTruthy()
        }
      }
    }
  }
})
it('balances all answer positions and all three skills on both routes', () => {
  for (const path of [0, 1]) {
    for (let seed = 0; seed < 6; seed++) {
      const r = { ...fresh(path), seed }
      const qs = journey.map((_, i) => question(r, i))
      for (const q of qs) expect(q.options[q.position]).toBe(q.right)
      expect(qs.map((q) => q.position).sort()).toEqual([0, 0, 1, 1, 2, 2])
      for (const skill of skills) expect(qs.filter((q) => q.skill === skill)).toHaveLength(2)
    }
  }
})
it('awards only the eligible guardians for every possible pattern, including no correct answers', () => {
  for (let mask = 0; mask < 64; mask++) {
    const r = { ...fresh(mask % 2), step: 6 }
    r.answers = journey.map((_, i) => (question(r, i).position + ((mask >> i) & 1 ? 0 : 1)) % 3)
    const { choices, total } = scores(r)
    const count = (skill: Animal) => journey.filter((s, i) => s.skill === skill && (mask >> i) & 1).length
    expect(total).toBe(mask.toString(2).split('1').length - 1)
    expect(choices).toEqual(
      mask === 63 ? ['whale'] : skills.filter((s) => count(s) === Math.max(...skills.map(count))),
    )
    for (const id of ids) {
      const saved = restore(JSON.stringify({ ...r, pick: id }))
      expect(!!saved).toBe(choices.includes(id))
    }
  }
})
it('resumes question and feedback separately and discards broken saves', () => {
  const r = fresh()
  expect(restore(JSON.stringify(r))).toEqual(r)
  r.answers.push(1)
  expect(restore(JSON.stringify(r))).toEqual(r)
  for (const extra of [
    { step: 3 },
    { answers: [-1] },
    { answers: ['1'] },
    { seed: 1.2 },
    { path: 2 },
    { pick: 'fox' },
  ]) {
    expect(restore(JSON.stringify({ ...r, ...extra }))).toBeUndefined()
  }
  expect(restore('{')).toBeUndefined()
})
it('gives each pair a distinct symmetric power including identical guardians', () => {
  const pairs = new Set<string>()
  expect(Object.keys(animals).sort()).toEqual([...ids].sort())
  for (const a of ids)
    for (const b of ids) {
      expect(combo(a, b)).toEqual(combo(b, a))
      pairs.add(combo(a, b)[0])
    }
  expect(pairs.size).toBe(10)
})
it('shares only a public guardian path and a medium, separating QR from social visits', () => {
  for (const id of ids) {
    const url = new URL(shareAddress(id))
    expect(url.href).toBe('https://bichum.net/explore/' + id + '/?utm_medium=social')
    expect(invite(url.pathname)).toBe(id)
    expect(classify(url)).toEqual({ source: 'other', medium: 'social', landing: 'experiment' })
    url.search = '?utm_medium=qr&utm_source=qr'
    expect(classify(url)).toEqual({ source: 'qr', medium: 'qr', landing: 'experiment' })
  }
  for (const path of [
    '/explore/',
    '/explore/foxindex.html',
    '/explore/abc/',
    '/explore/fox/lion/',
    '/explore/constructor/',
  ]) {
    expect(invite(path)).toBeUndefined()
  }
})
