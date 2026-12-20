import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  applyGuestRecords,
  buildGuestPayload,
  collectGuestRecords,
  decodeGuestFragment,
  encodeGuestFragment,
  GUEST_MIGRATE_KEYS,
  parseGuestPayload,
  type GuestMigratePayload,
} from '../lib/guestMigrate'
import { isGithubPagesHost, OFFICIAL_ORIGIN } from '../lib/hosts'
import './MigratePage.css'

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
  const collected = useMemo(() => collectGuestRecords(), [])
  const fragment = useMemo(() => decodeGuestFragment(location.hash), [])
  const [consentExport, setConsentExport] = useState(false)
  const [consentImport, setConsentImport] = useState(false)
  const [overwrite, setOverwrite] = useState(false)
  const [payload, setPayload] = useState<GuestMigratePayload | null>(fragment)
  const [message, setMessage] = useState('')
  const keys = Object.keys(collected)

  function exportFile() {
    if (!consentExport) return
    const next = buildGuestPayload(collected)
    downloadJson(next)
    setMessage('이 기기에 저장된 비회원 기록을 파일로 저장했습니다. 원본은 지우지 않았습니다.')
  }

  function openOfficial() {
    if (!consentExport) return
    const next = buildGuestPayload(collected)
    const encoded = encodeGuestFragment(next)
    const target = OFFICIAL_ORIGIN + '/picbook/migrate/#' + encoded
    if (encoded.length > 1800) {
      downloadJson(next)
      setMessage('기록이 길어 주소 대신 파일로 저장했습니다. 새 주소에서 파일을 가져와 주세요.')
      return
    }
    location.assign(target)
  }

  async function importFile(file: File | undefined) {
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
    const result = applyGuestRecords(payload.items, localStorage, overwrite)
    setMessage(
      result.written.length
        ? `기록 ${result.written.length}개를 이 기기에 저장했습니다. 서버로는 보내지 않았고, 원래 사이트의 기록도 그대로 둡니다.`
        : '새로 저장한 기록이 없습니다. 이미 있는 기록은 덮어쓰기를 선택해야 바뀝니다.',
    )
  }

  return (
    <main className="migrate-page">
      <p>
        <Link to="/together/">통합 홈으로</Link>
      </p>
      <h1>비회원 학습 기록 옮기기</h1>
      <p>
        브라우저에만 저장된 비회원 기록을 새 주소로 옮깁니다. 서버로 전송하지 않으며, 동의하기 전에는
        다른 계정과 합치지 않습니다. 원래 기록도 삭제하지 않습니다.
      </p>
      <ul>
        {GUEST_MIGRATE_KEYS.map((key) => (
          <li key={key}>
            {key}: {collected[key] ? '이 기기에 있음' : '없음'}
          </li>
        ))}
      </ul>

      {(pages || keys.length > 0) && (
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
            <button type="button" disabled={!consentExport || !keys.length} onClick={openOfficial}>
              새 주소에서 이어받기
            </button>
          </div>
        </section>
      )}

      <section>
        <h2>새 주소에서 가져오기</h2>
        <p>주소에 담긴 기록이나 JSON 파일은 서버를 거치지 않습니다.</p>
        <label>
          JSON 파일
          <input type="file" accept="application/json,.json" onChange={(e) => void importFile(e.target.files?.[0])} />
        </label>
        {payload && (
          <p>
            {payload.from}에서 {payload.exportedAt}에 내보낸 기록 {Object.keys(payload.items).length}개
          </p>
        )}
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
      </section>
      {message && <p role="status">{message}</p>}
    </main>
  )
}
