// Layered silhouettes and a repeatable sky, with a static reduced-motion view.
export function sky() {
  let seed = 171
  function random() {
    seed = (seed * 16807) % 2147483647
    return seed / 2147483647
  }
  const stars = document.querySelector('#stars')!
  stars.innerHTML = Array.from({ length: 126 }, (_, i) => {
    const size = i % 12 === 0 ? 9 + Math.floor(random() * 7) : 1 + Math.floor(random() * 3)
    return `<i class="${i % 12 === 0 ? 'glint' : ''}" style="left:${random() * 100}%;top:${random() * 95}%;width:${size}px;height:${size}px;animation-delay:-${random() * 6}s;background:${['#fff6d1', '#93dfff', '#c1adff'][i % 3]}"></i>`
  }).join('')
  const ridge = (level: number, color: string, trees: boolean) => {
    let path = 'M-10 360'
    let slope = 0,
      forest = ''
    for (let x = 0; x < 1460; x += 8) {
      const distance = Math.abs(x - 720) / 720
      slope = slope * 0.94 + (random() - 0.5) * 14
      const y =
        Math.floor((level - 115 * distance + slope + Math.sin(x / 58) * 14 + Math.cos(x / 35) * 6) / 4) * 4
      path += `H${x}V${y}`
      if (trees && random() < 0.7) {
        const h = 8 + Math.floor(random() * random() * 67 * distance)
        forest += `M${x - 10} ${y + 6}l8 -${h * 0.45}h-4l9 -${h * 0.55} 9 ${h * 0.55}h-4l8 ${h * 0.45}Z`
      }
    }
    return `<path fill="${color}" d="${path}V365H-10Z${forest}"/>`
  }
  document.querySelector('#hills')!.innerHTML =
    `<svg viewBox="0 0 1440 360" preserveAspectRatio="none"><defs><linearGradient id="skyline" x1="0" x2="0" y1="0" y2="1"><stop stop-color="#764bf2" stop-opacity="0"/><stop offset=".48" stop-color="#865fea" stop-opacity=".38"/><stop offset=".72" stop-color="#ef8ebc" stop-opacity=".6"/><stop offset="1" stop-color="#221968"/></linearGradient></defs><path fill="url(#skyline)" d="M0 0H1440V360H0Z"/>${ridge(237, '#343680', false)}${ridge(278, '#252964', false)}${ridge(316, '#151b47', true)}${ridge(366, '#0a1030', true)}</svg>`
}
const shapes = {
  sound: '<path d="m4 9 3 0 5-4v14l-5-4H4zM16 9a5 5 0 0 1 0 6m3-9a9 9 0 0 1 0 12"/>',
  mute: '<path d="m4 9 3 0 5-4v14l-5-4H4zM16 10l5 5m0-5-5 5"/>',
  wide: '<path d="M4 9V4h5M15 4h5v5M4 15v5h5m6 0h5v-5"/>',
  arrow: '<path d="M4 12h16m-7-7 7 7-7 7"/>',
  star: '<path fill="currentColor" d="m12 2 3 6.2 6.9 1-5 4.8 1.2 6.8L12 17.5l-6.1 3.3L7 14 2 9.2l7-1Z"/>',
  spark:
    '<path fill="currentColor" d="M10 3Q10 12 2 13Q10 13 10 22Q11 13 19 13Q10 12 10 3Z"/><path d="M18 2v6m-3-3h6"/>',
  time: '<circle cx="12" cy="12" r="9"/><path d="M12 6v6l4 2"/>',
  play: '<path fill="currentColor" d="m7 4 12 8-12 8Z"/>',
  share:
    '<circle cx="6" cy="12" r="3"/><circle cx="17" cy="5" r="3"/><circle cx="17" cy="19" r="3"/><path d="m9 10 5-3m-5 7 5 3"/>',
  link: '<path d="m10 7 2-2a5 5 0 0 1 7 7l-2 2M7 10l-2 2a5 5 0 0 0 7 7l2-2m-5-2 6-6"/>',
  check: '<path d="m4 12 5 5 11-11" stroke-width="3"/>',
  save: '<path d="M12 3v11m-5-5 5 5 5-5M4 15v5h16v-5"/>',
  again: '<path d="M4 12a8 8 0 1 0 3-6L4 9m0-6v6h6"/>',
  lock: '<rect x="5" y="10" width="14" height="11" rx="3"/><path d="M8 10V7a4 4 0 0 1 8 0v3m-4 4v3"/>',
  close: '<path d="m6 6 12 12m0-12L6 18"/>',
}
export const icon = (name: keyof typeof shapes) =>
  `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${shapes[name]}</svg>`
export function mapSigns(text: string) {
  const glyphs: Record<string, string> = {
    나무: '<path fill="#cd784c" d="M18 22h7v17h-7z"/><path fill="#62c77e" d="M5 31l8-12H9L21 2l12 17h-4l8 12z"/><path d="M16 14l5-7" stroke="#ccff99"/>',
    깃발: '<path fill="#ff7070" d="M10 6q6-5 13-1t12-1v19q-5 4-12 1t-13 1Z"/><path d="M10 4v34M6 38h9"/><path stroke="#fff7c1" d="m21 10v8m-4-4h8"/>',
    바위: '<path fill="#9b9fca" d="M2 34l6-17 11-9 13 5 8 21-21 4Z"/><path fill="#d1d6ee" d="m8 17 11-9 13 5-9 6-5 12Z"/><path fill="#8185ab" d="M23 19l9-6 8 21-22-3Z"/>',
  }
  return `<span class="signs" aria-hidden="true">${text
    .split(' ')
    .map(
      (t) =>
        `<svg viewBox="0 0 42 42" stroke="#333969" stroke-width="2" stroke-linejoin="round">${glyphs[t]}</svg>`,
    )
    .join('')}</span>`
}
