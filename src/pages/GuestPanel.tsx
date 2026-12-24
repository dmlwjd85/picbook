import { useEffect, useState } from 'react'
import { collection, onSnapshot, query, Timestamp, where } from 'firebase/firestore'
import { getPicbookAuth, getPicbookFirestore } from '../lib/firebase'
import { visits } from '../lib/guestKey'
import { periodStart, summarizeGuests, type Observation } from '../lib/guestMetrics'

const number = (value: number) => value.toLocaleString('ko-KR')
const label = (day: number) => (day ? number(day) + '일 차' : '체험만')

export function GuestPanel({ admin, now, connected }: { admin: string; now: number; connected: boolean }) {
  const [days, choose] = useState(7)
  const [retry, refresh] = useState(0)
  const [rows, setRows] = useState<Observation[]>()
  const [message, setMessage] = useState('')
  useEffect(() => {
    let closed = false
    let stop: (() => void) | undefined
    const failed = (e?: { code?: string }) => {
      if (closed) return
      setRows(undefined)
      setMessage(
        e?.code === 'permission-denied'
          ? '비회원 통계에 접근할 수 없어요. Firebase의 통계 읽기 권한을 확인해 주세요.'
          : '비회원 통계를 불러오지 못했어요.',
      )
    }
    void getPicbookFirestore()
      .then((db) => {
        if (closed) return
        if (!db || admin !== getPicbookAuth()?.currentUser?.uid) return failed()
        // One bounded listener for all three windows. Never use a cached result from a prior session.
        const source = query(
          collection(db, visits),
          where('seen', '>=', Timestamp.fromMillis(periodStart(Date.now(), 30))),
        )
        stop = onSnapshot(
          source,
          { includeMetadataChanges: true },
          (snap) => {
            if (closed) return
            if (admin !== getPicbookAuth()?.currentUser?.uid) return failed()
            if (snap.metadata.fromCache) {
              setRows(undefined)
              return
            }
            setRows(
              snap.docs.map((doc) => {
                const d = doc.data()
                return {
                  first: d.firstAt.toMillis(),
                  seen: d.seen.toMillis(),
                  day: d.day,
                  done: d.done,
                  outcome: d.outcome,
                }
              }),
            )
          },
          failed,
        )
      })
      .catch(failed)
    return () => {
      closed = true
      stop?.()
    }
  }, [admin, retry])
  const stats = rows && connected ? summarizeGuests(rows, now, days) : undefined
  return (
    <section className="mm-guests" aria-label="비회원 학습 통계">
      <div className="mg-head">
        <h2>
          비회원 학습 <span>브라우저 기준</span>
        </h2>
        <div aria-label="집계 기간" role="group">
          {[1, 7, 30].map((n) => (
            <button type="button" key={n} aria-pressed={days === n} onClick={() => choose(n)}>
              {n === 1 ? '오늘' : n + '일'}
            </button>
          ))}
        </div>
      </div>
      {message ? (
        <p>
          {message}{' '}
          <button
            type="button"
            onClick={() => {
              setMessage('')
              refresh((r) => r + 1)
            }}
          >
            다시 연결
          </button>
        </p>
      ) : !stats ? (
        <p>{connected ? '비회원 통계를 확인하고 있어요…' : '비회원 통계 연결을 기다리고 있어요.'}</p>
      ) : (
        <>
          <div className="mg-grid">
            <div>
              비회원 학습 수<strong>{number(stats.total)}개</strong>
              <small>이후 가입·로그인 포함</small>
            </div>
            <div>
              남은 비회원<strong>{number(stats.guests)}개</strong>
              <small className={stats.active ? 'mg-live' : ''}>최근 90초 응답 {number(stats.active)}개</small>
            </div>
            <div>
              최고 도달<strong>{stats.guests ? label(stats.highest) : '—'}</strong>
              <small>최고 완료 {stats.finished ? label(stats.finished) : '—'}</small>
            </div>
            <div>
              신규 가입 전환율<strong>{stats.rate}</strong>
              <small>
                가입 {number(stats.signed)} / 첫 학습 {number(stats.first)}
              </small>
            </div>
          </div>
          <p>
            선택 기간에 처음 답한 브라우저 중 {number(stats.signed)}개가 새로 가입하고 {number(stats.login)}
            개가 기존 계정으로 로그인했어요.
          </p>
          <details>
            <summary>일차별 도달 현황과 집계 기준</summary>
            {stats.bins.length ? (
              <div className="mg-list">
                <div>
                  <b>최고 도달</b>
                  <span>비회원</span>
                  <span>해당 일차 완료</span>
                </div>
                {stats.bins.map(([day, b]) => (
                  <div key={day}>
                    <span>{label(day)}</span>
                    <span>
                      <i style={{ width: (100 * b.count) / stats.guests + '%' }} />
                      {number(b.count)}
                    </span>
                    <span>{day ? number(b.completed) : '—'}</span>
                  </div>
                ))}
              </div>
            ) : (
              <p>이 기간에 가입이나 로그인 없이 학습한 기록이 없어요.</p>
            )}
            <p>
              한국 시간으로 오늘을 포함해 세요. 체험이나 정규 탐험에서 답을 제출한 브라우저를 한 번씩 세고,
              가입·로그인이 확인된 브라우저는 남은 비회원과 진도 표에서 빼요. 최고 도달은 이 기기에 남은 이전
              진도도 반영해요.
            </p>
            <p>
              전환율은 기간 중 첫 응답이 기록된 브라우저 가운데 같은 브라우저로 새로 가입한 비율이에요. 기존
              계정 로그인은 분모에만 포함해요. 첫 응답이 없으면 —로 표시해요.
            </p>
            <p>
              집계를 시작한 뒤의 응답만 반영해요. 30일 동안 응답이 없거나 브라우저를 바꾸거나 저장 기록을
              지우면 다시 셀 수 있어요. 통계를 끈 기기와 오프라인 응답은 빠져요. 실제 인원과 다를 수 있어요.
            </p>
          </details>
        </>
      )}
    </section>
  )
}
