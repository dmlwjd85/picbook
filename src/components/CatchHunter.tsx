import { useEffect, useRef, useState } from 'react'
import { QRCodeSVG } from 'qrcode.react'
import star from '../assets/together/hunter-star.webp'
import { firstBuild, readBuild, releaseMarker } from '../lib/catchHunter'
import './CatchHunter.css'

export function CatchHunter() {
  const dialog = useRef<HTMLDialogElement>(null)
  const [build, setBuild] = useState(firstBuild)
  const [copy, setCopy] = useState<'idle' | 'done' | 'manual'>('idle')
  const android = /Android/i.test(navigator.userAgent)
  const apple = /iPhone|iPad|iPod/i.test(navigator.userAgent) ||
    (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1)
  useEffect(() => {
    const request = new AbortController()
    const timeout = window.setTimeout(() => request.abort(), 5000)
    fetch(releaseMarker, { credentials: 'omit', referrerPolicy: 'no-referrer', signal: request.signal })
      .then(async r => {
        if (r.ok) {
          const next = readBuild(await r.text())
          if (!request.signal.aborted) setBuild(next)
        }
      })
      .catch(() => { /* Keep the bundled release link for offline and filtered networks. */ })
      .finally(() => clearTimeout(timeout))
    return () => { request.abort(); clearTimeout(timeout) }
  }, [])

  function open() {
    setCopy('idle')
    dialog.current?.showModal()
  }
  async function copyLink() {
    try {
      await navigator.clipboard.writeText(build.url)
      setCopy('done')
    } catch { setCopy('manual') }
  }
  const qr = (size: number) => <QRCodeSVG value={build.url} size={size} marginSize={4}
    fgColor="#071531" level="M" title="캐치헌터 안드로이드 APK 다운로드 QR 코드" />

  return (
    <section className="ch-entry" id="catchhunter" aria-labelledby="hunter-title">
      <div className="ch-art" aria-hidden="true">
        <img src={star} alt="" width="116" height="116" />
      </div>
      <div className="ch-title">
        <h2 id="hunter-title">캐치<em>헌터</em></h2>
        <p>책 속 낱말을 비추고 <span>나만의 뜻별을 잡아 봐!</span></p>
        <a href="https://bichum.net/catchhunter/" className="ch-web">최신 렌즈로 바로 사냥하기 →</a>
      </div>
      <div className="ch-action">
        {android ? (
          <a className="ch-download" href={build.url} referrerPolicy="no-referrer"
            aria-label="캐치헌터 안드로이드 APK 받기">
            <svg aria-hidden="true" width="21" height="21" viewBox="0 0 24 24" fill="none"
              stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
              <path d="M12 3v12m-5-5 5 5 5-5M4 15v3q0 3 3 3h10q3 0 3-3v-3" />
            </svg>
            이전 시험판 APK 받기
          </a>
        ) : (
          <button type="button" onClick={open} className="ch-scan" aria-haspopup="dialog"
            aria-label="캐치헌터 설치 QR 코드 크게 보기">
            <span>{apple ? '안드로이드 시험판' : '이전 시험판 설치하기'}
              <small>{apple ? '다른 기기로 받기' : 'QR 코드 크게 보기'} ↗</small>
            </span>
            {qr(147)}
          </button>
        )}
        <p>Android 9 이상 · {build.version} · {build.size}
          {android && <> · <button type="button" onClick={open} aria-haspopup="dialog">설치 안내</button></>}
        </p>
      </div>
      <dialog ref={dialog} className="tg-qr-modal ch-dialog" aria-labelledby="hunter-install"
        onClick={e => { if (e.target === e.currentTarget) e.currentTarget.close() }}>
        <section>
          <button type="button" className="tg-qr-close" aria-label="캐치헌터 설치 안내 닫기"
            onClick={() => dialog.current?.close()}>×</button>
          <h2 id="hunter-install">캐치헌터 설치</h2>
          <p>{android ? '다운로드한 APK를 열고 설치를 확인해 주세요.' :
              '안드로이드 휴대폰 카메라로 비추면 설치 파일을 받을 수 있어요.'}</p>
          {!android && qr(343)}
          <p>Android 9 이상 · 시험판 {build.version} · {build.size}</p>
          <p>기존 앱이 있다면 도감이 지워지지 않도록 앱을 지우지 말고 ‘업데이트’를 눌러 주세요.</p>
          <div className="tg-qr-actions">
            <button type="button" onClick={copyLink} aria-live="polite">
              {copy === 'done' ? '복사했어요' : '설치 링크 복사'}
            </button>
            {!apple && <a href={build.url} referrerPolicy="no-referrer">APK 받기</a>}
          </div>
          {copy === 'manual' && <input aria-label="설치 파일 주소" readOnly value={build.url}
            onFocus={e => e.currentTarget.select()} />}
          <a className="ch-notes" href={build.notes} target="_blank" rel="noreferrer">GitHub 시험판 안내 ↗</a>
        </section>
      </dialog>
    </section>
  )
}
