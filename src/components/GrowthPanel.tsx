import { useEffect, useRef, useState } from 'react'
import { doc, getDocFromServer } from 'firebase/firestore'
import { Link } from 'react-router-dom'
import { activeChild, readers, type Reader } from '../lib/familyProfile'
import { getPicbookAuth, getPicbookFirestore } from '../lib/firebase'
import './GrowthPanel.css'

function signedIn(uid: string) {
  const user = getPicbookAuth()?.currentUser
  return user?.uid === uid && !user.isAnonymous
}

async function family(uid: string) {
  const db = await getPicbookFirestore()
  if (!db || !signedIn(uid)) throw Error('account')
  const snapshot = await getDocFromServer(doc(db, 'users', uid))
  if (!signedIn(uid) || !snapshot.exists() || snapshot.metadata.hasPendingWrites) throw Error('unsaved')
  return snapshot.data()
}

export default function GrowthPanel({ uid }: { uid: string }) {
  const root = useRef<HTMLElement>(null)
  const [children, setChildren] = useState<Reader[]>()
  const [id, select] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [version, refresh] = useState(0)
  const [file, setFile] = useState<{ name: string; url: string; note: string }>()
  const child = children?.find((c) => c.id === id)
  useEffect(() => {
    let active = true
    if (location.hash === '#growth') root.current?.scrollIntoView({ block: 'center' })
    void family(uid)
      .then((data) => {
        if (!active) return
        const list = readers(data.wordverseV1)
        setChildren(list)
        const current = activeChild(uid)
        select(list.find((c) => c.id === current)?.id ?? (list.length === 1 ? list[0].id : ''))
      })
      .catch(() => {
        if (active) setError('아이 목록을 불러올 수 없어요. 연결을 확인해 주세요.')
      })
    return () => {
      active = false
    }
  }, [uid, version])
  useEffect(
    () => () => {
      if (file) URL.revokeObjectURL(file.url)
    },
    [file],
  )

  async function download() {
    if (!child || busy) return
    setBusy(true)
    setError('')
    setFile(undefined)
    try {
      const [{ growthRecord, growthFilename }, { growthPdf }, data] = await Promise.all([
        import('../lib/growthRecord'),
        import('../lib/growthPdf'),
        family(uid),
      ])
      const record = growthRecord(data, child)
      const date = new Date(Date.now() + 9 * 3600000).toISOString().slice(0, 10)
      const blob = await growthPdf(record, date)
      if (!root.current || !signedIn(uid)) throw Error('account')
      const name = growthFilename(child.name, date)
      const url = URL.createObjectURL(blob)
      setFile({
        name,
        url,
        note: child.name + ' · ' + record.completed + '일 완료 · 모은 별 ' + record.stars.length + '개',
      })
      const a = document.createElement('a')
      a.href = url
      a.download = name
      document.body.append(a)
      a.click()
      a.remove()
    } catch {
      setError('최신 기록을 PDF로 만들지 못했어요. 연결과 아이 정보를 확인한 뒤 다시 시도해 주세요.')
    } finally {
      setBusy(false)
    }
  }
  return (
    <section className="growth" id="growth" ref={root} aria-labelledby="growth-title">
      <svg viewBox="0 0 120 64" aria-hidden="true">
        <path d="M4 48 38 18 80 37 108 10" fill="none" stroke="#a3d2fd" strokeDasharray="3 4" />
        {['4 48', '38 18', '80 37', '108 10'].map((pos, i) => (
          <path
            key={pos}
            transform={'translate(' + pos + ') scale(' + (i === 1 ? 1.7 : 1) + ')'}
            fill={['#78edce', '#ffe097', '#c1acff', '#ffabb5'][i]}
            d="M0 -9Q1 0 8 0Q1 1 0 9Q-1 1 -8 0Q-1 0 0 -9"
          />
        ))}
      </svg>
      <h2 id="growth-title">아이별 성장 기록</h2>
      <p>
        어휘 진도와 배운 낱말, 모은 별을 담아요.
        <br />
        놀이터 코인 잔액도 따로 볼 수 있어요.
      </p>
      {children && !children.length ? (
        <p>
          아직 등록한 아이가 없어요. <Link to="/together">아이 추가하기</Link>
        </p>
      ) : children ? (
        <div className="growth-actions">
          <select
            aria-label="성장 기록을 받을 아이"
            value={id}
            disabled={busy}
            onChange={(e) => {
              select(e.target.value)
              setError('')
              setFile(undefined)
            }}
          >
            <option value="" disabled>
              아이를 골라 주세요
            </option>
            {children.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          <button type="button" disabled={!child || busy} onClick={download}>
            {busy ? '기록을 담고 있어요…' : '성장 기록 PDF 받기'}
          </button>
        </div>
      ) : (
        !error && <p>아이 목록을 불러오고 있어요…</p>
      )}
      <div role="status">
        {error ? (
          <p>
            {error}{' '}
            <button
              type="button"
              onClick={() => {
                setError('')
                setChildren(undefined)
                refresh((v) => v + 1)
              }}
            >
              목록 새로고침
            </button>
          </p>
        ) : file ? (
          <p>
            {file.note}{' '}
            <a
              href={file.url}
              download={file.name}
              onClick={(e) => {
                if (!signedIn(uid)) e.preventDefault()
              }}
            >
              다시 받기
            </a>
          </p>
        ) : (
          !!children?.length && (
            <small>계정에 저장된 기록만 담아요. 공용 기기에 파일이 남지 않도록 주의해 주세요.</small>
          )
        )}
      </div>
    </section>
  )
}
