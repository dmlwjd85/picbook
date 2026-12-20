import { useRef, useState } from 'react'
import { useOfficialHome } from '../hooks/useOfficialHome'
import { isGithubPagesHost, LEGACY_PAGES_ORIGIN, OFFICIAL_ORIGIN } from '../lib/hosts'
import legacyQR from '../assets/together/legacy-home.png'
import firebaseQR from '../assets/together/firebase-home.png'
import './HomeQr.css'

// Keep sharing on the public entrance, even when the current URL has account or trial parameters.
// Older promo videos still encode the GitHub Pages together URL; that path remains available.
const fallback = isGithubPagesHost()
  ? { home: LEGACY_PAGES_ORIGIN + '/picbook/together/', qr: legacyQR }
  : { home: 'https://picbook-app-f0ce0.web.app/picbook/together/', qr: firebaseQR }
const official = { home: OFFICIAL_ORIGIN, qr: import.meta.env.BASE_URL + 'bichum-home-qr.png' }

export function HomeQr() {
  const { home, qr } = useOfficialHome() ? official : fallback
  const dialog = useRef<HTMLDialogElement>(null)
  const [copy, setCopy] = useState<'ready' | 'copied' | 'manual'>('ready')

  async function copyHome() {
    try {
      await navigator.clipboard.writeText(home)
      setCopy('copied')
    } catch {
      setCopy('manual')
    }
  }

  return (
    <>
      <button
        type="button"
        className="tg-home-qr"
        aria-label="비춤 통합 홈 QR 코드 크게 보기"
        aria-haspopup="dialog"
        onClick={() => {
          setCopy('ready')
          dialog.current?.showModal()
        }}
      >
        <img src={qr} width="123" height="123" alt="" />
        <span>
          <svg aria-hidden="true" viewBox="0 0 24 24" width="18" height="18"
            fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round">
            <path d="M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 13v4h4v4m3-8v4m-8 3h2m5 1h2" />
          </svg>
          QR 코드
        </span>
        <strong>
          휴대폰으로 열기
          <svg aria-hidden="true" viewBox="0 0 24 24" width="15" height="15"
            fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
            <path d="M15 4h5v5M4 15v5h5m5-10 6-6M4 20l6-6" />
          </svg>
        </strong>
      </button>
      <dialog
        ref={dialog}
        className="tg-qr-modal"
        aria-labelledby="tg-qr-title"
        onClick={(e) => {
          if (e.target === e.currentTarget) e.currentTarget.close()
        }}
      >
        <section>
          <button className="tg-qr-close" type="button" aria-label="QR 코드 닫기"
            onClick={() => dialog.current?.close()}>×</button>
          <h2 id="tg-qr-title">비춤 통합 홈</h2>
          <p>휴대폰 카메라로 QR 코드를 비춰 주세요.</p>
          <img src={qr} width="328" height="328" alt="비춤 어휘와 비춤 픽쳐북 통합 홈 QR 코드" />
          <div className="tg-qr-actions">
            <button type="button" onClick={copyHome} aria-live="polite">
              {copy === 'copied' ? '복사했어요' : '주소 복사'}
            </button>
            <a href={qr} download="비춤-통합홈-QR.png">QR 저장</a>
          </div>
          {copy === 'manual' && (
            <label>
              아래 주소를 선택해 복사해 주세요.
              <input readOnly value={home} onFocus={(e) => e.currentTarget.select()} />
            </label>
          )}
        </section>
      </dialog>
    </>
  )
}
