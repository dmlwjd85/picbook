import { FullscreenButton } from './Fullscreen'
import { useFullscreen } from '../hooks/useFullscreen'
import { Link } from 'react-router-dom'
import { useReviewShelf } from '../hooks/useReviewShelf'
import { dueDay, reviewDate } from '../lib/reviewState'
import { constellations } from '../lib/memoryStars'
import '../pages/Review.css'

export function ReviewLink({ school }: { school: boolean }) {
  const screen = useFullscreen()
  const { retry: pages, due, later, kept, stars } = useReviewShelf()
  const { total, completed } = constellations(stars)
  const path = school ? '/school/review' : '/review'
  const next = later[0] && reviewDate(dueDay(later[0]))
  const hasHistory = Boolean(kept || due.length || later.length)
  return (
    <>
      <div className="review-tools">
        <Link className="review-link" to={path}>
          {pages.length ? <img src={pages[0].image} alt="" /> : (
            <svg aria-hidden="true" width="36" height="36" viewBox="0 0 40 40" fill="none">
              <path fill="#ffcc72" d="M4 12q8-2 16 4 8-6 16-4v20q-7-2-16 4-8-6-16-4z"/>
              <path fill="#fff8e4" d="M6 9q7 0 13 5v18q-7-5-13-5zm28 0q-7 0-13 5v18q7-5 13-5z"/>
              <path fill="#ff8667" d="M25 10v13l3-3 3 1V9z"/>
              <path fill="#ffdc73" d="m17 1 2 4 4 1-4 2-2 4-2-4-4-2 4-1z"/>
            </svg>
          )}
          <span><strong>나만의 복습 그림책</strong>
            <small>{pages.length ? '고쳐 쓴 문장을 다시 만나요' : '고쳐 쓴 문장이 모여요'}</small>
          </span>
          <b>{pages.length ? pages.length + '문장' : hasHistory ? '완료' : '미리 보기'} →</b>
        </Link>
        <Link className="memory-link" to={path + '?mode=memory'}>
          <svg width="38" height="38" viewBox="0 0 44 44" fill="none" aria-hidden="true">
            <circle cx="22" cy="23" r="13" fill="#9af2e0"/>
            <path d="M13 32a13 13 0 0 0 21-15q-3 13-21 15" fill="#40bfbc"/>
            <path d="M9 22C-9 42 52 16 35 14" stroke="#ffdf88" strokeWidth="2.5" strokeLinecap="round"/>
            <path d="m32 1 1.8 5.2L39 8l-5.2 1.8L32 15l-1.8-5.2L25 8l5.2-1.8z" fill="#ffe38c"/>
            <circle cx="16" cy="18" r="2" fill="#fff"/>
          </svg>
          <span><strong>기억 확인 그림책</strong>
            <small>{due.length ? '오늘 다시 만날 문장이 있어요' : next ? next + '에 다시 만나요'
              : kept ? '기억한 문장 ' + kept + '개' : '3일 뒤, 7일 뒤에 만나요'}</small>
          </span>
          <b>{due.length ? '오늘 ' + due.length + '개' : next ? '일정' : kept ? '완료' : '미리 보기'} →</b>
        </Link>
        <Link className="stars-link" to={path + '?mode=stars'}>
          <svg width="38" height="38" viewBox="0 0 44 44" aria-hidden="true" fill="#ffdf83">
            <path d="m6 28 12-16 14 22 6-24" stroke="#f7e4fe" strokeWidth="2" fill="none"/>
            <circle cx="6" cy="28" r="3.5"/><circle cx="32" cy="34" r="4"/>
            <path d="m18 1 3 8 8 3-8 3-3 8-3-8-8-3 8-3zM38 3l2 5 5 2-5 2-2 5-2-5-5-2 5-2z"/>
          </svg>
          <span><strong>나만의 기억 별자리</strong>
            <small>{total ? '별 ' + total + '개 · 별자리 ' + completed + '개 완성' : '졸업한 문장이 별이 돼요'}</small>
          </span>
          <b>보기 →</b>
        </Link>
        <FullscreenButton screen={screen} />
      </div>
      {screen.fallback && <p className="screen-fallback" role="status">이 브라우저에서는 창 크기에 맞춰 보여 드려요.</p>}
    </>
  )
}
