(()=>{const G=["크리스털","오로라","별자리"],z=[["#d7eeff","#ffefff","#c0baff","#230552","#9367ed"],["#fff4f7","#ebfaff","#bcd6ff","#101554","#6586e0"],["#38266c","#181649","#433279","#fff7e1","#ffe3a3"]];function H(s,t,c){const[k,n,p,y,d]=z[s],f=[272,267,258][s],$=[20,64,25][s],l=t==="견습"?111:[0,253,164,111][t.length],r=Array.from(c).length,h=r>6,v=h?[Math.ceil(r/2),Math.floor(r/2)]:[r];return`<svg class="pc-sheet" viewBox="0 0 1024 512" aria-hidden="true">
      <defs>
        <linearGradient id="pcSilk" x1="0" x2="1" y1="0" y2="1">
          <stop stop-color="${p}"/><stop offset=".23" stop-color="${n}"/><stop offset=".5" stop-color="${k}"/>
          <stop offset=".77" stop-color="${n}"/><stop offset="1" stop-color="${p}"/>
        </linearGradient>
        <linearGradient id="pcGem" x1=".15" x2=".8" y1="0" y2="1">
          <stop stop-color="#2d0f87"/><stop offset=".14" stop-color="#a765ef"/><stop offset=".29" stop-color="#1863a3"/>
          <stop offset=".36" stop-color="#31d7ea"/><stop offset=".49" stop-color="#4a35bf"/>
          <stop offset=".65" stop-color="#d344bf"/><stop offset=".81" stop-color="#5154d4"/><stop offset="1" stop-color="#192256"/>
        </linearGradient>
        <linearGradient id="pcMetal"><stop stop-color="#fffef2"/><stop offset=".2" stop-color="#94dcff"/>
          <stop offset=".45" stop-color="#fff9ef"/><stop offset=".73" stop-color="#f8b8ff"/><stop offset="1" stop-color="#f8feff"/>
        </linearGradient>
      </defs>
      <image href="assets/board-prism.webp" x="0" y="${-512*s}" width="1024" height="1536" />
      ${t==="S"?"":`<g>
        <path d="M160 41 Q255 38 300 85 L300 314 Q292 360 162 376 Q42 364 29 315 L28 98 Q66 41 160 41" fill="url(#pcSilk)" stroke="${d}" stroke-width="5"/>
        <path d="M160 47 Q253 44 294 89 L294 314 Q286 355 162 370 Q47 357 35 314 L34 99 Q70 46 160 47" fill="none" stroke="url(#pcMetal)" stroke-width="7"/>
        <path fill="${d}" d="M164 55l6 13 17 4-17 4-6 14-6-14-17-4 17-4z M117 318h90l-30 5-13 13-12-13z"/>
        <text data-rank-mark x="164" y="${208+l*.34}" font-size="${l}" font-weight="1000" font-family="Arial, sans-serif"
         text-anchor="middle" fill="url(#pcGem)" stroke="${s===2?"#fff1bf":"#37216d"}" stroke-width="6" paint-order="stroke"
         textLength="${t.length===1?181:236}" lengthAdjust="spacingAndGlyphs"></text>
      </g>`}
      <rect x="280" y="${f-65}" width="383" height="130" rx="${$}" fill="url(#pcSilk)" stroke="${d}" stroke-width="4" />
      <rect x="285" y="${f-60}" width="373" height="120" rx="${$-5}" fill="none" stroke="url(#pcMetal)" stroke-width="5"/>
      ${v.map((A,S)=>`<text data-call-sign x="471" y="${h?f-10+52*S:f+26}" font-family="system-ui,sans-serif"
        font-size="${h?51:84}" font-weight="900" text-anchor="middle" fill="${y}" stroke="${y}" stroke-width="2"
        textLength="${Math.min(327,Math.max(1,A)*(h?60:82))}" lengthAdjust="spacingAndGlyphs"></text>`).join("")}
    </svg>`}const L=s=>typeof s=="string"&&s.length<24e4&&/^data:image\/jpeg;base64,[A-Za-z0-9+/]+=*$/.test(s);let b;window.HunterPortrait=(s,t)=>{if(!b||s!==b.id)return;const{host:c,receive:k}=b;b=void 0,c.isConnected&&c.closest("dialog")?.open&&k(t)},window.mountHunterCard=(s,t,c,k)=>{const n=t.mode==="sample",p=t.mode==="master",y=p?sessionStorage:localStorage,d="ch.prism.v1."+t.scope,f=d+".portrait",$=e=>{try{return y.getItem(e)}catch{return null}},w=(e,o)=>{try{return o==null?y.removeItem(e):y.setItem(e,o),!0}catch{return!1}};let l=["0","1","2"].includes($(d))?Number($(d)):1,r=$(f);(!L(r)||n)&&(r=null);const h=!n&&!t.award,v=()=>c()==="bomi"?"봄이":"하루",A=e=>e.toLocaleString("ko-KR"),S=A(t.unlocked)+" / "+A(t.total);s.className="bp-id pc-wrap"+(t.award?" pc-award":""),s.innerHTML=`
      <div class="pc-caption"><span>${n?"자격증 미리보기":p?"마스터 체험":t.award?"새 자격증 발급":"나의 자격증"}</span><span>눌러서 뒤집기 ↻</span></div>
      <button type="button" class="pc-flip" aria-pressed="false">
        <span class="pc-rotor">
          <span class="pc-front"><span class="pc-print"></span><span class="pc-portrait" hidden><img alt=""></span><span class="pc-shine"></span></span>
          <span class="pc-back"><span class="pc-mark">BICHUM　✧　CATCH HUNTER</span>
            <strong>${t.level} · ${t.title}</strong><span>포획 범위　${S} 뜻별</span>
            <span>${n?"미리보기 · 로그인 후 내 등급 확인":p?"마스터 체험 · 모든 등급이 한 가방을 써":t.next?"다음 목표　"+t.next:"모든 등급을 모았어!"}</span>
          </span>
        </span>
      </button>
      ${t.award?"":`<div class="pc-styles" role="group" aria-label="자격증 디자인">${G.map((e,o)=>`<button type="button" data-skin="${o}" aria-label="${e} 프리즘"><i></i>${e}</button>`).join("")}</div>`}
      ${n?"":`<div class="pc-stats"><span>${t.level} · ${t.title}</span><span>포획 범위 ${S}</span></div>`}
      ${h?`<details class="pc-custom"><summary>자격증 얼굴 바꾸기</summary>
        <div class="pc-choices"><button type="button" data-hero="haru">하루</button><button type="button" data-hero="bomi">봄이</button>
          <button type="button" data-take>직접 찍기</button><button type="button" data-pick>사진 선택</button></div>
        <div class="pc-notice">${p?"체험 사진은 이번 실행 중에만 보여.":"사진은 이 기기의 이 우주에만 저장해."} 사진을 지우려면 캐릭터를 골라 줘.</div>
        <div role="status"></div>
      </details>`:""}
    `;const u=e=>s.querySelector(e),a=u(".pc-flip"),x=u(".pc-portrait"),m=u("[role=status]");function C(){const e=n?"별빛"+v():t.name;s.dataset.design=String(l),a.setAttribute("aria-label",(n?"미리보기 ":p?"체험 ":"")+e+" "+t.level+" "+G[l]+" 프리즘 자격증 · 뒤집기"),a.setAttribute("aria-pressed","false");const o=u(".pc-print");o.innerHTML=H(l,t.rank,e);const i=o.querySelectorAll("[data-call-sign]"),M=Array.from(e),j=Math.ceil(M.length/i.length);i.forEach((g,q)=>{g.textContent=M.slice(q*j,(q+1)*j).join("")}),u("[data-rank-mark]")&&(u("[data-rank-mark]").textContent=t.rank),x.hidden=!r&&c()!=="bomi",x.classList.toggle("pc-bomi",!r),x.hidden?x.firstChild.removeAttribute("src"):x.firstChild.src=r||"assets/friends.webp",s.querySelectorAll("[data-skin]").forEach(g=>g.setAttribute("aria-pressed",String(Number(g.dataset.skin)===l))),s.querySelectorAll("[data-hero]").forEach(g=>g.setAttribute("aria-pressed",String(!r&&g.dataset.hero===c())))}C(),a.onclick=()=>a.setAttribute("aria-pressed",String(a.getAttribute("aria-pressed")!=="true")),a.onpointermove=e=>{const o=a.getBoundingClientRect(),i=(e.clientX-o.left)/o.width-.5,M=(e.clientY-o.top)/o.height-.5;a.style.setProperty("--pc-y",i*13+"deg"),a.style.setProperty("--pc-x",-M*10+"deg"),a.style.setProperty("--pc-light",i*116+50+"%")},a.onpointerleave=a.onpointercancel=()=>a.removeAttribute("style");for(const e of s.querySelectorAll("[data-skin]"))e.onclick=()=>{l=Number(e.dataset.skin),w(d,String(l)),C()};if(!h)return;for(const e of s.querySelectorAll("[data-hero]"))e.onclick=()=>{if(b=void 0,r&&!w(f,null)){m.textContent="사진을 지우지 못했어. 다시 시도해 줘.";return}r=null,k(e.dataset.hero),C(),m.textContent=v()+"로 바꿨어."};function Q(e){if(!window.BichumDevice?.portrait){m.textContent="사진은 캐치헌터 앱에서 선택할 수 있어.";return}const o=Array.from(crypto.getRandomValues(new Uint32Array(3))).join("-");b={host:s,id:o,receive(i){if(i===null){m.textContent="";return}if(!L(i)){m.textContent="사진을 불러오지 못했어. 카메라 권한이나 사진을 확인해 줘.";return}if(!w(f,i)){m.textContent="기기 저장 공간을 확인해 줘.";return}r=i,C(),m.textContent="내 사진으로 바꿨어."}},window.BichumDevice.portrait(e,o)}u("[data-take]").onclick=()=>Q(!0),u("[data-pick]").onclick=()=>Q(!1)}})();
