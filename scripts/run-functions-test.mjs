// 결제·쿠폰 서버(functions) 시험: Firestore 에뮬레이터 안에서 돌려야 건너뛰는 시험 없이 전부 실행된다.
// 실행: npm run test:functions   (Java 21 이상 필요. functions 폴더에서 npm ci를 먼저 해 둔다)
import { execFileSync } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'

// 서버 시험은 127.0.0.1:8790의 에뮬레이터만 인정한다(functions/test/smartstore.test.mjs).
const cache = 'node_modules/.cache'
const config = cache + '/firebase.functions-test.json'
mkdirSync(cache, { recursive: true })
writeFileSync(
  config,
  JSON.stringify({
    emulators: {
      auth: { port: 9099 },
      firestore: { port: 8790 },
      ui: { enabled: false },
      singleProjectMode: true,
    },
  }),
)

execFileSync(
  'npx',
  ['--yes', 'firebase-tools@15', 'emulators:exec', '--config', config, '--only', 'auth,firestore',
    '--project', 'demo-wordverse', 'npm --prefix ' + JSON.stringify(resolve('functions')) + ' test'],
  { stdio: 'inherit', env: { ...process.env, NO_PROXY: '127.0.0.1,localhost', no_proxy: '127.0.0.1,localhost' } },
)
