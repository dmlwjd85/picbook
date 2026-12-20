import { useState } from 'react'
import { FUNNEL_LIMIT, progressFunnel } from '../lib/memberDirectory'
import { when } from '../lib/membership'

type Result = Awaited<ReturnType<typeof progressFunnel>>

/** 회원 관리 — 아이들이 비춤 어휘를 어디까지 갔는지 구간별로 센다. 누를 때만 읽는다. */
export default function ProgressFunnel({ admin }: { admin: string }) {
  const [result, setResult] = useState<Result>()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(false)
  const run = async () => {
    if (busy) return
    setBusy(true)
    setError(false)
    try {
      setResult(await progressFunnel(admin))
    } catch {
      setError(true)
    } finally {
      setBusy(false)
    }
  }
  return (
    <section className="mm-funnel" aria-labelledby="funnel-title">
      <div className="mm-between">
        <div>
          <h2 id="funnel-title">진도 구간 집계</h2>
          <small>아이들이 비춤 어휘를 어디까지 갔는지 세요. 99일 차까지가 무료 구간이에요.</small>
        </div>
        <button className="mm-refresh" onClick={() => void run()} disabled={busy}>
          {busy ? '세는 중…' : result ? '다시 집계' : '집계하기'}
        </button>
      </div>
      {error && <p role="alert">집계하지 못했어요. 관리자 권한과 네트워크를 확인해 주세요.</p>}
      {result ? (
        <>
          <table>
            <thead>
              <tr>
                <th scope="col">구간</th>
                <th scope="col">아이</th>
                <th scope="col">아이 전체 대비</th>
                <th scope="col">가족</th>
              </tr>
            </thead>
            <tbody>
              {result.rows.map((row) => (
                <tr key={row.days}>
                  <th scope="row">{row.label}</th>
                  <td>{row.children}명</td>
                  <td>
                    <div className="mm-meter">
                      <progress max={100} value={row.rate} aria-label={row.label + ' 도달 비율'} />
                      <b>{row.rate}%</b>
                    </div>
                  </td>
                  <td>{row.families}가족</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mm-caption">
            {when(result.at, true)} 기준 · 가족 {result.families} · 아이 프로필을 만든 가족 {result.started}{' '}
            · 아이 {result.children}명. 여섯 단계를 모두 끝낸 수업 수로 세요.
            {result.partial && ' 가족이 많아 최근 가입한 ' + FUNNEL_LIMIT + '가족까지만 셌어요.'}
          </p>
        </>
      ) : (
        !error && (
          <p className="mm-caption">
            누르면 모든 가족의 진도를 한 번씩 읽어요. 가족 수만큼 읽기 비용이 들어서 자동으로 세지는 않아요.
          </p>
        )
      )}
    </section>
  )
}
