import { useState, type KeyboardEvent, type PointerEvent } from 'react'
import { axisEnd } from '../lib/siteStats'

export type Column = { label: string; tick?: string; value: number | null; open?: boolean }

/** One measure over time. Every value is also in the table at the end of the page. */
export function StatColumns({ title, unit, columns, top }: {
  title: string; unit: string; columns: Column[]; top?: number
}) {
  const [active, choose] = useState<number>()
  const end = axisEnd(top ?? Math.max(0, ...columns.map((c) => c.value ?? 0)))
  const hit = active === undefined ? undefined : columns[active]
  const unknown = columns.findIndex((c) => c.value !== null)
  const say = (c: Column) => c.label + ' ' + (c.value === null ? '기록 전' : c.value.toLocaleString('ko-KR') + unit)
  const point = (e: PointerEvent<HTMLDivElement>) => {
    const { left, width } = e.currentTarget.getBoundingClientRect()
    choose(Math.max(0, Math.min(columns.length - 1, Math.floor(((e.clientX - left) / width) * columns.length))))
  }
  const step = (e: KeyboardEvent) => {
    const next = { ArrowLeft: -1, ArrowRight: 1 }[e.key]
    if (!next) return
    e.preventDefault()
    choose((i) => Math.max(0, Math.min(columns.length - 1, (i ?? (next > 0 ? -1 : columns.length)) + next)))
  }
  return (
    <div className="st-chart">
      <div className="st-axis" aria-hidden="true">
        {[end, end / 2, 0].map((n) => <span key={n}>{n.toLocaleString('ko-KR')}</span>)}
      </div>
      <div className="st-plot" role="slider" tabIndex={0} aria-label={title + ', 좌우 화살표로 하나씩 보기'}
        aria-valuemin={1} aria-valuemax={columns.length} aria-valuenow={(active ?? columns.length - 1) + 1}
        aria-valuetext={say(hit ?? columns[columns.length - 1])}
        onPointerMove={point} onPointerDown={point} onPointerLeave={(e) => { if (e.pointerType === 'mouse') choose(undefined) }}
        onKeyDown={step} onBlur={() => choose(undefined)}>
        {unknown > 0 && <span className="st-before" style={{ width: (100 * unknown) / columns.length + '%' }}>
          {unknown / columns.length > 0.2 && '기록 전'}</span>}
        {columns.map((c, i) => (
          <span key={i} className="st-slot" data-open={c.open || undefined} data-active={i === active || undefined}>
            {!!c.value && <i style={{ height: `max(2px, ${(100 * c.value) / end}%)` }} />}
          </span>
        ))}
        {hit && <output className="st-tip" style={{ left: `clamp(56px, ${(100 * (active! + 0.5)) / columns.length}%, 100% - 56px)` }}>
          <b>{hit.value === null ? '기록 전' : hit.value.toLocaleString('ko-KR') + unit}</b> {hit.label}
        </output>}
      </div>
      <div className="st-ticks" aria-hidden="true">
        {columns.map((c, i) => c.tick && <span key={i} data-last={i === columns.length - 1 || undefined}
          style={{ left: (100 * (i + 0.5)) / columns.length + '%' }}>{c.tick}</span>)}
      </div>
    </div>
  )
}
