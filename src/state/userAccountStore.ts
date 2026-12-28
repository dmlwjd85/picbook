import { chooseReader } from '../lib/familyProfile'
import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import { PERSIST_V1, migratePassthrough } from './persistVersion'
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
} from 'firebase/auth'
import {
  createCloudUser,
  noteGuestLogin,
  fetchCloudUser,
  fetchIsAdmin,
  isCloudSyncEnabled,
  pushCloudUser,
  type CloudUserDoc,
} from '../lib/accountCloudSync'
import {
  loginIdToEmail,
  normalizeLoginId,
  validateLoginId,
  validateNickname,
  validatePassword,
} from '../lib/accountRules'
import { getPicbookAuth, isFirebaseEnabled } from '../lib/firebase'
import { importCloudMasterData } from '../lib/importCloudMasterData'
import { fetchPasses, redeemPassKey, type RedeemResult } from '../lib/passes'
import { hashLocalPassword, verifyLocalPassword } from '../lib/passwordHash'
import { usePicbookSceneEditStore } from './picbookSceneEditStore'
import { usePicbookTimelineStore } from './picbookTimelineStore'

/** v1(이름+6자리 비밀번호)과 구조가 달라 새 키를 쓴다 */
const STORAGE_KEY = 'picbook.accounts.v2'

export type UserAccount = {
  /** Firebase Auth uid. 체험 모드(Firebase 미설정)는 `local:아이디` */
  uid: string
  loginId: string
  /** 닉네임 — 책장·랭킹에 표시 */
  name: string
  unlockedIds: string[]
  createdAt: string
  lastLoginAt: string
  /** 체험 모드 전용. Firebase 사용 시 비밀번호는 Firebase Auth만 보관한다. */
  localPasswordHash?: string
}

export type AuthResult = { ok: true } | { ok: false; error: string }

type UserAccountStore = {
  accounts: Record<string, UserAccount>
  /** 현재 로그인한 계정의 uid */
  sessionKey: string | null
  /** 관리자 여부 — 로그인할 때마다 서버(admins/{uid})에서 확인한다. 저장하지 않는다 */
  isAdmin: boolean
  /** 보유 이용권(분류 id 또는 'all') — 로그인할 때마다 서버에서 읽는다. 저장하지 않는다 */
  passes: string[]
  getActiveAccount: () => UserAccount | null
  register: (loginId: string, nickname: string, password: string) => Promise<AuthResult>
  login: (loginId: string, password: string) => Promise<AuthResult>
  logout: () => Promise<void>
  /** 앱 시작 시 Firebase 로그인 상태와 세션을 맞춘다 */
  syncAuthSession: () => Promise<void>
  /** 이용권 코드 등록 */
  redeemPass: (rawKey: string) => Promise<RedeemResult>
  isUnlocked: (bookId: string) => boolean
  unlock: (bookId: string) => void
  /** 서재·연출을 클라우드에 올림 */
  pushCloudSnapshot: () => Promise<void>
}

function authErrorMessage(e: unknown): string {
  const code = (e as { code?: string } | null)?.code ?? ''
  switch (code) {
    case 'auth/email-already-in-use':
      return '이미 사용 중인 아이디입니다. 다른 아이디를 골라 주세요.'
    case 'auth/invalid-credential':
    case 'auth/user-not-found':
    case 'auth/wrong-password':
    case 'auth/invalid-email':
      return '아이디 또는 비밀번호가 맞지 않습니다.'
    case 'auth/weak-password':
      return '비밀번호가 너무 쉽습니다. 더 길게 만들어 주세요.'
    case 'auth/too-many-requests':
      return '시도가 너무 많습니다. 잠시 후 다시 해 주세요.'
    case 'auth/network-request-failed':
      return '인터넷 연결을 확인해 주세요.'
    case 'auth/operation-not-allowed':
      return '회원가입이 아직 열려 있지 않습니다. (Firebase 콘솔에서 이메일/비밀번호 로그인을 켜 주세요)'
    default:
      console.warn('[비춤 픽쳐북] 인증 오류', e)
      return '처리하지 못했습니다. 잠시 후 다시 시도해 주세요.'
  }
}

function isLocalUid(uid: string): boolean {
  return uid.startsWith('local:')
}

/** 클라우드 회원 문서를 로컬 계정으로 반영하고 연출 데이터를 병합 */

function accountFromCloud(
  uid: string,
  cloud: CloudUserDoc,
  local: UserAccount | undefined,
  now: string,
): UserAccount {
  return {
    uid,
    loginId: cloud.loginId || local?.loginId || '',
    name: cloud.nickname || local?.name || '',
    unlockedIds: [...new Set([...(local?.unlockedIds ?? []), ...cloud.unlockedIds])],
    createdAt: cloud.createdAt || local?.createdAt || now,
    lastLoginAt: now,
  }
}

