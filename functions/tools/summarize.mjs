// Read only the fields needed for statistics. Never export children's text or names.
// Explicit apply, with an update-time precondition to protect concurrent practice.
import { initializeApp, deleteApp } from 'firebase-admin/app'
import { getFirestore, FieldPath } from 'firebase-admin/firestore'
const apply = process.argv.includes('--apply')
const projectId = process.env.GCLOUD_PROJECT
const local = process.env.FIRESTORE_EMULATOR_HOST
if (local ? projectId !== 'demo-wordverse' : projectId !== 'picbook-app-f0ce0')
  throw Error('Check GCLOUD_PROJECT')
const app = initializeApp({ projectId })
const db = getFirestore(app)
let scanned = 0,
  updated = 0,
  changed = 0,
  practices = 0
try {
  const users = db
    .collection('users')
    .orderBy(FieldPath.documentId())
    .select('typingSummaryVersion')
    .limit(50)
  let page = await users.get()
  while (!page.empty) {
    for (const u of page.docs) {
      scanned++
      if (u.get('typingSummaryVersion') === 1) continue
      const typingSummary = {}
      const rows = u.ref.collection('records').select('accuracy', 'childId', 'childAt', 'at')
      for await (const doc of rows.stream()) {
        const item = doc.data()
        if (!Number.isFinite(item.accuracy) || item.accuracy < 0 || item.accuracy > 100) continue
        const child =
          typeof item.childId === 'string' && /^[a-f0-9]{32}$/.test(item.childId)
            ? item.childId
            : 'family'
        const date = Date.parse(item.at || String(item.childAt || '').slice(33)) || 0
        const part = (typingSummary[child] ??= { written: 0, correct: 0, last: 0 })
        part.written++
        part.correct += item.accuracy
        part.last = Math.max(part.last, date)
        practices++
      }
      if (!apply) continue
      try {
        await u.ref.update({ typingSummary, typingSummaryVersion: 1 }, { lastUpdateTime: u.updateTime })
        updated++
      } catch (e) {
        if (e.code !== 9) throw e
        changed++
      }
    }
    page = await users.startAfter(page.docs.at(-1)).get()
  }
  console.log({ apply, scanned, updated, changed, practices })
} finally {
  await deleteApp(app)
}
