import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { Link } from 'react-router-dom'
import { MalbitText } from '../components/MalbitText'
import { useReaderKey } from '../hooks/useReadingPlace'
import { useAccessContext, type AccessContext } from '../lib/bookAccess'
import { ink, readingLine, starAt } from '../lib/malbit'
import { stopWelcome } from '../lib/picbookWelcome'
import { REVIEW_SIZE, reviewSheets, sampleSheets, type ReviewSheet } from '../lib/reviewBook'
import { createWordVoice } from '../lib/wordVoice'
import { subscribeFeed, feedVersion } from '../malbitFeed'
import { useTypingRecordStore } from '../state/typingRecordStore'
import { PlayReader } from './PlayPage'
import { FullscreenButton } from '../components/Fullscreen'
import { useFullscreen } from '../hooks/useFullscreen'
import './Review.css'

function PrintedLine({ page }: { page: ReviewSheet }) {
  useSyncExternalStore(subscribeFeed, feedVersion)
  const line = readingLine(page.bookId, page.text)
  const letters = page.text.split('').map((ch, i) => (
    <span key={i} {...starAt(line, i)} style={ink(line?.marks.get(i))}
      data-review-word={page.focus && i >= page.focus.start && i < page.focus.end ? '' : undefined}>
      {ch}
    </span>
  ))
  return <p>{line ? <MalbitText line={line}>{letters}</MalbitText> : letters}</p>
}

type Round = { pages: ReviewSheet[]; index: number; sample: boolean }

function Album({ round, pending, start, back, guest, screen }: {
  screen: ReturnType<typeof useFullscreen>
  round: Round; pending: ReviewSheet[]; start: () => void; back: string; guest: boolean
}) {
  const { pages, sample, index } = round
  const done = index === pages.length && pages.length > 0
  const player = useRef<{ id: string; voice: ReturnType<typeof createWordVoice> } | undefined>(undefined)
  const [error, setError] = useState(false)
  useEffect(() => {
    const hide = () => { if (document.hidden) player.current?.voice.stop() }
    document.addEventListener('visibilitychange', hide)
    return () => {
      document.removeEventListener('visibilitychange', hide)
      player.current?.voice.dispose()
      player.current = undefined
    }
  }, [])
  function listen(id: string, text: string) {
    stopWelcome()
    setError(false)
    if (player.current?.id !== id) {
      player.current?.voice.dispose()
      player.current = { id, voice: createWordVoice(id, () => setError(true)) }
    }
    const { voice } = player.current
    voice.stop()
    voice.unlock()
    voice.narrate(text)
  }
  const retained = (page: ReviewSheet) => pending.some(p => p.bookId === page.bookId && p.sentenceId === page.sentenceId)
  const count = pages.filter(p => !retained(p)).length
  return (
    <main className="review-album">
      <div className="review-inner">
        <nav>
          <Link to={back}>← 책장으로</Link>
          <span>{sample ? '미리 보기' : done ? '복습 완료' : '오늘의 복습'} · {pages.length}쪽</span>
          <FullscreenButton screen={screen} />
        </nav>
        {screen.fallback && <p role="status">이 브라우저에서는 창 크기에 맞춰 보여 드려요.</p>}
        <header>
          <div className="review-stars" aria-hidden="true">✦ ★ ✦</div>
          <h1 className="font-display">{done ? '그림책을 완성했어요!' : '나만의 복습 그림책'}</h1>
          <p>{sample ? (done ? '이제 좋아하는 그림책을 골라 직접 써 봐요.' : '아직 모인 문장이 없어요. 두 쪽으로 먼저 연습해 봐요.')
            : done ? (count ? `${count}문장은 한 번에 썼어요! ` : '끝까지 잘 썼어요! ') +
              (pending.length ? `복습할 문장이 ${pending.length}개 남았어요.` : '모든 문장을 복습했어요.')
            : '고쳐 쓴 문장을 모았어요. 한 번에 맞힌 문장은 목록에서 빠져요.'}</p>
          {done && (sample || !pending.length)
            ? <Link className="review-start" to={back}>다른 그림책 고르기 →</Link>
            : <button type="button" className="review-start" onClick={start}>
                {done ? '남은 문장 복습하기' : sample ? '두 쪽 체험하기' : '복습 시작하기'} →
              </button>}
          {error && <p role="status">소리를 불러오지 못했어요. 다시 눌러 보세요.</p>}
        </header>
        <ol className="review-cards">
          {pages.map((page, i) => {
            const word = page.focus && page.text.slice(page.focus.start, page.focus.end).match(/^[\p{L}\p{M}\p{N}]+$/u)?.[0]
            return (
              <li key={page.bookId + ':' + page.sentenceId}>
                <div className="review-art">
                  <img src={page.image} alt="" />
                </div>
                <div className="review-print">
                  <div><b>{i + 1}쪽</b>{page.title}</div>
                  <PrintedLine page={page} />
                  <div className="review-audio">
                    {word && <button type="button" onClick={() => listen(page.bookId, word)}>낱말 듣기</button>}
                    <button type="button" onClick={() => listen(page.bookId, page.text)}>▶ 문장 듣기</button>
                  </div>
                  {done && !sample && <strong>{retained(page) ? '한 번 더 연습해요' : '★ 한 번에 성공!'}</strong>}
                </div>
              </li>
            )
          })}
        </ol>
        <footer>{sample ? '일반 그림책에서 고쳐 쓴 문장이 여기에 모여요. 체험은 저장하지 않아요.'
          : `한 번에 최대 ${REVIEW_SIZE}쪽씩 복습해요. ${guest ? '비회원은 이 브라우저에서 복습 목록을 함께 써요.' : '이 브라우저에 내 복습 목록이 저장돼요.'}`}</footer>
      </div>
    </main>
  )
}

function ReviewReader({ owner, school, access }: { owner: string; school: boolean; access: AccessContext }) {
  const screen = useFullscreen()
  const back = school ? '/school/books' : access.loggedIn ? '/bookshelf' : '/'
  const read = () => reviewSheets(owner, useTypingRecordStore.getState().byUser[owner] ?? [], access)
  const [pending, setPending] = useState(read)
  const [round, setRound] = useState<Round>(() => ({
    pages: pending.length ? pending.slice(0, REVIEW_SIZE) : sampleSheets(access),
    index: -1,
    sample: !pending.length,
  }))
  const { index, pages } = round
  const page = pages[index]
  if (page) {
    function next() {
      if (index + 1 === pages.length) setPending(read())
      setRound({ ...round, index: index + 1 })
    }
    return <PlayReader screen={screen} school={school} key={index} review={{ page, index, total: pages.length, sample: round.sample, next }} />
  }
  function start() {
    setRound({ pages: round.sample ? pages : pending.slice(0, REVIEW_SIZE), index: 0, sample: round.sample })
  }
  return <Album screen={screen} round={round} pending={pending} back={back} start={start} guest={owner === 'guest'} />
}

export default function ReviewPage({ school = false }: { school?: boolean }) {
  const owner = useReaderKey()
  const access = useAccessContext()
  return <ReviewReader key={JSON.stringify([owner, access])} owner={owner} school={school} access={access} />
}
