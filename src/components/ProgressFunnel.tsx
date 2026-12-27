import type { DirectoryState } from '../lib/memberDirectory'
import { when } from '../lib/membership'

export default function ProgressFunnel({
  result,
  reached = false,
  connected,
}: {
  result: DirectoryState['funnel']
  connected: boolean
  reached?: boolean
}) {
  return (
    <section className="mm-funnel" aria-labelledby="funnel-title">
      <div className="mm-between">
        <div>
          <h2 id="funnel-title">진도 구간 집계</h2>
          <small>아이들이 비춤 어휘를 어디까지 갔는지 세요. 99일 차까지가 무료 구간이에요.</small>
        </div>
      </div>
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
                  <th scope="row">{reached ? row.days + '일 차 이상' : row.days + '개 이상 완료'}</th>
                  <td>{row.children}명</td>
                  <td>
                    <div className="mm-meter">
                      <progress max={100} value={row.rate} aria-label={row.days + (reached ? '일 차 도달 비율' : '개 수업 완료 비율')} />
                      <b>{row.rate}%</b>
                    </div>
                  </td>
                  <td>{row.families}가족</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mm-caption">
            {connected ? '실시간' : '연결 대기'} · {when(result.at, true)} 기준 · 가족 {result.families} ·
            아이 프로필을 만든 가족 {result.started} · 아이 {result.children}명. 각 행은 해당 기준 이상인 누적 인원이에요.
          </p>
        </>
      ) : (
        <p className="mm-caption">전체 학습 기록을 확인하고 있어요.</p>
      )}
    </section>
  )
}
