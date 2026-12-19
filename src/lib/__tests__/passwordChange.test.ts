import { describe, expect, it } from 'vitest'
import { passwordChangeError, passwordChangeProblem } from '../passwordChange'

describe('password change', () => {
  it('checks the form before asking the server', () => {
    expect(passwordChangeProblem('', 'newpass12', 'newpass12')).toMatch('지금 쓰는')
    expect(passwordChangeProblem('oldpass12', 'short', 'short')).toMatch('8자')
    expect(passwordChangeProblem('oldpass12', 'newpass12', 'newpass13')).toMatch('두 번')
    expect(passwordChangeProblem('oldpass12', 'oldpass12', 'oldpass12')).toMatch('다른 비밀번호')
    expect(passwordChangeProblem('oldpass12', 'newpass12', 'newpass12')).toBeNull()
  })
  it('explains server refusals without leaking details', () => {
    expect(passwordChangeError({ code: 'auth/invalid-credential' })).toMatch('맞지 않아요')
    expect(passwordChangeError({ code: 'auth/wrong-password' })).toMatch('맞지 않아요')
    expect(passwordChangeError({ code: 'auth/too-many-requests' })).toMatch('잠시 후')
    expect(passwordChangeError({ code: 'auth/requires-recent-login' })).toMatch('다시 로그인')
    expect(passwordChangeError(new Error('boom'))).toMatch('바꾸지 못했어요')
    expect(passwordChangeError(null)).toMatch('바꾸지 못했어요')
  })
})
