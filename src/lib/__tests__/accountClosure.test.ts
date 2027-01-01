// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from 'vitest'

const user = vi.hoisted(() => ({ uid: 'authed', isAnonymous:false, getIdToken:vi.fn(async () => 'demo-token') }))
vi.mock('../firebase', () => ({getPicbookAuth:()=>({currentUser:user})}))
vi.mock('../../state/userAccountStore', () => ({useUserAccountStore:{getState:()=>({sessionKey:user.uid})}}))
vi.mock('../../state/typingRecordStore', () => ({useTypingRecordStore:{}}))
vi.mock('../googleSignIn', () => ({verifyForLink:vi.fn()}))
const subject = {actor:'authed',target:'family',mode:'master' as const,login:'family1'}
const preview = {...subject,children:2,passes:0,nonce:'abc'}
const request = vi.fn()
beforeEach(() => {
  vi.resetModules()
  vi.stubEnv('VITE_ACCOUNT_CLOSURE_API','https://orders.bichum.net/accounts')
  vi.stubGlobal('fetch',request)
  user.uid = subject.actor
})
afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
  vi.clearAllMocks()
  localStorage.clear()
})
it('운영 연결 전에는 인증 토큰도 보내지 않는다', async () => {
  vi.stubEnv('VITE_ACCOUNT_CLOSURE_API','')
  const {closureEndpoint,previewClosure,confirmClosure}=await import('../accountClosure')
  expect(closureEndpoint('https://orders.bichum.net.example.com/accounts')).toBe('')
  expect(closureEndpoint('http://orders.bichum.net/accounts')).toBe('')
  await expect(previewClosure(subject)).rejects.toThrow()
  await expect(confirmClosure(preview,'family1','fake',()=>true)).rejects.toThrow()
  expect(user.getIdToken).not.toHaveBeenCalled()
  expect(request).not.toHaveBeenCalled()
})
it('화면과 서버의 회원이 다르거나 확인 도중 로그인이 바뀌면 삭제하지 않는다', async () => {
  const {previewClosure,confirmClosure}=await import('../accountClosure')
  request.mockResolvedValueOnce({ok:true,json:async()=>({...preview,target:'wrong'})})
  await expect(previewClosure(subject)).rejects.toThrow(/바뀌었어요/)
  user.uid='other'
  await expect(confirmClosure(preview,'family1','fake',()=>true)).rejects.toThrow(/로그인/)
  expect(request).toHaveBeenCalledTimes(1)
})
it('마스터 본인 인증 후 대상과 일회용 확인 정보만 전송한다', async () => {
  const {confirmClosure}=await import('../accountClosure')
  await expect(confirmClosure(preview,'family2','fake-secret',()=>true)).rejects.toThrow()
  await expect(confirmClosure(preview,'family1','fake-secret',()=>false)).rejects.toThrow()
  request.mockResolvedValueOnce({ok:true,json:async()=>({state:'pending'})})
  expect(await confirmClosure(preview,'family1','fake-secret',()=>true)).toBe('pending')
  expect(request).toHaveBeenCalledTimes(1)
  const [url,init]=request.mock.calls[0]
  expect(url).toBe('https://orders.bichum.net/accounts/confirm')
  expect(init.redirect).toBe('error')
  expect(JSON.parse(init.body)).toEqual({actor:'authed',target:'family',mode:'master',nonce:'abc',confirm:'family1',understood:true})
})
it('같은 기기의 다른 가족, 비회원 체험, 다른 아이디 힌트를 남겨 둔다', async () => {
  const {removeFamilyKeys}=await import('../accountClosure')
  const keep = ['picbook.review.v2:abc2:reader','picbook.review.v2:guest','malbit:child:abc2','picbook.discoveries.v1.abc2:reader','bichum:guest-save:1:lens','bichum:remember-login:v1']
  for(const k of keep) localStorage.setItem(k,'other')
  localStorage.setItem('bichum:guest-save:1:chess',JSON.stringify({owner:'abc'}))
  localStorage.setItem('bichum.hunter.session',JSON.stringify(['abc','reader',0]))
  localStorage.setItem('malbit:pending:1:abc:reader','data')
  localStorage.setItem('bichum:game-draft:2:abc:reader:chess','data')
  localStorage.setItem('picbook.review.v1:abc','old')
  localStorage.setItem('picbook.review.v2:abc:reader','school')
  removeFamilyKeys(localStorage,'abc','family1')
  expect(Object.keys(localStorage).sort()).toEqual(keep.sort())
})
