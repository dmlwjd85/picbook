import { initializeApp } from 'firebase-admin/app'
import { getFirestore } from 'firebase-admin/firestore'
import { getAuth } from 'firebase-admin/auth'
import { startClosureRetries } from '../accountClosure.mjs'
import { startPaymentPush } from '../paymentPush.mjs'

if (process.env.GOOGLE_CLOUD_PROJECT !== 'picbook-app-f0ce0' ||
    process.env.FIRESTORE_EMULATOR_HOST || process.env.FIREBASE_AUTH_EMULATOR_HOST)
  throw Error('Check seller project and emulator settings')
initializeApp({ projectId: process.env.GOOGLE_CLOUD_PROJECT })
const stopRetries = startClosureRetries(getFirestore(), getAuth(), process.env)
const stop = startPaymentPush(getFirestore(), undefined, () => {
  console.error('payment-push listener stopped, restart required')
  process.exit(1)
})
for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, () => { stopRetries(); stop(); process.exit(0) })
