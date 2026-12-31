import {
  Bytes,
  collection,
  doc,
  onSnapshot,
  runTransaction,
  serverTimestamp,
} from 'firebase/firestore'

// One independently versioned page per date or notebook sheet. The first part
// and continuations are changed atomically. No writes to the member profile.
const BLOCK = 524288
const MAX = 12
const empty = () => ({ text: '', choice: null, stamp: null, pen: [], decals: [] })
const copy = (value) => JSON.parse(JSON.stringify(value))
function same(a, b) {
  if (a === b) return true
  if (!a || !b || typeof a !== 'object' || typeof b !== 'object') return false
  if (Array.isArray(a))
    return Array.isArray(b) && a.length === b.length && a.every((v, i) => same(v, b[i]))
  const keys = Object.keys(a)
  return (
    keys.length === Object.keys(b).length &&
    keys.every((k) => Object.hasOwn(b, k) && same(a[k], b[k]))
  )
}
const part = (id, i) => (i ? id + '~' + i : id)

async function transform(data, Stream) {
  const reader = new Blob([data]).stream().pipeThrough(new Stream('gzip')).getReader()
  const chunks = []
  let length = 0
  for (;;) {
    const { value, done } = await reader.read()
    if (done) break
    length += value.length
    if (length > 32 * 1024 * 1024) {
      await reader.cancel()
      throw Error('size')
    }
    chunks.push(value)
  }
  return new Uint8Array(await new Blob(chunks).arrayBuffer())
}
export async function pack(value) {
  let bytes = new TextEncoder().encode(JSON.stringify(value))
  if (bytes.length > 32 * 1024 * 1024) throw Error('size')
  if (
    bytes.length > 2048 &&
    typeof CompressionStream !== 'undefined' &&
    typeof DecompressionStream !== 'undefined'
  )
    bytes = await transform(bytes, CompressionStream)
  if (bytes.length > BLOCK * MAX) throw Error('size')
  const parts = []
  for (let i = 0; i < bytes.length; i += BLOCK)
    parts.push(Bytes.fromUint8Array(bytes.subarray(i, i + BLOCK)))
  return parts
}
export async function unpack(parts) {
  let bytes = new Uint8Array(await new Blob(parts.map((p) => p.toUint8Array())).arrayBuffer())
  if (bytes[0] === 31 && bytes[1] === 139) bytes = await transform(bytes, DecompressionStream)
  return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes))
}

// Strokes are immutable, including split erasers. Count identical strokes
// separately so undo of a duplicated mark removes just that occurrence.
function occurrences(items) {
  const byValue = new Map(),
    result = new Map()
  for (const item of items) {
    const k = JSON.stringify(item),
      n = byValue.get(k) || 0
    byValue.set(k, n + 1)
    result.set(n + ':' + k, item)
  }
  return result
}
function combineInk(base, local, remote) {
  const old = occurrences(base),
    a = occurrences(local),
    b = occurrences(remote)
  const result = []
  for (const [key, item] of b) if (!old.has(key) || a.has(key)) result.push(item)
  for (const [key, item] of a) if (!old.has(key) && !b.has(key)) result.push(item)
  return result
}

