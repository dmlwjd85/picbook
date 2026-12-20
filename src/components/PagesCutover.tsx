import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { isGithubPagesHost } from '../lib/hosts'
import './PagesCutover.css'

type Detail = { enabled: boolean; redirect: boolean; origin: string; next: string }

export function PagesCutover() {
  const [flag, setFlag] = useState<Detail | null>(null)
  useEffect(() => {
    if (!isGithubPagesHost()) return
    const onFlag = (event: Event) => {
      const detail = (event as CustomEvent<Detail>).detail
      if (detail?.enabled && !detail.redirect) setFlag(detail)
    }
    window.addEventListener('bichum:cutover', onFlag)
    return () => window.removeEventListener('bichum:cutover', onFlag)
  }, [])
  if (!flag) return null
  return (
    <div className="pages-cutover" role="status">
      <p>
        비춤의 새 주소는 <a href={flag.next}>{flag.origin}</a> 입니다. 이 기기의 비회원 학습 기록은
        동의한 뒤에만 옮길 수 있습니다.
      </p>
      <div>
        <a href={flag.next}>새 주소로 이동</a>
        <Link to="/migrate/">기록 옮기기</Link>
      </div>
    </div>
  )
}
