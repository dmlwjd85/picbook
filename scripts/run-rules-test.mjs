// Firestore 보안 규칙 시험: 에뮬레이터를 띄우고 실제 앱 코드(src/lib)로 가입·이용권·랭킹 흐름을 돌린다.
// 실행: npm run test:rules   (Java 21 이상 필요. firebase-tools 15는 npx가 받아 온다 — 16부터는 Java 25가 필요하다)
import { execFileSync } from 'node:child_process'
import { copyFileSync, mkdirSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { build } from 'esbuild'

// 쿠폰 시계(src/lib/couponClock.ts)는 에뮬레이터에서 Firestore를 8790번 포트로 읽는다.
// 시험도 같은 포트에 맞춰야 쿠폰 등록·조회가 한 에뮬레이터를 본다.
const PORT = 8790
const cache = 'node_modules/.cache'
const config = cache + '/firebase.rules-test.json'

const env = {
  VITE_FIREBASE_CONFIG: JSON.stringify({
    apiKey: 'demo',
    authDomain: 'demo-picbook.firebaseapp.com',
    projectId: 'demo-picbook',
    appId: '1:1:web:1',
  }),
  VITE_FIREBASE_EMULATOR: '1',
  VITE_FIRESTORE_EMULATOR_PORT: String(PORT),
}
const define = Object.fromEntries(
  [
    'VITE_FIREBASE_CONFIG',
    'VITE_FIREBASE_EMULATOR',
    'VITE_FIREBASE_API_KEY',
    'VITE_FIREBASE_AUTH_DOMAIN',
    'VITE_FIREBASE_PROJECT_ID',
    'VITE_FIREBASE_APP_ID',
    'VITE_FIREBASE_STORAGE_BUCKET',
    'VITE_FIREBASE_MESSAGING_SENDER_ID',
    // 앱 코드가 읽는 나머지 값. 빠지면 Node에서 import.meta.env가 없어 시험이 시작도 못 한다.
    'VITE_FIRESTORE_EMULATOR_PORT',
    'PROD',
  ].map((k) => [`import.meta.env.${k}`, k in env ? JSON.stringify(env[k]) : 'undefined']),
)

await build({
  entryPoints: ['scripts/rules-test.ts'],
  bundle: true,
  platform: 'node',
  format: 'esm',
  packages: 'external',
  outfile: cache + '/picbook-rules-test.mjs',
  define,
  logLevel: 'error',
})

// firebase-tools는 설정 파일이 있는 폴더 밖의 규칙 파일을 받지 않아서, 규칙을 설정 옆에 복사해 둔다.
mkdirSync(cache, { recursive: true })
copyFileSync('firestore.rules', cache + '/firestore.rules')
writeFileSync(
  config,
  JSON.stringify({
    firestore: { rules: 'firestore.rules' },
    emulators: {
      auth: { port: 9099 },
      firestore: { port: PORT },
      ui: { enabled: false },
      singleProjectMode: true,
    },
  }),
)

execFileSync(
  'npx',
  ['--yes', 'firebase-tools@15', 'emulators:exec', '--config', config, '--only', 'auth,firestore',
    '--project', 'demo-picbook', 'node ' + JSON.stringify(resolve(cache, 'picbook-rules-test.mjs'))],
  { stdio: 'inherit', env: { ...process.env, NO_PROXY: '127.0.0.1,localhost', no_proxy: '127.0.0.1,localhost' } },
)
