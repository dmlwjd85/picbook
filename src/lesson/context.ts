// Only a one-way key, a dictionary sense and a pre-defined teaching clue leave the page.
// Two identical words in one sentence must have distinct correction keys.
const clues = '스키 물이 물을 수돗물 시상 메달 상장 대회 서울 나라 정부 도시 수도꼭지 배관 정수장 수돗물 날씨 예보 아침 잠자리 경찰 법원 혈액 의사 용서 잘못 과일 사과나무 전통 상점 선거 호수 수면시간 숙면 달빛 발전소 전구 회로 위인 인물 전선 교통 창의 생각 충돌 이익 조건 유리창 창문 투명 현실 자연환경 지역 풍부 편리 분수 분모 물질 원자 입자 몸 상처 수술 떠오 잠수함 지도 위치 가르침 행정 학교 과학 수학 사회 인구 밀도 면적'.split(' ')
export type Token = {word:string,start:number,end:number}
export type Edit = {word:string,origin:string,definition:string,clue:string}
export type Entries = Record<string,Edit>
export function validKey(key:string){return /^[a-f0-9]{64}$/.test(key)}
export function safeEdit(key:string,e:Edit){
  return validKey(key) && e && typeof e.word==='string' && /^[가-힣]{1,20}$/.test(e.word)
    && typeof e.origin==='string' && /^[一-鿿豈-﫿·]{1,20}$/.test(e.origin)
    && validKey(e.definition) && (e.clue==='' || clues.includes(e.clue))
}
export async function digest(value:string){
  const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value))
  return Array.from(new Uint8Array(bytes),x=>x.toString(16).padStart(2,'0')).join('')
}
export async function context(text:string,t:Token){
  const boundary=/[.?!。！？\n]/
  const left=text.slice(0,t.start).split(boundary).pop()!.trimStart()
  const right=text.slice(t.end).split(boundary)[0].trimEnd()
  const normalize=(s:string)=>s.normalize('NFC').replace(/\s+/g,' ')
  const key=await digest(JSON.stringify(['class-v1',normalize(left),t.word,normalize(right)]))
  const clue=clues.map(c=>{
    const a=left.lastIndexOf(c), b=right.indexOf(c)
    return {c,d:Math.min(a<0?Infinity:left.length-a-c.length,b<0?Infinity:b)}
  }).filter(v=>v.d<=12).sort((a,b)=>a.d-b.d)[0]?.c||''
  return {key,clue}
}
export function clean(e:Edit):Edit{
  const {word,origin,definition,clue}=e
  return {word,origin,definition,clue}
}