export const useUserAccountStore = create<UserAccountStore>()(
  persist(
    (set, get) => ({
      accounts: {},
      sessionKey: null,
      isAdmin: false,
      passes: [],

      getActiveAccount: () => {
        const key = get().sessionKey
        if (!key) return null
        return get().accounts[key] ?? null
      },

      register: async (rawLoginId, rawNickname, password) => {
        const invalid =
          validateLoginId(rawLoginId) ?? validateNickname(rawNickname) ?? validatePassword(password)
        if (invalid) return { ok: false, error: invalid }
        const loginId = normalizeLoginId(rawLoginId)
        const nickname = rawNickname.trim()
        const now = new Date().toISOString()

        if (!isFirebaseEnabled()) {
          const uid = `local:${loginId}`
          if (get().accounts[uid]) return { ok: false, error: '이미 사용 중인 아이디입니다.' }
          const account: UserAccount = {
            uid,
            loginId,
            name: nickname,
            unlockedIds: [],
            createdAt: now,
            lastLoginAt: now,
            localPasswordHash: await hashLocalPassword(password),
          }
          set((s) => ({ accounts: { ...s.accounts, [uid]: account }, sessionKey: uid }))
          return { ok: true }
        }

        const auth = getPicbookAuth()
        if (!auth) return { ok: false, error: 'Firebase에 연결하지 못했습니다.' }
        let uid: string
        try {
          const cred = await createUserWithEmailAndPassword(auth, loginIdToEmail(loginId), password)
          uid = cred.user.uid
          await updateProfile(cred.user, { displayName: nickname })
        } catch (e) {
          return { ok: false, error: authErrorMessage(e) }
        }
        try {
          await createCloudUser(uid, { loginId, nickname, createdAt: now }, true)
        } catch (e) {
          // 계정은 만들어졌으므로 로그인은 유지한다 — 회원 문서는 다음 로그인 때 다시 만든다
          console.warn('[비춤 픽쳐북] 회원 문서 생성 실패', e)
        }
        const account: UserAccount = {
          uid,
          loginId,
          name: nickname,
          unlockedIds: [],
          createdAt: now,
          lastLoginAt: now,
        }
        set((s) => ({ accounts: { ...s.accounts, [uid]: account }, sessionKey: uid, isAdmin: false, passes: [] }))
        return { ok: true }
      },

      login: async (rawLoginId, password) => {
        const loginId = normalizeLoginId(rawLoginId)
        if (!loginId) return { ok: false, error: '아이디를 입력해 주세요.' }
        if (!password) return { ok: false, error: '비밀번호를 입력해 주세요.' }
        const now = new Date().toISOString()

        const loginLocal = async (): Promise<AuthResult | null> => {
          const uid = `local:${loginId}`
          const account = get().accounts[uid]
          if (!account) return null
          if (!(await verifyLocalPassword(loginId, password, account.localPasswordHash))) {
            return { ok: false, error: '아이디 또는 비밀번호가 맞지 않습니다.' }
          }
          set((s) => ({
            sessionKey: uid,
            accounts: { ...s.accounts, [uid]: { ...account, lastLoginAt: now } },
            isAdmin: false,
            passes: [],
          }))
          return { ok: true }
        }

        if (!isFirebaseEnabled()) {
          return (await loginLocal()) ?? { ok: false, error: '아이디 또는 비밀번호가 맞지 않습니다.' }
        }

        const auth = getPicbookAuth()
        if (!auth) return { ok: false, error: 'Firebase에 연결하지 못했습니다.' }
        let uid: string
        let displayName: string
        try {
          const cred = await signInWithEmailAndPassword(auth, loginIdToEmail(loginId), password)
          uid = cred.user.uid
          displayName = cred.user.displayName ?? loginId
        } catch (e) {
          // 예전 기기 안 계정(이름+비밀번호)은 Firebase에 없으므로, 실패한 뒤에만 로컬로 시도한다
          const local = await loginLocal()
          if (local) return local
          return { ok: false, error: authErrorMessage(e) }
        }

        let cloud: CloudUserDoc | null = null
        try {
          cloud = await fetchCloudUser(uid)
          if (!cloud) {
            await createCloudUser(uid, { loginId, nickname: displayName, createdAt: now })
            cloud = await fetchCloudUser(uid)
          }
        } catch (e) {
          console.warn('[비춤 픽쳐북] 회원 정보 불러오기 실패', e)
        }

        const local = get().accounts[uid]
        const account: UserAccount = cloud
          ? accountFromCloud(uid, cloud, local, now)
          : {
              uid,
              loginId,
              name: local?.name ?? displayName,
              unlockedIds: local?.unlockedIds ?? [],
              createdAt: local?.createdAt ?? now,
              lastLoginAt: now,
            }
        const [isAdmin, passes] = await Promise.all([fetchIsAdmin(uid), fetchPasses(uid)])
        if (auth.currentUser?.uid !== uid) return { ok: false, error: '로그인 계정이 변경되었어요.' }
        await noteGuestLogin(uid).catch(() => {})
        if (auth.currentUser?.uid !== uid) return { ok: false, error: '로그인 계정이 변경되었어요.' }
        if (cloud) importCloudMasterData(cloud)
        set((s) => ({ accounts: { ...s.accounts, [uid]: account }, sessionKey: uid, isAdmin, passes }))
        await get().pushCloudSnapshot()
        return { ok: true }
      },

      logout: async () => {
        const uid=get().sessionKey
        if (uid) chooseReader(uid)
        set({ sessionKey: null, isAdmin: false, passes: [] })
        const auth = getPicbookAuth()
        if (auth) await signOut(auth).catch(() => {})
      },

      syncAuthSession: async () => {
        const auth = getPicbookAuth()
        if (!auth) return
        await auth.authStateReady()
        const user = auth.currentUser
        const sessionKey = get().sessionKey
        if (!user) {
          // 다른 탭에서 로그아웃했거나 로그인 정보가 지워진 경우.
          // 기기 안 계정(체험·이전된 예전 계정)은 Firebase 세션이 없어도 유지한다.
          if (sessionKey && !isLocalUid(sessionKey)) set({ sessionKey: null, isAdmin: false, passes: [] })
          return
        }
        // 이전 계정의 화면에 새 계정의 권한이나 이용권이 노출되지 않게 함께 반영한다.
        if (sessionKey !== user.uid) set({ sessionKey: null, isAdmin: false, passes: [] })
        const [isAdmin, passes] = await Promise.all([fetchIsAdmin(user.uid), fetchPasses(user.uid)])
        if (auth.currentUser?.uid !== user.uid) return
        if (get().sessionKey === user.uid && get().accounts[user.uid]) {
          set({ isAdmin, passes })
          return
        }
        const now = new Date().toISOString()
        const cloud = await fetchCloudUser(user.uid).catch(() => null)
        if (auth.currentUser?.uid !== user.uid) return
        if (!cloud) {
          set({ sessionKey: null, isAdmin: false, passes: [] })
          await signOut(auth).catch(() => {})
          return
        }
        importCloudMasterData(cloud)
        const account = accountFromCloud(user.uid, cloud, get().accounts[user.uid], now)
        set((s) => ({ accounts: { ...s.accounts, [user.uid]: account }, sessionKey: user.uid, isAdmin, passes }))
      },

      redeemPass: async (rawKey) => {
        const uid = get().sessionKey
        if (!uid) return { ok: false, error: '먼저 로그인해 주세요.' }
        const result = await redeemPassKey(uid, rawKey)
        if (result.ok) set((s) => ({ passes: [...new Set([...s.passes, result.pass])] }))
        return result
      },

      isUnlocked: (bookId) => {
        const acc = get().getActiveAccount()
        return acc?.unlockedIds.includes(bookId) ?? false
      },

      unlock: (bookId) => {
        const key = get().sessionKey
        if (!key) return
        set((s) => {
          const acc = s.accounts[key]
          if (!acc || acc.unlockedIds.includes(bookId)) return s
          return {
            accounts: {
              ...s.accounts,
              [key]: { ...acc, unlockedIds: [...acc.unlockedIds, bookId] },
            },
          }
        })
        void get().pushCloudSnapshot()
      },

      pushCloudSnapshot: async () => {
        if (!isCloudSyncEnabled()) return
        const acc = get().getActiveAccount()
        const auth = getPicbookAuth()
        if (!acc || !auth || auth.currentUser?.uid !== acc.uid) return
        await pushCloudUser(acc.uid, {
          unlockedIds: acc.unlockedIds,
          timelines: usePicbookTimelineStore.getState().byBook,
          sceneEditsByBook: usePicbookSceneEditStore.getState().editsByBook,
        })
      },
    }),
    {
      name: STORAGE_KEY,
      version: PERSIST_V1,
      migrate: migratePassthrough,
      storage: createJSONStorage(() => localStorage),
      partialize: (s) => ({ accounts: s.accounts, sessionKey: s.sessionKey }),
    },
  ),
)
