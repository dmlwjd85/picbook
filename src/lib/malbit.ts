import { senseAttrs } from '../school/rarity'
import {wordHun} from '../school/wordHun'
import base from '../data/malbitBase.json'
import { lines, senses, words } from '../data/socialMalbit'
import { reviewed, terms as bookTerms } from '../data/bookRoots'
import { approved, palette } from '../malbitFeed'

type Sense = [meaning: string, grade: number, links: string[]]
const dictionary = new Map<string, Sense[]>()
for (const [key, meaning, grade, links] of base as [string, ...Sense][]) {
  const options = dictionary.get(key) ?? []
  options.push([meaning, grade, links])
  dictionary.set(key, options)
}

// 비춤 sometimes distinguishes two uses of the same character.
// Match a reviewed word first. A new use never inherits an arbitrary first rank.
const uses: Record<string, string> = {
  '중中': '가운데', '온溫': '온도', '점點': '점', '원原': '근본',
  '생生': '살다', '작作': '하다', '비備': '갖추다', '발發': '내다',
  '차車': '차', '서書': '책', '가家': '집', '창窓': '창문',
}
const exceptions: Record<string, string> = {
  '장수왕/장長': '길다', '독립운동가/가家': '전문가', '선언서/서書': '글',
}
// 비춤 픽쳐북's v1.0 table takes precedence over provisional ranks for 상.
const initial: Record<string, Sense> = {
  '상想': ['생각할', 5, ['상상', '감상']],
  '상霜': ['서리', 10, ['설상가상', '상강']],
}

function editorial(key: string, word: string) {
  if (key.startsWith('상') && (initial[key] || senses[key])) return initial[key] ?? senses[key]
  const options = dictionary.get(key)
  if (!options) return senses[key]
  if (options.length === 1) return options[0]
  const gloss = exceptions[word + '/' + key] ?? uses[key]
  return options.find(s => s[2].includes(word)) ?? options.find(s => s[0] === gloss)
}

// A dictionary's first gloss can be unrelated to the book (e.g. 距 in 거리).
// These child-facing readings never assign or change a colour grade.
const classroom: Record<string, string> = {
  거距: '떨어질', 검檢: '살필', 격格: '격식', 경景: '경치', 계季: '계절', 계械: '기계',
  계計: '셈할', 과科: '분야', 관管: '맡아 다스릴', 관關: '관계할', 관館: '집',
  구區: '나눌', 구球: '공', 군軍: '군사', 궁宮: '궁궐', 기器: '도구', 기期: '때',
  늑勒: '억지로 시킬', 대臺: '높이 쌓은 곳', 령領: '거느릴', 료料: '재료', 면面: '겉면',
  모模: '본뜰', 문文: '글', 발發: '낼', 방方: '방향', 배配: '나누어 맡길',
  보報: '알릴', 보補: '도울', 비備: '갖출', 비祕: '숨길', 산山: '산', 산酸: '실',
  선扇: '부채', 성盛: '성할', 성誠: '정성', 세稅: '세금', 소素: '바탕', 시市: '시장',
  액液: '액체', 약約: '약속할', 연然: '그럴', 예豫: '미리', 용溶: '녹을', 우郵: '우편',
  원院: '집', 위位: '자리', 유遺: '남길', 자者: '사람', 전轉: '돌', 전電: '전기',
  점占: '차지할', 접接: '이을', 정頂: '꼭대기', 제制: '정할', 제濟: '도울', 족足: '넉넉할',
  준準: '기준', 지指: '가리킬', 지支: '받칠', 직職: '맡은 일', 처處: '곳',
  총總: '모두', 축軸: '중심대', 탐探: '찾을', 피被: '입을', 항港: '항구',
  혁革: '고칠', 호胡: '북방 민족', 호號: '이름이나 표시', 획劃: '그을', 후候: '살필',
}

// Annotations are tied to an entire published sentence, never to a typed substring.
export function malbitLine(bookId: string | undefined, text: string) {
  if (!bookId) return
  const original = bookId.startsWith('social-6-') && Object.hasOwn(lines, text)
  const page = original ? lines : reviewed[bookId]
  if (!page || !Object.hasOwn(page, text)) return
  const marks = new Map<number, string>()
  const terms = page[text].map(([at, id]) => {
    const word = id.split('/')[0]
    const [roots, definition] = original ? words[id] : bookTerms[id] ?? words[id]
    const parts = Array.from(word, (ch, index) => {
      if (ch === ' ') return null
      const root = roots[index].normalize('NFC').replace('秘', '祕')
      const key = ch + root
      const entry = editorial(key, word)
      const update = approved(ch, root)
      if (!entry && !update) return null
      const meaning = wordHun(key, classroom[key] ?? update?.hun ?? entry![0], roots.replace(/ /g,''))
      const color = update?.color ?? palette[entry![1] - 1]
      const links = (entry?.[2] ?? []).filter(link => link !== word).slice(0, 4)
      marks.set(at + index, color)
      return { key, ch, meaning, color, links }
    })
    return { at, word, definition, parts }
  })
  if (terms.length) return { marks, terms }
}

type Reviewed = NonNullable<ReturnType<typeof malbitLine>>
type ReadingTerm = Reviewed['terms'][number] & { suggested?: boolean; provisional?: boolean }
export type MalbitLine = { marks: Map<number,string>; terms: ReadingTerm[] }

// A published line is authoritative, including intentional omissions. For other
// sentences, work only from the printed target, never the student's draft.
export function readingLine(bookId:string|undefined, text:string,
  resolve?: (text:string)=>ReadingTerm[]): MalbitLine | undefined {
  const exact = malbitLine(bookId, text)
  if (exact || !bookId || !resolve || !text ||
    Object.hasOwn(reviewed[bookId] ?? {}, text) ||
    (bookId.startsWith('social-6-') && Object.hasOwn(lines,text))) return exact
  const terms=resolve(text)
  if (!terms.length) return
  const marks=new Map<number,string>()
  for (const {at,parts} of terms) parts.forEach((part,i)=>{
    if(part) marks.set(at+i,part.color)
  })
  return {terms,marks}
}

// Dark reading surfaces use 비춤 colours directly. Only the white panel
// needs darker shades for contrast.
const lightPalette = ['#B92532', '#A24604', '#846000', '#087342', '#046BA0',
  '#444CB1', '#803AA7', '#B92270', '#657086', '#906607']

export function ink(color?: string, light = false) {
  if (!color) return
  return { color: light ? lightPalette[palette.indexOf(color)] ?? color : color }
}

export function starAt(line: MalbitLine | undefined, index: number) {
  const color = line?.marks.get(index)
  if (!line || !color) return {}
  const grade = palette.indexOf(color) + 1
  if (grade < 9) return {}
  const term = line.terms.find(t => index >= t.at && index < t.at + t.parts.length)
  return senseAttrs(term?.parts[index - term.at]?.key, grade)
}
