import { Link } from 'react-router-dom'
import { bannerUrl } from '../lib/cutover'
import './PagesCutover.css'

export function PagesCutover() {
  if (!bannerUrl) return null
  return (
    <div className="pages-cutover" role="status">
      <p>비춤이 bichum.net으로 이사했어요. 비회원 기록은 동의한 뒤에 옮길 수 있어요.</p>
      <div>
        <a href={bannerUrl}>새 주소로 이동</a>
        <Link to="/migrate/">기록 옮기기</Link>
      </div>
    </div>
  )
}
