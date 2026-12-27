import { expect, test } from 'vitest'
import {context,digest,safeEdit,clean} from './context'
test('수업판은 같은 문장의 두 수상과 다른 문맥을 따로 저장한다',async()=>{
  const t='수상 스키 대회에서 수상했어요.'
  const a={word:'수상',start:0,end:2}
  const b={...a,start:t.lastIndexOf('수상'),end:t.lastIndexOf('수상')+2}
  const first=await context(t,a)
  expect(first.key).not.toBe((await context(t,b)).key)
  expect(first.key).not.toBe((await context('수상했다.',a)).key)
  expect(first.key).toBe((await context('수상  스키 대회에서 수상했어요!',a)).key)
  expect(first.clue).toBe('스키')
})
test('동일 한자 분자도 뜻풀이로 구별하고 승인 데이터는 허용된 필드만 남긴다',async()=>{
  const key=await digest('class')
  const e={word:'분자',origin:'分子',definition:await digest('수학'),clue:'분모',raw:'비공개'}
  expect(e.definition).not.toBe(await digest('과학'))
  expect(safeEdit(key,e)).toBe(true)
  expect(safeEdit(key,{...e,clue:'임의 문장'})).toBe(false)
  expect(clean(e)).not.toHaveProperty('raw')
})
