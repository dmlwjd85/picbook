import { useEffect, useRef, useState } from 'react'
import { type Grant, giveStars, validAmount, watchGrants } from '../lib/masterCoins'
import { type Receipt, projectGifts } from '../lib/starGifts'
import { CoinBook } from './CoinBook'
import './MemberCoins.css'

type Child = { id: string; name: string; balance: number; masterTotal: number; coinLog: unknown }
const number = (n: number) => n.toLocaleString('ko-KR')
export function MemberCoins({ admin, uid, child }: { admin: string; uid: string; child: Child }) {
  const [book, showBook] = useState(false)
  const [receipt, setReceipt] = useState<Receipt | null>()
  const [attempt, retry] = useState(0)
  const [quantity, edit] = useState<string>()
  const [review, setReview] = useState<Grant>()
  const [status, report] = useState('')
  const [error, warn] = useState('')
  const [busy, pending] = useState(false)
  const submitting = useRef(false)
  const [ready, arm] = useState<Grant>()
  // A second tap on the review button must never authorize a transfer.
  useEffect(() => {
    if (!review) return
    const timer = window.setTimeout(() => arm(review), 500)
    return () => window.clearTimeout(timer)
  }, [review])
  useEffect(() => watchGrants(admin, uid, child.id, value => setReceipt(value ?? null)),
    [admin, uid, child.id, attempt])

  const sync = receipt && receipt.total >= child.masterTotal
  const projected = sync && projectGifts({ got: child.balance, masterTotal: child.masterTotal }, child.coinLog, receipt)
  const balance = projected ? projected.left : child.balance
  const valid = validAmount(quantity ?? '')
  const changed = review && (child.name !== review.name || receipt?.total !== review.issued || balance !== review.before)
  const reset = (value?: string) => {
    if (submitting.current) return
    edit(value)
    setReview(undefined)
    report('')
    warn('')
  }
  const check = () => {
    if (!sync || !valid || review || !receipt) return
    setReview({
      uid, child: child.id, name: child.name, amount: Number(quantity),
      before: balance, issued: receipt.total, request: crypto.randomUUID().replaceAll('-', ''),
    })
  }
  const submit = async () => {
    if (!review || review !== ready || changed || submitting.current || !sync) return
    submitting.current = true
    pending(true)
    warn('')
    try {
      await giveStars(admin, review)
      edit(undefined)
      setReview(undefined)
      report(review.name + '에게 ' + number(review.amount) + '별을 지급했어요.')
    } catch (e) {
      warn(e instanceof Error && e.message === 'conflict'
        ? '아이 정보가 바뀌었어요. 이름과 잔액을 다시 확인해 주세요.'
        : '지급 결과를 확인하지 못했어요. 통장과 연결 상태를 확인해 주세요.')
    } finally {
      pending(false)
      submitting.current = false
    }
  }
  return (
    <div className="mc-wallet">
      <div className="mc-head">
        <button type="button" className="mm-coin-book" onClick={() => showBook(true)} aria-haspopup="dialog">
          <span>{child.name}의 코인 통장 <b>{number(balance)}개</b></span>
          <span>최근 30일 보기 ›</span>
        </button>
        <button type="button" className="mc-main" aria-expanded={quantity !== undefined} disabled={!sync || busy}
          onClick={() => reset(quantity === undefined ? '' : undefined)}>
          <span aria-hidden="true">★ </span>코인 지급
        </button>
      </div>
      {receipt === null && <div role="alert">선물 내역을 확인하지 못했어요.{' '}
        <button type="button" onClick={() => { setReceipt(undefined); retry(n => n + 1) }}>다시 연결</button>
      </div>}
      {quantity !== undefined && <div className="mc-grant" role="group" aria-label="마스터 선물">
        {!review ? <>
          <label htmlFor="mc-count">{child.name}에게 보낼 별</label>
          <div className="mc-amount">
            {[1, 5, 10].map(n => <button type="button" key={n} aria-pressed={quantity === String(n)}
              onClick={() => edit(String(n))}>{n}별</button>)}
            <input id="mc-count" inputMode="numeric" autoComplete="off" placeholder="직접 입력" value={quantity}
              aria-invalid={!!quantity && !valid} onChange={e => edit(e.target.value)} />
          </div>
          <small>{quantity && !valid ? '1부터 9,999까지 정수로 입력해 주세요.' : '별 1개는 코인 1개예요.'}</small>
        </> : <>
          <strong>{review.name}에게 {number(review.amount)}별을 지급할까요?</strong>
          <div className="mc-change">현재 {number(review.before)}개 <span aria-hidden="true">→</span>
            <b>지급 후 {number(review.before + review.amount)}개</b></div>
          {changed && !busy && <div role="alert">아이 정보나 잔액이 바뀌었어요. 다시 확인해 주세요.</div>}
          {!changed && error && <div role="alert">{error}</div>}
        </>}
        <div className="mc-actions">
          <button type="button" disabled={busy} onClick={() => reset()}>취소</button>
          {review && <button type="button" disabled={busy} onClick={() => reset(quantity)}>수정</button>}
          {review ? <button type="button" className="mc-main" disabled={!sync || review !== ready || changed || busy} onClick={submit}>
            {busy ? '지급 중…' : '지급 확정'}</button> :
            <button type="button" className="mc-main" disabled={!sync || !valid} onClick={check}>지급 내용 확인</button>}
        </div>
      </div>}
      {status && <div className="mc-success" role="status">{status}</div>}
      {book && <CoinBook name={child.name} balance={balance} log={projected ? projected.log : child.coinLog}
        close={() => showBook(false)} />}
    </div>
  )
}
