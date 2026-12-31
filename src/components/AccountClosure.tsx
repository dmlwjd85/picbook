import { useEffect, useRef, useState } from 'react'
import { confirmClosure, endpoint, forgetFamily, previewClosure, type Outcome, type Preview, type Subject } from '../lib/accountClosure'
import { getPicbookAuth } from '../lib/firebase'
import { googleOnly } from '../lib/loginHints'
import { googleError, hasGoogle } from '../lib/googleSignIn'
import { passwordChangeError } from '../lib/passwordChange'
import './AccountClosure.css'

type Props = Subject & { protectedAccount?: boolean; onFinish?: (result:Outcome) => void }
export default function AccountClosure({protectedAccount, onFinish, ...subject}: Props) {
  const {actor, target, mode, login} = subject
  const master = mode === 'master'
  const title = master ? '회원 삭제' : '회원 탈퇴'
  const identifier = googleOnly(login) ? 'Google 회원 번호' : '비춤 아이디'
  const blocked = protectedAccount || (master && actor === target)
  const [preview, setPreview] = useState<Preview>()
  const [busy, setBusy] = useState(false)
  const [typed, setTyped] = useState('')
  const [consent, setConsent] = useState(false)
  const [password, setPassword] = useState('')
  const [message, setMessage] = useState('')
  const mounted = useRef(true)
  const working = useRef(false)
  const panel = useRef<HTMLDivElement>(null)
  const user = getPicbookAuth()?.currentUser
  const withPassword = user?.providerData.some(p => p.providerId === 'password')
  const ready = !busy && consent && !!login && typed === login
  useEffect(() => {
    mounted.current = true
    return () => { mounted.current = false }
  }, [])
  useEffect(() => { if (preview) panel.current?.focus() },[preview])
  function reset() {
    setPreview(undefined)
    setMessage('')
    setTyped('')
    setConsent(false)
    setPassword('')
  }
  async function open() {
    if (working.current || !endpoint || blocked) return
    working.current = true
    setBusy(true)
    reset()
    try { setPreview(await previewClosure(subject)) }
    catch (e) { setMessage(e instanceof Error ? e.message : '회원 정보를 확인할 수 없어요.') }
    finally { working.current = false; setBusy(false) }
  }
  async function finish(google: boolean) {
    if (working.current || !preview || !ready || blocked) return
    working.current = true
    setBusy(true)
    setMessage('')
    setPassword('')
    try {
      const state = await confirmClosure(preview,typed,google ? null : password,() => mounted.current)
      if (master) onFinish?.(state)
      else await forgetFamily(target, login, state)
    } catch (e) {
      const code = (e as {code?:string})?.code
      if (!code) reset()
      setMessage(code === 'auth/user-mismatch' ? '지금 로그인한 계정으로 확인해 주세요.' :
        code ? (google ? googleError(e) : passwordChangeError(e)) :
        e instanceof Error ? e.message : '처리 상태를 확인해 주세요.')
    } finally { working.current = false; setBusy(false) }
  }
  return (
    <div className="closure-box" role="region" aria-label={title} aria-busy={busy}>
      <div className="closure-top">
        <h3>{title}</h3>
        {!endpoint && !blocked && <span>준비 중</span>}
      </div>
      {blocked ? <p>마스터 계정은 보호되어 있어요. 이 화면에서 삭제할 수 없어요.</p> : <>
        <p>{master ? '이 가족의 비춤 통합 계정과 모든 아이의 기록이 함께 삭제돼요.' :
          '탈퇴하면 이 계정에 등록한 모든 아이의 기록이 함께 사라져요.'}</p>
        {!master && <p><a className="font-bold underline" href="#growth">탈퇴 전에 아이별 성장 기록 PDF 받기</a></p>}
        {!endpoint && <p>아직 {title}를 신청할 수 없어요. 계정과 기록은 그대로 유지돼요.</p>}
        {!preview ? <button type="button" disabled={!endpoint || busy || !login} className="closure-start" onClick={open}>
          {busy ? '회원 확인 중…' : title + ' 전 확인하기'}</button> :
          <div ref={panel} tabIndex={-1} className="closure-review">
            <strong>{identifier} · {preview.login}</strong>
            <p>아이 {preview.children}명 · 이용권 기록 {preview.passes}건</p>
            <ul>
              <li>모든 아이의 어휘 진도, 픽쳐북 기록, 놀이터와 캐치헌터 기록, 공개 랭킹을 복구할 수 없어요.</li>
              <li>남은 별과 이용권은 사라져요. 자동 환불되지 않으니 환불이 필요하면 먼저 처리해 주세요.</li>
              <li>법령상 보관할 거래 자료는 남아요. Google 계정과 별도 게임 계정은 유지돼요.</li>
            </ul>
            <label className="closure-check"><input type="checkbox" checked={consent} disabled={busy}
              onChange={e=>setConsent(e.target.checked)} />가족 전체의 기록이 삭제되는 것을 확인했어요.</label>
            <label>위 {identifier}를 그대로 입력해 주세요
              <input type="text" autoComplete="off" autoCapitalize="none" spellCheck={false} disabled={busy}
                value={typed} onChange={e=>setTyped(e.target.value)} /></label>
            {withPassword && <label>{master ? '마스터 본인 비밀번호' : '현재 비밀번호'}
              <input type="password" autoComplete="current-password" disabled={busy} value={password}
                onChange={e=>setPassword(e.target.value)} /></label>}
            <small>5분 안에 {master ? '마스터 본인' : '본인'} 인증을 마치면 바로 삭제돼요.</small>
            <div className="closure-actions">
              <button type="button" disabled={busy} onClick={reset}>취소</button>
              {withPassword && <button type="button" className="closure-submit" disabled={!ready || !password}
                onClick={()=>finish(false)}>{title} 확정</button>}
              {hasGoogle(user) && <button type="button" className="closure-submit" disabled={!ready}
                onClick={()=>finish(true)}>Google로 확인하고 {title}</button>}
            </div>
            {busy && <p role="status">본인 확인과 삭제를 처리 중이에요. 잠시 기다려 주세요.</p>}
          </div>}
      </>}
      {message && <p role="alert">{message}</p>}
    </div>
  )
}
