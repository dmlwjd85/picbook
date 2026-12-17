import { useEffect, useState, type ReactNode } from 'react'
import { observeSchool, type Access } from '../lib/classroom'
import { useUserAccountStore } from '../state/userAccountStore'

import { SchoolContext } from '../hooks/useSchoolAccess'

export function SchoolProvider({ children, restoring = false }: { children: ReactNode; restoring?: boolean }) {
  const uid = useUserAccountStore((s) => (restoring ? null : s.sessionKey))
  const [result, set] = useState<{ uid: string; access?: Access | null; error?: boolean }>()
  const [nonce, retry] = useState(0)
  useEffect(() => {
    if (!uid || uid.startsWith('local:')) return
    return observeSchool(
      uid,
      (access) => set({ uid, access }),
      () => set({ uid, error: true }),
    )
  }, [uid, nonce])
  const value = uid && result?.uid === uid ? result : undefined
  return (
    <SchoolContext.Provider
      value={{
        ...value,
        retry: () => {
          set(undefined)
          retry((n) => n + 1)
        },
      }}
    >
      {children}
    </SchoolContext.Provider>
  )
}
