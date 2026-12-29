// Only the Bichum host can start a paid theme. The embedded game can report
// lost hearts but never grants hearts or supplies the wallet, price or child.
export const themeSlot = 'bichum-theme-lives-v1'
export function validTheme(play, key) {
  return typeof key === 'string' && (play === 'lens'
    ? /^(spot-(?:[0-9]|1[0-4])|gallery-[0-5]|seek|medieval)$/.test(key)
    : play === 'mansion' && /^(park|mansion)(-party)?$/.test(key))
}
export function readThemes(play, slots) {
  const lives = {}
  try {
    const data = JSON.parse(slots[themeSlot] || '{}')
    for (const [key,n] of Object.entries(data)) {
      if (validTheme(play,key) && Number.isInteger(n) && n > 0 && n <= 3) lives[key] = n
    }
  } catch { /* ignore an invalid old save */ }
  return lives
}
