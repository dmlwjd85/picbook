import { FullscreenButton, FullscreenGuide } from '../components/Fullscreen'
import { useFullscreen } from '../hooks/useFullscreen'
import { useVisualViewportLayout } from '../hooks/useKeyboardInset'
import { useWordVoice } from '../hooks/useWordVoice'
import { PicbookWelcome } from '../components/PicbookWelcome'
import { BichumHome } from '../components/site/BichumHome'
import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { Link } from 'react-router-dom'
import { MalbitText } from '../components/MalbitText'
import { lakeLine, pages } from '../data/lakeTrial'
import { useTypingInput } from '../hooks/useTypingInput'
import { starAt, ink } from '../lib/malbit'
import { wordverseTrial } from '../lib/trial'
import { feedVersion, subscribeFeed } from '../malbitFeed'
import './Trial.css'

type Mode = 'tiles' | 'keyboard'

function Sentence({ page, length }: { page: (typeof pages)[number]; length: number }) {
  const line = lakeLine(page)
  return (
    <MalbitText line={line}>
      {Array.from(page.text, (ch, i) => (
        <span key={i} {...starAt(line, i)} className={i < length ? 'lake-written' : undefined} style={ink(line.marks.get(i))}>
          {ch}
        </span>
      ))}
    </MalbitText>
  )
}

function Spread({
  index,
  mode,
  setMode,
  next,
}: {
  index: number
  mode: Mode
  setMode: (mode: Mode) => void
  next: () => void
}) {
  const page = pages[index]
  const words = page.text.split(' ')
  const line = lakeLine(page)
  function piece(i: number, light = false) {
    if (i !== 0) return words[i]
    return Array.from(words[i], (ch, at) => (
      <span key={at} {...starAt(line, at)} style={ink(line.marks.get(at), light)}>
        {ch}
      </span>
    ))
  }
  const [miss, setMiss] = useState(false)
  const { field, draft, typed, composing, complete, writePrefix } = useTypingInput(page.text, length => voice.onMatch(length))
  const tiles = mode === 'tiles'
  // A correct prefix followed by extra input still needs correction. Keep the
  // draft when switching modes and leave the final tile available to retry.
  const extra = !complete && typed === page.text
  const length = tiles && extra ? page.text.lastIndexOf(' ') + 1 : typed.length
  const ends = words.map((_, i) => words.slice(0, i + 1).join(' ').length)
  const count = ends.filter((end) => end <= length).length
  const done = complete
  const voice = useWordVoice('lake-trial', page.word, page.text, { complete: done })
  const progress = (done ? 100 : 19 + (81 * length) / page.text.length) + '%'
  const mismatch = !tiles && !composing && draft.length !== typed.length
  const pen = useRef<HTMLTextAreaElement>(null)
  const onward = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (done) onward.current?.focus({ preventScroll: true })
    else if (!tiles) pen.current?.focus({ preventScroll: true })
  }, [tiles, done])

  function pick(i: number) {
    if (i === count) writePrefix(ends[i] + 1)
    setMiss(i !== count)
  }

  return (
    <section className="lake-spread">
      <div className="lake-reading">
        <h1>별빛 호수</h1>
        {voice.button}
      </div>
      <div className="lake-scene">
        <img src={page.image} alt="" className="lake-sketch" />
        <img
          src={page.image}
          alt={page.alt}
          className="lake-paint"
          style={{ clipPath: 'inset(0 calc(100% - ' + progress + ') 0 0)' }}
        />
        {done ? <span aria-hidden>✦</span> : <i aria-hidden style={{ left: progress }} />}
      </div>
      <p className="lake-target">
        <Sentence page={page} length={length} />
      </p>
      <div className="lake-controls">
        {done ? (
          <>
            <p role="status">
              {index === 0
                ? '물 위에 배가 동동! 이번엔 물속으로 가 볼까요?'
                : '물속에 물고기가 짠! 두 문장을 다 썼어요.'}
            </p>
            {voice.listen}
            <button ref={onward} className="lake-primary" onClick={next}>
              {index === 0 ? '다음 쪽으로' : '완성한 그림책 보기'} →
            </button>
          </>
        ) : (
          <>
            <p role="status" className={mismatch || (tiles && miss) ? 'lake-hint' : ''}>
              {tiles ? (
                miss ? (
                  <>이번엔 ‘{piece(count)}’ 차례예요.</>
                ) : (
                  extra ? '마지막 낱말을 다시 눌러요.' : '위 문장과 같은 순서로 낱말을 눌러요.'
                )
              ) : mismatch ? (
                extra ? '문장 끝에 더 쓴 글자나 띄어쓰기를 지워요.' : '다른 글자가 있어요. 다시 살펴봐요.'
              ) : (
                '위 문장을 띄어쓰기까지 따라 써요.'
              )}
            </p>
            {tiles ? (
              <div className="lake-tiles">
                {page.order.map((i) => (
                  <button key={i} aria-label={words[i]} disabled={i < count} onClick={() => pick(i)}>
                    {piece(i, true)}
                  </button>
                ))}
              </div>
            ) : (
              <textarea
                ref={pen}
                rows={1}
                {...field}
                autoCapitalize="off"
                autoCorrect="off"
                autoComplete="off"
                spellCheck={false}
                aria-label="문장 따라 쓰기"
                placeholder="여기에 써 보세요"
              />
            )}
            <button
              className="lake-switch"
              onClick={() => {
                setMiss(false)
                setMode(tiles ? 'keyboard' : 'tiles')
              }}
            >
              {tiles ? '키보드로 따라 쓰기' : '낱말 눌러 쓰기'}
            </button>
          </>
        )}
      </div>
    </section>
  )
}

