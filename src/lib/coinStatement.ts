import { giftRef } from './starGifts'
import { logRows } from './coinLog'
import { dayLength, koreaDay, turnOf } from './roundCoins'

const games = new Map(Object.entries({
  hockey: '에어하키', chess: '체스', janggi: '장기', mafia: '마피아 하우스',
  aquarium: '물빛정원', lens: '한눈탐정', dhs: '조선 대행수', chimera: '키메라 디펜스',
  dongne: '동네방네', starlight: '별빛 옷장', mansion: '저택 탐험', gems: '거상', rr: '철도',
}))
export const gameName = (ref: string) => games.get(ref) ?? '놀이터 게임'
const arcade = new Map(Object.entries({
  'voyage/race': '글자 찾기 레이싱', 'voyage/rail': '선로 바꾸기 열차',
  'voyage/bubble': '낱말 방울 터뜨리기', 'voyage/echo': '놀이기구 합주',
}))
export const voyageTitle = (ref: string) => arcade.get(ref)
const courses = new Map(Object.entries({ b: '비춤 어휘', t: '청소년편', a: '성인편', c: '성인 교양편' }))
export function dateText(day: number) {
  const d = new Date(day * dayLength)
  return (d.getUTCMonth()+1) + '월 ' + d.getUTCDate() + '일'
}

export function statement(log: unknown, today = koreaDay()) {
  const totals = { earn: 0, spend: 0, free: 0 }
  const items = logRows(log, today).flatMap(row => {
    const time = row.at.seconds * 1000
    const day = koreaDay(time)
    const clock = new Date(time + 9*3600000).toISOString().slice(11,16)
    const { left, delta, ref, kind } = row
    const type = delta > 0 ? 'earn' : delta < 0 ? 'spend' : 'free'
    totals[type] += Math.abs(delta) || 1
    const item = { day, clock, left, delta, type, kind, spent: turnOf(ref).spent }
    if (kind === 'daily') return [{ ...item, title: '출석 선물' }]
    if (kind === 'gift' && ref === 'voyage/gold') return [{ ...item, title: '금별 교환 · 별사탕 500개' }]
    if (kind === 'gift' && voyageTitle(ref)) return [{ ...item, title: '별 도전 · ' + voyageTitle(ref) }]
    if (kind === 'gift') return [{ ...item, title: giftRef.test(ref) ? '마스터 선물' : '가족 코인 받기' }]
    if (kind === 'lesson') {
      const lessons = ref.split(',')
      if (lessons.length !== delta || lessons.some(key => !/^[btac][1-9]\d{0,3}$/.test(key)))
        return [{ ...item, title: '비춤 어휘 수업 완료' }]
      // Several lessons can arrive together. Display newest first with each running balance.
      return lessons.reverse().map((key, i) => ({
        ...item, title: courses.get(key[0]) + ' ' + key.slice(1) + '일 차',
        delta: 1, left: Math.max(0, left - i),
      }))
    }
    return [{ ...item, title: gameName(ref) }]
  })
  return { totals, items }
}
