import { useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import {
  activity,
  available,
  closeRoom,
  formatCode,
  issueRoom,
  participants,
  rooms,
  type Room,
  type Seat,
} from '../lib/classroom'
import { DAY, when } from '../lib/membership'
import '../pages/School.css'

export default function SchoolAdmin({ uid }: { uid: string }) {
  const [items, setItems] = useState<Room[]>([])
  const [refresh, reload] = useState(0)
  const [code, select] = useState('')
  const [days, period] = useState(7)
  const [rows, setRows] = useState<Seat[]>()
  const [message, note] = useState('')
  const [unavailable, setUnavailable] = useState(false)
  const [busy, wait] = useState(false)
  const [confirm, ask] = useState(false)
  const selected = items.find((r) => r.code === code)
  const info = rows && activity(rows, days)
  useEffect(() => {
    let live = true
    void rooms(uid)
      .then((list) => {
        if (!live) return
        setUnavailable(false)
        setItems(list)
        select((old) => (list.some((r) => r.code === old) ? old : (list[0]?.code ?? '')))
      })
      .catch((error) => {
        if (!live) return
        if (error?.code === 'permission-denied') setUnavailable(true)
        else note('학급 목록을 불러오지 못했어요.')
      })
    return () => {
      live = false
    }
  }, [uid, refresh])
  useEffect(() => {
    if (!code) return
    let live = true
    void participants(uid, code)
      .then((list) => {
        if (live) setRows(list)
      })
      .catch(() => {
        if (live) note('이용 기록을 확인하지 못했어요.')
      })
    return () => {
      live = false
    }
  }, [uid, code, refresh])
  async function create(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const form = e.currentTarget
    const data = new FormData(form)
    wait(true)
    note('')
    try {
      const key = await issueRoom(
        uid,
        String(data.get('label')),
        Number(data.get('seats')),
        Date.parse(data.get('until') + 'T23:59:59.999+09:00'),
      )
      setRows(undefined)
      select(key)
      reload((n) => n + 1)
      ask(false)
      form.reset()
      note('학급 코드를 만들었어요. 학교용 주소와 코드를 선생님께 전달해 주세요.')
    } catch {
      note('발급하지 못했어요. 학급명과 종료일을 확인해 주세요.')
    } finally {
      wait(false)
    }
  }
  async function finish() {
    wait(true)
    try {
      await closeRoom(uid, code)
      reload((n) => n + 1)
      note('수업을 종료했어요. 기존 개인 기록은 유지돼요.')
    } catch {
      note('종료하지 못했어요. 다시 시도해 주세요.')
    } finally {
      wait(false)
      ask(false)
    }
  }
  if (unavailable)
    return (
      <section className="school-admin">
        <h2>학교 무료 이용 · 학급 관리</h2>
        <p role="status">학급 관리 권한이 없어요. Firebase에서 학교용 Firestore 규칙을 확인해 주세요.</p>
        <button type="button" onClick={() => reload((n) => n + 1)}>
          다시 확인하기
        </button>
      </section>
    )
  return (
    <section className="school-admin">
      <div className="mm-between">
        <h2>학교 무료 이용 · 학급 관리</h2>
        <Link to="/school/">학교용 페이지 ↗</Link>
      </div>
      <p>계정 하나에 학생 한 명을 등록해요. 학급명에는 학생 이름을 쓰지 마세요.</p>
      <form onSubmit={create}>
        <label>
          학급명
          <input required name="label" maxLength={30} placeholder="별빛초 1학년 2반" />
        </label>
        <label>
          정원
          <input required name="seats" type="number" min="1" max="1000" defaultValue="30" />
        </label>
        <label>
          종료일 (한국 시간)
          <input
            required
            name="until"
            type="date"
            defaultValue={new Date(Date.now() + 90 * DAY + 9 * 3600000).toISOString().slice(0, 10)}
          />
        </label>
        <button disabled={busy} type="submit">
          학급 코드 발급
        </button>
      </form>
      {message && <p role="status">{message}</p>}
      {items.length > 0 && (
        <div className="sc-current">
          <select
            aria-label="학급 선택"
            value={code}
            onChange={(e) => {
              setRows(undefined)
              select(e.target.value)
              ask(false)
              note('')
            }}
          >
            {items.map((r) => (
              <option key={r.code} value={r.code}>
                {r.label} · {available(r) ? '진행 중' : '종료'} · {formatCode(r.code)}
              </option>
            ))}
          </select>
          {selected && (
            <>
              <strong>{formatCode(code)}</strong>
              <span>
                {selected.used} / {selected.seats}자리 · {when(selected.until)}까지
              </span>
              <button
                disabled={busy}
                onClick={() => {
                  note('')
                  setRows(undefined)
                  reload((n) => n + 1)
                }}
              >
                이용률 새로고침
              </button>
              {available(selected) && (
                <button disabled={busy} onClick={() => ask(!confirm)}>
                  {confirm ? '취소' : '수업 종료'}
                </button>
              )}
              {confirm && (
                <p>
                  학생 전원의 무료 이용이 바로 끝나요. 되돌릴 수 없어요.{' '}
                  <button disabled={busy} onClick={finish}>
                    종료 확정
                  </button>
                </p>
              )}
            </>
          )}
        </div>
      )}
      {info && (
        <div>
          <div className="sc-current">
            <h3>학급 이용률</h3>
            {[7, 30].map((n) => (
              <button key={n} aria-pressed={days === n} onClick={() => period(n)}>
                최근 {n}일
              </button>
            ))}
          </div>
          <div className="sc-numbers">
            <div>
              현재 등록<b>{info.total}명</b>
            </div>
            <div>
              학습 참여
              <b>
                {info.active}명 · {info.rate}%
              </b>
            </div>
            <div>
              비춤 어휘 정답<b>{info.word}명</b>
            </div>
            <div>
              비춤 픽쳐북 문장 완성<b>{info.book}명</b>
            </div>
          </div>
          <p>
            학교용 페이지에서 문제를 맞히거나 문장을 완성한 계정을 한 번씩 세어 현재 등록 계정 수로
            나눠요. 체험과 로그인만 한 계정은 참여 인원에서 제외해요.
          </p>
        </div>
      )}
    </section>
  )
}
