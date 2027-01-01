import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useReviewShelf } from '../hooks/useReviewShelf'
import { REVIEW_SIZE, sampleSheets, type ReviewSheet } from '../lib/reviewBook'
import { dueDay, reviewDate, sameLine } from '../lib/reviewState'
import { starSubject } from '../lib/memoryStars'
import { PlayReader } from './PlayPage'
import { FullscreenButton } from '../components/Fullscreen'
import { useFullscreen } from '../hooks/useFullscreen'
import { useLineVoice } from '../hooks/useLineVoice'
import { PrintedLine, SyncNote, type Shelf } from './ReviewParts'
import { StarPage } from './StarPage'
import './Review.css'

type Round = { pages: ReviewSheet[]; index: number; sample: boolean }
type ReaderProps = { shelf: Shelf; memory: boolean; school: boolean }

function Album({ round, pending, start, screen, ...props }: ReaderProps & {
  screen: ReturnType<typeof useFullscreen>
  round: Round; pending: ReviewSheet[]; start: () => void
}) {
  const { memory, shelf, school } = props
  const { pages, sample, index } = round
  const { retry, due, kept, later, access } = shelf
  const done = index === pages.length && pages.length > 0
  const back = school ? '/school/books' : access.loggedIn ? '/bookshelf' : '/'
  const path = school ? '/school/review' : '/review'
  const other = memory ? path : path + '?mode=memory'
  const { listen, error } = useLineVoice()
  const earned = done && memory && !sample ? pages.filter(page =>
    page.stage === 'final' && !page.earnedAt && shelf.stars.some(star => sameLine(star, page))) : []
  const subject = earned.length ? starSubject(earned[earned.length - 1]) : undefined
  const retained = (page: ReviewSheet) => retry.some(p => sameLine(p, page))
  const count = pages.filter(p => !retained(p)).length
  const scheduled = later[0] && reviewDate(dueDay(later[0]))
  const waiting = memory && !pages.length
  const note = sample ? done ? '체험을 마쳤어요. 이제 좋아하는 책에서 시작해 봐요.'
    : memory ? '그림을 보고 빈칸을 떠올려요. 눌러 보면 정답이 보여요.'
    : due.length ? '복습을 모두 마쳤어요. 오늘 확인할 문장이 있어요.'
    : scheduled ? '복습을 모두 마쳤어요. ' + scheduled + '에 다시 만나요.'
    : kept ? '복습을 모두 마쳤어요. 두 쪽으로 더 연습해 볼까요?'
    : '아직 모인 문장이 없어요. 두 쪽으로 먼저 연습해 봐요.'
    : done ? (count ? count + '문장을 한 번에 썼어요! ' : '끝까지 잘 썼어요! ') +
      (memory ? (pages.length > count ? '고쳐 쓴 문장은 복습 그림책에 담았어요.' : '')
        : (pending.length ? '복습할 문장이 ' + pending.length + '개 남았어요.' : '오늘의 복습을 마쳤어요.'))
    : memory ? (waiting ? scheduled ? '다음 기억 확인은 ' + scheduled + '이에요.' : retry.length
      ? '복습에서 한 번에 맞힌 문장을 사흘 뒤에 만나요.' : '모든 문장을 두 번씩 기억해 냈어요!'
      : '그림을 보고 빈칸을 떠올려요. 눌러 보면 정답이 보여요.')
    : '고쳐 쓴 문장을 모았어요. 한 번에 맞히면 3일 뒤에 다시 만나요.'
  const showOther = memory ? retry.length > 0 : due.length > 0
  const link = memory ? '복습할 문장 ' + retry.length + '개' : '오늘 기억 확인 ' + due.length + '개'
  const canStart = done ? !sample && pending.length > 0 : pages.length > 0 && !(sample && showOther)
  const loading = sample && !done && shelf.status === 'syncing'
  return (
    <main className="review-album" data-memory={memory || undefined}>
      <div className="review-inner">
        <nav>
          <Link to={back}>← 책장으로</Link>
          <span>{sample ? '미리 보기' : done ? '완성' : waiting ? (scheduled ? '다음 일정' : retry.length ? '복습 먼저' : '졸업') : memory ? '오늘의 기억 확인' : '오늘의 복습'}
            {pages.length > 0 && ' · ' + pages.length + '쪽'}</span>
          <FullscreenButton screen={screen} />
        </nav>
        {screen.fallback && <p role="status">이 브라우저에서는 창 크기에 맞춰 보여 드려요.</p>}
        <header>
          <div className="review-stars" aria-hidden="true">✦ ★ ✦</div>
          <h1 className="font-display">{done ? '그림책을 완성했어요!' : memory ? '기억 확인 그림책' : '나만의 복습 그림책'}</h1>
          {memory && <div className="memory-path" aria-label="기억 확인 순서">
            <span>복습 성공</span><span>3일 뒤</span><span>7일 뒤</span><span>졸업</span>
          </div>}
          <p>{loading ? '내 그림책을 불러오고 있어요.' : note}</p>
          {canStart ? <button type="button" className="review-start" disabled={loading} onClick={start}>
            {done ? memory ? '다음 기억 확인' : '남은 문장 복습하기'
              : sample ? '두 쪽 체험하기' : memory ? '기억 확인 시작하기' : '복습 시작하기'} →
          </button> : showOther ? <Link className="review-start" to={other}>{link} →</Link>
            : <Link className="review-start" to={back}>다른 그림책 고르기 →</Link>}
          <div className="review-to-stars">
            <Link to={path + '?mode=stars' + (subject ? '&subject=' + subject : '')}>
              {earned.length > 0 && '★ 별 ' + earned.length + '개를 모았어요! '}나만의 기억 별자리 →
            </Link>
          </div>
          <SyncNote {...props} mode={memory ? 'memory' : ''} />
          {error && <p role="status">소리를 불러오지 못했어요. 다시 눌러 보세요.</p>}
        </header>
        {!loading && <ol className="review-cards">
          {(waiting ? later.slice(0, REVIEW_SIZE) : pages).map((page, i) => {
            const word = page.focus && page.text.slice(page.focus.start, page.focus.end).match(/^[\p{L}\p{M}\p{N}]+$/u)?.[0]
            const next = later.find(p => sameLine(page, p))
            return (
              <li key={page.bookId + ':' + page.sentenceId}>
                <div className="review-art">
                  <img src={page.image} alt="" />
                  {memory && !sample && <span>{page.stage === 'first' ? '첫 번째 확인' : '마지막 확인'}</span>}
                </div>
                <div className="review-print">
                  <div><b>{waiting ? reviewDate(dueDay(page)) : i + 1 + '쪽'}</b>{page.title}</div>
                  {!waiting && <>
                    <PrintedLine page={page} puzzle={memory && !done} />
                    <div className="review-audio">
                      {word && <button type="button" onClick={() => listen(page.bookId, word)}>낱말 듣기</button>}
                      <button type="button" onClick={() => listen(page.bookId, page.text)}>▶ 문장 듣기</button>
                    </div>
                  </>}
                  {done && !sample && <strong>{retained(page) ? '한 번 더 연습해요' : next ?
                    '★ 한 번에 성공! ' + reviewDate(dueDay(next)) + '에 다시 만나요.' : '★ 기억 확인 졸업!'}</strong>}
                </div>
              </li>
            )
          })}
        </ol>}
        {memory && !sample && <div className="memory-counts">
          <span>오늘 남은 문장 <b>{due.length}</b></span>
          <span>다음에 만나요 <b>{later.length}</b></span>
          <span>졸업 <b>{kept}</b></span>
        </div>}
        <footer>
          {(!showOther || canStart) && <Link to={other}>
            {showOther ? link : memory ? '나만의 복습 그림책' : scheduled ? scheduled + ' 기억 확인 일정 보기' : '기억 확인 그림책'} →
          </Link>}
          <p>{sample ? '체험 기록은 저장하지 않아요.' : '한 번에 최대 ' + REVIEW_SIZE + '쪽씩 연습해요.'}
            {memory ? ' 첫 확인이 늦어지면 그날부터 4일 뒤에 한 번 더 만나요.' : ''}
            {access.loggedIn && shelf.status !== 'local' && ' 집과 학교에서 같은 계정과 같은 아이를 선택해 주세요.'}</p>
        </footer>
      </div>
    </main>
  )
}

