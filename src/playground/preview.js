import { apps } from '../lab/apps.ts'
import badge from '../lab/mark.svg'

export function startPreview(root, title, login, signup) {
  const tiles = [apps.chimera, apps.boardgame, apps.starlight]
  const deck = [...tiles, ...tiles]
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[deck[i], deck[j]] = [deck[j], deck[i]]
  }
  root.innerHTML = `<div class="trial">
    <div class="trial-copy">
      <span class="try-kicker">무료 맛보기 · 한 판</span>
      <h2>같은 그림 찾기</h2>
      <p>카드를 두 장씩 뒤집어서 <br>같은 그림 세 쌍을 찾아보세요.</p>
      <p class="try-note">한 판이 끝나면 회원가입 화면이 열려요.<br>비춤 아이디가 있으면 바로 로그인하세요.</p>
      <div class="try-links"><a class="try-link">로그인</a><a class="try-link">회원가입</a></div>
    </div>
    <section class="trial-game" aria-label="같은 그림 찾기">
      <div class="try-score" role="status"><span>첫 카드를 골라 보세요</span><b>0 / 3</b></div>
      <div class="try-grid"></div>
    </section>
  </div>`
  if (title) root.querySelector('.try-kicker').textContent = title + ' 입장 전 · 한 판 맛보기'
  const links = root.querySelectorAll('a')
  links[0].href = login
  links[1].href = signup
  const grid = root.querySelector('.try-grid')
  const hint = root.querySelector('.try-score span')
  const score = root.querySelector('.try-score b')
  let first = null, busy = false, pairs = 0, timer
  function reveal(button, open) {
    button.classList.toggle('face', open)
    const position = Number(button.value)
    button.setAttribute('aria-label', (position + 1) + '번 카드' + (open ? ' · ' + deck[position].name : ''))
  }
  for (const [index, tile] of deck.entries()) {
    const button = document.createElement('button')
    button.type = 'button'
    button.value = index
    button.innerHTML = `<img src="${badge}" alt=""><img src="${tile.image}" alt="">`
    reveal(button, false)
    grid.append(button)
    button.onclick = () => {
      if (busy || first === button || button.disabled) return
      reveal(button, true)
      if (!first) {
        first = button
        hint.textContent = '짝이 되는 카드를 찾아보세요'
        return
      }
      const other = first
      first = null
      if (deck[other.value] !== tile) {
        hint.textContent = '다른 그림이에요. 다시 한 번!'
        busy = true
        timer = setTimeout(() => {
          reveal(other, false)
          reveal(button, false)
          busy = false
        }, 750)
        return
      }
      other.disabled = button.disabled = true
      pairs++
      score.textContent = pairs + ' / 3'
      hint.textContent = '잘했어요! 다음 짝을 찾아보세요'
      if (pairs === 3) {
        hint.textContent = '모두 찾았어요! 회원가입으로 이동해요'
        timer = setTimeout(() => location.replace(signup), 1700)
      }
    }
  }
  return () => clearTimeout(timer)
}
