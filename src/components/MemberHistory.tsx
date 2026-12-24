import { useState } from 'react'
import lessons from '../data/memberLessons.json'
import { when, type FamilySummary } from '../lib/membership'
import type { LessonRecord } from '../lib/memberStudy'

type Child = FamilySummary['people'][number]
const tabs = ['전체', '진행 중', '단서·재도전', '다시 만난 글자']
function sentenceStatus(r: LessonRecord) {
  if (r.hint && r.retried) return '단서와 재도전'
  if (r.hint) return '단서 사용'
  if (r.retried) return '재도전'
  return r.sentence ? '첫 시도 정답' : '미기록'
}
function ratio(n: number, d: number) {
  return d ? n + ' / ' + d : '미기록'
}

export function MemberHistory({ child }: { child: Child }) {
  const [tab, select] = useState(0)
  const [term, search] = useState('')
  const [limit, show] = useState(12)
  const p = child.progress
  const rows = p.records
    .slice()
    .reverse()
    .flatMap((record) => {
      const { day, solved, hint, retried, pending, recall } = record
      if (
        (tab === 1 && solved === 6) ||
        (tab === 2 && !(hint || retried || pending)) ||
        (tab === 3 && !recall)
      )
        return []
      const [title, ...words] = lessons[day - 1]
      if (day === 1 && p.below) [words[0], words[1]] = [words[1], words[0]]
      if (day === 100 && p.legacy100) words[2] = '귀가'
      const needle = term.trim().normalize('NFC')
      if (
        /^\d+$/.test(needle)
          ? day !== Number(needle)
          : ![title, ...words].some((label) => label.includes(needle))
      )
        return []
      return [{ ...record, title, words }]
    })
  return (
    <div className="mh-wrap">
      <div className="mh-course">
        <div className="mm-between">
          <b>비춤 어휘 · 기본편</b>
          <strong>{child.percent}%</strong>
        </div>
        <progress max={365} value={child.days} aria-label={child.name + ' 완료 수업'} />
        <p>
          완료 <b>{child.days} / 365일</b> · 진행 중 {p.inProgress}일 · 풀어 낸 문제{' '}
          {p.answers.toLocaleString('ko-KR')}개
        </p>
        <small>
          {p.lastDay ? '마지막 진행 ' + p.lastDay + '일 차 · ' : ''}어휘 저장 {when(child.updated, true)}
        </small>
      </div>
      <div className="mh-insights">
        <div>
          문장 첫 정답<b>{ratio(p.independent, p.attempted)}</b>
        </div>
        <div>
          글자 첫 정답<b>{ratio(p.echoFirst, p.echoCount)}</b>
        </div>
        <div>
          열어 본 한자<b>{p.opened || '—'}</b>
        </div>
      </div>
      <small>
        문장은 단서 없이 처음 맞힌 횟수, 글자는 ‘다시 만난 글자’에서 처음 맞힌 횟수예요. 기록이 남은 문제만
        세요.
      </small>
      <div className="mh-extra">
        <p>
          <b>비춤 픽쳐북</b> · {child.written.toLocaleString('ko-KR')}문장
          {child.written > 0 && ' · 평균 정확도 ' + child.accuracy + '%'}
        </p>
        <small>최근 타자 연습 {when(child.last, true)}</small>
        {(
          [
            ['청소년편', p.teen],
            ['성인편', p.adult],
            ['성인 교양편', p.culture],
          ] as const
        ).map(
          ([name, item]) =>
            item.started > 0 && (
              <details className="mh-track" key={name}>
                <summary>
                  <b>{name}</b> · 완료 {item.completed}일 · 진행 중 {item.started - item.completed}일
                </summary>
                <div>
                  {item.lessons.map((l) => (
                    <p key={l.day}>
                      <span>
                        {l.day}일 차 · {l.word}
                      </span>
                      <b>{l.solved === item.max ? '완료' : l.solved + ' / ' + item.max}</b>
                    </p>
                  ))}
                </div>
              </details>
            ),
        )}
      </div>
      <div className="mh-heading">
        <h3>기본편 일차별 기록</h3>
        <span>{rows.length}건</span>
      </div>
      <input
        type="search"
        placeholder="일차 번호, 수업 이름, 낱말"
        aria-label="일차 또는 낱말 찾기"
        value={term}
        onChange={(e) => {
          search(e.target.value)
          show(12)
        }}
      />
      <div className="mh-filters" role="group" aria-label="일차별 기록 필터">
        {tabs.map((s, i) => (
          <button
            type="button"
            key={s}
            aria-pressed={i === tab}
            onClick={() => {
              select(i)
              show(12)
            }}
          >
            {s}
          </button>
        ))}
      </div>
      {!rows.length && (
        <p className="mh-empty">
          {p.records.length ? '조건에 맞는 수업이 없어요.' : '저장된 기본편 기록이 없어요.'}
        </p>
      )}
      {rows.slice(0, limit).map((r) => (
        <details key={r.day} className="mh-day">
          <summary>
            <span>
              <b>{r.day}일 차</b> {r.title}
            </span>
            <span className={r.solved === 6 ? 'mh-done' : 'mh-current'}>
              {r.solved === 6 ? '완료' : r.solved + ' / 6'}
            </span>
          </summary>
          <div className="mh-words" aria-label="문제 순서와 완료 여부">
            {r.words.map((word, i) => (
              <span className={i < r.solved ? 'solved' : ''} key={i}>
                {i < r.solved ? '✓ ' : ''}
                {word}
              </span>
            ))}
          </div>
          <div className="mh-data">
            <span>문장 문제</span>
            <b>{sentenceStatus(r)}</b>
            <span>다시 만난 글자</span>
            <b>{['미기록', '첫 시도 정답', '다른 글자 선택', '기기별 결과 다름'][r.recall]}</b>
            {r.tiles > 0 && (
              <>
                <span>이야기 그림 조각</span>
                <b>{r.tiles} / 6</b>
              </>
            )}
            {r.pending && (
              <>
                <span>다시 풀기</span>
                <b>남은 문제 있음</b>
              </>
            )}
          </div>
        </details>
      ))}
      {rows.length > limit && (
        <button className="mm-refresh mh-next" type="button" onClick={() => show((n) => n + 12)}>
          다음 기록 보기
        </button>
      )}
    </div>
  )
}
