import { getPicbookAuth } from './firebase'
import { allowsStorefront } from './hosts'

export type Offer = {
  name: string
  amount: number
  mode: 'live' | 'test'
  clientKey: string
  seller: string
  support: string
  policy: string
}
type Order = { orderId: string; customerKey: string; amount: number }
type PaymentResult = { status: string }
type Toss = (key: string) => {
  payment: (args: { customerKey: string }) => {
    requestPayment: (args: {
      method: 'CARD'
      orderId: string
      orderName: string
      amount: { currency: 'KRW'; value: number }
      successUrl: string
      failUrl: string
    }) => Promise<void>
  }
}
declare global {
  interface Window {
    TossPayments?: Toss
  }
}
export const shop = (import.meta.env.VITE_STORE_ORIGIN as string | undefined)?.replace(/\/$/, '') || ''
export const onShop =
  !!shop &&
  shop === window.location.origin &&
  allowsStorefront(window.location.hostname, import.meta.env.VITE_FIREBASE_EMULATOR === '1') &&
  (shop.startsWith('https://') || import.meta.env.VITE_FIREBASE_EMULATOR === '1')
export async function loadOffer(): Promise<Offer> {
  if (!shop) throw Error()
  const res = await fetch(shop + '/api/commerce/offer', {
    cache: 'no-store',
    credentials: 'omit',
    signal: AbortSignal.timeout(9000),
  })
  if (!res.ok) throw Error()
  const offer = await res.json()
  if (
    !Number.isSafeInteger(offer.amount) ||
    !offer.clientKey ||
    !String(offer.policy).startsWith('https://')
  )
    throw Error()
  return offer
}
async function post<T>(action: string, body: object, uid: string): Promise<T> {
  const user = getPicbookAuth()?.currentUser
  if (!onShop || user?.uid !== uid) throw Error('구매를 시작한 계정으로 다시 로그인해 주세요.')
  const token = await user.getIdToken()
  const res = await fetch('/api/commerce/' + action, {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
    cache: 'no-store',
    redirect: 'error',
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(35000),
  })
  const result = await res.json()
  if (!res.ok) throw Error(result.message || '결제 서버 연결을 확인해 주세요.')
  if (getPicbookAuth()?.currentUser?.uid !== uid) throw Error('계정이 변경됐어요.')
  return result
}
async function sdk() {
  if (!window.TossPayments) {
    await new Promise<void>((resolve, reject) => {
      const script = document.createElement('script')
      script.src = 'https://js.tosspayments.com/v2/standard'
      script.onload = () => resolve()
      script.onerror = () => reject(Error('결제창을 불러오지 못했어요.'))
      document.head.append(script)
    })
  }
  if (!window.TossPayments) throw Error('결제창을 불러오지 못했어요.')
  return window.TossPayments
}
export async function purchase(offer: Offer, uid: string) {
  const toss = await sdk()
  const order = await post<Order>('order', { amount: offer.amount, consent: true }, uid)
  if (order.amount !== offer.amount) throw Error('결제 금액을 다시 확인해 주세요.')
  const url = shop + import.meta.env.BASE_URL + 'checkout/'
  return toss(offer.clientKey)
    .payment({ customerKey: order.customerKey })
    .requestPayment({
      method: 'CARD',
      amount: { currency: 'KRW', value: order.amount },
      orderId: order.orderId,
      orderName: offer.name,
      successUrl: url + '?result=success',
      failUrl: url + '?result=fail',
    })
}
export async function confirmPayment(params: URLSearchParams, uid: string) {
  const orderId = params.get('orderId'),
    paymentKey = params.get('paymentKey'),
    amount = Number(params.get('amount'))
  if (params.get('result') !== 'success' || !orderId || !paymentKey || !amount)
    throw Error('결제가 완료되지 않았어요.')
  return post<PaymentResult>('confirm', { orderId, paymentKey, amount }, uid)
}
export function syncOrder(orderId: string, uid: string) {
  return post<PaymentResult>('sync', { orderId }, uid)
}