// Only real collisions need a decision. Both alternatives contain all
// non-conflicting changes, even if the user chooses the other text later.
export function reconcile(base, local, remote, preferRemote = false) {
  base ??= empty()
  local ??= empty()
  const conflicts = []
  const pick = (name, before, here, there) => {
    if (same(here, before)) return there
    if (same(there, before) || same(there, here)) return here
    conflicts.push({ name, here, there })
    return preferRemote ? there : here
  }
  const result = {}
  for (const name of ['text', 'choice', 'stamp', 'photo']) {
    const value = pick(name, base[name], local[name], remote[name])
    if (value !== undefined) result[name] = value
  }
  for (const name of ['pen', 'decals']) {
    const a = base[name],
      b = local[name],
      c = remote[name]
    if (same(a, b) || same(a, c) || same(b, c)) result[name] = same(a, b) ? c : b
    else if (name === 'decals' && a.some((v, i) => !same(b[i], v) && !same(c[i], v)))
      result[name] = pick('decals', a, b, c)
    else result[name] = combineInk(a, b, c)
  }
  if (remote.f || local.f) {
    const fields = new Set([...Object.keys(local.f || {}), ...Object.keys(remote.f || {})])
    const values = []
    for (const k of fields) {
      const value = pick(k, base.f?.[k], local.f?.[k], remote.f?.[k])
      if (value !== undefined) values.push([k, value])
    }
    result.f = Object.fromEntries(values)
  }
  // A ledger row refers to a fund by index. Never mix independently reordered
  // fund arrays. Concurrent append-only transactions with unchanged funds are safe.
  if (remote.funds || local.funds) {
    const ledger = (v) => ({ funds: v.funds || [], rows: v.rows || [] })
    const a = ledger(base),
      b = ledger(local),
      c = ledger(remote)
    const appends = (v) => same(a.funds, v.funds) && same(a.rows, v.rows.slice(0, a.rows.length))
    Object.assign(
      result,
      appends(b) && appends(c) && a.funds.length && !same(b, c)
        ? { funds: a.funds, rows: [...c.rows, ...b.rows.slice(a.rows.length)] }
        : pick('ledger', a, b, c),
    )
  }
  return { page: copy(result), conflicts }
}

