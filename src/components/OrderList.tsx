import { useEffect, useState } from 'react'
import { orderRows, type OrderRow } from '../lib/memberDirectory'
import { onShop, shop, syncOrder } from '../lib/store'
import { getPicbookAuth } from '../lib/firebase'
import { money, when } from '../lib/membership'

const names: Record<string, string> = {
  ready: '결제 대기',
  confirming: '승인 확인 중',
  paid: '결제 완료',
  cancelled: '결제 취소',
  failed: '승인 실패',
  expired: '시간 만료',
  partial: '부분 취소',
}
export default function OrderList({ uid }: { uid: string }) {
  const [items, setItems] = useState<OrderRow[] | null>()
  const [notice, setNotice] = useState('')
  async function refresh(id: string) {
    setNotice('확인 중…')
    try {
      await syncOrder(id, uid)
      setItems(await orderRows(uid))
      setNotice('결제 상태를 새로 확인했어요.')
    } catch {
      setNotice('승인 확인 중이에요. 중복 결제하지 말고 20분 뒤에 다시 확인해 주세요.')
    }
  }
  useEffect(() => {
    let live = true
    orderRows(uid)
      .then((result) => {
        if (live) setItems(result)
      })
      .catch(() => {
        if (live) setItems(null)
      })
    return () => {
      live = false
    }
  }, [uid])
  return (
    <div className="mt-4">
      <h3 className="font-bold">최근 주문 내역</h3>
      <p className="mt-1 text-xs text-slate-500">최근 50건 기준 · 코드 등록과 초대권은 제외해요.</p>
      {notice && <p role="status">{notice}</p>}
      {items?.length ? (
        items.map((o) => (
          <div className="mt-3 border-t border-stone-200 pt-3 text-sm" key={o.id}>
            <p className="font-bold">
              {o.mode === 'test' ? '[테스트] ' : ''}
              {o.name} · {money(o.amount)}
            </p>
            <p>
              {names[o.status] ?? '확인 필요'}
              {o.refunded ? ' · 취소 ' + money(o.refunded) : ''} ·{' '}
              {when(o.approvedAt || o.createdAt, true)}
            </p>
            <p className="mt-1 break-all text-xs text-stone-500">주문번호 {o.id}</p>
            {o.status === 'confirming' &&
              uid === getPicbookAuth()?.currentUser?.uid &&
              (onShop ? (
                <button className="mm-refresh mt-2" onClick={() => void refresh(o.id)}>
                  결제 상태 확인
                </button>
              ) : (
                <a href={shop + '/picbook/passes/'}>결제 전용 페이지에서 다시 확인 →</a>
              ))}
          </div>
        ))
      ) : (
        <p className="py-3 text-sm text-stone-600">
          {items === undefined
            ? '주문을 확인하고 있어요.'
            : items === null
              ? '주문 내역을 불러오지 못했어요.'
              : '아직 주문이 없어요.'}
        </p>
      )}
    </div>
  )
}
