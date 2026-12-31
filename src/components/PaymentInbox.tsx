import { DailySummary } from './DailySummary'
import { PaymentPhone } from './PaymentPhone'
import { useEffect, useState } from 'react'
import { watchPayments } from '../lib/paymentWatch'
import { type PaymentEvent } from '../lib/paymentEvents'
import { getPicbookAuth } from '../lib/firebase'
import { money, when } from '../lib/membership'
import { notifyPayment, paymentKey, permission, save, saved, testPaymentNotice } from '../lib/browserPayments'
import { storeReady } from '../lib/smartStore'
import './PaymentInbox.css'

const label = { loading: '연결 중', live: '연결됨', offline: '재연결 중', error: '연결 확인 필요' }
const read = (key: string) => saved(key + 'read').split(',').filter(Boolean)

export function PaymentInbox({ admin }: { admin: string }) {
  const key = paymentKey(admin)
  const [opened, show] = useState(location.hash === '#payments')
  const [mode, setMode] = useState<keyof typeof label>('loading')
  const [rows, setRows] = useState<PaymentEvent[]>([])
  const [seen, setSeen] = useState(() => read(key))
  const [enabled, toggle] = useState(() => saved(key + 'enabled') === 'yes' && permission() === 'granted')
  const [daily, toggleDaily] = useState(() => saved(key + 'daily') === 'yes')
  const [hint, explain] = useState('')
  const [version, retry] = useState(0)
  const [busy, wait] = useState(false)
  const unread = rows.filter(row => !seen.includes(row.id)).length

  useEffect(() => {
    let active = true
    const current = () => active && getPicbookAuth()?.currentUser?.uid === admin
    const stop = watchPayments(admin, (records, fresh) => {
      if (!current()) return
      setRows(records)
      for (const event of fresh)
        void notifyPayment(admin, event, current).catch(() => {
          if (current()) explain('브라우저 알림을 보내지 못했어요. 기기 알림 설정을 확인해 주세요.')
        })
    }, state => {
      setMode(state)
      if (state === 'error') setRows([])
    })
    const sync = () => {
      toggle(saved(key + 'enabled') === 'yes' && permission() === 'granted')
      setSeen(read(key))
      toggleDaily(saved(key + 'daily') === 'yes')
    }
    const reveal = () => { if (location.hash === '#payments') show(true) }
    const focusInbox = (e: MessageEvent) => {
      if (e.data?.type !== 'bichum:open-payments') return
      show(true)
      document.getElementById('payments')?.scrollIntoView({ block: 'start' })
    }
    navigator.serviceWorker?.addEventListener('message', focusInbox)
    window.addEventListener('hashchange', reveal)
    window.addEventListener('storage', sync)
    window.addEventListener('focus', sync)
    return () => {
      active = false
      stop()
      navigator.serviceWorker?.removeEventListener('message', focusInbox)
      window.removeEventListener('hashchange', reveal)
      window.removeEventListener('storage', sync)
      window.removeEventListener('focus', sync)
    }
  }, [admin, key, version])

  async function enable() {
    if (busy) return
    wait(true)
    explain('')
    try {
      if (permission() === 'default') await Notification.requestPermission()
      if (permission() !== 'granted') {
        explain('브라우저의 사이트 설정에서 알림을 허용해 주세요. 회원관리 내역은 그대로 볼 수 있어요.')
        return
      }
      const current = () => getPicbookAuth()?.currentUser?.uid === admin
      if (!await testPaymentNotice(current) || !current()) return
      if (!save(key + 'enabled', 'yes')) throw Error()
      toggle(true)
      explain('이 브라우저에서 테스트 알림을 띄웠어요. 탭을 닫고 받으려면 휴대폰 푸시를 설정해 주세요.')
    } catch { explain('알림을 켜지 못했어요. 사이트의 알림 권한과 저장 공간을 확인해 주세요.') }
    finally { wait(false) }
  }
  function disable() {
    if (save(key + 'enabled', 'no')) {
      toggle(false)
      explain('브라우저 알림을 껐어요. 회원관리 내역은 계속 볼 수 있어요.')
    } else explain('기기 설정을 저장하지 못했어요.')
  }

  return (
    <section id="payments" className="pi" aria-label="스마트스토어 결제 알림" data-state={mode}>
      <button type="button" className="pi-bar" aria-expanded={opened} onClick={() => show(!opened)}>
        <svg aria-hidden="true" viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><path d="M4 17h16l-2-4V9a6 6 0 0 0-12 0v4l-2 4M10 21h4M12 2v1"/></svg>
        결제 알림 · 운영 요약 <span role="status">{unread ? <b>새 알림 {unread}건</b> : label[mode]}</span>
        <small>{mode === 'error' || mode === 'offline' ? '연결 확인' : enabled ? '브라우저 알림 켜짐' : '알림 설정'}</small>
        <span aria-hidden="true">{opened ? '⌃' : '⌄'}</span>
      </button>
      <DailySummary admin={admin} online={mode === 'live'} opened={opened} enabled={enabled && daily} />
      {opened && <div className="pi-panel">
        <div className="pi-toolbar">
          <strong>스마트스토어 · 최근 50건</strong>
          <button type="button" disabled={!unread || mode !== 'live'} onClick={() => {
            const ids = rows.map(row => row.id)
            if (!save(key + 'read', ids.join(','))) explain('이 기기에 읽음 표시를 저장하지 못했어요.')
            setSeen(ids)
          }}>모두 읽음</button>
        </div>
        {!storeReady() && <p>판매 준비 중이에요. 판매자 주문 연동이 끝나면 결제 확인과 전액 취소가 여기에 표시돼요.</p>}
        {mode === 'error' && <p role="alert">주문 내역을 확인할 수 없어요. <button type="button" onClick={() => {
          setMode('loading'); retry(n => n + 1)
        }}>다시 연결</button></p>}
        {mode === 'offline' && <p>다시 연결되면 새 주문을 확인해요.</p>}
        {mode === 'live' && !rows.length && <p>확인된 결제 내역이 없어요.</p>}
        {rows.length > 0 && <ol>
          {rows.map(row => <li key={row.id} data-kind={row.kind}>
            <div><b>{row.kind === 'paid' ? '결제 확인' : '결제 취소'}</b> · {row.days}일권
              {!seen.includes(row.id) && <em>새 알림</em>}
              <small>{when(new Date(row.time).toISOString(), true)} · 주문 끝 {row.tail}</small>
            </div>
            <strong>{money(row.amount)}</strong>
          </li>)}
        </ol>}
        <PaymentPhone key={admin} admin={admin} online={mode === 'live'} />
        <div className="pi-controls">
          <p>브라우저 알림은 회원관리 탭을 열어 둔 동안에만 받아요. 휴대폰 푸시와 함께 켜도 같은 주문은 한 번만 알려 드려요.</p>
          {permission() === 'unsupported' ? <p>이 브라우저는 시스템 알림을 지원하지 않아요.</p> :
            <button type="button" disabled={busy || (!enabled && mode !== 'live')} onClick={enabled ? disable : enable}>
              {enabled ? '브라우저 알림 끄기' : '브라우저 알림 켜기'}
            </button>}
          {enabled && <button type="button" disabled={busy} onClick={enable}>테스트 알림</button>}
          {enabled && 'serviceWorker' in navigator && <label className="pi-opt">
            <input type="checkbox" checked={daily} onChange={event => {
              const next = event.target.checked
              if (save(key + 'daily', next ? 'yes' : 'no')) toggleDaily(next)
              else explain('기기 설정을 저장하지 못했어요.')
            }} />
            <span>열린 탭에서 밤 9시 요약 받기<small>이 기기 알림에 매출과 취소 금액을 표시해요.</small></span>
          </label>}
          {hint && <p role="status">{hint}</p>}
        </div>
      </div>}
    </section>
  )
}
