import { useState, useSyncExternalStore } from 'react'
import { Link } from 'react-router-dom'
import { MalbitText } from '../components/MalbitText'
import type { useReviewShelf } from '../hooks/useReviewShelf'
import { readerLabel } from '../lib/familyProfile'
import { ink, readingLine, starAt } from '../lib/malbit'
import type { ReviewSheet } from '../lib/reviewBook'
import { subscribeFeed, feedVersion } from '../malbitFeed'

export type Shelf = ReturnType<typeof useReviewShelf>

export function PrintedLine({ page, puzzle }: { page: ReviewSheet; puzzle: boolean }) {
  useSyncExternalStore(subscribeFeed, feedVersion)
  const [revealed, show] = useState(false)
  const original = readingLine(page.bookId, page.text)
  const hidden = puzzle && !revealed
  const { start, end } = page.focus ?? { start: 0, end: page.text.length }
  // Keep the other meaning buttons and colours. The missing answer should
  // stay out of the visible text and accessibility labels until revealed.
  const line = hidden && original ? {
    ...original, terms: original.terms.filter(t => t.at + t.word.length <= start || t.at >= end),
  } : original
  const letters = page.text.split('').map((ch, i) => {
    if (hidden && i >= start && i < end) {
      if (i !== start) return null
      return <button type="button" key="blank" className="memory-blank" onClick={() => show(true)}
        aria-label={page.focus ? '빈칸 정답 보기' : '문장 보기'}>
        {page.focus ? '？'.repeat(Math.min(5, end - start)) : '문장 보기'}
      </button>
    }
    return <span key={i} {...starAt(line, i)} style={ink(line?.marks.get(i))}
      data-review-word={page.focus && i >= start && i < end ? '' : undefined}>
      {ch}
    </span>
  })
  return <p>{line ? <MalbitText line={line}>{letters}</MalbitText> : letters}</p>
}

export function SyncNote({ shelf, school, mode = '' }: { shelf: Shelf; school: boolean; mode?: string }) {
  const query = mode ? '?mode=' + mode : ''
  const { owner, access, status, reconnect } = shelf
  if (owner === 'guest') return <div className="review-sync">비회원은 이 브라우저에서 기록을 함께 써요.{' '}
    <Link to="/login" state={{ from: '/review' + query }}>로그인하고 새 기록 동기화하기</Link>
  </div>
  if (status === 'local') return <div className="review-sync">이 기기에만 기록해요.</div>
  const label = readerLabel(owner.split(':')[0]) || '가족 공용'
  return <div className="review-sync" data-sync={status}>
    <span role="status">{label} · {status === 'synced' ? '동기화 완료'
      : status === 'syncing' ? '기록을 맞추고 있어요…' : '연결되면 다시 맞출게요.'}</span>
    {status === 'offline' && <button type="button" onClick={reconnect}>다시 연결</button>}
    {!school && (access.classroom && !owner.includes(':')
      ? <Link to={'/school/review' + query}>학교 프로필로 열기</Link>
      : <Link to="/family">프로필 선택</Link>)}
  </div>
}
