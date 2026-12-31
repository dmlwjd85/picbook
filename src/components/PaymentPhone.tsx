import { useCallback, useEffect, useState } from 'react'
import { permission } from '../lib/browserPayments'
import { changeDaily, phoneState, registerPhone, removePhone, supported, type PhoneState } from '../lib/paymentPhone'

const labels = {
  off: '미등록', other: '다른 기기 등록됨', blocked: '권한 확인', pending: '서버 테스트 대기',
  tested: '테스트 수신 완료', loading: '등록 확인 중', error: '다시 확인 필요',
}
function reason(error: unknown) {
  if (permission() !== 'granted') return '사이트 설정에서 비춤넷 알림을 허용한 뒤 다시 시도해 주세요.'
  if (error instanceof Error && error.message === 'worker') return '화면을 새로고침한 뒤 다시 시도해 주세요.'
  if (error instanceof Error && error.message === 'other') return '등록 기기가 바뀌었어요. 다시 확인해 주세요.'
  return '푸시를 설정하지 못했어요. 인터넷 연결과 사이트 알림 권한을 확인하고 다시 시도해 주세요.'
}

export function PaymentPhone({ admin, online }: { admin: string, online: boolean }) {
  const [state, setState] = useState<PhoneState | 'loading' | 'error'>('loading')
  const [daily, setDaily] = useState(true)
  const [busy, setBusy] = useState(false)
  const [hint, setHint] = useState('')
  const [replace, confirm] = useState(false)
  const canPush = supported()
  const registered = state === 'pending' || state === 'tested' || state === 'blocked'
  const refresh = useCallback(async (renew = false) => {
    try {
      const value = await phoneState(admin, setDaily)
      setState(value)
      if (renew && (value === 'tested' || value === 'pending')) {
        await registerPhone(admin, 'refresh').catch(() => setHint('푸시 연결을 갱신하지 못했어요. 다시 테스트해 주세요.'))
      }
    } catch { setState('error') }
  }, [admin])
  useEffect(() => {
    if (!online || !canPush) return
    const sync = () => { void refresh() }
    const receipt = (event: MessageEvent) => { if (event.data?.type === 'bichum:phone-receipt') sync() }
    void refresh(true)
    window.addEventListener('focus', sync)
    navigator.serviceWorker.addEventListener('message', receipt)
    return () => {
      window.removeEventListener('focus', sync)
      navigator.serviceWorker.removeEventListener('message', receipt)
    }
  }, [canPush, online, refresh])

  async function change(off = false) {
    if (busy || !online) return
    setBusy(true)
    setHint('')
    try {
      if (off) {
        await removePhone(admin)
        setHint('이 기기의 휴대폰 푸시를 껐어요.')
      } else await registerPhone(admin, replace ? 'replace' : 'enable', daily)
    } catch (err) { setHint(reason(err)) }
    finally { confirm(false); await refresh(); setBusy(false) }
  }
  async function toggleDaily(value: boolean) {
    setDaily(value)
    if (!registered) return
    setBusy(true)
    setHint('')
    try {
      await changeDaily(admin, value)
      setHint(value ? '다음 밤 9시부터 요약을 받아요. 주문 서버 연결이 필요해요.' : '밤 9시 요약만 껐어요. 결제와 취소 푸시는 유지돼요.')
    } catch (err) { setHint(reason(err)) }
    finally { await refresh(); setBusy(false) }
  }
  const disabled = busy || !online || state === 'loading'
  return <div className="pi-controls pi-phone">
    <div className="pi-toolbar">
      <strong>휴대폰 푸시</strong>
      {canPush && <span data-state={state} role="status">{online ? labels[state] : '연결 대기'}</span>}
    </div>
    <p>주문 서버 연결 후에는 탭을 닫아도 결제와 전액 취소를 알려 드려요. 구매자 정보와 주문 번호는 표시하지 않아요.</p>
    {!canPush ? <p>안드로이드는 Chrome에서 열어 주세요. 아이폰은 iOS 16.4 이상에서 홈 화면에 추가한 뒤 열어 주세요.</p> :
      <>
        {state === 'pending' && <p>기기는 등록됐어요. 테스트 알림이 도착하면 수신 완료로 바뀌어요. 서버가 아직 연결되지 않았다면 연결 후 다시 보내 주세요.</p>}
        {state === 'blocked' && <p>이 기기의 알림 권한을 확인한 뒤 다시 등록해 주세요.</p>}
        {state === 'other' && <p>이 기기로 변경하면 이전 기기로는 새 알림을 보내지 않아요.</p>}
        {state === 'off' && <p>개인 휴대폰 한 대에서만 켤 수 있어요. 로그아웃해도 직접 끌 때까지 유지돼요.</p>}
        {state !== 'error' && state !== 'loading' && <label className="pi-opt">
          <input type="checkbox" checked={daily} disabled={disabled} onChange={e => toggleDaily(e.target.checked)} />
          <span>매일 밤 9시 운영 요약 받기<small>매출과 취소 금액이 잠금화면에 보일 수 있어요.</small></span>
        </label>}
        {state === 'error' ? <button type="button" onClick={() => refresh()} disabled={disabled}>등록 상태 확인</button> :
          state === 'other' && !replace ? <button type="button" onClick={() => confirm(true)} disabled={disabled}>이 기기로 변경</button> :
          <button type="button" disabled={disabled} onClick={() => change()}>
            {busy ? '처리 중…' : replace ? '이전 기기 해제 후 등록' : state === 'blocked' ? '다시 등록' :
              registered ? '서버 테스트 다시 보내기' : '휴대폰 푸시 켜기'}
          </button>}
        {replace && <button type="button" onClick={() => confirm(false)} disabled={disabled}>취소</button>}
        {registered && <button type="button" onClick={() => change(true)} disabled={disabled}>푸시 끄기</button>}
        {hint && <p role="status">{hint}</p>}
      </>}
  </div>
}
