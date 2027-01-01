// 비춤 수학에서 녹음할 문장을 모은다. 화면이 쓰는 파일을 그대로 읽으므로 따로 적어 둘 목록이 없다.
//   node scripts/number-voice/lines.mjs            녹음할 문장을 JSON으로 찍는다
//   node scripts/number-voice/lines.mjs --missing  아직 녹음이 없는 문장만 찍는다
import { existsSync, readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'

const base = new URL('../../hosting/number/', import.meta.url)
const read = (name) => readFileSync(new URL(name, base), 'utf8')
const between = (text, from, to) => text.slice(text.indexOf(from), text.indexOf(to, text.indexOf(from)))

// 화면 없이 문장만 얻는다. 그림을 그리는 함수는 빈 글을 돌려준다.
export function load() {
  const page = read('index.html')
  const code = [
    ...['voice.js', 'words.js', 'language-data.js', 'language.js', 'first-light.js'].map(read),
    between(page, 'const specs=', '\nfunction task('),
    between(page, 'const extra=', '\nconst spec='),
    between(page, 'const {native:N', '\nfunction later('),
  ].join('\n')
  const screen = new Proxy(
    {},
    {
      has: (_, name) => !(name in globalThis) || name === 'localStorage' || name === 'navigator',
      get: (_, name) => (name === Symbol.unscopables ? undefined : () => ''),
    },
  )
  const app = new Function(
    'screen',
    `with (screen) { ${code}
      return { voice, words, languageData, mathLanguage, firstLight, newTask, extra } }`,
  )(screen)
  app.data = JSON.parse(between(page, '{"1":{"title"', '</script>'))
  return app
}

// 처음 열 강에서 아이가 들을 수 있는 모든 문장
export function lines({ voice, words, languageData, mathLanguage, firstLight, newTask, extra, data } = load()) {
  const texts = [...firstLight.lines, ...mathLanguage.lines]
  for (const { a, b, hint, ask, model, make } of languageData.slice(0, 10)) texts.push(a, b, hint, ask, model, make)
  texts.push(...words.lines())
  for (let n = 1; n <= 10; n++) {
    texts.push(...data[n].words.map((page) => voice.join(...page)))
    const [low, high] = extra[n]
    for (let x = low; x <= high; x++)
      for (const more of [false, true]) {
        const [note, question, , help, why] = newTask(n, x, false, more)
        texts.push(note, question, help, why)
      }
  }
  return [...new Set(texts.filter(Boolean).flatMap(voice.sentences))]
}

export function clips() {
  return existsSync(new URL('voice/clips.js', base))
    ? new Function(read('voice/clips.js') + '\nreturn voiceClips')()
    : {}
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const done = process.argv.includes('--missing') ? clips() : {}
  console.log(JSON.stringify(lines().filter((line) => !done[line]), null, 1))
}
