import type { PaymentEvent } from './paymentEvents'

export const paymentKey = (uid: string) => 'bichum:payment-inbox:v1:' + uid + ':'
export const permission = () => window.isSecureContext && 'Notification' in window
  ? Notification.permission : 'unsupported'
export function saved(key: string) {
  try { return localStorage.getItem(key) ?? '' } catch { return '' }
}
export function save(key: string, value: string) {
  try { localStorage.setItem(key, value); return true } catch { return false }
}

async function display(title: string, body: string, tag: string, active: () => boolean) {
  const registration = 'serviceWorker' in navigator
    ? await navigator.serviceWorker.getRegistration().catch(() => undefined) : undefined
  if (!active() || permission() !== 'granted') return false
  if (registration?.active && typeof registration.showNotification === 'function') {
    await registration.showNotification(title, { body, tag, data: { type: 'bichum-payment' } })
  } else {
    const note = new Notification(title, { body, tag })
    note.onclick = () => { window.focus(); window.location.hash = 'payments'; note.close() }
  }
  return true
}

export const testPaymentNotice = (active: () => boolean) => display(
  '비춤 · 알림 테스트', '브라우저 알림이 켜졌어요. 이 알림은 결제와 무관해요.', 'bichum-payment-test', active,
)

export async function notifyPayment(uid: string, event: PaymentEvent, active: () => boolean) {
  const key = paymentKey(uid)
  const send = async () => {
    if (!active() || saved(key + 'enabled') !== 'yes' || permission() !== 'granted') return
    const sent = saved(key + 'sent').split(',').filter(Boolean)
    if (sent.includes(event.id)) return
    // No price, order reference, coupon number or family data on the lock screen.
    const shown = await display(event.kind === 'paid' ? '비춤 · 결제 확인' : '비춤 · 결제 취소 확인',
      '스마트스토어 주문 내역을 회원관리에서 확인해 주세요.', 'bichum-' + event.id,
      () => active() && saved(key + 'enabled') === 'yes')
    if (shown) save(key + 'sent', [event.id, ...sent].slice(0, 120).join(','))
  }
  if (navigator.locks) return navigator.locks.request(key + 'send', send)
  return send()
}
