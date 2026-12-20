// Spark 무료 프로젝트에서는 commerce 함수가 없을 수 있다.
// VITE_COMMERCE_REWRITE=true 일 때만 /api/commerce/** 리라이트를 배포 설정에 남긴다.
import { readFile, writeFile } from 'node:fs/promises'

const enabled = ['1', 'true', 'yes'].includes(String(process.env.VITE_COMMERCE_REWRITE ?? '').trim().toLowerCase())
const source = JSON.parse(await readFile(new URL('../firebase.json', import.meta.url), 'utf8'))
const hosting = source.hosting
if (!hosting || !Array.isArray(hosting.rewrites)) throw new Error('firebase.json hosting.rewrites가 없습니다.')

const rewrites = enabled
  ? hosting.rewrites
  : hosting.rewrites.filter((rule) => rule?.function?.functionId !== 'commerce')

if (!enabled && rewrites.length === hosting.rewrites.length)
  throw new Error('commerce 리라이트를 찾지 못했습니다.')
if (enabled && !rewrites.some((rule) => rule?.function?.functionId === 'commerce'))
  throw new Error('commerce 리라이트를 유지하지 못했습니다.')

const deploy = {
  ...source,
  hosting: {
    ...hosting,
    rewrites,
  },
}
await writeFile(new URL('../firebase.deploy.json', import.meta.url), JSON.stringify(deploy, null, 2) + '\n')
console.log(
  enabled
    ? 'Hosting 배포 설정: commerce 리라이트 포함 (firebase.deploy.json)'
    : 'Hosting 배포 설정: Spark 호환을 위해 commerce 리라이트 제외 (firebase.deploy.json)',
)