export function connectDiary({ db, uid, authorized }, local) {
  const pages = collection(db, 'users', uid, 'jamDiaryV1')
  const heads = new Map(),
    incoming = new Set(),
    dirty = new Map()
  const problems = new Map(),
    clashes = new Map()
  let stop,
    timer,
    writing = false,
    closed = false,
    online = false,
    blocked = false
  const active = () => !closed && authorized()
  const info = () =>
    local.status(
      blocked
        ? 'denied'
        : !navigator.onLine
          ? 'offline'
          : clashes.size
            ? 'conflict'
            : problems.size
              ? 'error'
              : !online
                ? 'connecting'
                : writing || dirty.size || incoming.size
                  ? 'pending'
                  : 'synced',
    )
  function schedule(delay = 0) {
    if (!active()) return
    clearTimeout(timer)
    timer = setTimeout(pump, delay)
    info()
  }
  function changed(keys, now = false) {
    for (const key of keys) {
      if (key === 'options') continue
      const previous = dirty.get(key)
      const first = previous?.first ?? Date.now()
      dirty.set(key, { first, due: now ? 0 : Math.min(first + 800, Date.now() + 220) })
      problems.delete(key)
      if (clashes.has(key)) incoming.add(key)
    }
    schedule()
  }
  function listen() {
    if (!active()) return
    stop?.()
    online = blocked = false
    problems.clear()
    info()
    let fresh = true
    stop = onSnapshot(
      pages,
      { includeMetadataChanges: true },
      (snapshot) => {
        if (!active() || snapshot.metadata.hasPendingWrites) return
        online = !snapshot.metadata.fromCache
        if (!online) {
          fresh = true
          return info()
        }
        // Rebuild once after a reconnect. Later notifications need only the
        // affected documents, regardless of the number of years in the notebook.
        const accept = (d) => {
          const key = d.id
          heads.set(key, d)
          if (
            !key.includes('~') &&
            d.get('v') > (local.base(key)?.v || 0) &&
            clashes.get(key)?.v !== d.get('v')
          )
            incoming.add(key)
        }
        if (fresh) {
          heads.clear()
          snapshot.forEach(accept)
          fresh = false
        } else
          for (const change of snapshot.docChanges({ includeMetadataChanges: true })) {
            if (change.type === 'removed') heads.delete(change.doc.id)
            else accept(change.doc)
          }
        schedule()
      },
      (error) => {
        if (!active()) return
        online = false
        blocked = error.code === 'permission-denied' || error.code === 'unauthenticated'
        if (!blocked)
          setTimeout(() => {
            if (active() && !online) listen()
          }, 5000)
        info()
      },
    )
  }
  async function receive(key, choice) {
    const head = heads.get(key)
    const prev = local.base(key),
      v = head?.get('v')
    if (!head || v <= (prev?.v || 0)) return
    const n = head.get('parts')
    if (!Number.isInteger(n) || n < 1 || n > MAX) throw Error('parts')
    const parts = Array.from({ length: n }, (_, i) => heads.get(part(key, i)))
    if (parts.some((d) => d?.get('v') !== v || d.get('parts') !== n)) throw Error('version')
    const remote = await unpack(parts.map((d) => d.get('body')))
    if (!active()) return
    if (head !== heads.get(key) || local.busy()) {
      incoming.add(key)
      return
    }
    if (!local.valid(key, remote)) throw Error('schema')
    const here = local.read(key)
    const { page, conflicts } = reconcile(prev?.page, here, remote, choice === 'remote')
    if (conflicts.length && !choice) {
      clashes.set(key, { key, v, conflicts })
      return
    }
    clashes.delete(key)
    problems.delete(key)
    if (!local.valid(key, page)) throw Error('schema')
    if (same(page, remote)) dirty.delete(key)
    else changed([key], true)
    local.apply(key, page, { v, page: remote })
  }
  async function send(key) {
    const expected = local.base(key)?.v || 0
    const mark = dirty.get(key)
    const page = local.read(key)
    if (!local.valid(key, page)) throw Error('schema')
    if (same(page, local.base(key)?.page)) {
      dirty.delete(key)
      return
    }
    const saved = copy(page)
    const bodies = await pack(saved)
    if (!active() || incoming.has(key)) return
    const ref = doc(pages, key)
    const v = expected + 1
    const sent = await runTransaction(db, async (tx) => {
      const before = await tx.get(ref)
      if (!active() || (before.data()?.v || 0) !== expected) return false
      for (let i = 0; i < bodies.length; i++)
        tx.set(doc(pages, part(key, i)), {
          v,
          parts: bodies.length,
          body: bodies[i],
          at: serverTimestamp(),
        })
      for (let i = bodies.length; i < (before.data()?.parts || 0); i++)
        tx.delete(doc(pages, part(key, i)))
      return true
    })
    if (!active()) return
    if (sent) {
      if (mark === dirty.get(key)) dirty.delete(key)
      local.ack(key, { v, page: saved })
    } else if (mark) mark.due = Date.now() + 450
  }
  async function pump() {
    if (!active() || writing || !online || !navigator.onLine) return
    if (!incoming.size && !dirty.size) return info()
    if (local.busy()) return schedule(90)
    let key = incoming.values().next().value
    const reading = !!key
    if (!key) {
      let delay = Infinity
      for (const [id, item] of dirty) {
        if (clashes.has(id) || problems.has(id)) continue
        const wait = item.due - Date.now()
        if (wait <= 0) {
          key = id
          break
        }
        delay = Math.min(delay, wait)
      }
      if (!key) return delay < Infinity ? schedule(delay) : info()
    }
    writing = true
    try {
      if (reading) {
        incoming.delete(key)
        await receive(key)
      } else await send(key)
    } catch (err) {
      if (err.code === 'permission-denied') {
        blocked = true
        online = false
      } else if (['aborted', 'unavailable', 'deadline-exceeded', 'cancelled'].includes(err.code)) {
        if (dirty.has(key)) dirty.get(key).due = Date.now() + 1500
      } else problems.set(key, err.message)
    } finally {
      writing = false
      schedule()
    }
  }
  function connectivity() {
    if (navigator.onLine) listen()
    else info()
  }
  function close() {
    closed = true
    stop?.()
    clearTimeout(timer)
    window.removeEventListener('offline', connectivity)
    window.removeEventListener('online', connectivity)
  }
  window.addEventListener('offline', connectivity)
  window.addEventListener('online', connectivity)
  changed(local.initial(), true)
  listen()
  return {
    changed,
    close,
    retry: listen,
    conflict: () => clashes.values().next().value,
    async resolve(key, v, choice) {
      if (!active() || v !== heads.get(key)?.get('v')) return false
      await receive(key, choice)
      schedule()
      return !clashes.has(key)
    },
  }
}
