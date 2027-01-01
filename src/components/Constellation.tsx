import type { Subject } from '../lib/memoryStars'

type Figure = {
  points: [number, number][]
  body: string
  detail: string
  accent: string
}

const figures: Record<Subject, Figure> = {
  science: {
    points: [[134, 184], [238, 114], [448, 40], [366, 193], [268, 262]],
    body: 'M134 184Q168 110 238 114Q327 24 448 40Q440 131 366 193Q364 251 268 262L279 215L219 159Z',
    detail: 'M238 114L219 159M279 215L366 193M361 47Q381 94 426 110M247 138L314 201M354 130a26 26 0 1 1 0-1ZM212 182Q164 207 132 266Q205 253 254 222M214 205L182 234',
    accent: '#7ae6ff',
  },
  social: {
    points: [[130, 181], [294, 41], [471, 181], [379, 253], [205, 253]],
    body: 'M130 181H471L379 253H205ZM294 41L294 154H158ZM316 57Q394 75 441 154H316Z',
    detail: 'M294 41V181M294 45l-68 5 18-13-18-14 68 8M166 214H426M129 268q29-17 58 0t58 0t58 0t58 0t58 0t58 0M280 222a10 10 0 1 1 0-1M341 222a10 10 0 1 1 0-1',
    accent: '#83f5cf',
  },
  history: {
    points: [[167, 245], [105, 136], [300, 47], [495, 136], [433, 245]],
    body: 'M105 136Q163 152 258 58H342Q437 152 495 136L458 170H142ZM167 170H433V245H167ZM197 64Q300 83 403 64Q300 34 197 64',
    detail: 'M105 136Q300 161 495 136M198 171V245M402 171V245M248 171V245M352 171V245M276 245V202Q300 167 324 202V245M130 246H470M118 260H482M99 274H501M271 73L224 144M329 73L376 144',
    accent: '#ffbc94',
  },
  'fairy-tale': {
    points: [[160, 188], [216, 40], [297, 118], [408, 40], [440, 188]],
    body: 'M160 188Q162 140 233 119C126 -11 251 -13 297 118C369 -15 504 0 367 119Q442 139 440 188C433 298 165 298 160 188Z',
    detail: 'M222 59Q231 82 251 101M391 58Q368 75 346 102M246 174a6 10 0 1 1 0-1M366 174a6 10 0 1 1 0-1M291 184H309L300 192ZM300 192Q284 212 271 195M300 192Q316 212 329 195M195 201l21-5M387 196l21 5',
    accent: '#ffb3e1',
  },
  proverb: {
    points: [[289, 42], [457, 117], [310, 211], [146, 132], [201, 264]],
    body: 'M289 42L457 117L310 211L146 132ZM334 233L370 212L371 250ZM334 233L295 239L316 260Z',
    detail: 'M289 42L310 211M146 132Q301 79 457 117M310 211C408 266 236 221 201 264M201 264Q179 284 142 271M310 211Q369 272 408 263T479 263M166 142L102 207M447 127L506 172',
    accent: '#ffde84',
  },
}

export function Constellation({ subject, lit, preview, selected, select }: {
  subject: Subject; lit: number; preview: boolean; selected: number; select: (index: number) => void
}) {
  const { points, body, detail, accent } = figures[subject]
  const count = preview ? points.length : lit
  const complete = count >= points.length
  return <div className="constellation" data-complete={complete} data-preview={preview}>
    <svg className="star-map" aria-hidden="true" viewBox="0 0 600 320" fill="none"
      strokeLinecap="round" strokeLinejoin="round">
      <g stroke={accent} strokeWidth="3.5" opacity={complete ? 1 : .58}>
        <path d={body} fill={accent} fillOpacity={complete ? .2 : .1}/>
        <path d={detail} strokeWidth="3"/>
      </g>
      {points.slice(1).map(([x, y], i) => <line key={i} x1={points[i][0]} y1={points[i][1]} x2={x} y2={y}
        stroke={count > i + 1 ? '#ffde82' : '#dedbff'} strokeWidth={count > i + 1 ? 4 : 3}
        strokeDasharray={count > i + 1 ? undefined : '4 10'} />)}
    </svg>
    {points.map(([x, y], i) => {
      const on = i < count
      const position = { left: x / 6 + '%', top: y / 3.2 + '%' }
      const star = <svg aria-hidden="true" viewBox="0 0 52 52">
        <path strokeWidth="2.6" strokeLinejoin="round" d="M26 3L33 18L49 20L37 32L40 48L26 40L12 48L15 32L3 20L19 18Z"/>
        {on && <path fill="white" opacity=".65" d="M26 8L22 22L10 23L20 26L26 24Z" />}
      </svg>
      return i < lit && !preview ? <button type="button" key={i} className="sky-star lit" style={position}
        aria-label={(i + 1) + '번째 별 문장 보기'} aria-pressed={selected === i} onClick={() => select(i)}>
        {star}
      </button> : <span key={i} aria-hidden="true" style={position} className={'sky-star' + (on ? ' lit' : '')}>{star}</span>
    })}
  </div>
}

export function NightSky() {
  return <svg className="sky-horizon" viewBox="0 0 1000 420" preserveAspectRatio="none" aria-hidden="true">
    <defs>
      <pattern id="stardust" width="247" height="181" patternUnits="userSpaceOnUse">
        {[[12, 55], [64, 86], [134, 30], [225, 42], [204, 128], [111, 151], [173, 117], [23, 143], [151, 64], [53, 5], [73, 125], [42, 74], [222, 163], [85, 43]].map(([x,y],i) =>
          <circle key={i} cx={x} cy={y} r={i % 4 === 0 ? 1.9 : 1} opacity={.35 + .2 * (i % 4)} fill="#f3faff"/>)}
        <path fill="#b4edff" d="M115 85l2 6 5 1-5 2-2 6-2-6-5-2 5-1Z"/>
      </pattern>
    </defs>
    <path fill="url(#stardust)" d="M0 0H1000V420H0Z"/>
    <path fill="#685ba0" d="M0 262L124 360L218 323L470 407L691 344L748 359L905 278L1000 309V420H0Z"/>
    <path fill="#393974" d="M0 314Q135 311 285 394Q520 436 769 368L819 379L1000 263V420H0Z"/>
    <path fill="#191d49" d="M0 343Q114 352 247 399Q490 443 777 387Q904 307 1000 324V420H0Z"/>
    {[0,42,75,119,170,819,864,937,959,990].map((x,i) =>
      <path key={x} transform={'translate(' + x + ' ' + (333 + (i % 5) * 12 - (i > 6 ? 40 : 0)) + ')'}
        fill="#191d49" d="M0 -29L-14 2H-7L-21 25H-11L-26 48H26L11 25H21L7 2H14Z"/>)}
  </svg>
}
