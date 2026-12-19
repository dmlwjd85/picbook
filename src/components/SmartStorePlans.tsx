import { useEffect, useState } from 'react'
import pricing from '../../functions/family-plans.json'
import { money, when } from '../lib/membership'
import './Coupons.css'

// Populate only after verifying delivery and refund against the seller integration.
// No link or running countdown is shown for an unconfirmed launch.
const sale: { start: string; links: Record<number, string> } = { start: '', links: {} }

export default function SmartStorePlans() {
  const [now, setNow] = useState(() => Date.now())
  const start = Date.parse(sale.start)
  const until = start + pricing.promotionDays * 86400000
  const open = now >= start
  const promo = !open || now < until
  useEffect(() => {
    if (!sale.start) return
    const timer = window.setInterval(() => setNow(Date.now()), 15000)
    return () => clearInterval(timer)
  }, [])
  return (
    <div className="vc-plans">
      <h4>{!open ? '스마트스토어 판매 준비 중' : '스마트스토어에서 구매하기'}</h4>
      {promo && (
        <p>
          {open ? when(until, true) + ' 전까지' : '판매 시작부터 30일간'} 장기 이용권에 출시 기념가를
          적용해요.
        </p>
      )}
      {promo && (
        <div className="vc-plan vc-caption">
          <span>기간</span><span>행사 후 가격</span><span>출시 기념가</span>
        </div>
      )}
      {pricing.plans.map(({ days, regular, launch }) => {
        const link = sale.links[days]
        return (
          <div className="vc-plan" key={days}>
            <b>{days}일권</b>
            {promo && <span>{launch < regular ? money(regular) : '변동 없음'}</span>}
            <strong>{money(promo ? launch : regular)}</strong>
            {open && /^https:\/\/smartstore\.naver\.com\/[\w.-]+\/products\/\d+$/.test(link) && (
              <a target="_blank" rel="noopener noreferrer" href={link} aria-label={days + '일권 구매'}>
                구매 ↗
              </a>
            )}
          </div>
        )
      })}
      <p>
        쿠폰을 등록한 순간부터 이용 기간이 시작돼요. 결제 후 {pricing.registerDays}일 안에 등록해
        주세요. 다른 이용권과 겹치는 기간은 합산되지 않아요.
      </p>
    </div>
  )
}
