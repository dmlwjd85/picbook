import { EmailAuthProvider, reauthenticateWithCredential, updatePassword } from 'firebase/auth'
import { validatePassword } from './accountRules'
import { getPicbookAuth } from './firebase'

/** 입력만 보고 알 수 있는 문제. 문제가 없으면 null */
export function passwordChangeProblem(current: string, next: string, again: string): string | null {
  if (!current) return '지금 쓰는 비밀번호를 입력해 주세요.'
  const invalid = validatePassword(next)
  if (invalid) return invalid
  if (next !== again) return '새 비밀번호를 두 번 똑같이 입력해 주세요.'
  if (next === current) return '지금 쓰는 비밀번호와 다른 비밀번호로 정해 주세요.'
  return null
}

export function passwordChangeError(error: unknown): string {
  switch ((error as { code?: string } | null)?.code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-mismatch':
      return '지금 쓰는 비밀번호가 맞지 않아요.'
    case 'auth/weak-password':
      return '비밀번호가 너무 쉬워요. 더 길게 만들어 주세요.'
    case 'auth/too-many-requests':
      return '시도가 너무 많아요. 잠시 후 다시 해 주세요.'
    case 'auth/network-request-failed':
      return '인터넷 연결을 확인해 주세요.'
    case 'auth/requires-recent-login':
    case 'auth/user-token-expired':
      return '다시 로그인한 뒤에 바꿔 주세요.'
    default:
      return '비밀번호를 바꾸지 못했어요. 잠시 후 다시 시도해 주세요.'
  }
}

/**
 * 로그인한 본인이 비밀번호를 바꾼다. 지금 쓰는 비밀번호를 다시 확인한 뒤에만 바뀐다.
 * 비밀번호는 Firebase 인증에만 저장하고 우리 DB에는 남기지 않는다.
 * 성공하면 null, 실패하면 보여 줄 안내문을 돌려준다.
 */
export async function changePassword(uid: string, current: string, next: string): Promise<string | null> {
  const user = getPicbookAuth()?.currentUser
  if (!user?.email || user.uid !== uid) return '다시 로그인한 뒤에 바꿔 주세요.'
  try {
    await reauthenticateWithCredential(user, EmailAuthProvider.credential(user.email, current))
    await updatePassword(user, next)
    return null
  } catch (error) {
    return passwordChangeError(error)
  }
}
