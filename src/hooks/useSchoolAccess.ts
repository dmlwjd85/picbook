import { createContext, useContext } from 'react'
import type { Access } from '../lib/classroom'

type State = { access?: Access | null; error?: boolean; retry: () => void }
export const SchoolContext = createContext<State>({ retry: () => {} })
export function useSchoolAccess() {
  return useContext(SchoolContext)
}