// Keep the entire visit in memory, independent of account, library and saved progress.
export default function TrialPage({ school = false }: { school?: boolean }) {
  const screen = useFullscreen()
  const { keyboard } = useVisualViewportLayout()
  const [index, setIndex] = useState(0)
  const [mode, setMode] = useState<Mode>('tiles')
  const finished = index === pages.length
  useSyncExternalStore(subscribeFeed, feedVersion)
  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    const previous = document.title
    document.title = '별빛 호수 · 비춤 픽쳐북 체험'
    return () => {
      document.title = previous
    }
  }, [])
  useEffect(() => {
    if (finished) heading.current?.focus()
    window.scrollTo(0, 0)
  }, [index, finished])
  return (
    <main className="lake-demo" data-keyboard={keyboard}>
      <header className={school ? undefined : "lake-trial-nav"}>
        {school ? (
          <>
            <Link to="/school/">‹ 우리 교실</Link>
            <strong>비춤 픽쳐북 체험</strong>
          </>
        ) : <BichumHome trial />}
        <div className="flex items-center justify-end gap-2 sm:gap-4">
          {!school && <PicbookWelcome dark />}
          <FullscreenButton screen={screen} />
          <span>{finished ? '완성!' : index + 1 + ' / ' + pages.length}</span>
        </div>
      </header>
      {!keyboard && !finished && <FullscreenGuide screen={screen} />}
      {finished ? (
        <section className="lake-end">
          <h1 tabIndex={-1} ref={heading}>
            내 그림책이 완성됐어요!
          </h1>
          <div className="lake-book">
            {pages.map((page) => (
              <figure key={page.word}>
                <img src={page.image} alt={page.alt} />
                <figcaption>
                  <Sentence page={page} length={0} />
                </figcaption>
              </figure>
            ))}
          </div>
          <p>색깔이 있는 낱말을 누르면 뜻을 볼 수 있어요.</p>
          <a className="lake-primary" href={school ? wordverseTrial + '&school=1' : wordverseTrial}>
            비춤 어휘에서 낱말 뜻 맞히기 →
          </a>
          <div className="lake-links">
            <button onClick={() => setIndex(0)}>다시 해 보기</button>
            <Link to={school ? '/school/' : '/'}>{school ? '우리 교실로' : '다른 그림책 보기'}</Link>
          </div>
        </section>
      ) : (
        <Spread
          key={index}
          index={index}
          mode={mode}
          setMode={setMode}
          next={() => setIndex(index + 1)}
        />
      )}
    </main>
  )
}
