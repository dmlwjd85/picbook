import { useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Constellation, NightSky } from '../components/Constellation'
import { FullscreenButton } from '../components/Fullscreen'
import { useFullscreen } from '../hooks/useFullscreen'
import { constellations, nextChallenge, STAR_GOAL, starSubject } from '../lib/memoryStars'
import type { ReviewSheet } from '../lib/reviewBook'
import { dueDay, earnedTime, reviewDate, reviewDay, sameLine } from '../lib/reviewState'
import { PlayReader } from './PlayPage'
import { useLineVoice } from '../hooks/useLineVoice'
import { PrintedLine, SyncNote, type Shelf } from './ReviewParts'
import './StarPage.css'

type Group = ReturnType<typeof constellations>['groups'][number]

function StarStory({ page, index, total, select }: {
  page: ReviewSheet; index: number; total: number; select: (index: number) => void
}) {
  const { listen, error } = useLineVoice()
  return <div className="star-story">
    <img src={page.image} alt="" />
    <div className="review-print">
      <div className="story-count">
        <button type="button" disabled={!index} aria-label="이전 별" onClick={() => select(index - 1)}>‹</button>
        <strong>★ {index + 1} / {total} · {reviewDate(reviewDay(earnedTime(page)))}에 모았어요</strong>
        <button type="button" disabled={index === total - 1} aria-label="다음 별" onClick={() => select(index + 1)}>›</button>
      </div>
      <span>{page.title}</span>
      <PrintedLine page={page} puzzle={false}/>
      <div className="review-audio">
        <button type="button" onClick={() => listen(page.bookId, page.text)}>▶ 문장 듣기</button>
      </div>
      {error && <span role="status">소리를 불러오지 못했어요. 다시 눌러 보세요.</span>}
    </div>
  </div>
}

