import { FUNNEL_LIMIT, type DirectoryState } from '../lib/memberDirectory'
import { when } from '../lib/membership'

export default function ProgressFunnel({ result, connected, expanded, toggle }: {
  result: DirectoryState['funnel']
  connected: boolean
  expanded: boolean
  toggle: () => void
}) {
  return (
    <section className="mm-funnel" aria-labelledby="funnel-title">
      <div className="mm-between">
        <div>
          <h2 id="funnel-title">진도 구간 집계</h2>
          <small>아이들이 비춤 어휘를 어디까지 갔는지 세요. 99일 차까지가 무료 구간이에요.</small>
        </div>
        {(!result || expanded) && <button className="mm-refresh" onClick={toggle} disabled={!connected}>
          {expanded ? '전체 집계 중지' : '전체 실시간 집계'}
        </button>}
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
            {connected ? '실시간' : '연결 대기'} · {when(result.at, true)} 기준 · 가족 {result.families} · 아이 프로필을 만든 가족 {result.started}{' '}
            · 아이 {result.children}명. 여섯 단계를 모두 끝낸 수업 수로 세요.
            {result.partial && ' 가족이 많아 최근 가입한 ' + FUNNEL_LIMIT + '가족까지만 셌어요.'}
          </p>
        </>
      ) : (
        <p className="mm-caption">
          전체 집계를 켜면 최대 {FUNNEL_LIMIT.toLocaleString('ko-KR')}가족의 학습 진도를 실시간으로 읽어요. 가족 수와 변경 횟수에 따라 읽기 비용이 들어요.
        </p>
      )}
    </section>
  )
}
