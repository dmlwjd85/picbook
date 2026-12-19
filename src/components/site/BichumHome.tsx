import { Link } from 'react-router-dom'

export function BichumHome({ trial = false }: { trial?: boolean }) {
  return (
    <Link
      to="/together/"
      aria-label="비춤 통합 홈"
      title="비춤 통합 홈"
      className="flex min-h-10 shrink-0 items-center gap-2 whitespace-nowrap focus-visible:outline-amber-200 sm:gap-3"
    >
      <img src={import.meta.env.BASE_URL + 'bichum-logo.svg'} width="112" height="38"
        alt="비춤" className="w-[68px] min-[366px]:w-[82px] md:w-28" />
      <b className="border-l border-indigo-100/35 pl-2 text-[15px] leading-tight text-[#ffdf9d] sm:pl-3 sm:text-[19px]">
        픽쳐북{trial ? ' 체험' : ''}
      </b>
    </Link>
  )
}
