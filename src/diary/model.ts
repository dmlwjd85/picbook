// The pilot is free. Its activation is never evidence of a paid purchase.
export const pilot = 'jam-classroom-beta-1'
export const themes = ['딸기쨈 교실', '초록 서재', '잉크 블루']
export type Setup = {
  revision: number
  step: 'theme' | 'class' | 'time' | 'ready'
  theme: number
  name: string
  grade: number
  room: number
  start: string
  end: string
  pilotId?: string
  // A teacher of one subject for many classes. Homeroom teachers have none.
  role?: 'subject'
}
export function initial(): Setup {
  return { revision: 0, step: 'theme', theme: 0, name: '', grade: 3, room: 1, start: '08:30', end: '16:30' }
}
export function valid(s: Setup): boolean {
  const clock = /^([01]\d|2[0-3]):[0-5]\d$/
  return (
    !!s &&
    Number.isSafeInteger(s.revision) &&
    s.revision >= 0 &&
    ['theme', 'class', 'time', 'ready'].includes(s.step) &&
    Number.isInteger(s.theme) &&
    !!themes[s.theme] &&
    typeof s.name === 'string' &&
    s.name.length <= 10 &&
    (s.step !== 'ready' || !!s.name.trim()) &&
    Number.isInteger(s.grade) &&
    s.grade >= 1 &&
    s.grade <= 6 &&
    Number.isInteger(s.room) &&
    s.room >= 1 &&
    s.room <= 99 &&
    (s.role === undefined || s.role === 'subject') &&
    typeof s.start === 'string' &&
    typeof s.end === 'string' &&
    clock.test(s.start) &&
    clock.test(s.end) &&
    s.start < s.end
  )
}
export function activePass(pass?: { state?: string; expiresAt?: string }, now = Date.now()) {
  return pass?.state === 'active' && (!pass.expiresAt || Date.parse(pass.expiresAt) > now)
}
// The last confirmed visit may open the diary while the server is out of reach:
// same account, finished settings and a pass that would still hold today.
export function canReopen(
  last: { uid?: string; setup?: Setup; pass?: { state?: string; expiresAt?: string } | null } | null,
  uid: string,
  now = Date.now(),
) {
  return (
    !!last &&
    !!uid &&
    last.uid === uid &&
    !!last.setup &&
    valid(last.setup) &&
    last.setup.step === 'ready' &&
    (last.setup.pilotId === pilot || activePass(last.pass ?? undefined, now))
  )
}
export function change(prev: Setup | undefined, next: Setup, action: 'activate' | 'save'): Setup {
  if (action === 'activate') {
    if (prev?.pilotId === pilot) return prev
    if (prev && !valid(prev)) throw new Error('broken')
    return { ...(prev ?? initial()), pilotId: pilot, revision: (prev?.revision ?? 0) + 1 }
  }
  if ((prev?.revision ?? 0) !== next.revision) throw new Error('conflict')
  if (!valid(next) || next.pilotId !== prev?.pilotId) throw new Error('invalid')
  return { ...next, revision: next.revision + 1 }
}
export function fromDiary(search: string) {
  return new URLSearchParams(search).get('from') === 'diary'
}
