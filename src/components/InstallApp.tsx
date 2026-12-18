import { useRef, useState, useSyncExternalStore } from 'react'
import { guideFor, install, installMode, onInstallChange } from '../lib/webInstall'
import './InstallApp.css'

const guides = {
  ios: ['Safari에서 비춤 통합 홈을 열어요.', '공유 버튼을 누르고 ‘홈 화면에 추가’를 골라요.', '‘웹 앱으로 열기’가 보이면 켜고 ‘추가’를 눌러요.'],
  android: ['Chrome에서 비춤 통합 홈을 열어요.', '오른쪽 위 ⋮ 메뉴에서 ‘홈 화면에 추가’ 또는 ‘앱 설치’를 골라요.', '화면에 나오는 ‘설치’나 ‘추가’를 눌러요.'],
  safari: ['Safari의 ‘파일’ 메뉴를 열어요.', '‘Dock에 추가’를 고르고 ‘추가’를 눌러요.'],
  desktop: ['Chrome이나 Edge에서 비춤 통합 홈을 열어요.', '주소창의 설치 아이콘을 누르거나, 브라우저 메뉴에서 ‘앱’ 또는 ‘페이지를 앱으로 설치’를 찾아요.', '설치 창에서 ‘설치’를 눌러요.'],
  embedded: ['아래에서 통합 홈 주소를 복사해요.', '아이폰이나 아이패드는 Safari, 안드로이드는 Chrome에 주소를 붙여 넣어요.', '통합 홈에서 ‘비춤 설치하기’를 다시 눌러요.'],
}
export function InstallApp() {
  const mode = useSyncExternalStore(onInstallChange, installMode)
  const guide = useRef<HTMLDialogElement>(null)
  const [copy, setCopy] = useState<'ready' | 'copied' | 'select'>('ready')
  const [busy, setBusy] = useState(false)
  if (mode === 'installed') return null
  const device = guideFor(navigator.userAgent, navigator.maxTouchPoints)
  const home = new URL(import.meta.env.BASE_URL + 'together/', location.origin).href
  async function requestInstall() {
    if (busy) return
    if (mode === 'prompt') {
      setBusy(true)
      const result = await install()
      setBusy(false)
      if (result !== 'manual') {
        guide.current?.close()
        return
      }
    }
    if (!guide.current?.open) {
      setCopy('ready')
      guide.current?.showModal()
    }
  }
  async function copyUrl() {
    try {
      await navigator.clipboard.writeText(home)
      setCopy('copied')
    } catch {
      setCopy('select')
    }
  }
  return (
    <>
      <button type="button" className="bi-install" aria-label="비춤 설치하기" onClick={requestInstall} disabled={busy}>
        <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 3v12m-5-5 5 5 5-5M4 15v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4" />
        </svg>
        <span>비춤 설치하기</span><b>설치</b>
      </button>
      <dialog ref={guide} aria-labelledby="bi-guide-title" className="bi-guide"
        onClick={e => { if (e.currentTarget === e.target) guide.current?.close() }}>
        <section>
          <button className="bi-x" type="button" aria-label="설치 안내 닫기" onClick={() => guide.current?.close()}>×</button>
          <img width="62" height="62" src={import.meta.env.BASE_URL + 'pwa-192.png'} alt="" />
          <h2 id="bi-guide-title">비춤 설치하기</h2>
          <p>아이콘 하나로 비춤 어휘와<br />비춤 픽쳐북을 함께 열어요.</p>
          <ol>
            {guides[device].map(line => <li key={line}>{line}</li>)}
          </ol>
          {mode === 'prompt' ? (
            <button type="button" className="bi-action" onClick={requestInstall}>지금 설치하기</button>
          ) : (
            <button type="button" className="bi-action" aria-live="polite" onClick={copyUrl}>
              {copy === 'copied' ? '주소를 복사했어요' : '통합 홈 주소 복사'}
            </button>
          )}
          {copy === 'select' && <input aria-label="통합 홈 주소" readOnly value={home} onFocus={e => e.currentTarget.select()} />}
          <p className="bi-tip">인터넷에 연결해 열면 자동으로 업데이트돼요.</p>
        </section>
      </dialog>
    </>
  )
}
