// Same inventory and order as the 10 grades of 수 in the production dictionary.
// Gold includes more than one reading, hence we show one representative word.
export const senses = [
  ['셈', '數', '수학', '數學', '수학 시간에 별을 세어 봐요.', '얼마나 많은지 셀 때 쓰는 수예요.', '빨강'],
  ['물', '水', '수영', '水泳', '물속에서 수영을 해요.', '강이나 바다를 채우는 물이에요.', '주황'],
  ['손', '手', '박수', '拍手', '손뼉을 치며 박수를 보내요.', '물건을 잡고 손뼉을 치는 손이에요.', '노랑'],
  ['거둘', '收', '수확', '收穫', '텃밭에서 토마토를 수확했어요.', '여기저기 있는 것을 한데 모아요.', '초록'],
  ['받을', '受', '수상', '受賞', '그림 대회에서 수상했어요.', '누군가 건네주는 것을 받아요.', '파랑'],
  [
    '줄',
    '授',
    '수여',
    '授與',
    '교장 선생님이 상장을 수여했어요.',
    '물건이나 배움을 다른 사람에게 줘요.',
    '남색',
  ],
  ['나를', '輸', '수송', '輸送', '배로 섬까지 짐을 수송해요.', '사람이나 물건을 다른 곳으로 옮겨요.', '보라'],
  [
    '닦을',
    '修',
    '수리',
    '修理',
    '고장 난 자전거를 수리했어요.',
    '다듬거나 고쳐서 다시 쓸 수 있게 해요.',
    '분홍',
  ],
  [
    '머리',
    '首',
    '수도',
    '首都',
    '우리나라의 수도는 서울이에요.',
    '몸의 머리처럼 한 나라의 중심이 되는 곳이에요.',
    '은빛',
  ],
  ['지킬', '守', '수비', '守備', '골문 앞에서 힘껏 수비해요.', '소중한 것을 빼앗기지 않게 지켜요.', '금빛'],
]
// The TV headline at 00:11 in the Wordverse introduction. Match the on-screen wording.
export const coldWaveHeadline = '수도권에 이른 한파가 찾아와 많은 가정의 수도가 얼어붙고 있습니다.'
export const cases = [
  {
    word: '수상',
    parts: ['', ' 스키 대회에서 ', '했어요.'],
    text: ['물 위에서 스키를 타요.', '대회에서 상을 받았어요.'],
    root: ['水上', '受賞'],
    photo: ['ski', 'award'],
    hint: ['스키', '대회에서'],
  },
  {
    word: '수도',
    parts: coldWaveHeadline.split('수도'),
    text: ['한 나라의 중심 도시예요. 수도권은 서울과 그 주변을 말해요.', '집집마다 물을 보내 주는 시설이에요.'],
    root: ['首都', '水道'],
    photo: ['capital', 'tap'],
    hint: ['수도권', '얼어붙고'],
  },
]
export const icons = {
  search: '<circle cx="10.5" cy="10.5" r="7.3"/><path d="m16 16 5 5"/>',
  arrow: '<path d="M3 12h17m-7-7 7 7-7 7"/>',
  down: '<path d="m6 9 6 6 6-6"/>',
  plus: '<path d="M4 12h16M12 4v16"/>',
  go: '<path d="M5 19 19 5M6 5h13v13"/>',
  skip: '<path d="m9 5 7 7-7 7"/>',
  user: '<circle cx="12" cy="7" r="3.75"/><path d="M4 21v-2a8 5.8 0 0116 0v2"/>',
  play: '<circle cx="12" cy="12" r="9.4"/><path d="M10 8.4v7.2l6-3.6z" fill="currentColor" stroke-width="1.2"/>',
  spark:
    '<path d="M9 4q1 9 8 9-7 0-8 9-1-9-8-9 7 0 8-9Z" fill="currentColor" stroke-width="1"/><path d="M18 1q.5 5 4.5 5Q18.5 6 18 11q-.5-5-4.5-5Q17.5 6 18 1Z" fill="currentColor" stroke-width="1"/>',
  menu: '<path d="M3 6h18M3 12h18M3 18h18"/>',
  close: '<path d="M5 5l14 14M5 19 19 5"/>',
  reset: '<path d="M3.5 3.5v6h6m-6 0a9 9 0 113 10"/>',
  book: '<path d="M2 5q6-2 10 1.6Q16 3 22 5v15q-6-2-10 1.5Q8 18 2 20ZM12 7v14"/>',
  sound: '<path d="M3 9h4l5-5v16l-5-5H3Zm13-1a6 6 0 010 8m3-11a10 10 0 010 14"/>',
  check: '<path d="m4 12 5 5 11-11"/>',
  ticket: '<path d="M2 5h20v5a2 2 0 000 4v5H2v-5a2 2 0 000-4ZM15 5v2m0 4v2m0 4v2"/>',
}
