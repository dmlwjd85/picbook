export function startRoom(Bichum,notice,cloud){
const $=id=>document.getElementById(id)
const {analyze,profile,palette,part,choicesFor}=Bichum
$('credits').textContent=notice
const lessons=[
['수상','수상 스키 대회에서 수상했어요.'],
['시장','서울 시장은 전통 시장을 방문했어요.'],
['기상','오늘은 기상 후에 기상 예보를 확인했어요.'],
['사과','과일 가게에서 사과를 샀어요. 동생에게 진심으로 사과했어요.'],
['수면','수면 위에 달이 비쳐요. 충분한 수면을 취했어요.'],
['전기','도서관에서 위인 전기를 읽었어요. 발전소는 전기를 만들어요.'],
['사고','창의적인 사고로 교통 사고를 줄여요.'],
['검사','검사가 혈액 검사를 의뢰했어요.'],
['수도','서울은 우리나라의 수도다. 축구 수비가 튼튼하다. 경찰이 사건을 수사했다. 쌀 수요가 늘었다.'],
['수도','우리나라의 수도는 서울이에요. 수도에서 물이 나와요.'],
['유리','자연환경이 유리한 지역에 모여 살았다. 창문은 투명한 유리로 만들었다.'],
['인구밀도','인구 밀도는 인구수와 면적에 어떤 영향을 받나요?'],
['분자','분수의 분자는 가로선 위에 써요. 물 분자는 원자로 이루어져요.']]
function tag(el,n,text){let a=document.createElement(n);el.append(a);a.textContent=text;return a}
lessons.forEach(([name],i)=>$('sample').add(new Option(String(i+1).padStart(2,'0')+'　'+(i===8?'십색과 별':name),i)))
palette.forEach(c=>tag($('colors'),'i','').style.background=Bichum.finish.swatch(c))
let stage=0,sentence='',hits=[],sel=0,epoch=0,member=false
const session=new Map()
function load(str){
 sentence=str;stage=0;sel=0
 $('notice').textContent=''
 sync(true)
}
function draw(el,w,h,lit){
  Array.from(w).forEach((c,i)=>{const a=tag(el,'span',c);const info=part(c,h?.[i],h);if(lit&&info)Bichum.sense(a,info)})
}
function render(){
 const paper=$('paper'),msg=$('meaning');paper.replaceChildren();msg.replaceChildren()
 paper.style.fontSize=sentence.length>76?'clamp(24px,2.6vw,46px)':''
 let pos=0
 hits.forEach((v,i)=>{
  paper.append(sentence.slice(pos,v.start))
  const b=tag(paper,'button','')
  const color=new Map(v.at.map((a,k)=>[a,part(v.word[k],v.origin?.[k],v.origin)]))
  for(let j=v.start;j<v.end;j++){const glyph=tag(b,'span',sentence[j]);if(stage&&color.get(j))Bichum.sense(glyph,color.get(j))}
  b.className=stage&&sel===i?'focus':stage&&v.provisional?'weak':''
  b.onclick=()=>{sel=i;stage=Math.max(stage,1);render();if(sentence.length>70)$('meaning').scrollIntoView({block:'center'})}
  pos=v.end
 })
 paper.append(sentence.slice(pos))
 const v=hits[sel]
 $('edit').disabled=!v;$('reveal').disabled=!v
 if(!v)tag(msg,'span','뜻을 찾은 낱말이 없어요. 앞뒤 문장을 더 넣어 보세요.')
 else if(!stage)tag(msg,'span','어떤 낱말이 눈에 띄나요?')
 else if(stage===1){tag(msg,'span','밑줄 친 낱말은 어떤 뜻일까요?');tag(msg,'small','앞뒤에서 단서를 찾아보세요.')}
 else {
  const def=tag(msg,'strong','');draw(def,v.word,v.origin,true);def.append('　'+(v.gloss||'등록된 음절 뜻을 함께 읽어 보세요.'))
  const chips=tag(msg,'div','');chips.className='syll'
  Array.from(v.word).forEach((c,i)=>{const partData=part(c,v.origin?.[i],v.origin);if(!partData)return;const a=tag(chips,'span',partData.meaning+' ');Bichum.sense(tag(a,'b',c),partData)})
  tag(msg,'small',v.label|| (v.chosen?'선생님이 고른 뜻':v.provisional?'문맥에 따른 추천 · 다른 뜻도 확인해 보세요.':'비춤 사전에서 찾은 뜻'))
 }
 ;['plain','color','reveal'].forEach((id,i)=>$(id).setAttribute('aria-pressed',String(stage===i)))
}
function sample(i){if($('sample').length>lessons.length)$('sample').remove(lessons.length);$('sample').value=i;load(lessons[i][1])}
$('sample').onchange=e=>{if(+e.target.value<lessons.length)sample(+e.target.value)}
$('next').onclick=()=>sample((+$('sample').value+1)%lessons.length)
$('reset').onclick=()=>{$('text').value='';$('options').replaceChildren();session.clear();sample(0)}
$('custom').onclick=()=>{$('text').value=$('sample').value==lessons.length?sentence:'';$('write').showModal();$('text').focus()}
$('apply').onclick=()=>{const v=$('text').value.trim();if(!v)return;$('write').close();if($('sample').length===lessons.length)$('sample').add(new Option('내 문장',lessons.length));$('sample').value=lessons.length;load(v)}
$('write').onclose=()=>{
 $('text').value=''
 $('write').querySelector('h2').textContent='수업에 쓸 문장'
 $('write').querySelector('small').textContent='이름이나 개인 정보는 빼고, 수업 자료를 600자까지 입력하세요.'
}
$('edit').onclick=()=>{
 const v=hits[sel];if(!v)return
 $('undo').hidden=!['내가 고친 뜻','이 수업에서 고른 뜻'].includes(v.label)
 const list=$('options');list.replaceChildren()
 for(const {gloss,origin} of choicesFor(v.word)){
  const b=tag(list,'button','');draw(b,v.word,origin,true);b.append('　'+(gloss||Array.from(v.word).map((c,i)=>part(c,origin[i])?.meaning||c).join(' · ')))
  b.onclick=()=>{correct(v,{gloss,origin})}
 }
 $('pick').showModal()
}
$('guide').onclick=()=>$('help').showModal()
$('full').onclick=async()=>{try{if(!document.fullscreenElement)await document.documentElement.requestFullscreen();else await document.exitFullscreen()}catch{$('full').textContent='F11로 전체 화면'}}
document.onfullscreenchange=()=>{$('full').textContent=document.fullscreenElement?'전체 화면 닫기':'전체 화면'}
for(const b of document.querySelectorAll('[data-close]'))b.onclick=()=>b.closest('dialog').close()
;['plain','color','reveal'].forEach((k,i)=>$(k).onclick=()=>{stage=i;render()})
document.addEventListener('keydown',e=>{if(document.querySelector('dialog[open]')||e.target.matches('select,textarea')||e.metaKey||e.ctrlKey||e.altKey)return
 if(['1','2','3'].includes(e.key))$( ['plain','color','reveal'][+e.key-1] ).click()
 else if(hits.length&&['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();sel=(sel+(e.key==='ArrowRight'?1:-1)+hits.length)%hits.length;stage=Math.max(1,stage);render()}
})
// A temporary choice is scoped to this room. It never changes a different occurrence.
const slot=h=>JSON.stringify([sentence,h.start,h.word])
function sync(focus=false){
 const id=++epoch
 const current=analyze(sentence,false,{levels:[profile(sentence)],article:true,lesson:true,school:true})
 if(focus===true)sel=Math.max(0,current.findIndex(h=>h.word===lessons[+$('sample').value]?.[0]))
 const apply=values=>{
   if(id!==epoch)return
   hits=current.map((v,i)=>{
     const patch=session.get(slot(v))||values[i]
     return patch?{...v,...patch,chosen:true,provisional:false}:v
   })
   render()
 }
 apply([])
 if(cloud)Promise.all(current.map(v=>cloud.resolve(sentence,v))).then(apply).catch(()=>{$('notice').textContent='저장된 뜻을 확인하지 못했습니다.'})
}
function correct(hit,option){
 const localUndo=!option&&hit.label==='이 수업에서 고른 뜻'
 $('pick').close()
 stage=2
 const key=slot(hit)
 if(option)session.set(key,{...option,label:'이 수업에서 고른 뜻'})
 else session.delete(key)
 sync()
 if(localUndo||!member||!cloud||option&&!$('cloudsave').checked){
   $('notice').textContent='이 수업에서만 적용했습니다.'
   return
 }
 $('notice').textContent='저장 중…'
 cloud.save(sentence,hit,option).then(()=>{
   session.delete(key)
   $('notice').textContent=option?'내 계정에 저장하고 검수를 요청했습니다.':'내 수정과 검수 요청을 지웠습니다.'
   sync()
 }).catch(()=>{$('notice').textContent='계정 저장 실패 · 연결과 로그인을 확인하고 다시 선택하세요.'})
}
$('undo').onclick=()=>correct(hits[sel])
function clip(t,h){
 const a=t.slice(0,h.start).split(/[.?!。！？\n]/).pop().trimStart()
 const b=t.slice(h.end).match(/^[^.?!。！？\n]*[.?!。！？]?/)[0]
 return [(a.length>60?'…':'')+a.slice(-60),t.slice(h.start,h.end),b.slice(0,64)+(b.length>64?'…':'')]
}
function gloss(v){return (v.gloss||'').trim().replace(/[.]$/,'')}
function shuffle(a){
 for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}
 return a
}
const fallback=['수면','시장','지도','기상','수도','수상','전기','부상','사과'].flatMap(w=>choicesFor(w).slice(0,2))
function quiz(){
 const used=new Set()
 const deck=[...hits.slice(sel),...hits.slice(0,sel)].filter(h=>{
   if(!h.origin||!gloss(h)||used.has(h.word+h.origin+gloss(h))||h.provisional)return false
   used.add(h.word+h.origin+gloss(h));return true
 }).slice(0,5)
 if(!deck.length || hits[sel]?.provisional){
   $('notice').textContent=hits.length?'추천한 뜻을 먼저 확인해 주세요. 고른 뒤 다시 퀴즈를 누르세요.':'한자어가 있는 문장을 넣어 주세요.'
   if(hits.length)$('edit').click()
   return
 }
 let n=0,score=0
 const source=sentence
 function next(){
   const h=deck[n],right=gloss(h),box=$('answers'),q=$('question')
   const [left,target,tail]=clip(source,h)
   $('quiz').querySelector('h2').hidden=false
   $('number').textContent='낱말 퀴즈　'+(n+1)+' / '+deck.length
   q.replaceChildren(left);tag(q,'mark',target);q.append(tail)
   box.replaceChildren()
   $('advance').hidden=true
   $('show').hidden=false
   $('feedback').textContent='문장에서 뜻을 짐작해 보세요.'
   const similar=choicesFor(h.word).filter(v=>v.origin!==h.origin||h.word==='분자')
   const pool=[...similar,...deck.filter(v=>v.word!==h.word),...fallback].map(gloss)
   const wrong=[...new Set(pool)].filter(v=>v && v!==right && v.length<72 && !right.includes(v) && !v.includes(right) && !v.includes(h.word)).slice(0,2)
   let clean=true,done=false
   function reveal(teacher){
     if(done)return
     done=true
     if(clean&&!teacher)score++
     for(const b of box.children){b.disabled=true;if(b.dataset.index===String(options.indexOf(right)))b.className='correct'}
     const text=$('feedback')
     text.replaceChildren(teacher?'정답 공개　':'맞았어요!　')
     draw(text,h.word,h.origin,true);text.append(' · '+right)
     $('show').hidden=true
     $('advance').hidden=false
     $('advance').textContent=n===deck.length-1?'결과 보기':'다음 문제 ›'
   }
   const options=shuffle([right,...wrong])
   options.forEach((label,i)=>{
     const b=tag(box,'button','');b.dataset.index=i
     tag(b,'b',String(i+1).padStart(2,'0'));tag(b,'span',label)
     b.onclick=()=>{
       if(done)return
       if(label===right)return reveal(false)
       clean=false;b.className='wrong';b.disabled=true
       $('feedback').textContent='다시 읽어 보세요. 앞뒤 말과 어울리는 뜻은 무엇일까요?'
     }
   })
   $('show').onclick=()=>reveal(true)
   $('advance').onclick=()=>{
     if(++n<deck.length)return next()
     $('quiz').querySelector('h2').hidden=true
     $('number').textContent='퀴즈 마침'
     q.textContent='첫 시도에 맞힌 문제　'+score+' / '+deck.length
     box.replaceChildren()
     $('feedback').textContent='어떤 말이 단서였는지 설명해 볼까요?'
     $('advance').textContent='문장으로 돌아가기'
     $('advance').onclick=()=>$('quiz').close()
   }
 }
 next();$('quiz').showModal()
}
$('ask').onclick=quiz
// Sentences and intended senses are paired explicitly. Never let a frequency guess become a comparison key.
const pairs=[
 ['수상','水上','강에서 수상 스키를 탔어요.','受賞','글쓰기 대회에서 수상했어요.'],
 ['수도','首都','우리나라의 수도는 서울이에요.','水道','수도를 틀자 물이 나왔어요.'],
 ['기상','起床','아침 여섯 시에 기상했어요.','氣象','비가 올지 기상 예보를 봐요.'],
 ['시장','市長','시장이 시청에서 회의를 열었어요.','市場','시장에서 채소를 샀어요.'],
 ['사과','沙果','잘 익은 사과를 깎았어요.','謝過','잘못을 인정하고 사과했어요.'],
 ['수면','水面','잔잔한 수면에 달이 비쳐요.','睡眠','건강하려면 충분한 수면이 필요해요.'],
 ['전기','傳記','위인의 전기를 읽었어요.','電氣','전기가 흐르면 전구가 켜져요.'],
 ['사고','思考','새로운 생각에는 창의적 사고가 필요해요.','事故','횡단보도에서 교통 사고가 났어요.'],
 ['검사','檢事','검사가 법정에서 질문했어요.','檢査','병원에서 혈액 검사를 받았어요.'],
 ['유리','有利','자연환경이 유리한 지역에 모여 살았어요.','琉璃','창문은 투명한 유리로 만들었어요.'],
 ['유리','有利','연습을 많이 한 쪽이 유리해요.','遊離','현실과 유리된 계획을 다시 짰어요.'],
 ['분자','分子','분수의 분자는 가로선 위에 써요.','分子','물 분자는 원자로 이루어져요.'],
 ['부상','負傷','경기 중에 팔에 부상을 입었어요.','浮上','잠수함이 물 위로 부상했어요.'],
 ['지도','地圖','지도에서 우리 학교를 찾아요.','指導','선생님의 지도를 받아 연습해요.'],
 ['주식','主食','우리 가족은 쌀을 주식으로 먹어요.','株式','회사의 주식을 샀어요.'],
 ['사료','史料','옛 기록은 역사를 연구하는 사료예요.','飼料','농장에서 소에게 사료를 주었어요.'],
 ['지방','地方','남부 지방에 비가 왔어요.','脂肪','견과류에는 지방이 들어 있어요.'],
 ['수입','收入','우리 집의 수입과 지출을 적어요.','輸入','외국에서 과일을 수입했어요.']
]
function compare(){
 const select=$('pairselect')
 select.replaceChildren()
 const cards=[]
 function add(title,a,b){
   if(!a||!b||!gloss(a)||!gloss(b)||gloss(a)===gloss(b))return
   select.add(new Option(title,cards.length))
   cards.push([a,b])
 }
 const chosen=hits[sel]
 if(chosen && !chosen.provisional){
   const other=hits.find(v=>v.word===chosen.word && gloss(v)!==gloss(chosen) && !v.provisional)
   if(other)add(chosen.word+' · 지금 문장',... [chosen,other].map(h=>({...h,parts:clip(sentence,h)})))
 }
 for(const [w,x,a,y,b] of [...pairs].sort((a,b)=>Number(b[0]===chosen?.word)-Number(a[0]===chosen?.word))){
   const options=choicesFor(w)
   function make(t,o,i){
     const pos=t.indexOf(w),v=options.find(u=>u.origin===o && (w!=='분자'||u.gloss.includes(i?'물질':'분수')))
     if(!v||pos<0)return null
     return {...v,word:w,parts:[t.slice(0,pos),w,t.slice(pos+w.length)]}
   }
   add(w+(w==='유리'?(y==='琉璃'?' · 창문':' · 현실'):''),make(a,x,0),make(b,y,1))
 }
 function show(lit){
   const body=$('pairbody')
   body.replaceChildren()
   cards[select.selectedIndex].forEach((v,i)=>{
     const block=tag(body,'article','')
     tag(block,'small',i?'두 번째 문장':'첫 번째 문장')
     const p=tag(block,'p',v.parts[0])
     const target=tag(p,'b','');draw(target,v.word,v.origin,lit);p.append(v.parts[2])
     tag(block,'div',lit?gloss(v):'어떤 말이 단서일까요?')
   })
   $('contrast').textContent=lit?'다시 가리기':'색과 뜻 함께 보기'
   $('contrast').onclick=()=>show(!lit)
 }
 select.onchange=()=>show(false)
 show(false);$('pair').showModal()
}
$('compare').onclick=compare
async function moderate(){
 const list=$('queue')
 if(!$('reviews').open)$('reviews').showModal()
 list.textContent='검수 요청을 확인하고 있습니다.'
 try{
   const rows=await cloud.review()
   if(!$('reviews').open)return
   list.textContent=rows.length?'':'검수 요청이 없습니다.'
   for(const {key,e,gloss,published} of rows){
     const row=tag(list,'div','');row.className='decision'
     tag(row,'small',(published?'적용 중':'검수 대기')+' · 단서 '+(e.clue||'없음')+' · '+key.slice(0,7))
     tag(row,'p',e.word+' ('+e.origin+')　'+gloss)
     for(const [action,title] of published?[['withdraw','적용 철회']]:[['approve','승인'],['reject','반려']]){
       const b=tag(row,'button',title)
       b.onclick=async()=>{
         for(const item of row.querySelectorAll('button'))item.disabled=true
         try{await cloud.decide(key,e,action);await moderate()}
         catch{tag(row,'p','처리하지 못했습니다. 다시 열어 확인하세요.')}
       }
     }
   }
 }catch{list.textContent='검수함을 불러올 수 없습니다. 관리자 로그인과 연결을 확인하세요.'}
}
$('moderate').onclick=moderate
function receive(text,check=false){
 if(typeof text!=='string'||!text.trim())return
 $('text').value=text.slice(0,600)
 if(check){
   $('write').querySelector('h2').textContent='인식한 문장을 확인해 주세요'
   $('write').querySelector('small').textContent='숫자·단위와 띄어쓰기는 원문과 다를 수 있어요. 학생 이름이나 개인 정보는 빼고, 수업에 쓸 문장만 남겨 주세요. 앞 600자까지 표시합니다.'
   $('write').showModal()
   return
 }
 $('apply').click()
 $('text').value=''
 if(text.length>600)$('notice').textContent='앞 600자만 가져왔습니다.'
}
sample(0)
if(cloud){
 $('login').href=new URL('login',location.href).href
 cloud.watch(sync,(label,connected,admin)=>{
   if(member&&!connected){session.clear();$('notice').textContent='';$('pick').close();$('quiz').close();$('pair').close()}
   member=connected
   if(!admin){$('reviews').close();$('queue').replaceChildren()}
   $('status').textContent=label
   $('login').hidden=member
   $('moderate').hidden=!admin
   $('savefield').hidden=!member
   $('explain').textContent=member?'검수 전에는 내 계정에만 적용됩니다. 승인 후에는 같은 문장을 읽는 사람에게도 적용됩니다.':'로그인 전에는 이 수업에서만 적용됩니다.'
 })
}else{
 $('explain').textContent='이 창에서만 적용됩니다. 다른 기기에도 저장하려면 계정 연동 수업판에서 고르세요.'
 $('online').hidden=false
 $('online').onclick=()=>{
   const target='https://bichum.net'
   const child=window.open(target+'/picbook/?study=classroom')
   if(!child){$('notice').textContent='팝업을 허용하고 다시 눌러 주세요.';return}
   const send=event=>{
     if(event.source!==child||event.origin!==target||event.data!=='bichum-room-ready')return
     child.postMessage({type:'bichum-lesson',text:sentence},target)
     removeEventListener('message',send)
   }
   addEventListener('message',send)
   setTimeout(()=>removeEventListener('message',send),30000)
 }
}
return receive
}
