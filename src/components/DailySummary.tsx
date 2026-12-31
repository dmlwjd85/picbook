import { useEffect, useState } from 'react'
import { collection, getCountFromServer, getDocsFromServer, query, Timestamp, where } from 'firebase/firestore'
import { buildDigest, DAY, reportEnd, reportId, type Digest } from '../../functions/dailyMetrics.mjs'
import { getPicbookAuth } from '../lib/firebase'
import { verifiedDB } from '../lib/memberDirectory'
import { money } from '../lib/membership'
import { paymentKey, permission, phoneWorker, saved } from '../lib/browserPayments'

async function collect(admin: string, end: number) {
  const db = await verifiedDB(admin)
  const start = new Date(end - DAY).toISOString()
  const stop = new Date(end).toISOString()
  const users = collection(db, 'users')
  const range = (field: string, prefix = '') => getDocsFromServer(query(collection(db, 'pass_keys'),
    where(field, '>=', prefix + start), where(field, '<', prefix + stop)))
  const [joins, active, sales, refunds] = await Promise.all([
    getCountFromServer(query(users, where('createdAt', '>=', start), where('createdAt', '<', stop))),
    getDocsFromServer(query(users, where('studyLastV1', '>=', Timestamp.fromMillis(end - DAY)))),
    range('couponIndex', 'NP:'), range('storeCancelledAt'),
  ])
  const items = (snap: typeof sales) => snap.docs.map(doc => ({ id: doc.id, data: doc.data() }))
  return buildDigest(end, joins.data().count, active.docs.map(doc => doc.data()), items(sales), items(refunds))
}

const date = (ms: number) => new Date(ms + 9 * 3600000).toISOString().slice(5, 10).replace('-', '.')

export function DailySummary({ admin, enabled, opened, online }: {
  admin: string, enabled: boolean, opened: boolean, online: boolean
}) {
  const [report, update] = useState<{ end: number, stats: Digest }>()
  const [failure, fail] = useState(false)
  const [version, retry] = useState(0)
  const [notice, setNotice] = useState(false)
  useEffect(() => {
    if (!online || (!opened && !enabled)) return
    let active = true
    let timer: number
    const key = paymentKey(admin)
    const current = () => active && getPicbookAuth()?.currentUser?.uid === admin
    const read = async (ring: boolean) => {
      const end = reportEnd(Date.now())
      if (opened || ring) {
        try {
          const stats = await collect(admin, end)
          if (!current()) return
          fail(false)
          update({ end, stats })
          if (ring && enabled && saved(key + 'daily') === 'yes' && saved(key + 'enabled') === 'yes' &&
              permission() === 'granted' && Date.now() - end < 3 * 3600000) {
            try {
              const reg = await navigator.serviceWorker?.getRegistration()
              if (!reg) throw Error()
              if (current()) await phoneWorker(reg, { action: 'notice', id: reportId(end), metrics: JSON.stringify(stats) })
              setNotice(false)
            } catch { setNotice(true) }
          }
        } catch {
          if (!current()) return
          fail(true)
          if (ring && Date.now() - end < 1800000) {
            timer = window.setTimeout(() => read(true), 60000)
            return
          }
        }
      }
      if (current()) timer = window.setTimeout(() => read(true), Math.max(1, end + DAY - Date.now() + 500))
    }
    void read(false)
    return () => { active = false; window.clearTimeout(timer) }
  }, [admin, opened, online, enabled, version])

  if (!opened) return null
  const stats = report?.stats
  return <section className="pi-daily" aria-label="밤 9시 운영 요약">
    <div className="pi-toolbar">
      <strong>밤 9시 운영 요약</strong>
      {report && <small>{date(report.end - DAY)} 21:00 ~ {date(report.end)} 21:00 · 한국 시간</small>}
    </div>
    {!online ? <p>연결 후에 집계해요.</p> : failure ? <p role="alert">집계를 불러오지 못했어요.{' '}
      <button type="button" onClick={() => retry(v => v + 1)}>다시 집계</button></p> :
      !stats ? <p>최근 집계 기간을 확인하고 있어요.</p> :
        <>
          <dl>
            <div><dt>매출 · {stats.paid}건</dt><dd>{money(stats.sales)}</dd></div>
            <div><dt>취소 · {stats.cancelled}건</dt><dd>{money(stats.refunds)}</dd></div>
            <div><dt>신규 가입</dt><dd>{stats.joined.toLocaleString('ko-KR')}가족</dd></div>
            <div><dt>활성 학습자</dt><dd>{stats.active.toLocaleString('ko-KR')}명</dd></div>
          </dl>
          <div className="pi-toolbar"><span>취소 차감 후</span><strong>{money(stats.sales - stats.refunds)}</strong></div>
          <details>
            <summary>어떻게 집계하나요?</summary>
            <p>전날 밤 9시부터 다음 날 밤 9시 직전까지 확인한 스마트스토어 결제와 전액 취소를 각각 세요. 이전에 결제한 주문이 취소되면 차감 후 금액이 음수일 수 있어요.</p>
            <p>새로 가입한 가족 계정과 어휘·픽쳐북에서 활동한 아이를 세요. 같은 아이는 한 명으로 세고, 비회원과 아이를 선택하지 않은 공용 기록은 제외해요.</p>
          </details>
        </>}
    {notice && <p role="status">요약 알림을 표시할 수 없어요. 기기 알림 권한을 확인해 주세요.</p>}
  </section>
}