function StarBook({ group, shelf, start, finished }: {
  group: Group; shelf: Shelf; start: (page: ReviewSheet) => void; finished?: ReviewSheet
}) {
  const { pages, complete, label, id, shape } = group
  const [preview, setPreview] = useState(false)
  const [selected, select] = useState<ReviewSheet>()
  const chosen = selected ? pages.findIndex(p => sameLine(p, selected)) : -1
  const index = chosen < 0 ? pages.length - 1 : chosen
  const page = pages[index]
  const story = useRef<HTMLDivElement>(null)
  const pick = (i: number) => {
    select(pages[i])
    story.current?.focus({ preventScroll: true })
    story.current?.scrollIntoView({ block: 'nearest', behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' })
  }
  const matches = (p: ReviewSheet) => starSubject(p) === id
  const due = shelf.due.find(matches)
  const retry = shelf.retry.find(matches)
  const later = shelf.later.find(matches)
  const next = due ?? retry ?? nextChallenge(id, shelf)
  const button = due ? (due.stage === 'final' ? '마지막 기억 확인' : '첫 번째 기억 확인')
    : retry ? '한 번 더 연습하기' : label + ' 문장 도전하기'
  const progress = Math.min(STAR_GOAL, pages.length)
  const showPreview = preview && !complete
  const justDone = finished && matches(finished)
  const earned = justDone && finished.stage === 'final' && !finished.earnedAt && pages.some(p => sameLine(p, finished))
  const scheduled = justDone && shelf.later.find(p => sameLine(p, finished))
  const again = justDone && shelf.retry.some(p => sameLine(p, finished))
  return <>
    <div className="sky-scene">
      <NightSky/>
      <div className="sky-title">
        <h2 className="font-display">{shape}자리</h2>
        <span aria-live="polite">{showPreview ? '완성 모습 미리 보기' :
          complete ? '★ 완성 · 별 ' + pages.length + '개' : '별 ' + progress + ' / ' + STAR_GOAL}</span>
      </div>
      <Constellation subject={id} lit={progress} preview={showPreview} selected={index} select={pick}/>
      {complete ? <p className="sky-caption">빛나는 별을 눌러 문장을 다시 만나요</p> :
        <button className="sky-caption" type="button" aria-pressed={showPreview}
          onClick={() => setPreview(!preview)}>{showPreview ? '내 별자리로 돌아가기' : '✦ 완성 모습 보기'}</button>}
    </div>
    {(earned || scheduled || again) && <p className="star-result" role="status">
      {earned ? '★ 새 별이 켜졌어요! ' + (pages.length === STAR_GOAL ? shape + '자리를 완성했어요!' : '')
        : scheduled ? '잘 썼어요! ' + reviewDate(dueDay(scheduled)) + '에 다시 만나요.' : '고쳐 쓴 문장을 한 번 더 연습해 봐요.'}
    </p>}
    <div className="star-work">
      <div className="star-next">
        <div>
          <h3>{due ? '오늘 확인할 문장이 있어요' : retry ? '고쳐 쓴 문장을 만나 봐요'
            : complete ? '별자리를 완성했어요!' : '별 ' + (STAR_GOAL - progress) + '개를 더 모으면 완성!'}</h3>
          {due && <div className="review-print" key={due.sentenceId}><PrintedLine page={due} puzzle /></div>}
          <p>{due ? '빈칸을 떠올리고 한 번에 써 봐요.' : retry ? '한 번에 맞히면 기억 확인을 시작해요.'
            : next ? '한 번에 쓰고 3일 뒤, 다시 4일 뒤에 기억 확인을 통과하면 별이 켜져요.'
            : later ? '도전한 문장을 모두 썼어요. 기억 확인 날에 다시 만나요.' : '모든 문장이 별이 되었어요!'}</p>
          {!due && later && <strong>다음 기억 확인 · {reviewDate(dueDay(later))}</strong>}
        </div>
        {next && <button type="button" className="review-start" disabled={shelf.status === 'syncing'}
          onClick={() => start(next)}>{button} →</button>}
      </div>
      {page && <div ref={story} tabIndex={-1} aria-label="별에 담긴 문장" role="region">
        <StarStory key={page.bookId + page.sentenceId} page={page} index={index} total={pages.length} select={pick}/>
      </div>}
    </div>
  </>
}

export function StarPage({ shelf, school }: { shelf: Shelf; school: boolean }) {
  const screen = useFullscreen()
  const [params, setParams] = useSearchParams()
  const [active, setActive] = useState<ReviewSheet>()
  const [finished, setFinished] = useState<ReviewSheet>()
  const { groups, latest, total, completed } = constellations(shelf.stars)
  const group = groups.find(g => g.id === (params.get('subject') ?? latest)) ?? groups[0]
  const path = school ? '/school/review' : '/review'
  const back = school ? '/school/books' : shelf.access.loggedIn ? '/bookshelf' : '/'
  if (active) return <PlayReader screen={screen} school={school} review={{
    page: active, index: 0, total: 1, sample: false, memory: active.stage !== 'review',
    next: () => { setFinished(active); setActive(undefined) },
  }}/>
  return <main className="review-album star-album">
    <div className="review-inner">
      <nav>
        <Link to={back}>← 책장으로</Link>
        <span>★ {total}개 · {completed}/{groups.length} 완성</span>
        <FullscreenButton screen={screen} />
      </nav>
      {screen.fallback && <p role="status">이 브라우저에서는 창 크기에 맞춰 보여 드려요.</p>}
      <header>
        <h1 className="font-display">나만의 기억 별자리</h1>
        <p>졸업한 문장마다 별 하나! 같은 과목에서 별 {STAR_GOAL}개를 모아 보세요.</p>
      </header>
      <div className="sky-tabs" role="group" aria-label="과목별 별자리">
        {groups.map(g => <button type="button" key={g.id} aria-pressed={g.id === group.id}
          onClick={() => { setFinished(undefined); setParams({ mode: 'stars', subject: g.id }, { replace: true }) }}>
          {g.label}<small>{g.complete ? '✓ 완성' : '★ ' + g.pages.length}</small>
        </button>)}
      </div>
      <StarBook key={group.id} group={group} shelf={shelf} finished={finished}
        start={page => {
          setParams({ mode: 'stars', subject: group.id }, { replace: true })
          setActive(page)
        }}/>
      <SyncNote shelf={shelf} school={school} mode="stars"/>
      <footer>
        <p>같은 계정과 같은 아이를 선택하면 집과 학교에서 별을 이어 모을 수 있어요.</p>
        <Link to={path}>복습 그림책</Link>
        <Link to={path + '?mode=memory'}>기억 확인 그림책 →</Link>
      </footer>
    </div>
  </main>
}
