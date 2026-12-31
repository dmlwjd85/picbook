import { OFFICIAL_ORIGIN } from '../../lib/hosts'

/** 왼쪽 위 비춤 로고. 어느 화면에서 눌러도 비춤넷 첫 화면으로 간다. */
export function BichumHome({ trial = false }: { trial?: boolean }) {
  return (
    <a
      href={OFFICIAL_ORIGIN + '/'}
      aria-label="비춤넷 홈"
      title="비춤넷 홈"
      className="flex min-h-10 shrink-0 items-center gap-2 whitespace-nowrap focus-visible:outline-amber-200 sm:gap-3"
    >
      <img src={import.meta.env.BASE_URL + 'bichum-logo.svg'} width="112" height="38"
        alt="비춤" className="w-[68px] min-[366px]:w-[82px] md:w-28" />
      <b className="border-l border-indigo-100/35 pl-2 text-[15px] leading-tight text-[#ffdf9d] sm:pl-3 sm:text-[19px]">
        픽쳐북{trial ? ' 체험' : ''}
      </b>
    </a>
  )
}
