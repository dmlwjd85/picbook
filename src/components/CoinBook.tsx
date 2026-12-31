import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { dateText, statement } from '../lib/coinStatement'
import { koreaDay } from '../lib/roundCoins'
import './CoinBook.css'

export type BookProps = {
  name: string
  balance: number
  log: unknown
  familyLink?: boolean
  today?: () => number
  close: () => void
}

const filters = [['all','전체'], ['earn','받은 코인'], ['spend','쓴 코인'], ['free','무료 판']] as const

function Mark({ type }: { type: string }) {
  return <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor"
    strokeWidth="1.9" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true">
    {type === 'lesson' ? <path d="M3 5Q8 3 12 6Q16 3 21 5V19Q16 17 12 20Q8 17 3 19ZM12 6V20" />
      : (type === 'gift' || type === 'daily') ? <path d="M3 9H21V13H3ZM5 13V21H19V13M12 9V21M12 9C3 9 4 1 9 4Q11 5 12 9C21 9 20 1 15 4Q13 5 12 9Z" />
      : type === 'free' ? <path d="M12 2L15 9L22 12L15 15L12 22L9 15L2 12L9 9Z" />
      : <path d="M7 6H17Q20 6 21 11L22 17Q21 21 18 18L15 15H9L6 18Q3 21 2 17L3 11Q4 6 7 6ZM6 11H10M8 9V13M15 12H15.4M18 10H18.4" />}
  </svg>
}
export function CoinBook({ name, balance, log, today = koreaDay, close, familyLink }: BookProps) {
  const dlg = useRef<HTMLDialogElement>(null)
  const [day, setDay] = useState(today)
  const [filter, select] = useState('all')
  const [limit, setLimit] = useState(30)
  const scroller = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = dlg.current!
    el.showModal()
    return () => el.close()
  }, [])
  useEffect(() => {
    const refresh = () => setDay(today())
    const timer = setInterval(refresh, 15000)
    document.addEventListener('visibilitychange', refresh)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', refresh)
    }
  }, [today])
  const { totals, items } = useMemo(() => statement(log, day), [log, day])
  const list = filter === 'all' ? items : items.filter(item => item.type === filter)
  return createPortal(
    <dialog className="coin-book" ref={dlg} aria-labelledby="cb-name"
      onCancel={event => { event.preventDefault(); event.stopPropagation(); close() }}>
      <div className="cb-top">
        <div className="cb-heading">
          <h2 id="cb-name">{name}의 코인 통장</h2>
          <button type="button" aria-label="코인 통장 닫기" onClick={close}>닫기</button>
        </div>
        <div className="cb-hero">
          <span aria-hidden="true" className="cb-medal">✦</span>
          <div><span>놀이터 1별 = 1코인</span>
            <strong aria-live="polite">{balance.toLocaleString('ko-KR')}<small>개</small></strong>
          </div>
        </div>
        <div className="cb-period">최근 30일 <span>{dateText(day-29)} – {dateText(day)} · 한국 시간</span></div>
      </div>
      <div className="cb-tabs" role="group" aria-label="내역 종류">
        {filters.map(([key, text]) =>
          <button type="button" key={key} aria-pressed={key === filter} onClick={() => {
            select(key); setLimit(30); if (scroller.current) scroller.current.scrollTop = 0
          }}>
            {text}<strong>{key === 'all' ? items.length + '건' :
              key === 'free' ? totals.free + '판' : totals[key].toLocaleString('ko-KR') + '개'}</strong>
          </button>
        )}
      </div>
      <div className="cb-scroll" ref={scroller} tabIndex={0} role="region" aria-label="코인 내역">
        {familyLink && <a className="cb-growth" href={import.meta.env.BASE_URL + 'mypage#growth'}>성장 기록 PDF</a>}
        {!list.length && <div className="cb-empty">{!items.length ?
          <>아직 적힌 내역이 없어요.<small>매일 첫 접속 2별, 새 어휘 수업 완료 1별, 나의 우주 별 도전 성공 1~3별을 받아요.</small></> :
          '최근 30일 동안 이 내역이 없어요.'}</div>}
        {list.slice(0, limit).map(({ day: d, clock, delta, title, left, type, kind, spent }, i) =>
          <div key={i}>
            {list[i-1]?.day !== d && <h3>{d === day ? '오늘 · ' : d === day-1 ? '어제 · ' : ''}{dateText(d)}</h3>}
            <div className={'cb-line cb-' + type}>
              <span className="cb-mark"><Mark type={kind}/></span>
              <div><b>{title}</b><small>{clock} · {type === 'earn' ? '받았어요' : type === 'free' ? '이전 무료 판' : spent}</small></div>
              <div><b>{delta === 0 ? '무료' : (delta > 0 ? '+' : '−') + Math.abs(delta).toLocaleString('ko-KR') + '개'}</b>
                <small>잔액 {left.toLocaleString('ko-KR')}개</small></div>
            </div>
          </div>)}
        {limit < list.length && <button type="button" className="cb-more" onClick={() => setLimit(limit+30)}>내역 더 보기 · {list.length-limit}건 남음</button>}
        <p className="cb-help">통장을 만들기 전의 코인은 잔액에만 포함돼요. 날짜와 시각은 계정에 저장된 때를 기준으로 해요.</p>
      </div>
    </dialog>, document.body)
}
