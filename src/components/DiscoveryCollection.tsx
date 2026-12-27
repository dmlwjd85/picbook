import { senseAttrs } from '../school/rarity'
import { useEffect, useState } from 'react'
import { readCollection, syncCollection } from '../lib/discoveries'
import { palette } from '../malbitFeed'

export function DiscoveryCollection({ uid }: { uid: string }) {
  const [collection, setCollection] = useState(() => readCollection(uid))
  const [all, setAll] = useState(false)
  useEffect(() => {
    let current = true
    const sync = () => { void syncCollection(uid).then(items => { if (current) setCollection(items) }) }
    sync()
    window.addEventListener('online', sync)
    return () => { current = false; window.removeEventListener('online', sync) }
  }, [uid])
  const items = Object.values(collection).sort((a, b) => b.at - a.at)
  const gold = items.filter(i => i.grade === 10).length
  return (
    <section aria-label="비춤 발견 기록" className="mt-6 rounded-2xl bg-stone-950 p-5 text-white">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-bold">비춤 발견 기록</h2>
        <p className="flex gap-3 text-sm font-bold">
          <span style={{ color: palette[8] }}>✦ 은빛 {items.length - gold}개</span>
          <span style={{ color: palette[9] }}>★ 금빛 {gold}개</span>
        </p>
      </div>
      <p className="mt-2 text-sm">같은 음에서 9번은 은빛 ✦, 10번은 금빛 ★, 11번은 ★★, 12번부터는 ★★★예요.</p>
      {!items.length ? <p className="mt-3 text-sm text-stone-200">은색이나 금색 글자를 따라 쓰거나 낱말을 눌러 뜻을 확인해 보세요.</p> : (
        <ul className="mt-3 grid gap-2 sm:grid-cols-2">
          {items.slice(0, all ? undefined : 6).map(item =>
            <li key={item.key} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-white/10 px-3 py-2">
              <span className="text-sm">{item.meaning} <strong {...senseAttrs(item.key, item.grade)} className="text-2xl" style={{ color: palette[item.grade - 1] }}>{item.ch}</strong></span>
              <span className="text-right text-sm">{item.word}<time className="block text-xs text-stone-300">{new Date(item.at).toLocaleDateString('ko-KR')}</time></span>
            </li>)}
        </ul>
      )}
      {items.length > 6 && <button className="mt-3 text-sm text-amber-200" aria-expanded={all} onClick={() => setAll(!all)}>{all ? '접기' : '모두 보기'}</button>}
    </section>
  )
}
