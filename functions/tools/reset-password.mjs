// 비밀번호를 잊은 회원을 위해 운영자가 직접 실행하는 도구.
// 가입할 때 실제 이메일을 받지 않아서 "메일로 재설정"이 불가능하다. 그래서 운영자가 본인 확인을 한 뒤
// 임시 비밀번호를 만들어 전달하고, 회원은 로그인해서 [내 기록 > 비밀번호 바꾸기]로 직접 바꾼다.
//
//   확인만(아무것도 바꾸지 않음):  GCLOUD_PROJECT=picbook-app-f0ce0 node functions/tools/reset-password.mjs <아이디>
//   임시 비밀번호로 교체:          GCLOUD_PROJECT=picbook-app-f0ce0 node functions/tools/reset-password.mjs <아이디> --apply
//
// 아이 이름과 학습 내용은 읽어도 화면에 내보내지 않는다. 임시 비밀번호는 터미널에 한 번만 보이고 어디에도 저장하지 않는다.
import { randomInt } from 'node:crypto'
import { resolve } from 'node:path'

// src/lib/accountRules.ts와 같은 규칙. 시험(functions/test/reset-password.test.mjs)이 두 곳이 같은지 확인한다.
export const LOGIN_EMAIL_DOMAIN = 'picbook.example.com'
export const loginEmail = (loginId) => String(loginId).trim().toLowerCase() + '@' + LOGIN_EMAIL_DOMAIN

// 헷갈리는 글자(0/O, 1/l/I)를 뺀 12자. 전화나 쪽지로 전해도 틀리지 않게.
const letters = 'abcdefghjkmnpqrstuvwxyz23456789'
export const temporaryPassword = () =>
  Array.from({ length: 12 }, () => letters[randomInt(letters.length)]).join('')

/**
 * @returns 찾은 계정의 요약. apply가 참이면 password에 임시 비밀번호가 담긴다.
 */
export async function reset({ auth, db, loginId, apply = false }) {
  if (!/^[a-z0-9]{4,16}$/.test(String(loginId).trim().toLowerCase())) throw Error('아이디 형식이 아니에요.')
  const user = await auth.getUserByEmail(loginEmail(loginId)).catch((error) => {
    if (error?.code === 'auth/user-not-found') throw Error('그런 아이디의 회원이 없어요.')
    throw error
  })
  // 관리자 계정은 권한이 커서 이 도구로 바꾸지 않는다. Firebase 콘솔에서 소유자가 직접 처리한다.
  if ((await db.doc('admins/' + user.uid).get()).exists)
    throw Error('관리자 계정은 이 도구로 바꾸지 않아요. Firebase 콘솔에서 직접 처리해 주세요.')
  const profile = (await db.doc('users/' + user.uid).get()).data() || {}
  const children = Object.values(profile.wordverseV1 || {}).filter(
    (child) => child && typeof child === 'object',
  ).length
  const passes = (await db.collection('users/' + user.uid + '/passes').select().get()).size
  const summary = {
    uid: user.uid,
    loginId: String(profile.loginId || loginId),
    joined: user.metadata.creationTime || '',
    lastLogin: user.metadata.lastSignInTime || '',
    children,
    passes,
    password: '',
  }
  if (!apply) return summary
  const password = temporaryPassword()
  await auth.updateUser(user.uid, { password })
  // 이미 로그인해 있던 기기는 모두 다시 로그인해야 한다(잃어버린 기기나 남이 쓰던 기기 포함).
  await auth.revokeRefreshTokens(user.uid)
  return { ...summary, password }
}

if (process.argv[1] && resolve(process.argv[1]) === resolve(import.meta.dirname, 'reset-password.mjs')) {
  const args = process.argv.slice(2)
  const loginId = args.find((arg) => !arg.startsWith('--'))
  const apply = args.includes('--apply')
  const projectId = process.env.GCLOUD_PROJECT
  const local = process.env.FIREBASE_AUTH_EMULATOR_HOST && process.env.FIRESTORE_EMULATOR_HOST
  if (!loginId) {
    console.error('아이디를 알려 주세요. 예: node functions/tools/reset-password.mjs kim1234')
    process.exit(2)
  }
  if (local ? projectId !== 'demo-wordverse' : projectId !== 'picbook-app-f0ce0') {
    console.error('GCLOUD_PROJECT=picbook-app-f0ce0 를 앞에 붙여 실행해 주세요.')
    process.exit(2)
  }
  const korean = (time) =>
    time ? new Date(time).toLocaleString('ko-KR', { timeZone: 'Asia/Seoul' }) + ' (한국 시간)' : '없음'
  const { initializeApp, deleteApp } = await import('firebase-admin/app')
  const { getAuth } = await import('firebase-admin/auth')
  const { getFirestore } = await import('firebase-admin/firestore')
  const app = initializeApp({ projectId })
  try {
    const found = await reset({ auth: getAuth(app), db: getFirestore(app), loginId, apply })
    console.log('아이디        ', found.loginId)
    console.log('가입          ', korean(found.joined))
    console.log('최근 로그인   ', korean(found.lastLogin))
    console.log('아이 프로필   ', found.children + '명')
    console.log('이용권 기록   ', found.passes + '건')
    if (apply) {
      console.log('\n임시 비밀번호 ', found.password)
      console.log('· 본인에게만, 다른 사람이 볼 수 없는 방법으로 전해 주세요.')
      console.log('· 로그인한 뒤 [내 기록 > 비밀번호 바꾸기]에서 바로 바꾸도록 안내해 주세요.')
      console.log('· 이 회원은 모든 기기에서 다시 로그인해야 해요.')
    } else {
      console.log('\n아무것도 바꾸지 않았어요. 위 정보로 본인이 맞는지 확인한 뒤 --apply를 붙여 다시 실행하세요.')
    }
  } catch (error) {
    console.error(error.message)
    process.exitCode = 1
  } finally {
    await deleteApp(app)
  }
}
