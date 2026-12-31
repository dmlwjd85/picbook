// Inspect release metadata, or promote an existing, validated Firebase version
// without a second upload of the same web assets.
// prune: 운영 배포본을 최근 3개만 남기고 지운다. 저장 공간이 차면 배포가 막히기 때문이다.
import { execFileSync } from 'node:child_process'
import assert from 'node:assert/strict'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const site = 'picbook-app-f0ce0'
const base = 'https://firebasehosting.googleapis.com/v1beta1/projects/-/sites/' + site
let saved = ''
const token = () => (saved ||= execFileSync('gcloud', ['auth', 'print-access-token'], { encoding: 'utf8' }).trim())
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
const hosting = (path, body) => request(base + path, token(), body)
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
const idOf = (name) => name.split('/').pop()

/**
 * 지울 운영 배포본을 고른다. 다음은 절대 고르지 않는다.
 * 지금 어느 채널이든 쓰고 있는 것, 운영에 최근 올린 keep개, 미리보기에서 만든 것, 운영에 올린 적 없는 것.
 */
export function oldReleases({ channels, releases, versions }, keep = 3) {
  assert.ok(Number.isInteger(keep) && keep >= 2, '되돌릴 배포본을 적어도 하나는 남겨야 합니다.')
  const ready = new Set(versions.filter((v) => v.status === 'FINALIZED').map((v) => idOf(v.name)))
  const inUse = new Set(channels.filter((c) => c.release?.version).map((c) => idOf(c.release.version.name)))
  const live = channels.find((c) => idOf(c.name) === 'live')?.release?.version
  // 목록이 덜 왔거나 이상하면 아무것도 지우지 않는다.
  assert.ok(live && ready.has(idOf(live.name)), '지금 운영 중인 배포본을 확인하지 못해 정리하지 않습니다.')
  const previews = new Set(
    Object.entries(releases).flatMap(([channel, list]) =>
      channel === 'live' ? [] : list.filter((r) => r.version).map((r) => idOf(r.version.name)),
    ),
  )
  const newest = [...(releases.live ?? [])]
    .filter((r) => r.version)
    .sort((a, b) => Date.parse(b.releaseTime) - Date.parse(a.releaseTime))
  const order = [...new Set(newest.map((r) => idOf(r.version.name)))].filter((id) => ready.has(id))
  return order.slice(keep).filter((id) => !inUse.has(id) && !previews.has(id))
}
async function snapshot() {
  const channels = await list('/channels', 'channels')
  const releases = {}
  for (const channel of channels) {
    const id = idOf(channel.name)
    releases[id] = await list('/channels/' + id + '/releases', 'releases')
  }
  return { channels, releases, versions: await list('/versions', 'versions') }
}
async function prune() {
  const old = oldReleases(await snapshot())
  for (const id of old) {
    // 그사이 되돌리기 등으로 다시 쓰이게 됐는지 지우기 직전에 한 번 더 본다.
    if (!oldReleases(await snapshot()).includes(id)) continue
    const response = await fetch(base + '/versions/' + id, {
      method: 'DELETE',
      headers: { Authorization: 'Bearer ' + token() },
    })
    if (!response.ok && response.status !== 404) throw new Error('예전 배포본 삭제 실패 ' + response.status)
    console.log('예전 운영 배포본 삭제', id)
  }
  console.log('예전 운영 배포본 정리 끝 · 대상', old.length)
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
  const stored = versions.filter((v) => v.status === 'FINALIZED')
  console.log('Stored MB', Math.round(stored.reduce((sum, v) => sum + Number(v.versionBytes || 0), 0) / 1e6))
  console.log('다음 배포 때 지울 예전 운영 배포본', oldReleases(await snapshot()).join(' ') || '없음')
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
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  if (process.argv[2] === 'promote') await promote()
  else if (process.argv[2] === 'prune') await prune()
  else await inspect()
}

if (process.argv[2] === 'retire-merged') {
  assert.equal(process.env.GITHUB_REPOSITORY, 'dmlwjd85/picbook')
  assert.equal(process.env.GITHUB_REF, 'refs/heads/ops/prune-merged-game-previews')
  assert.equal(process.env.GITHUB_EVENT_NAME, 'workflow_dispatch')
  // These are the four FINALIZED versions still stored after deleting just the
  // three merged preview channels. Check each against its actual build job.
  const targets = [
    [57, 52125202006, '904ddbeca3df24a7', 549818839],
    [59, 52133787928, '559904a9a112f516', 549819156],
    [61, 52214615434, '22e9ebb45ba298f1', 549820788],
    [61, 52221391178, '2d73c9feee942976', 549820348],
  ]
  const api = path => JSON.parse(execFileSync('gh', ['api','repos/dmlwjd85/picbook/'+path], {encoding:'utf8'}))
  const size = rows => rows.reduce((n,v) => n+(v.status==='FINALIZED' ? Number(v.versionBytes) : 0),0)
  let projected = Infinity
  for (const [n,run,id,bytes] of targets) {
    const pr = api('pulls/'+n), build = api('actions/runs/'+run)
    assert.ok(pr.merged && pr.number===n && pr.head.ref===build.head_branch)
    assert.ok(build.conclusion==='success' && build.event==='pull_request' && build.path==='.github/workflows/deploy-firebase-hosting.yml')
    const snap = await snapshot()
    const live = snap.channels.find(c => idOf(c.name)==='live').release
    assert.equal(live.releaseTime,'2026-12-31T17:44:47.871Z')
    const liveSize = Number(snap.versions.find(v => v.name===live.version.name).versionBytes)
    projected = Math.min(projected, size(snap.versions))
    if (projected + liveSize < 10_000_000_000) break
    const v = snap.versions.find(v => idOf(v.name)===id)
    if (v?.status !== 'FINALIZED') continue
    assert.equal(Number(v.versionBytes),bytes)
    assert.ok(Date.parse(v.createTime)>=Date.parse(build.created_at) && Date.parse(v.finalizeTime)<=Date.parse(build.updated_at))
    assert.ok(Date.parse(v.finalizeTime)<Date.parse(pr.merged_at))
    assert.ok(!snap.channels.some(c=>idOf(c.name)==='pr-'+n || c.release?.version?.name===v.name))
    assert.ok(!Object.values(snap.releases).flat().some(r=>r.version?.name===v.name))
    const res = await fetch(base+'/versions/'+id, {method:'DELETE', headers:{Authorization:'Bearer '+token()}})
    assert.ok(res.ok, 'delete '+res.status)
    projected -= bytes
    console.log('Retired remaining preview', n, id, 'projected MB', Math.round(projected/1e6))
  }
  console.log('Remaining MB', Math.round(size(await list('/versions','versions'))/1e6))
}
