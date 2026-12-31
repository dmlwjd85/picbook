import board from './board.html?raw'
import { startRoom } from './room.js'
import { classroomCloud } from './cloud'
import { profile } from '../school/context22'
import { recommend as analyze,choicesFor } from '../school/recommend'
import { part } from '../school'
import { palette } from '../malbitFeed'
import { markFor } from '../school/rarity'
import * as finish from '../school/finish'
import notice from '../school/NOTICE.txt?raw'

function sense(el:HTMLElement,info:{key:string,color:string}) {
  finish.glyph(el,info.color)
  const mark=markFor(info.key,palette.indexOf(info.color)+1)
  if(mark?.stars){
    el.dataset.bichumStars=mark.symbol
    el.setAttribute('aria-description',mark.description)
    el.title=mark.description
  }
}

export function classroom(){
  document.title='비춤 수업판 · 낱말 퀴즈와 뜻 비교'
  document.body.innerHTML=board
  const receive=startRoom({analyze,choicesFor,part,profile,palette,finish,sense},notice,classroomCloud())
  if(window.opener){
    const source=window.opener
    const listener=(event:MessageEvent)=>{
      if(event.source!==source||event.data?.type!=='bichum-lesson')return
      if(event.origin!==location.origin && event.origin!=='null' && !/^chrome-extension:\/\/[a-p]{32}$/.test(event.origin))return
      removeEventListener('message',listener)
      receive(event.data.text)
      window.opener=null
    }
    addEventListener('message',listener)
    source.postMessage('bichum-room-ready','*')
    setTimeout(()=>removeEventListener('message',listener),30000)
  }
}
