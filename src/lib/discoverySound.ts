let audio: AudioContext | undefined

// Unlock audio only from an input / tap, before awaiting account sync.
export function enableChime() {
  try {
    audio ??= new AudioContext()
    if (audio.state === 'suspended') void audio.resume().catch(() => {})
  } catch { /* Visual feedback remains available. */ }
}

export function chime(gold: boolean) {
  if (!audio || audio.state !== 'running') return
  const ctx = audio
  const notes = gold ? [784, 1174.66, 1568] : [659.25, 987.77]
  notes.forEach((pitch, i) => {
    const start = ctx.currentTime + 0.075 * i
    const note = ctx.createOscillator()
    const volume = ctx.createGain()
    note.frequency.value = pitch
    volume.gain.setValueAtTime(0, start)
    volume.gain.linearRampToValueAtTime(0.045, start + 0.012)
    volume.gain.exponentialRampToValueAtTime(0.0001, start + 0.38)
    note.connect(volume).connect(ctx.destination)
    note.start(start)
    note.stop(start + 0.4)
  })
}
