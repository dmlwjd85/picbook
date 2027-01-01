import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  applyGuestRecords,
  buildGuestPayload,
  collectGuestRecords,
  decodeGuestFragment,
  encodeGuestFragment,
  GUEST_MIGRATE_KEYS,
  guestLabels,
  parseGuestPayload,
  type GuestMigratePayload,
} from '../lib/guestMigrate'
import { isGithubPagesHost, OFFICIAL_ORIGIN } from '../lib/hosts'
import { BICHUM_HOME } from '../lib/cutover'
import { useOfficialHome } from '../hooks/useOfficialHome'
import './MigratePage.css'

function previousDestination() {
  try {
    const target = new URL(sessionStorage.getItem('bichum:continue') ?? '')
    if (target.origin === OFFICIAL_ORIGIN && /^\/(picbook|wordverse)\//.test(target.pathname)) return target.href
  } catch { /* Opening the migration page directly. */ }
  return OFFICIAL_ORIGIN + '/'
}

function downloadJson(payload: GuestMigratePayload) {
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = 'bichum-guest-records.json'
  link.click()
  URL.revokeObjectURL(url)
}

export default function MigratePage() {
  const pages = isGithubPagesHost()
  const ready = useOfficialHome()
  const [destination] = useState(previousDestination)
  const [fileSaved, setFileSaved] = useState(false)
  const [receipt, setReceipt] = useState<ReturnType<typeof applyGuestRecords> | null>(null)
  const [collected, setCollected] = useState(() => collectGuestRecords())
  const fragment = useMemo(() => decodeGuestFragment(location.hash), [])
  const [consentExport, setConsentExport] = useState(false)
  const [consentImport, setConsentImport] = useState(false)
  const [overwrite, setOverwrite] = useState(false)
  const [payload, setPayload] = useState<GuestMigratePayload | null>(fragment)
  const [message, setMessage] = useState('')
  const keys = Object.keys(collected)
  useEffect(() => {
    if (location.hash.startsWith('#bichum-migrate=')) {
      history.replaceState(history.state, '', location.pathname + location.search)
      if (!fragment) setMessage('옮길 기록을 읽지 못했어요. 이전 주소에서 다시 내보내 주세요.')
    }
  }, [fragment])

  function exportFile() {
    if (!consentExport) return
    const next = buildGuestPayload(collected)
    downloadJson(next)
    setFileSaved(true)
    setMessage('이 기기에 저장된 비회원 기록을 파일로 저장했습니다. 원본은 지우지 않았습니다.')
  }

  function openOfficial() {
    if (!consentExport || !ready) return
    const next = buildGuestPayload(collected)
    const encoded = encodeGuestFragment(next)
    const target = OFFICIAL_ORIGIN + '/picbook/migrate/#' + encoded
    if (encoded.length > 1800) {
      downloadJson(next)
      setFileSaved(true)
      setMessage('기록이 길어 주소 대신 파일로 저장했습니다. 새 주소에서 파일을 가져와 주세요.')
      return
    }
    location.assign(target)
  }

  async function importFile(file: File | undefined) {
    setReceipt(null)
    setPayload(null)
    setConsentImport(false)
    setOverwrite(false)
    if (!file) return
    try {
      const parsed = parseGuestPayload(JSON.parse(await file.text()))
      if (!parsed) throw Error()
      setPayload(parsed)
      setMessage('파일을 읽었습니다. 내용을 확인한 뒤 동의하면 이 기기에만 저장합니다.')
    } catch {
      setMessage('이전 파일을 읽지 못했습니다.')
    }
  }

  function importNow() {
    if (!consentImport || !payload) return
    setReceipt(null)
    let result
    try {
      result = applyGuestRecords(payload.items, localStorage, overwrite)
    } catch {
      setMessage('저장 공간과 브라우저 설정을 확인한 뒤 다시 시도해 주세요. 원래 기기의 기록은 그대로예요.')
      return
    }
    setConsentImport(false)
    setOverwrite(false)
    setCollected(collectGuestRecords())
    setReceipt(result)
    window.scrollTo(0, 0)
    setMessage('')
  }

  const incoming = GUEST_MIGRATE_KEYS.filter(key => payload?.items[key])
  const completed = receipt && receipt.skipped.length === 0
  const hasWordverse = incoming.some(key => key.startsWith('malbit:'))

  return (
    <main className="migrate-page">
      {pages ? (
        <section className="move-intro">
          <strong>비춤이 bichum.net으로 이사했어요</strong>
          <p>회원은 새 주소에서 같은 아이디로 로그인하고 같은 아이를 골라 주세요. 비회원으로 공부한 기록은 아래에서 옮겨 주세요.</p>
          <a href={destination} rel="noreferrer">{keys.length ? '기록을 옮기지 않고 비춤넷으로 이동 →' : '비춤넷으로 이동 →'}</a>
        </section>
      ) : <p><a href={BICHUM_HOME}>통합 홈으로</a></p>}
      <h1>비회원 학습 기록 옮기기</h1>
      {payload ? (
        <section className="move-summary" role="status">
          <h2>{completed ? '기록을 저장했어요' : receipt ? '가져온 결과를 확인해 주세요' : '내보낸 기록 ' + incoming.length + '개'}</h2>
          <ul>
            {incoming.map(key => (
              <li key={key}>
                {guestLabels[key]} · {receipt?.written.includes(key) ? '저장 완료'
                  : receipt?.skipped.includes(key) ? '기존 기록 유지'
                  : collected[key] ? '이 기기에도 있음' : '가져올 기록'}
              </li>
            ))}
          </ul>
          {receipt && (
            <>
              <p>{completed ? '원래 기기의 기록도 그대로예요.' : '기존 기록은 덮어쓰기를 선택할 때만 바뀌어요.'}</p>
              <div className="migrate-actions">
                {hasWordverse && <a className="move-next" href="/wordverse/?start=1">비춤 어휘 이어서 하기 →</a>}
                {payload.items['picbook.discoveries.v1.guest'] && <Link className="move-next" to="/">픽쳐북 열기 →</Link>}
                <a href={BICHUM_HOME}>통합 홈으로</a>
              </div>
            </>
          )}
        </section>
      ) : <>
      <p>
        브라우저에만 저장된 비회원 기록을 새 주소로 옮깁니다. 서버로 전송하지 않으며, 동의하기 전에는
        다른 계정과 합치지 않습니다. 원래 기록도 삭제하지 않습니다.
      </p>
      <ul>
        {GUEST_MIGRATE_KEYS.map((key) => (
          <li key={key}>
            {guestLabels[key]} · {collected[key] ? '이 기기에 있음' : '없음'}
          </li>
        ))}
      </ul>
      </>}

      {pages && !keys.length && (
        <p role="status">이 브라우저에서 옮길 비회원 기록을 찾지 못했어요. 공부했던 기기와 브라우저에서 이 페이지를 열어 주세요.</p>
      )}
      {keys.length > 0 && (pages || !payload) && (
        <section>
          <h2>이 기기에서 내보내기</h2>
          <label>
            <input
              type="checkbox"
              checked={consentExport}
              onChange={(e) => setConsentExport(e.target.checked)}
            />
            내 비회원 학습 기록을 파일 또는 새 주소로 옮기는 데 동의합니다.
          </label>
          <div className="migrate-actions">
            <button type="button" disabled={!consentExport || !keys.length} onClick={exportFile}>
              JSON 파일로 저장
            </button>
            {pages && ready && <button type="button" disabled={!consentExport || !keys.length} onClick={openOfficial}>
              새 주소에서 이어받기
            </button>}
          </div>
          {pages && ready && fileSaved && (
            <p><a className="move-next" href={OFFICIAL_ORIGIN + '/picbook/migrate/'} rel="noreferrer">
              비춤넷에서 저장한 파일 가져오기 →
            </a></p>
          )}
          {pages && !ready && (
            <p role="status">새 주소 연결을 확인하고 있어요. 지금은 여기에서 계속 학습하거나 기록을 파일로 보관할 수 있어요.</p>
          )}
        </section>
      )}

      {pages && (
        <details className="move-recovery">
          <summary>예전 픽쳐북의 타자 기록이나 편집 중인 책이 안 보이나요?</summary>
          <p>이 기기에만 남은 회원 자료와 작업 중인 책은 비회원 기록에 포함되지 않아요. 이전 화면에 로그인해 확인해 주세요. 편집 중인 책은 편집기에서 백업할 수 있어요.</p>
          <p><Link to="/mypage">이전 픽쳐북에서 내 기록 확인하기 →</Link></p>
          <p><Link to="/admin">관리자용 편집 자료 확인하기 →</Link></p>
        </details>
      )}
      {!pages && !completed && <section>
        <h2>새 주소에서 가져오기</h2>
        <p>옮겨 온 기록을 확인하고 저장해 주세요. 기존 기록은 덮어쓰기를 선택할 때만 바뀌어요.</p>
        <label className="move-file">
          JSON 파일
          <input type="file" accept="application/json,.json" onChange={(e) => void importFile(e.target.files?.[0])} />
        </label>
        <label>
          <input
            type="checkbox"
            checked={consentImport}
            onChange={(e) => setConsentImport(e.target.checked)}
          />
          이 브라우저에 기록을 저장하는 데 동의합니다. 로그인된 다른 계정에는 자동으로 합치지 않습니다.
        </label>
        <label>
          <input type="checkbox" checked={overwrite} onChange={(e) => setOverwrite(e.target.checked)} />
          이 기기에 이미 있는 같은 기록은 덮어씁니다.
        </label>
        <div className="migrate-actions">
          <button type="button" disabled={!consentImport || !payload} onClick={importNow}>
            이 기기에 저장
          </button>
        </div>
      </section>}
      {message && <p role="status">{message}</p>}
    </main>
  )
}
