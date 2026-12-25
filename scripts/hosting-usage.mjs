import { execFileSync } from 'node:child_process'

const token = execFileSync('gcloud', ['auth', 'print-access-token'], { encoding: 'utf8' }).trim()
const base = 'https://firebasehosting.googleapis.com/v1beta1/projects/-/sites/picbook-app-f0ce0'
async function list(path, key) {
  const values = []
  let pageToken = ''
  do {
    const url = new URL(base + path)
    url.searchParams.set('pageSize', '100')
    if (pageToken) url.searchParams.set('pageToken', pageToken)
    const response = await fetch(url, { headers: { Authorization: 'Bearer ' + token } })
    if (!response.ok) throw new Error(path + ' ' + response.status)
    const page = await response.json()
    values.push(...(page[key] || []))
    pageToken = page.nextPageToken
  } while (pageToken)
  return values
}
const channels = await list('/channels', 'channels')
for (const channel of channels) {
  const id = channel.name.split('/').pop()
  console.log(id, 'releases', channel.releaseCount, 'limit', channel.retainedReleaseCount)
}
const versions = await list('/versions', 'versions')
console.log('Hosting versions by state', versions.reduce((count, v) => {
  count[v.status] = (count[v.status] || 0) + 1
  return count
}, {}))
