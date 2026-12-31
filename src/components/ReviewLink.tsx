import { FullscreenButton } from './Fullscreen'
import { useFullscreen } from '../hooks/useFullscreen'
import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { useReaderKey } from '../hooks/useReadingPlace'
import { useAccessContext } from '../lib/bookAccess'
import { reviewSheets } from '../lib/reviewBook'
import { useTypingRecordStore } from '../state/typingRecordStore'
import '../pages/Review.css'

export function ReviewLink({ school }: { school: boolean }) {
  const screen = useFullscreen()
  const owner = useReaderKey()
  const access = useAccessContext()
  const records = useTypingRecordStore(s => s.byUser[owner])
  const pages = useMemo(() => reviewSheets(owner, records ?? [], access), [owner, records, access])
  return (
    <>
      <div className="review-tools">
        <Link className="review-link" to={school ? '/school/review' : '/review'}>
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
          <b>{pages.length ? pages.length + '문장' : '미리 보기'} →</b>
        </Link>
        <FullscreenButton screen={screen} />
      </div>
      {screen.fallback && <p className="screen-fallback" role="status">이 브라우저에서는 창 크기에 맞춰 보여 드려요.</p>}
    </>
  )
}
