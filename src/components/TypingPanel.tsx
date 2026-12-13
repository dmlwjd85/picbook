import { TypingStatsBar } from './TypingStatsBar'
import type { TypingField } from '../hooks/useTypingInput'
import type { TypingStatsSnapshot } from '../lib/typingStats'

type Props = {
  target: string
  typed: string
  field: TypingField
  disabled?: boolean
  minimal?: boolean
  /** PlayPage에서 넘긴 통계(정확도는 제출 후) */
  typingStats?: TypingStatsSnapshot | null
}

export function TypingPanel({
  target,
  typed,
  field,
  disabled,
  minimal = false,
  typingStats = null,
}: Props) {
  return (
    <div className="space-y-2">
      {!minimal ? <label className="block text-xs font-medium text-slate-500">타이핑</label> : null}
      <textarea
        rows={minimal ? 2 : 3}
        disabled={disabled}
        {...field}
        spellCheck={false}
        autoComplete="off"
        autoCorrect="off"
        inputMode="text"
        lang="ko"
        className={`w-full resize-y rounded-xl border border-slate-200 bg-white px-4 py-3 leading-relaxed text-slate-900 shadow-sm focus:border-indigo-400 focus:outline-none focus:ring-2 focus:ring-indigo-200 disabled:opacity-50 ${
          minimal ? 'text-center text-2xl font-bold' : 'text-lg'
        }`}
      />
      {typingStats ? <TypingStatsBar stats={typingStats} className="mt-1" /> : null}
      <div className="flex flex-wrap justify-center gap-2 text-xs text-slate-500">
        {minimal ? (
          field.value === target && target.length > 0 ? (
            <span className="text-emerald-600">다음 장면 →</span>
          ) : typed.length > 0 ? (
            <span className="text-amber-600">「{target[typed.length] ?? ''}」</span>
          ) : (
            <span>따라 써요</span>
          )
        ) : (
          <>
            <span>
              진행 {typed.length} / {target.length} 글자
            </span>
            {typed.length > 0 && field.value === typed ? (
              <span className="text-emerald-600">문장과 일치</span>
            ) : typed.length > 0 ? (
              <span className="text-amber-600">다음: 「{target[typed.length] ?? ''}」</span>
            ) : null}
          </>
        )}
      </div>
    </div>
  )
}
