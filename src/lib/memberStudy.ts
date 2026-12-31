import tracks from '../data/memberTracks.json'

// Only expose fields needed for the master summary. Do not copy a family
// journal, free-form text, or another child's typing history into this view.
function map(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : {}
}
function range(value: unknown, max: number) {
  return typeof value === 'number' && Number.isInteger(value) && value > 0 && value <= max ? value : 0
}
function bits(value: number) {
  let tally = 0
  for (let n = value; n; n >>>= 1) tally += n & 1
  return tally
}
const index = (keys: string[]) => new Map(keys.map((key, i) => [key, i + 1]))
const calendars = { teen: index(tracks.teen), adult: index(tracks.adult), culture: index(tracks.culture) }
function course(track: keyof typeof calendars, data: unknown, general?: unknown) {
  const calendar = calendars[track]
  const max = track === 'teen' ? 4 : 6
  const values = map(data)
  const legacy = new Set(
    Array.isArray(general) ? general.filter((k): k is string => typeof k === 'string') : [],
  )
  const lessons = []
  for (const key of new Set([...Object.keys(values), ...legacy])) {
    const day = calendar.get(key)
    if (!day) continue
    const mask = range(values[key], max === 4 ? 4 : 63) | Number(legacy.has(key))
    if (!mask) continue
    lessons.push({ day, word: key.split('/')[0], solved: max === 4 ? mask : bits(mask) })
  }
  lessons.sort((a, b) => b.day - a.day)
  return {
    started: lessons.length,
    completed: lessons.filter((item) => item.solved === max).length,
    max,
    lessons,
  }
}
export function studyDetail(raw: unknown) {
  const week = map(raw)
  const steps = Array.isArray(week.steps) ? week.steps : []
  const context = map(week.contextV1)
  const echo = map(week.echoV1)
  const pieces = map(week.piecesV1)
  const retry = new Set(Array.isArray(week.retry) ? week.retry : [])
  const pending = new Set<number>()
  for (const key of retry) {
    const hit = typeof key === 'string' && /^basic-(\d{1,3})-[0-5]$/.exec(key)
    if (hit) pending.add(Number(hit[1]))
  }
  const records = []
  let answers = 0,
    independent = 0,
    attempted = 0,
    echoCount = 0,
    echoFirst = 0
  for (let i = 0; i < 365; i++) {
    const solved = range(steps[i], 6)
    const flag = range(context[i], 7)
    const recall = range(echo[i], 3)
    const tiles = bits(range(pieces[i], 63))
    if (!solved && !flag && !recall && !tiles && !pending.has(i)) continue
    answers += solved
    const sentence = !!(flag & 4) && solved > (i < 30 ? 3 : 2)
    if (sentence) {
      attempted++
      if (flag === 4) independent++
    }
    if (recall) echoCount++
    if (recall === 1) echoFirst++
    records.push({
      day: i + 1,
      solved,
      sentence,
      hint: !!(flag & 1),
      retried: !!(flag & 2),
      pending: pending.has(i),
      recall,
      tiles,
    })
  }
  // A replay changes week.last. It must never move the highest recorded lesson
  // backwards. A partial lesson or a retry also counts as reached, not completed.
  const recent = records.find((r) => r.day - 1 === week.last)
  const reached = records.at(-1)?.day ?? 0
  const finished = new Set(records.filter(r => r.solved === 6).map(r => r.day))
  const skipped = Array.from({ length: Math.max(0, reached - 1) }, (_, i) => i + 1)
    .filter(day => !finished.has(day))
  const invalid = steps.slice(0, 365).filter(n => n != null && n !== 0 && !range(n, 6)).length
  const studyDays = [...new Set((Array.isArray(week.studyDaysV1) ? week.studyDaysV1 : [])
    .filter((n): n is number => Number.isInteger(n) && n > 0 && n < 100000))]
  const solvedByDay = records.reduce((r, rec) => r.set(rec.day, rec.solved), new Map<number, number>())
  const teen = course('teen', week.teenV1)
  const adult = course('adult', week.adultV1, week.general)
  const culture = course('culture', week.cultureV1)
  const opened = new Set(
    (Array.isArray(week.openedV1) ? week.openedV1 : []).filter(
      (ch) => typeof ch === 'string' && /^\p{Script=Han}$/u.test(ch),
    ),
  ).size
  return {
    records,
    answers,
    independent,
    attempted,
    echoCount,
    echoFirst,
    lastDay: recent?.day,
    reached,
    highestComplete: Math.max(0, ...finished),
    skipped,
    invalid,
    studyDays,
    solvedByDay,
    days: records.filter((r) => r.solved === 6).length,
    inProgress: records.filter((r) => r.solved < 6).length,
    // The original 100th lesson had a different third word.
    legacy100: week.day100Word === '귀가' || (week.day100Word == null && range(steps[99], 6) >= 3),
    below: week.below === true,
    opened,
    teen,
    adult,
    culture,
    learned: !!(
      records.length ||
      teen.started ||
      adult.started ||
      culture.started ||
      opened ||
      [...retry].some(
        (k) => typeof k === 'string' && /^(?:teen|adult|culture|topic|tree)-\d{1,4}-[0-5]$/.test(k),
      )
    ),
  }
}
export type LessonRecord = ReturnType<typeof studyDetail>['records'][number]
