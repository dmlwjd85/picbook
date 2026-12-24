// Loaded only on request. Generate the code locally, without a tracking redirect.
import { createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { QRCodeSVG } from 'qrcode.react'

export function showQR(container, value) {
  const root = createRoot(container)
  root.render(createElement(QRCodeSVG, { value, size: 296, level: 'M', marginSize: 4, title: '동네방네 게임 주소' }))
  return root
}
