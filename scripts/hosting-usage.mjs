// Inspect release metadata only. Promote an existing, validated Firebase version
// without a second upload of the same web assets.
import { execFileSync } from 'node:child_process'
import assert from 'node:assert/strict'

const site = 'picbook-app-f0ce0'
const base = 'https://firebasehosting.googleapis.com/v1beta1/projects/-/sites/' + site
const token = execFileSync('gcloud', ['auth', 'print-access-token'], { encoding: 'utf8' }).trim()
async function request(url, access, body) {
  const response = await fetch(url, {
    headers: { Authorization: 'Bearer ' + access, 'Content-Type': 'application/json' },
    ...(body ? { method: 'POST', body: JSON.stringify(body) } : {}),
  })
  if (!response.ok) {
    const reason = await response.json().catch(() => ({}))
    throw new Error(response.status + ' ' + (reason.error?.message || 'Request failed'))
  }
  return response.json()
}
const hosting = (path, body) => request(base + path, token, body)
async function list(path, key) {
  const values = []
  let pageToken = ''
  do {
    const page = await hosting(path + '?pageSize=100&pageToken=' + encodeURIComponent(pageToken))
    values.push(...(page[key] || []))
    pageToken = page.nextPageToken
  } while (pageToken)
  return values
}
async function inspect() {
  const channels = await list('/channels', 'channels')
  for (const channel of channels) {
    console.log(channel.name.split('/').pop(), 'last release', channel.release?.releaseTime, 'limit', channel.retainedReleaseCount)
  }
  const versions = await list('/versions', 'versions')
  console.log('Hosting versions by state', versions.reduce((count, v) => {
    count[v.status] = (count[v.status] || 0) + 1
    return count
  }, {}))
}
async function promote() {
  const { GITHUB_REPOSITORY: repo, GITHUB_REF: ref, GITHUB_SHA: sha, PREVIEW_RUN: runId } = process.env
  assert.equal(ref, 'refs/heads/main')
  assert.match(runId, /^[1-9][0-9]+$/)
  const api = path => request('https://api.github.com/repos/' + repo + path, process.env.GH_TOKEN)
  const run = await api('/actions/runs/' + runId)
  assert.equal(run.path, '.github/workflows/deploy-firebase-hosting.yml')
  assert.equal(run.event, 'pull_request')
  assert.equal(run.conclusion, 'success')
  assert.equal(run.head_repository.full_name, repo)
  const prs = (await api('/commits/' + run.head_sha + '/pulls')).filter(pr =>
    pr.head.sha === run.head_sha && pr.head.ref === run.head_branch && pr.base.ref === 'main' && pr.merged_at)
  assert.equal(prs.length, 1)
  const number = prs[0].number
  const pr = await api('/pulls/' + number)
  assert.ok(pr.merged && pr.base.ref === 'main' && pr.head.sha === run.head_sha)
  const changes = await api('/compare/' + pr.merge_commit_sha + '...' + sha)
  assert.ok(['ahead', 'identical'].includes(changes.status))
  const ops = ['.github/workflows/deploy-firebase-hosting.yml', 'scripts/hosting-usage.mjs']
  assert.ok(changes.files.length <= ops.length && changes.files.every(f => ops.includes(f.filename) && !f.previous_filename))
  const { release } = await hosting('/channels/pr-' + number)
  const at = Date.parse(release.releaseTime)
  assert.ok(at >= Date.parse(run.created_at) && at <= Date.parse(run.updated_at) + 1000)
  assert.equal(release.version.status, 'FINALIZED')
  const version = release.version.name.replace(/^projects\/[^/]+\//, '')
  assert.ok(version.startsWith('sites/' + site + '/versions/'))
  const live = await hosting('/channels/live')
  if (live.release.version.name === version) return
  assert.ok(Date.parse(live.release.releaseTime) < at, 'A more recent release is live')
  assert.equal((await api('/commits/main')).sha, sha)
  const result = await hosting('/channels/live/releases?versionName=' + encodeURIComponent(version), {
    message: 'Verified PR #' + number + ' · ' + pr.merge_commit_sha,
  })
  assert.ok(result.version.name.endsWith(version))
  console.log('Released verified preview for PR', number, 'at', result.releaseTime)
}
// 읽기 전용: 보관 중인 배포본마다 만든 때, 크기, 쓰는 채널을 보여 준다.
async function detail() {
  const used = {}
  for (const channel of await list('/channels', 'channels')) {
    const id = channel.name.split('/').pop()
    if (channel.release?.version) console.log('ACTIVE', id, channel.release.version.name.split('/').pop())
    for (const r of await list('/channels/' + id + '/releases', 'releases'))
      if (r.version) (used[r.version.name.split('/').pop()] ??= []).push(id + '@' + r.releaseTime.slice(0, 16) + ' ' + (r.message || '').slice(0, 40))
  }
  let total = 0
  for (const v of (await list('/versions', 'versions')).filter(v => v.status === 'FINALIZED').sort((a, b) => a.createTime < b.createTime ? -1 : 1)) {
    const id = v.name.split('/').pop(), mb = Math.round(Number(v.versionBytes || 0) / 1e6)
    total += mb
    console.log('VERSION', id, v.createTime.slice(0, 16), mb + 'MB', (used[id] || ['없음']).join(' | '))
  }
  console.log('TOTAL', total, 'MB')
}
// 2026-12-28 사용자가 승인한 예전 운영 배포본 15개만 지운다. 하나라도 조건이 다르면 멈춘다.
async function cleanup() {
  const approved = {
    bc200ff92f177c66: '11:58', '87dc5f447f75c72f': '12:10', a3ecb78d32f660c9: '12:27', '9b2034234797bf2d': '12:35',
    '535c6b93096ec3ef': '12:46', '0a44c6ab52230f87': '12:58', d00ebcc622ab2304: '13:04', '6ddc6c0ea8f155fa': '13:13',
    bb53a0fe8603df4b: '13:21', '830cc9718311b1c2': '13:35', a4fc8a7148577b4d: '13:48', '4bf73ef81d969684': '13:52',
    fc9dba7a1fbdf056: '13:58', '8ac6ac4f76943f97': '14:12', ebe3e393aad14677: '14:18',
  }
  const ids = Object.keys(approved)
  assert.equal(ids.length, 15)
  const short = name => name.split('/').pop()
  const active = async () => (await list('/channels', 'channels')).filter(c => c.release?.version).map(c => short(c.release.version.name))
  const versions = new Map((await list('/versions', 'versions')).map(v => [short(v.name), v]))
  const recent = (await list('/channels/live/releases', 'releases')).sort((a, b) => a.releaseTime < b.releaseTime ? 1 : -1)
    .slice(0, 3).map(r => short(r.version.name))
  const now = await active()
  const left = ids.filter(id => versions.get(id)?.status === 'FINALIZED')
  for (const id of left) {
    assert.equal(versions.get(id).createTime.slice(0, 16), '2026-12-27T' + approved[id])
    assert.ok(!now.includes(id) && !recent.includes(id), id + ' is in use')
  }
  console.log('CLEANUP keep', recent.join(' '), 'target', left.length)
  for (const id of left) {
    assert.ok(!(await active()).includes(id), id + ' became active')
    const response = await fetch(base + '/versions/' + id, { method: 'DELETE', headers: { Authorization: 'Bearer ' + token } })
    if (!response.ok) throw new Error('DELETE ' + id + ' ' + response.status)
    console.log('REMOVED', id)
  }
  assert.deepEqual(await active(), now)
}
if (process.argv[2] === 'promote') await promote()
else { await cleanup(); await inspect(); await detail() }
