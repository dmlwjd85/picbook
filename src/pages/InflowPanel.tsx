import { useEffect, useState } from 'react'
import { collection, limit, onSnapshot, orderBy, query, Timestamp, where } from 'firebase/firestore'
import { getPicbookAuth, getPicbookFirestore } from '../lib/firebase'
import { periodStart } from '../lib/guestMetrics'
import { origins, readOrigin, sourceCollection, type Origin } from '../lib/inflow'
import { destinations, report, trackingLink, type Dimension, type Entry } from '../lib/inflowReport'
import './InflowPanel.css'

const maxRows = 3000
const fmt = (value: number) => value.toLocaleString('ko-KR')
const ratio = (amount: number, total: number) => (total ? ((100 * amount) / total).toFixed(1) + '%' : '—')
const dimensions = { source: '유입처', medium: '경로 유형', landing: '첫 화면' }
function LinkBuilder() {
  const [path, setPath] = useState('/#experiment')
  const [channel, setChannel] = useState('naver_blog')
  const [medium, setMedium] = useState('link')
  const [copied, setCopied] = useState('')
  const href = trackingLink(path, channel, medium)
  return (
    <details className="in-link">
      <summary>유입처별 공유 링크 만들기</summary>
      <p>카카오톡이나 앱에서 출처가 사라질 때 써 보세요. 안내장에 인쇄할 때는 QR 코드용 링크를 골라 주세요.</p>
      <div className="in-fields">
        <label>
          유입처
          <select value={channel} onChange={(e) => setChannel(e.target.value)}>
            {Object.entries(origins)
              .filter(([k]) => !['direct', 'other', 'qr'].includes(k))
              .map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
          </select>
        </label>
        <label>
          보낼 곳
          <select value={path} onChange={(e) => setPath(e.target.value)}>
            {Object.entries(destinations).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </label>
        <label>
          링크 용도
          <select value={medium} onChange={(e) => setMedium(e.target.value)}>
            <option value="link">안내 링크</option>
            <option value="social">소셜 공유</option>
            <option value="qr">QR 코드</option>
            <option value="paid">광고</option>
          </select>
        </label>
      </div>
      <div className="in-copy">
        <input aria-label="공유 주소" readOnly value={href} onFocus={(e) => e.currentTarget.select()} />
        <button
          type="button"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(href)
              setCopied(href)
            } catch {
              setCopied('manual')
            }
          }}
        >
          링크 복사
        </button>
      </div>
      <span role="status">
        {copied === href
          ? '주소를 복사했어요.'
          : copied === 'manual'
            ? '공유 주소를 눌러 직접 복사해 주세요.'
            : ''}
      </span>
    </details>
  )
}
type Sample = { start: number; rows?: Entry[]; error?: string }
type Props = { admin: string; now: number; connected: boolean; members: { joined: string; origin?: Origin }[] }
export function InflowPanel({ admin, now, connected, members }: Props) {
  const [days, select] = useState(7)
  const [by, groupBy] = useState<Dimension>('source')
  const [attempt, retry] = useState(0)
  const [state, update] = useState<Sample>()
  const start = periodStart(now, days)
  useEffect(() => {
    let closed = false
    let stop: (() => void) | undefined
    const failed = (e?: { code?: string }) => {
      if (!closed)
        update({
          start,
          error:
            e?.code === 'permission-denied'
              ? '방문 통계 연결 대기 중 · 지금은 신규 가입 경로만 확인할 수 있어요.'
              : '방문 집계 연결을 확인하고 있어요. 잠시 후 다시 시도해 주세요.',
        })
    }
    const valid = () => admin === getPicbookAuth()?.currentUser?.uid
    if (!connected) return
    void getPicbookFirestore()
      .then((db) => {
        if (closed) return
        if (!db || !valid()) return failed()
        const feed = query(
          collection(db, sourceCollection),
          where('at', '>=', Timestamp.fromMillis(start)),
          orderBy('at', 'desc'),
          limit(maxRows + 1),
        )
        stop = onSnapshot(
          feed,
          { includeMetadataChanges: true },
          (snap) => {
            if (closed) return
            if (!valid()) return failed()
            if (snap.metadata.fromCache || snap.metadata.hasPendingWrites) return update(undefined)
            const rows = snap.docs.flatMap((d) => {
              const raw = d.data()
              const origin = readOrigin(raw)
              if (!origin || !(raw.at instanceof Timestamp)) return []
              return [
                {
                  ...origin,
                  at: raw.at.toMillis(),
                  joined: raw.joined instanceof Timestamp ? raw.joined.toMillis() : undefined,
                },
              ]
            })
            update({ start, rows })
          },
          failed,
        )
      })
      .catch(failed)
    return () => {
      closed = true
      stop?.()
    }
  }, [admin, connected, start, attempt])
  const sample = connected && state?.start === start ? state : undefined
  const clipped = (sample?.rows?.length || 0) > maxRows
  const ready = !!sample?.rows && !clipped
  const data = report(
    ready ? sample.rows! : [],
    connected ? members : [],
    start,
    periodStart(now, 1) + 86400000,
    by,
  )
  const top = data.rows[0]
  const width = (n: number) => (100 * n) / Math.max(1, ready ? top.visits : top.accounts) + '%'
  const cards = [
    ['방문', ready ? fmt(data.visits) : '—', '탭별 방문 횟수'],
    ['가입으로 이어진 방문', ready ? fmt(data.conversions) : '—', '방문 시작일 기준'],
    ['방문 대비 가입률', ready ? ratio(data.conversions, data.visits) : '—', '가입 전환 ÷ 방문'],
    [
      '신규 가입',
      connected ? fmt(data.accounts + data.unknown) : '—',
      '가입일 기준 · 미기록 ' + fmt(data.unknown),
    ],
  ]
  return (
    <section className="in-panel" aria-label="유입 경로 통계">
      <div className="in-line">
        <h2>유입 경로</h2>
        <div className="in-choice" aria-label="집계 기간">
          {[1, 7, 30].map((n) => (
            <button key={n} type="button" aria-pressed={days === n} onClick={() => select(n)}>
              {n === 1 ? '오늘' : '최근 ' + n + '일'}
            </button>
          ))}
        </div>
      </div>
      {!ready && (
        <div role="status" className="in-alert">
          {!connected
            ? '실시간 연결을 기다리고 있어요.'
            : clipped
              ? '방문이 3,000건을 넘어 합계를 숨겼어요. 더 짧은 기간을 선택해 주세요.'
              : sample?.error || '방문 통계를 불러오고 있어요.'}
          {sample?.error && (
            <button
              type="button"
              onClick={() => {
                update(undefined)
                retry((a) => a + 1)
              }}
            >
              다시 확인
            </button>
          )}
        </div>
      )}
      <div className="in-kpis">
        {cards.map(([title, value, sub]) => (
          <div key={title}>
            <b>{title}</b>
            <strong>{value}</strong>
            <small>{sub}</small>
          </div>
        ))}
      </div>
      <div className="in-line">
        <h3>{ready ? '어디에서 찾아왔나요?' : '신규 가입 경로'}</h3>
        <div className="in-choice" aria-label="분류 기준">
          {(Object.keys(dimensions) as Dimension[]).map((key) => (
            <button key={key} type="button" aria-pressed={by === key} onClick={() => groupBy(key)}>
              {dimensions[key]}
            </button>
          ))}
        </div>
      </div>
      {top ? (
        <table>
          <thead>
            <tr>
              <th>{dimensions[by]}</th>
              {ready && (
                <>
                  <th>방문</th>
                  <th>가입 전환</th>
                  <th>가입률</th>
                </>
              )}
              <th>신규 가입</th>
            </tr>
          </thead>
          <tbody>
            {data.rows.map((row) => (
              <tr key={row.name}>
                <th scope="row">
                  {row.name}
                  <span>
                    <i style={{ width: width(ready ? row.visits : row.accounts) }} />
                  </span>
                </th>
                {ready && (
                  <>
                    <td>{fmt(row.visits)}</td>
                    <td>{fmt(row.conversions)}</td>
                    <td>{ratio(row.conversions, row.visits)}</td>
                  </>
                )}
                <td>{fmt(row.accounts)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <p className="in-empty">
          {ready ? '선택한 기간에 집계된 방문이 없어요.' : '아직 출처가 기록된 가입이 없어요.'}
        </p>
      )}
      <p>
        한국 시간 기준 · 탭에서 30분간 이동이 없거나 다른 출처로 들어오면 새 방문으로 세요. 출처를 알 수 없는
        링크는 직접 방문과 함께 표시해요.
      </p>
      <p>
        가입 전환은 해당 기간의 방문 중 같은 방문에서 새로 가입한 횟수예요. 신규 가입은 가입일로 세며 출처
        미기록 {fmt(data.unknown)}건은 표에서 제외해요. 통계를 끈 기기와 집계 시작 전 방문은 포함하지 않아요.
      </p>
      <LinkBuilder />
    </section>
  )
}
