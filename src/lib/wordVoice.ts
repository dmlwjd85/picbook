// Only the book being typed is fetched, and only while read-along is enabled.
type Cues = Record<string, [startMs: number, durationMs: number, wordStartsMs?: number[]]>
const indexes = import.meta.glob<Cues>('../assets/readings/*.json', { import: 'default' })
const audio = import.meta.glob<string>('../assets/readings/*.mp3', { eager: true, import: 'default', query: '?url' })

/** Input lengths come from the committed, correct prefix, never the IME preview.
 * A paste can cross multiple words. Catch up to the last completed one. */
export function completedWord(target: string, before: number, now: number) {
  if (now <= before) return
  let latest: string | undefined
  for (const match of target.matchAll(/[\p{L}\p{M}\p{N}]+/gu)) {
    const end = match.index! + match[0].length
    if (end > now) break
    if (end > before) latest = match[0]
  }
  return latest
}

async function loadBook(id: string, context: AudioContext, signal: AbortSignal) {
  const path = '../assets/readings/' + id
  const index = indexes[path + '.json']
  const url = audio[path + '.mp3']
  if (!index || !url) return
  const [cues, response] = await Promise.all([index(), fetch(url, { signal })])
  if (!response.ok || signal.aborted) return
  const buffer = await context.decodeAudioData(await response.arrayBuffer())
  return { cues, buffer }
}

// Absorb short bursts of typing (including the two three-word trial sentences).
// Bound the queue so a delayed download cannot leave narration far behind.
export function createWordVoice(id: string, unavailable: () => void) {
  const controller = new AbortController()
  let context: AudioContext | undefined
  let source: AudioBufferSourceNode | undefined
  let speech: SpeechSynthesisUtterance | undefined
  type Clip = { text: string; narration?: boolean; follow?: (index: number | null) => void }
  const upcoming: Clip[] = []
  let following: Clip['follow']
  let frame: number | undefined
  let paused = false
  let busy = false
  let request = 0
  try {
    context = new AudioContext()
  } catch { /* edited books and older browsers can use a local system voice */ }
  const book = context ? loadBook(id, context, controller.signal).catch(() => undefined) : undefined

  function clearTracking() {
    if (frame !== undefined) cancelAnimationFrame(frame)
    frame = undefined
    following?.(null)
    following = undefined
  }

  function stop() {
    clearTracking()
    ++request
    upcoming.length = 0
    busy = false
    if (source) {
      source.onended = null
      source.stop()
      source = undefined
    }
    if (speech) {
      speech.onend = speech.onerror = null
      speechSynthesis.cancel()
      speech = undefined
    }
  }

  function finished() {
    clearTracking()
    source = undefined
    speech = undefined
    busy = false
    const next = upcoming.shift()
    if (next) enqueue(next)
  }

  function fail() {
    stop()
    unavailable()
  }

  function local(word: string) {
    const voice = window.speechSynthesis?.getVoices().find(v => v.localService && /^ko(-|_|$)/i.test(v.lang))
    if (!voice) return fail()
    speech = new SpeechSynthesisUtterance(word)
    speech.voice = voice
    speech.lang = voice.lang
    speech.onend = finished
    speech.onerror = fail
    speechSynthesis.speak(speech)
  }

  function unlock() {
    if (!paused && context?.state === 'suspended') void context.resume().catch(() => {})
  }

  function setPaused(value: boolean) {
    if (paused === value) return
    paused = value
    if (context) void (value ? context.suspend() : context.resume()).catch(() => {})
    if (speech) {
      if (value) speechSynthesis.pause()
      else speechSynthesis.resume()
    }
    if (!busy && !paused) {
      const next = upcoming.shift()
      if (next) enqueue(next)
    }
  }

  function enqueue(clip: Clip) {
    const word = clip.text
    if (controller.signal.aborted || document.hidden) return
    if (busy || paused) {
      if (upcoming.length >= 2 && !clip.narration) upcoming.shift()
      upcoming.push(clip)
      return
    }
    busy = true
    const ticket = ++request
    const resume = context?.state === 'suspended' ? context.resume().catch(() => {}) : undefined
    void Promise.all([book, resume]).then(([data]) => {
      if (ticket !== request) return
      if (document.hidden) return stop()
      if (paused) {
        busy = false
        upcoming.unshift(clip)
        return
      }
      const cue = data?.cues[word]
      if (!data || !cue || !context || context.state !== 'running') return local(word)
      const [start, duration, times] = cue
      source = context.createBufferSource()
      source.buffer = data.buffer
      source.connect(context.destination)
      source.onended = finished
      const clock = context
      const began = clock.currentTime
      source.start(0, start / 1000, duration / 1000)
      if (clip.follow && times?.length) {
        // Use the audio clock, which also freezes on pause. These positions
        // advance only the illustration, never the child's typed prefix.
        const ends = Array.from(word.matchAll(/\S+/gu), m => m.index! + m[0].length)
        following = clip.follow
        let i = 0
        const sync = () => {
          const elapsed = (clock.currentTime - began) * 1000
          while (i < times.length && times[i] <= elapsed) {
            following?.(ends[i++] ?? word.length)
          }
          if (i < times.length) frame = requestAnimationFrame(sync)
        }
        sync()
      }
    }).catch(() => {
      if (ticket === request) fail()
    })
  }

  return {
    read(text: string) { enqueue({ text }) },
    narrate(text: string, follow?: Clip['follow']) {
      enqueue({ text, follow, narration: true })
    },
    stop, unlock, setPaused,
    dispose() {
      controller.abort()
      stop()
      void context?.close().catch(() => {})
    },
  }
}
