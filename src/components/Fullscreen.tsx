import type { useFullscreen } from '../hooks/useFullscreen'

type Props = { screen: ReturnType<typeof useFullscreen> }

export function FullscreenButton({ screen }: Props) {
  return (
    <button
      type="button"
      className="screen-toggle"
      onClick={() => void screen.toggle()}
      aria-label={screen.active ? '전체화면 닫기' : '전체화면'}
      aria-pressed={screen.active}
    >
      <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.5" fill="none">
        <path d={screen.active ? 'M9 3v6H3m12-6v6h6M3 15h6v6m6 0v-6h6' : 'M3 9V3h6m6 0h6v6M3 15v6h6m6 0h6v-6'} />
      </svg>
      {screen.active ? '축소' : '전체화면'}
    </button>
  )
}

export function FullscreenGuide({ screen }: Props) {
  return (
    <>
      {screen.guide && !screen.active && (
        <aside className="screen-tip">
          <button type="button" aria-label="전체화면으로 시작하기" onClick={() => void screen.toggle()}>
            <b>전체화면</b>을 눌러 그림과 글자를 더 크게 봐요
          </button>
          <button type="button" aria-label="전체화면 안내 닫기" onClick={screen.dismiss}>×</button>
        </aside>
      )}
      {screen.fallback && <p className="screen-fallback" role="status">이 브라우저에서는 창 크기에 맞춰 보여 드려요.</p>}
    </>
  )
}
