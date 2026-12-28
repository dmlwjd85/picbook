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

// One maintenance run for the approved five-version live retention. No persistent retention changes.
const short = name => name.split('/').at(-1)
async function plan() {
  const channels = await list('/channels', 'channels')
  const releases = Object.fromEntries(await Promise.all(channels.map(async c => {
    const id = short(c.name)
    assert.match(id, /^[a-z0-9_-]+$/i)
    return [id, await list('/channels/' + id + '/releases', 'releases')]
  })))
  const ready = new Set((await list('/versions', 'versions')).filter(v=>v.status==='FINALIZED').map(v=>short(v.name)))
  const current = short(channels.find(c=>short(c.name)==='live').release.version.name)
  const active = new Set(channels.filter(c=>c.release?.version).map(c=>short(c.release.version.name)))
  const preview = new Set(Object.entries(releases).flatMap(([id,rows])=>id==='live'?[]:rows.filter(r=>r.version).map(r=>short(r.version.name))))
  const all = releases.live.filter(r=>r.version)
  assert(all.every(r=>Number.isFinite(Date.parse(r.releaseTime))))
  const live = [...new Set(all.sort((a,b)=>Date.parse(b.releaseTime)-Date.parse(a.releaseTime)).map(r=>short(r.version.name)))].filter(id=>ready.has(id))
  assert.equal(live[0],current,'Live changed or incomplete history')
  const keep=live.slice(0,5)
  const drop=live.slice(5).reverse().filter(id=>!active.has(id)&&!preview.has(id))
  assert(drop.every(id=>/^[0-9a-f]{16}$/.test(id)))
  return {keep,drop,previewCount:preview.size,liveCount:live.length,readyCount:ready.size,current,protected:[...new Set([...keep,...active,...preview])].filter(id=>ready.has(id))}
}
async function report() {
 const {keep,drop,previewCount,liveCount,readyCount,current}=await plan()
 console.log('COUNTS ready, live, preview',readyCount,liveCount,previewCount)
 console.log('LIVE',current)
 console.log('KEEP',keep.join(' '))
 console.log('CANDIDATES',drop.join(' '))
}
async function pruneApproved() {
 assert.equal(process.env.GITHUB_REF,'refs/heads/ops/diary-retention-1e911e1')
 assert.equal(process.env.GITHUB_EVENT_NAME,'workflow_dispatch')
 const ids=process.env.CONFIRMED.trim().split(/\s+/)
 assert.ok(ids.length && ids.every(id=>/^[a-f0-9]{16}$/.test(id)))
 const initial=await plan()
 assert.equal(initial.keep.length,5)
 assert.deepEqual(ids,initial.drop)
 for(const id of ids){
   const now=await plan()
   assert.deepEqual(now.keep,initial.keep)
   assert(now.drop.includes(id))
   const response=await fetch(base+'/versions/'+id,{method:'DELETE',headers:{Authorization:'Bearer '+token}})
   assert(response.ok,'Delete failed: '+response.status)
   console.log('REMOVED',id)
 }
 const after=await plan()
 assert.deepEqual(after.keep,initial.keep)
 assert(initial.protected.every(id=>after.protected.includes(id)))
 await report()
}
if (process.argv[2]==='promote') await promote()
else if(process.argv[2]==='prune-live-five')await pruneApproved()
else {await inspect();await report()}
