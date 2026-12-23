export function prism() {
  // A silver-rimmed hand lens, dispersed wavelengths and etched optical scale
  const colors = [
    '#ff776f',
    '#ffac50',
    '#ffe663',
    '#37dfae',
    '#32c3ff',
    '#6168ff',
    '#b077ff',
    '#ff84c8',
    '#babedf',
    '#efc66a',
  ]
  const line = (i, side = 0, offset = 0) =>
    'M-45 ' +
    (278 + i * 2 + offset) +
    ' C100 ' +
    (272 + i * 3 + offset) +
    ' 200 ' +
    (145 + i * 17 + offset) +
    ' 340 ' +
    (205 + i * 7 + offset) +
    ' S520 ' +
    (258 + i * 22 + offset) +
    ' 716 ' +
    (8 + i * 31 + offset) +
    ' Q830 ' +
    (-114 + i * 46 + offset) +
    ' 960 ' +
    (28 + i * 41 + offset)
  const rays = colors
    .map((c, i) => '<path d="' + line(i) + '" stroke="' + c + '" stroke-width="22"/>')
    .join('')
  const fine = colors
    .map(
      (c, i) =>
        '<path d="' +
        line(i) +
        '" stroke="' +
        c +
        '" stroke-width="1.6"/><path d="' +
        line(i, 0, 7) +
        '" stroke="white" stroke-width="1.8"/>',
    )
    .join('')
  const marks = Array.from(
    { length: 162 },
    (_, i) =>
      '<path opacity="' +
      (i % 9 ? 0.31 : 0.58) +
      '" d="M0 -208 v' +
      (i % 9 ? 4 : 11) +
      '" transform="rotate(' +
      (i * 360) / 162 +
      ')"/>',
  ).join('')
  return `<svg class="glass" viewBox="0 0 740 490" fill="none" aria-hidden="true">
 <defs>
 <linearGradient id="polish" x1="0" y1="0" x2=".66" y2=".87"><stop stop-color="#5e82af"/><stop offset=".125" stop-color="#e2e5ff"/><stop offset=".21" stop-color="#fff"/><stop offset=".3" stop-color="#7ba4dd"/><stop offset=".405" stop-color="#f0eefc"/><stop offset=".5" stop-color="#e7c0ff"/><stop offset=".56" stop-color="#8197c8"/><stop offset=".64" stop-color="#dbfcff"/><stop offset=".81" stop-color="#859bc7"/><stop offset=".84" stop-color="#d2dbff"/><stop offset=".95" stop-color="#fff"/><stop offset="1" stop-color="#89b7ec"/></linearGradient>
 <linearGradient id="edge" x2=".08" y2=".96"><stop stop-color="#fff"/><stop offset=".32" stop-color="#c5e1ff"/><stop offset=".52" stop-color="#968ed5"/><stop offset=".72" stop-color="#e7dcff"/><stop offset="1" stop-color="#778fbd"/></linearGradient>
 <linearGradient id="stem" x2="0" y2="1"><stop stop-color="#a1b2cb"/><stop offset=".09" stop-color="#fff"/><stop offset=".2" stop-color="#edf1ff"/><stop offset=".41" stop-color="#bec5f4"/><stop offset=".61" stop-color="#7992c6"/><stop offset=".72" stop-color="#697aa9"/><stop offset=".85" stop-color="#94abdb"/><stop offset=".96" stop-color="#e9d9f9"/><stop offset="1" stop-color="#acb6da"/></linearGradient>
 <linearGradient id="stem2" x1="0" x2=".92" y2=".34"><stop stop-color="#55698d"/><stop offset=".18" stop-color="#adc1ed"/><stop offset=".52" stop-color="#fff"/><stop offset=".75" stop-color="#d7ecff"/><stop offset="1" stop-color="#6d7fbd"/></linearGradient>
 <radialGradient id="ball" cx=".35" cy=".29" r=".72"><stop stop-color="#fff"/><stop offset=".43" stop-color="#fff" stop-opacity=".69"/><stop offset=".78" stop-color="var(--tint)" stop-opacity=".27"/><stop offset=".92" stop-color="#fbfdff" stop-opacity=".86"/><stop offset="1" stop-color="#a5cafc" stop-opacity=".8"/></radialGradient>
 <linearGradient id="reflex" x2=".45" y2=".85"><stop stop-color="white"/><stop offset=".53" stop-color="white" stop-opacity=".66"/><stop offset=".6" stop-color="#fff" stop-opacity="0"/></linearGradient>
 <linearGradient id="holo"><stop stop-color="#9ddaff"/><stop offset=".2" stop-color="#a590ee"/><stop offset=".3" stop-color="#faa9ea"/><stop offset=".5" stop-color="#ffc88c"/><stop offset=".72" stop-color="#fff882"/><stop offset=".85" stop-color="#91fff6"/><stop offset="1" stop-color="#68b9fe"/></linearGradient>
 <filter id="mist" x="-.4" y="-.75" width="2" height="3"><feGaussianBlur stdDeviation="16"/></filter>
 <filter id="shadow" x="-.4" y="-2" width="2" height="5"><feGaussianBlur stdDeviation="9"/></filter>
 <mask id="rayf"><linearGradient id="v"><stop stop-color="black"/><stop offset=".21" stop-color="white"/><stop offset=".86" stop-color="white"/><stop offset="1" stop-color="black"/></linearGradient><path fill="url(#v)" d="M-50 -100H980V570H-50z"/></mask>
 </defs>
 <g mask="url(#rayf)"><g opacity=".49" filter="url(#mist)">${rays}</g><g opacity=".45">${fine}</g></g>
 <g transform="translate(358 215)">
 <g stroke="#99acd1"><circle r="191" stroke-width=".7" opacity=".42"/><circle r="218" stroke-width=".85" stroke-dasharray="4 8" opacity=".4"/>${marks}</g>
 <g fill="#b0bde5" stroke="#fff" stroke-width="2"><circle cx="-218" r="5"/><circle cy="-218" r="5"/><circle cx="218" r="5"/><circle cy="218" r="5"/></g>
 <ellipse cx="59" cy="240" rx="186" ry="9" fill="#5c73ba" opacity=".13" filter="url(#shadow)"/>
 <g transform="rotate(41)">
 <rect x="151" y="-14" width="64" height="34" rx="7" fill="url(#stem)" stroke="#8aa2c7"/>
 <rect x="187" y="-22" width="185" height="52" rx="26" fill="url(#stem)" stroke="#8794c2"/>
 <rect x="193" y="-20" width="176" height="48" rx="24" fill="url(#stem2)" opacity=".45"/>
 <path d="M209 -15h138q12 0 16 11" stroke="#fff" stroke-width="4.5" opacity=".82" stroke-linecap="round"/>
 <path d="M212 25h133" stroke="url(#holo)" stroke-width="3.5"/>
 <rect x="185" y="-22" width="26" height="52" rx="6" fill="url(#stem)" stroke="#819ac4"/>
 <path d="M190 -21v50M206 -21v50" stroke="#fff" stroke-width="2.5"/>
 </g>
 <circle cy="10" r="172" fill="url(#edge)" stroke="#91a4cf"/>
 <circle r="173" fill="url(#polish)" stroke="white" stroke-width="2"/>
 <circle r="168" fill="none" stroke="#fff" stroke-width="4.5" stroke-opacity=".85"/>
 <circle r="160" fill="#f8fbff" stroke="url(#edge)" stroke-width="5"/>
 <circle r="155" fill="url(#ball)" stroke="url(#holo)" stroke-width="2.7"/>
 <path d="M-136 -26A140 140 0 0 1 69 -122 Q-82 -88 -136 32Z" fill="url(#reflex)"/>
 <path d="M-131 -42A138 138 0 0 1 -48 -128M82 111Q125 79 134 24" stroke="white" stroke-width="6" stroke-linecap="round"/>
 <path d="M-135 -65A146 146 0 0 1 132 -66" stroke="#fff" stroke-width="1.8"/>
 <path d="M-137 93a165 165 0 0 1 53 -237" stroke="white" stroke-width="5"/>
 </g>
 <g fill="#fff"><path d="M227 48q1 39 34 42-33 2-34 39-2-37-37-39 35-3 37-42Z"/><path d="M637 215q1 18 18 19-17 1-18 21-1-20-19-21 18-1 19-19Z"/></g>
 <g fill="#7b8be4"><path d="M92 118q1 11 11 12-10 1-11 12-1-11-11-12 10-1 11-12ZM559 44q1 8 8 9-7 1-8 9-1-8-8-9 7-1 8-9Z"/></g>
 </svg>`
}
export const tap = `<svg role="img" aria-label="얼어붙은 수도꼭지에 매달린 고드름" viewBox="0 0 420 290">
<defs><linearGradient id="frost" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#87c4ee"/><stop offset="1" stop-color="#d8f2ff"/></linearGradient></defs>
<rect width="420" height="290" fill="url(#frost)"/>
<path d="M0 205Q38 172 87 204T198 201T320 192T460 204V304H0" fill="#fff"/>
<g stroke="#427096" stroke-width="2" fill="#fff">${Array.from({ length: 32 }, (_, i) => '<circle opacity=".85" cx="' + ((i * 281) % 420) + '" cy="' + ((i * 37) % 270) + '" r="' + (2 + (i % 3)) + '" stroke="none"/>').join('')}</g>
<g fill="none" stroke-linecap="round"><path d="M-10 121H220Q274 121 274 163" stroke="#315984" stroke-width="67"/><path d="M-10 121H220Q274 121 274 163" stroke="#86b2ca" stroke-width="52"/><path d="M-10 107H220Q261 107 280 133" stroke="#e0f1ff" stroke-width="14"/></g><g stroke="#254777" stroke-width="6"><rect x="105" y="53" width="34" height="61" rx="8" fill="#6f8baa"/><rect x="57" y="38" width="128" height="26" rx="13" fill="#e4725d"/><rect x="233" y="151" width="81" height="24" rx="8" fill="#78adcc"/><path d="M238 176l11 57 15-34 9 73 14-82 9 32 12-46" stroke="#65b2e9" stroke-width="3" fill="#f6fcff"/></g>
</svg>`
