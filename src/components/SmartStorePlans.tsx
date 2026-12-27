import { useEffect, useState } from 'react'
import pricing from '../../functions/family-plans.json'
import { money } from '../lib/membership'
import './Coupons.css'

import { linkFor, sale, storeReady } from '../lib/smartStore'

export default function SmartStorePlans({ preview = false }: { preview?: boolean }) {
  const [open, setOpen] = useState(storeReady)
  useEffect(() => {
    if (!sale.start) return
    const timer = window.setInterval(() => setOpen(storeReady()), 15000)
    return () => clearInterval(timer)
  }, [])
  return (
    <div className="vc-plans">
      <h4>{preview ? '이용 기간별 가격' : !open ? '스마트스토어 판매 준비 중' : '스마트스토어에서 구매하기'}</h4>
      {!preview && !open && <p>아직 결제할 수 없어요. 이미 받은 쿠폰이나 학교 코드는 지금도 등록할 수 있어요.</p>}
      <div className="vc-plan vc-caption"><span>이용 기간</span><span>1회 결제 금액</span></div>
      {pricing.plans.map(({ days, amount }) => (
        <div className="vc-plan" key={days}>
          <b>{days}일권</b>
          <strong>{money(amount)}</strong>
          {!preview && open && linkFor(days) && (
            <a target="_blank" rel="noopener noreferrer" href={linkFor(days)} aria-label={days + '일권 구매'}>
              구매 ↗
            </a>
          )}
        </div>
      ))}
      <p>보호자 계정 하나로 모든 아이가 함께 써요. 자동으로 갱신되지 않아요.</p>
      <p>{open ? '' : '판매가 열리면 '}스마트스토어에서 결제한 뒤 받은 NP 번호를 이 페이지의 ‘가족 쿠폰 등록’에 입력해 주세요.</p>
      <p>결제 후 {pricing.registerDays}일 안에 한 번 등록할 수 있어요. 등록한 순간부터 이용 기간이 시작되고, 다른 이용권과 겹치는 기간은 합산되지 않아요.</p>
    </div>
  )
}
