export const ALLOWED_ORIGINS = [
  'https://dmlwjd85.github.io',
  'https://bichum.net',
  'https://www.bichum.net',
]

export function corsOrigin(origin) {
  return ALLOWED_ORIGINS.includes(origin) ? origin : ''
}

export function applyCors(req, res) {
  const origin = corsOrigin(req.get('origin'))
  if (!origin) return false
  res.set('Access-Control-Allow-Origin', origin)
  res.set('Vary', 'Origin')
  res.set('Access-Control-Allow-Methods', 'GET,POST,OPTIONS')
  res.set('Access-Control-Allow-Headers', 'Authorization, Content-Type')
  res.set('Access-Control-Max-Age', '3600')
  return true
}
