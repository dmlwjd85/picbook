import {startFeed} from '../malbitFeed'
import {beforeAll} from 'vitest'
beforeAll(()=>startFeed(false))
import {it,expect} from 'vitest'
import cases from './nearby-cases.json'
import { part } from './index'
import {recommend} from './recommend'
it('separates senses, particles, same-origin glosses and contextual syllable meanings',()=>{
 for(const row of cases){
  const [text,word,root,gloss,index,hun]=row as [string,string,string,string?,number?,string?]
  const hits=recommend(text).filter(h=>h.word===word)
  expect(hits.map(h=>h.origin).join(' '),text).toBe(root)
  if(gloss)expect(hits[0].gloss,text).toContain(gloss)
  if(index!==undefined)expect(part(word[index],root[index],root)?.meaning,text).toBe(hun)
 }
})

it('uses a subject for 분자 only when direct clues are absent',()=>{
  for(const [text,meaning] of [
    ['과학 시간에 분자를 관찰해요.','물질'],
    ['생명과학 수업에서 분자를 배워요.','물질'],
    ['수학 교과서에서 분자를 찾아요.','분수'],
    ['과학 시간에 분모와 분자를 다루었어요.','분수'],
    ['수학 시간에도 물 분자 모형을 살펴보았어요.','물질'],
  ])expect(recommend(text).find(h=>h.word==='분자')?.gloss,text).toContain(meaning)
  const mixed='수학 시간에 분자를 배워요. 과학 시간에 분자를 관찰해요.'
  expect(recommend(mixed).filter(h=>h.word==='분자').map(h=>h.gloss?.split(' ')[0])).toEqual(['분수에서','물질의'])
})
