import { useRef, useState } from 'react'

const films = {
  wordverse: { label: '비춤 어휘', time: '1:37', version: 'bichum1' },
  picbook: { label: '비춤 픽쳐북', time: '1:10', version: 'bichum2' },
}

export function IntroFilm({ name }: { name: keyof typeof films }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const player = useRef<HTMLVideoElement>(null)
  const [failed, setFailed] = useState(false)
  const { label, time, version } = films[name]
  const folder = import.meta.env.BASE_URL + 'films/'
  const source = folder + name
  const filename = name === 'picbook' ? 'Bichum-Picturebook-70s' : 'Bichum-97s'

  function play() {
    const video = player.current
    if (!video || !dialog.current) return
    setFailed(false)
    dialog.current.showModal()
    // Start within the click gesture on iOS. The home page never preloads the two films.
    video.src = source + '.mp4?v=' + version
    void video.play().catch(() => {
      // If autoplay is restricted, the browser's own play button remains available.
      if (video.error && video.hasAttribute('src')) setFailed(true)
    })
  }
  function stop() {
    const video = player.current
    if (!video) return
    video.pause()
    video.removeAttribute('src')
    video.load()
  }

  return (
    <>
      <button
        type="button"
        className="tg-watch"
        onClick={play}
        aria-haspopup="dialog"
        aria-label={label + ' 소개 영상 재생'}
      >
        <svg aria-hidden="true" viewBox="0 0 24 24">
          <circle cx="12" cy="12" r="10.5" stroke="currentColor" strokeWidth="1.5" fill="none" />
          <path
            d="M9.5 7.4a.45.45 0 0 0-.7.4v8.4a.45.45 0 0 0 .7.4l7.1-4.2q.7-.4 0-.8z"
            fill="currentColor"
          />
        </svg>
        소개 영상 <span>{time}</span>
      </button>
      <dialog
        ref={dialog}
        className="tg-cinema"
        aria-label={label + ' 소개 영상'}
        onClose={stop}
        onClick={(e) => {
          if (e.target === e.currentTarget) e.currentTarget.close()
        }}
      >
        <div>
          <div className="tg-film-title">
            <strong>{label} 소개 영상</strong>
            <button type="button" aria-label="영상 닫기" onClick={() => dialog.current?.close()}>
              <svg
                aria-hidden="true"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
              >
                <path d="M5 5l14 14M5 19L19 5" />
              </svg>
            </button>
          </div>
          <video
            ref={player}
            playsInline
            controls
            preload="none"
            aria-label={label + ' 소개 영상'}
            onError={(e) => {
              if (e.currentTarget.hasAttribute('src')) setFailed(true)
            }}
          >
            <track kind="captions" srcLang="ko" label="한국어" src={source + '.ko.vtt?v=' + version} />
          </video>
          <div className="tg-film-files" role="group" aria-label="영상 다운로드">
            <a href={source + '.mp4?v=' + version} download={filename + '-720p.mp4'}>720p 저장</a>
            {name === 'picbook' && (
              <>
                <a href={folder + filename + '-1080p.mp4'} download>1080p 원본</a>
                <a href={folder + filename + '.zip'} download>ZIP 저장</a>
              </>
            )}
          </div>
          {failed && (
            <p role="alert">
              영상을 재생하지 못했어요.{' '}
              <a href={source + '.mp4?v=' + version} target="_blank" rel="noopener noreferrer">
                영상 직접 열기 ↗
              </a>
            </p>
          )}
        </div>
      </dialog>
    </>
  )
}
