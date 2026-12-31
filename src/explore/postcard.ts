import { animals, art, combo, type Animal } from './quest'

async function load(src: string) {
  const image = new Image()
  image.src = src
  await image.decode()
  return image
}
// Only the guardian IDs reach the export. No scores, account fields or answers.
export async function postcard(id: Animal, other?: Animal) {
  const a = animals[id]
  const [hero, qr, partner] = await Promise.all([
    load(art(a.art)),
    load('/explore/' + id + '/qr.svg'),
    other ? load(art(animals[other].art)) : null,
  ])
  await Promise.allSettled([document.fonts.load('76px Jua'), document.fonts.load('700 36px Lab')])
  const canvas = document.createElement('canvas')
  canvas.width = 1080
  canvas.height = 1350
  const c = canvas.getContext('2d')!
  const gold = '#ffdd95'
  function box(x: number, y: number, w: number, h: number, r: number) {
    c.beginPath()
    c.moveTo(x + r, y)
    c.arcTo(x + w, y, x + w, y + h, r)
    c.arcTo(x + w, y + h, x, y + h, r)
    c.arcTo(x, y + h, x, y, r)
    c.arcTo(x, y, x + w, y, r)
    c.closePath()
  }
  function frame(x: number, y: number, w: number, h: number, r: number, color: string, line: number) {
    box(x, y, w, h, r)
    c.lineWidth = line
    c.strokeStyle = color
    c.stroke()
  }
  function type(
    text: string,
    y: number,
    size: number,
    color: string,
    title = false,
    x = 540,
    align: CanvasTextAlign = 'center',
    max = 940,
  ) {
    c.font = (title ? 'normal ' : '700 ') + size + 'px ' + (title ? 'Jua' : 'Lab') + ',sans-serif'
    c.textAlign = align
    c.textBaseline = 'middle'
    c.fillStyle = color
    c.fillText(text, x, y, max)
  }
  function glint(x: number, y: number, s: number, fill: string) {
    c.save()
    c.translate(x, y)
    c.scale(s, s)
    c.fillStyle = fill
    c.beginPath()
    c.moveTo(0, -1)
    for (let j = 0; j < 4; j++) {
      c.quadraticCurveTo(0.09, -0.1, 1, 0)
      c.rotate(Math.PI / 2)
    }
    c.fill()
    c.restore()
  }
  function portrait(img: HTMLImageElement, x: number, y: number, w: number, angle: number, col: string) {
    c.save()
    c.translate(x, y)
    c.rotate(angle)
    const corner = -w / 2
    c.shadowColor = '#050921bb'
    c.shadowBlur = 35
    c.shadowOffsetY = 14
    box(corner - 12, corner - 12, w + 24, w + 24, 56)
    c.fillStyle = '#211f53'
    c.fill()
    c.shadowColor = 'transparent'
    frame(corner - 9, corner - 9, w + 18, w + 18, 53, col, 6)
    box(corner, corner, w, w, 43)
    c.clip()
    c.drawImage(img, corner, corner, w, w)
    frame(corner + 12, corner + 12, w - 24, w - 24, 34, '#ffffff99', 3)
    c.restore()
  }
  const bg = c.createRadialGradient(540, 470, 60, 540, 600, 860)
  bg.addColorStop(0, '#6446ad')
  bg.addColorStop(0.58, '#252660')
  bg.addColorStop(1, '#080f2b')
  c.fillStyle = bg
  c.fillRect(0, 0, 1080, 1350)
  for (let i = 0; i < 241; i++) {
    const x = ((i * 217) % 973) + 57,
      y = ((i * i * 7 + 537) % 1018) + 48
    if (y < 1038 && ((y > 195 && y < 876) || x < 130 || x > 950)) glint(x, y, 1 + (i % 6), '#def1ff99')
  }
  frame(21, 21, 1038, 1308, 50, gold, 5)
  frame(35, 35, 1010, 1280, 39, '#d3bbee77', 2)
  ;[
    [96, 92],
    [984, 92],
    [96, 984],
    [984, 984],
  ].forEach(([x, y]) => glint(x, y, 24, gold))
  type('비춤    ✦    3분 문해력 탐험', 84, 34, gold)
  type(other ? '우리가 깨운 합체 기술' : '나의 수호동물', 158, 51, '#f3f3ff', true)
  if (other && partner) {
    portrait(partner, 315, 501, 443, -0.095, animals[other].tone)
    portrait(hero, 766, 501, 443, 0.095, a.tone)
    glint(541, 514, 64, gold)
    glint(541, 514, 37, 'white')
    type(animals[other].name + '   ×   ' + a.name, 824, 42, gold, true)
    const [name, motto] = combo(other, id)
    type(name, 916, 88, '#fff9ee', true)
    type(motto, 1008, 37, '#e7eaff', false, 540, 'center', 795)
  } else {
    portrait(hero, 540, 513, 585, 0, a.tone)
    glint(228, 741, 42, gold)
    glint(850, 269, 53, '#fcfaff')
    type(a.name, 910, 106, a.tone, true)
    type(a.motto, 1007, 43, '#fff8ed', false, 540, 'center', 811)
  }
  box(73, 1082, 934, 198, 34)
  c.fillStyle = '#ffffff'
  c.fill()
  type('너의 수호동물은?', 1153, 54, '#2f2864', true, 114, 'left', 674)
  type('bichum.net/explore/' + id + '/   ·   같이 탐험하자!', 1220, 31, '#495479', false, 114, 'left', 666)
  c.imageSmoothingEnabled = false
  c.drawImage(qr, 800, 1088, 186, 186)
  return new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(Error('PNG export unavailable'))), 'image/png'),
  )
}
