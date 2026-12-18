import { MeetFriends, StoryFriends } from './StoryFriends'
import river from '../assets/together/river.webp'

// Positions in the original 1860 × 846 illustration. A second, smaller glyph
// falls into the pages while the six large syllables stay readable.
const lights = [
  {
    text: '수',
    color: '#ff9b43',
    x: 537,
    y: 164,
    angle: -10,
    path: 'C40 99 132 12 206 94 S333 175 456 147 S792 181 771 480',
  },
  {
    text: '상',
    color: '#ff6886',
    x: 685,
    y: 155,
    angle: 7,
    path: 'C29 60 113 220 249 169 S659 201 623 489',
  },
  {
    text: '공',
    color: '#ffdf53',
    x: 832,
    y: 201,
    angle: -5,
    path: 'C12 140 81 139 188 115 S516 182 476 443',
  },
  {
    text: '중',
    color: '#5cf5b4',
    x: 985,
    y: 218,
    angle: 9,
    path: 'C34 129 83 61 195 147 S343 314 323 426',
  },
  {
    text: '해',
    color: '#5ed8ff',
    x: 1148,
    y: 210,
    angle: -7,
    path: 'C19 137 98 166 135 260 Q183 351 160 434',
  },
  { text: '류', color: '#c197ff', x: 1294, y: 308, angle: 11, path: 'C-4 116 60 162 14 336' },
]

export function WordStream() {
  return (
    <div className="tg-landscape">
      <img
        src={river}
        alt="비춤 어휘의 별에서 수, 상, 공, 중, 해, 류 여섯 글자가 무지갯빛을 따라 비춤 픽쳐북의 펼쳐진 그림책으로 쏟아져요. 봄이가 손가락으로 가리키는 빛을 반디가 돋보기로 살펴봐요."
        width="1860"
        height="846"
        fetchPriority="high"
      />
      <svg viewBox="0 0 1860 846" aria-hidden="true">
        <defs>
          <path
            id="tg-stream"
            d="M428 233 C562 308 618 118 759 264 S977 257 1097 319 S1353 467 1308 644"
          />
          <radialGradient id="tg-dust">
            <stop stopColor="#fff" />
            <stop offset=".25" stopColor="#fffce0" />
            <stop offset="1" stopColor="#ffc44d" stopOpacity="0" />
          </radialGradient>
        </defs>
        <StoryFriends />
        <g className="tg-sparks">
          {Array.from({ length: 14 }, (_, i) => (
            <circle key={i} fill="url(#tg-dust)" cy={Math.sin(i * 2.1) * 21} r={i % 3 === 0 ? 12 : 7}>
              <animateMotion dur="5.6s" begin={-i * 0.4 + 's'} repeatCount="indefinite">
                <mpath href="#tg-stream" />
              </animateMotion>
            </circle>
          ))}
          <g transform="translate(1308 644)">
            <circle fill="url(#tg-dust)" r="56">
              <animate attributeName="opacity" values=".25;.9;.25" dur="2.6s" repeatCount="indefinite" />
            </circle>
            <path d="M0 -38 Q2 -4 23 0 Q2 4 0 38 Q-2 4 -23 0 Q-2 -4 0 -38" fill="#fffef2">
              <animateTransform
                attributeName="transform"
                type="scale"
                values=".24;1;.24"
                dur="2.6s"
                repeatCount="indefinite"
              />
            </path>
          </g>
        </g>
        {lights.map(({ text, color, x, y, angle, path }, i) => {
          const begin = 1.7 * i - 10.2 + 's'
          return (
            <g key={text} transform={'translate(' + x + ' ' + y + ')'} style={{ color }}>
              <g className="tg-echo" opacity="0">
                <animateMotion
                  path={'M0 0 ' + path}
                  dur="10.2s"
                  keyTimes="0;.19;1"
                  keyPoints="0;1;1"
                  calcMode="linear"
                  begin={begin}
                  repeatCount="indefinite"
                />
                <animate
                  attributeName="opacity"
                  values="0;1;1;0;0"
                  keyTimes="0;.024;.149;.19;1"
                  dur="10.2s"
                  begin={begin}
                  repeatCount="indefinite"
                />
                <text y="0.36em">{text}</text>
              </g>
              <g transform={'rotate(' + angle + ')'}>
                <text className="tg-syllable" style={{ animationDelay: -i * 0.83 + 's' }} y="0.36em">
                  {text}
                </text>
              </g>
            </g>
          )
        })}
      </svg>
      <MeetFriends />
    </div>
  )
}
