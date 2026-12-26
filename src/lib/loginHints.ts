import { normalizeLoginId, validateLoginId } from './accountRules'

// Wordverse only writes this key when a parent opts in after a successful login.
const wordverseKey = 'bichum:remember-login:v1'

export function maskedId(id: string) {
  return id.slice(0, 2) + '•'.repeat(id.length >= 6 ? id.length - 3 : id.length - 2) +
    (id.length >= 6 ? id.slice(-1) : '')
}

export function rememberedIds(accounts: { loginId: string; lastLoginAt: string }[]) {
  const ids = new Set<string>()
  function add(raw: unknown) {
    if (typeof raw === 'string' && !validateLoginId(raw)) ids.add(normalizeLoginId(raw))
  }
  try {
    add(localStorage.getItem(wordverseKey))
  } catch { /* Browser storage can be disabled. */ }
  for (const acc of [...accounts].sort((a, b) => String(b.lastLoginAt).localeCompare(String(a.lastLoginAt)))) {
    add(acc.loginId)
  }
  return [...ids]
}

export function googleOnly(id: string) {
  return /^g-[a-f0-9]{12}$/.test(id)
}
