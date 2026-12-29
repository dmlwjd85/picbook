import fontkit from '@pdf-lib/fontkit'
import { PDFDocument, PageSizes, rgb, type PDFPage } from 'pdf-lib'
import fontUrl from '../assets/growth/NanumGothic.ttf?url'
import type { GrowthRecord } from './growthRecord'

const [width, height] = PageSizes.A4
const navy = '#172749',
  slate = '#526784',
  blue = '#335AAB',
  teal = '#106D69',
  pale = '#F1F5FB'
const gold = '#FFDC89',
  white = '#FFFFFF'
const ink = (hex: string) =>
  rgb(...([1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as [number, number, number]))

// A read-only printout. The font comes from this build, and the PDF never leaves the device.
export async function growthPdf(r: GrowthRecord, date: string) {
  const doc = await PDFDocument.create()
  doc.setTitle('비춤 어휘 · 성장 기록')
  doc.setAuthor('비춤 연구소')
  doc.setLanguage('ko-KR')
  doc.registerFontkit(fontkit)
  const response = await fetch(fontUrl)
  if (!response.ok) throw Error('font')
  const font = await doc.embedFont(await response.arrayBuffer(), { subset: true })
  let page: PDFPage
  const box = (x: number, y: number, w: number, h: number, color: string) => {
    if (w > 0) page.drawRectangle({ x, y: height - y - h, width: w, height: h, color: ink(color) })
  }
  const line = (x: number, y: number, x2: number, y2: number, color: string, thickness = 0.7) =>
    page.drawLine({
      start: { x, y: height - y },
      end: { x: x2, y: height - y2 },
      thickness,
      color: ink(color),
    })
  const label = (
    value: string,
    x: number,
    y: number,
    size = 11,
    color = navy,
    max = width - x - 32,
    right = false,
  ) => {
    const factor = font.widthOfTextAtSize(value, 1)
    const fit = Math.min(size, max / Math.max(0.01, factor))
    page.drawText(value, {
      font,
      x: right ? x - fit * factor : x,
      y: height - y,
      size: fit,
      color: ink(color),
    })
  }
  const right = (value: string, x: number, y: number, size = 11, color = navy, max = 95) =>
    label(value, x, y, size, color, max, true)
  const star = (x: number, y: number, radius: number, color: string) =>
    page.drawSvgPath('M0 -10 Q1 -1 9 0 Q1 1 0 10 Q-1 1 -9 0 Q-1 -1 0 -10 Z', {
      x,
      y: height - y,
      scale: radius / 10,
      color: ink(color),
    })
  const brand = (light = false) => {
    star(42, 39, 9, light ? gold : blue)
    label('비춤 어휘    /    성장 기록', 58, 43, 11, light ? white : navy)
    right(date.replaceAll('-', '. '), width - 36, 43, 10, light ? '#D5E4F7' : slate)
  }
  // Nicknames may include characters outside the Korean font, including emoji.
  const name = r.name.normalize('NFC')
  const chars = new Set(font.getCharacterSet())
  let portrait
  if ([...name].some((c) => !chars.has(c.codePointAt(0)!))) {
    const canvas = document.createElement('canvas')
    canvas.width = 1800
    canvas.height = 150
    const ctx = canvas.getContext('2d')
    if (!ctx) throw Error('name rendering')
    ctx.font = 'bold 108px sans-serif'
    ctx.fillStyle = white
    const text = name + '의 성장 기록'
    const measured = Math.min(1790, Math.ceil(ctx.measureText(text).width) + 6)
    ctx.fillText(text, 2, 113, 1782)
    portrait = { image: await doc.embedPng(canvas.toDataURL()), scale: Math.min(0.25, 344 / measured) }
  }
  page = doc.addPage(PageSizes.A4)
  box(0, 0, width, 170, navy)
  brand(true)
  if (portrait)
    page.drawImage(portrait.image, {
      x: 36,
      y: height - 96 - 37 * portrait.scale,
      width: 1800 * portrait.scale,
      height: 150 * portrait.scale,
    })
  else label(name + '의 성장 기록', 36, 96, 27, white, 350)
  label(
    r.completed === 365
      ? '열두 장의 이야기를 모두 완성했어요.'
      : r.stars.length
        ? '낱말 속에서 찾아낸 뜻이 하나씩 별이 되었어요.'
        : '첫 낱말을 만나면 여기에 별이 하나씩 쌓여요.',
    37,
    132,
    12,
    '#D9E7FF',
    345,
  )
  const points = [
    [406, 119],
    [446, 75],
    [493, 104],
    [540, 78],
    [516, 140],
    [406, 119],
  ]
  points.slice(1).forEach(([x, y], i) => line(points[i][0], points[i][1], x, y, '#748ABA'))
  points
    .slice(0, -1)
    .forEach(([x, y], i) =>
      star(x, y, [8, 13, 19, 8, 9][i], ['#B8BBFF', '#80E1DA', gold, '#FF9995', '#B4D9FF'][i]),
    )
  const fields = [
    ['도달한 진도', r.reached ? r.reached + '일차' : '시작 전'],
    ['끝낸 수업', r.completed + '일'],
    ['모은 별', r.stars.length + ' / ' + r.total],
    ['별 통장 잔액', r.balance + '별'],
  ]
  fields.forEach(([text, value], i) => {
    const x = 36 + 133 * i
    box(x, 192, 124, 80, i === 2 ? '#FFF3D6' : pale)
    label(text, x + 12, 216, 10, slate)
    label(value, x + 12, 251, 20, i === 2 ? '#875711' : navy, 100)
  })
  label('열두 장의 탐험 지도', 36, 316, 17)
  right('기본편   ' + r.completed + ' / 365일 완료', 559, 315, 11, blue, 200)
  r.chapters.forEach((ch, i) => {
    const x = 36 + (i % 2) * 273,
      y = 350 + Math.floor(i / 2) * 48
    label(String(i + 1).padStart(2, '0'), x, y, 10, blue)
    label(ch.title, x + 23, y, 11, navy, 169)
    right(ch.completed + ' / ' + ch.total, x + 248, y, 10, slate)
    box(x, y + 11, 248, 5, '#E5ECF6')
    box(x, y + 11, (248 * ch.completed) / ch.total, 5, ch.completed === ch.total ? teal : '#637FD3')
  })
  box(36, 638, 523, 128, '#EEF7F5')
  label('기록 읽는 법', 51, 663, 13, teal)
  label(
    '도달한 진도는 가장 높은 일차예요. 여섯 문제를 모두 푼 날만 끝낸 수업에 들어가요.',
    51,
    687,
    10,
    navy,
    490,
  )
  label(
    '같은 뜻과 음의 별은 한 번만 세어요. 놀이터에서 별을 써도 도감에 모은 별은 남아요.',
    51,
    708,
    10,
    navy,
    490,
  )
  label(
    '놀이터 코인 통장    /    받은 별 ' +
      r.earned +
      '개    /    쓴 별 ' +
      r.used +
      '개    /    잔액 ' +
      r.balance +
      '개',
    51,
    729,
    10,
    navy,
    490,
  )
  const more = r.tracks.map((t) => t.name + ' ' + t.completed + '일 완료')
  if (r.written) more.push('픽쳐북 ' + r.written + '문장 · 정확도 ' + r.accuracy + '%')
  label(['기본편 ' + r.solved + '문제 해결', ...more].join('    /    '), 51, 750, 10, teal, 488)

  function heading(title: string, note: string) {
    page = doc.addPage(PageSizes.A4)
    brand()
    label(title, 36, 90, 21)
    label(note, 36, 116, 10, slate)
  }
  r.stars.forEach((s, i) => {
    const slot = i % 45,
      x = 36 + 177 * (slot % 3),
      y = 140 + 43 * Math.floor(slot / 3)
    if (!slot)
      heading(
        '내가 모은 별   ' + r.stars.length + '개',
        '별을 만난 수업 중 가장 앞선 일차와 낱말을 함께 담았어요. 글자에 비춤 십색을 입혔어요.',
      )
    box(x, y, 169, 39, pale)
    box(x, y, 27, 39, navy)
    label(s.char, x + 6.5, y + 25, 15, s.color, 16)
    label(s.meaning + ' ' + s.char, x + 36, y + 16, 12, navy, 125)
    label(s.day + '일차   ·   ' + s.word, x + 36, y + 31, 9, slate, 125)
  })
  function log(title: string, entries: { day: number; lesson: string; detail: string; count: string }[]) {
    entries.forEach((e, i) => {
      const slot = i % 24,
        y = 168 + 25.5 * slot
      if (!slot) {
        heading(
          title,
          '기록이 남은 수업만 일차 순서대로 담았어요. 오른쪽 숫자는 푼 문제 수와 전체 문제 수예요.',
        )
        box(36, 136, 523, 26, navy)
        label('일차', 46, 153, 10, white)
        label('수업', 98, 153, 10, white)
        label('배운 낱말', 246, 153, 10, white)
        right('진도', 548, 153, 10, white)
      }
      if (!(slot % 2)) box(36, y, 523, 25.5, pale)
      label(e.day + '일', 46, y + 17, 10, blue)
      label(e.lesson, 98, y + 17, 10, navy, 140)
      label(e.detail, 246, y + 17, 10, navy, 248)
      right(e.count, 548, y + 17, 10, teal)
    })
  }
  log(
    '하루씩 쌓은 낱말   /   기본편',
    r.days.map((d) => ({
      day: d.day,
      lesson: d.title,
      detail: d.words.join('  ·  ') || '시작한 수업',
      count: d.words.length + ' / 6',
    })),
  )
  for (const t of r.tracks)
    log(
      '수업별 진도   /   ' + t.name,
      t.lessons
        .slice()
        .reverse()
        .map((d) => ({
          day: d.day,
          lesson: t.name,
          detail: d.word,
          count: d.solved + ' / ' + t.max,
        })),
    )
  const pages = doc.getPages()
  pages.forEach((p, i) => {
    page = p
    line(36, 796, 559, 796, '#CFDBE8')
    label('비춤 연구소     /     계정에 저장된 기록 기준', 36, 816, 9, slate)
    right(i + 1 + '   /   ' + pages.length, 559, 816, 10, navy)
  })
  return new Blob([new Uint8Array(await doc.save())], { type: 'application/pdf' })
}