function ReviewReader(props: ReaderProps) {
  const screen = useFullscreen()
  const { shelf, school, memory } = props
  const { retry, due, later, kept } = shelf
  // Freeze just the current book while typing. The shelf and next round keep
  // receiving changes from other devices without resetting the current page.
  const [active, setRound] = useState<Round>()
  const pending = memory ? due : retry
  const sample = !pending.length && (!memory || !(retry.length || later.length || kept))
  const build = (index: number): Round => ({
    pages: sample ? sampleSheets(shelf.access) : pending.slice(0, REVIEW_SIZE), index, sample,
  })
  const round = active ?? build(-1)
  const { index, pages } = round
  const page = pages[index]
  if (page) {
    const next = () => setRound({ ...round, index: index + 1 })
    return <PlayReader screen={screen} school={school} key={index}
      review={{ page, index, total: pages.length, sample: round.sample, memory, next }} />
  }
  return <Album {...props} screen={screen} round={round} pending={pending} start={() => setRound(build(0))} />
}

export default function ReviewPage({ school = false }: { school?: boolean }) {
  const shelf = useReviewShelf()
  const [params] = useSearchParams()
  const memory = params.get('mode') === 'memory'
  if (params.get('mode') === 'stars') return <StarPage key={JSON.stringify([shelf.owner, shelf.access, school])}
    shelf={shelf} school={school} />
  return <ReviewReader key={JSON.stringify([shelf.owner, shelf.access, memory])} shelf={shelf} school={school} memory={memory} />
}
