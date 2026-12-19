// Only the book being typed is fetched, and only while read-along is enabled.
type Cues = Record<string, [startMs: number, durationMs: number]>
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
  const upcoming: string[] = []
  let busy = false
  let request = 0
  try {
    context = new AudioContext()
  } catch { /* edited books and older browsers can use a local system voice */ }
  const book = context ? loadBook(id, context, controller.signal).catch(() => undefined) : undefined

  function stop() {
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
    source = undefined
    speech = undefined
    busy = false
    const next = upcoming.shift()
    if (next) read(next)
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
    if (context?.state === 'suspended') void context.resume().catch(() => {})
  }

  function read(word: string) {
    if (controller.signal.aborted || document.hidden) return
    if (busy) {
      if (upcoming.length === 2) upcoming.shift()
      upcoming.push(word)
      return
    }
    busy = true
    const ticket = ++request
    const resume = context?.state === 'suspended' ? context.resume().catch(() => {}) : undefined
    void Promise.all([book, resume]).then(([data]) => {
      if (ticket !== request) return
      if (document.hidden) return stop()
      const cue = data?.cues[word]
      if (!data || !cue || !context || context.state !== 'running') return local(word)
      const [start, duration] = cue
      source = context.createBufferSource()
      source.buffer = data.buffer
      source.connect(context.destination)
      source.onended = finished
      source.start(0, start / 1000, duration / 1000)
    }).catch(() => {
      if (ticket === request) fail()
    })
  }

  return {
    read, stop, unlock,
    dispose() {
      controller.abort()
      stop()
      void context?.close().catch(() => {})
    },
  }
}
