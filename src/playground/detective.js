import { coins } from '../lib/playgroundFamily'
import { confirmTheme } from './purse'
import { showStatus } from './saves'
import { validTheme } from './themeLives'

export function detectiveSession(save, player, play, reply, current) {
  let wallet = save.wallet
  let busy = false
  let prompt
  let active = null
  let last
  return {
    get busy() { return busy },
    update(next) { wallet = next; prompt?.update(coins(wallet)) },
    async receive(data) {
      const { key, request } = data
      if (!validTheme(play,key)) return
      if (data.type === 'bichum:heart') {
        if (active === key && !busy) save.lose(key, data.remaining)
        return
      }
      if (data.type !== 'bichum:theme' || typeof request !== 'string' || request.length > 64 || busy) return
      if (last?.request === request) return reply(last)
      document.querySelector('.free-round-invite')?.remove()
      busy = true
      let ok = false
      try {
        if (!save.hearts()[key]) {
          const title = typeof data.title === 'string' ? data.title.slice(0,40) : '한눈탐정'
          prompt = confirmTheme(player.name, title, coins(wallet), key, play)
          const confirmed = await prompt.result
          prompt = null
          if (confirmed && current()) {
            const receipt = await save.startTheme(key, player.mode.day())
            wallet = receipt.wallet
            if (receipt.paid === 'coin') showStatus('−1코인 · 남은 코인 ' + coins(wallet) + '개')
            ok = true
          }
        } else ok = true
        if (ok) active = key
      } catch (e) {
        showStatus(e.message === 'round unavailable' ? '남은 코인이 없어요. 별 통장을 확인해 주세요.'
          : '시작을 확인하지 못했어요. 놀이터를 다시 열어 저장된 하트를 확인해 주세요.', true)
      } finally {
        busy = false
        last = { type:'bichum:theme-result', request, ok, hearts:save.hearts() }
        if (current()) reply(last)
      }
    },
  }
}
