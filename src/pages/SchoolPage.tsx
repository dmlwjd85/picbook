import ReviewPage from './ReviewPage'
import { useEffect, useState, type FormEvent } from 'react'
import { Link, Route, Routes } from 'react-router-dom'
import SchoolFrame from '../components/SchoolFrame'
import { useSchoolAccess } from '../hooks/useSchoolAccess'
import { PlayErrorBoundary } from '../components/PlayErrorBoundary'
import { BookGroups } from '../components/site/BookGroups'
import { BookCard } from '../components/site/BookCard'
import { getEditableCatalogItems } from '../data/picbookCatalog'
import { useUserAccountStore } from '../state/userAccountStore'
import { joinRoom, schoolProgress, type Access } from '../lib/classroom'
import { loadReaders } from '../lib/familyCloud'
import { activeChild, chooseReader, type Reader } from '../lib/familyProfile'
import { when } from '../lib/membership'
import { wordverseHome, wordverseTrial } from '../lib/trial'
import PlayPage from './PlayPage'
import MyPage from './MyPage'
import './Together.css'
import './School.css'

function Samples() {
  return (
    <div className="sc-samples">
      <p>로그인 없이 먼저 해 볼까요?</p>
      <a href={wordverseTrial + '&school=1'}>비춤 어휘 체험하기 →</a>
      <Link to="/school/trial/">비춤 픽쳐북 체험하기 →</Link>
    </div>
  )
}
function Join({ uid, name }: { uid: string; name: string }) {
  const [options, setOptions] = useState<Reader[]>()
  const [child, choose] = useState('')
  const [message, note] = useState('')
  const [pending, wait] = useState(false)
  useEffect(() => {
    let live = true
    void loadReaders(uid)
      .then((list) => {
        if (!live) return
        setOptions(list)
        choose(list.find((r) => r.id === activeChild(uid))?.id ?? list[0]?.id ?? '')
      })
      .catch(() => {
        if (live) note('프로필을 불러오지 못했어요. 다시 열어 주세요.')
      })
    return () => {
      live = false
    }
  }, [uid])
  async function register(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const data = new FormData(e.currentTarget)
    wait(true)
    note('')
    try {
      await joinRoom(uid, String(data.get('code')), child, String(data.get('nickname') ?? ''))
    } catch (err) {
      note(
        err instanceof Error && /[가-힣]/.test(err.message)
          ? err.message
          : '코드를 등록하지 못했어요. 연결을 확인해 주세요.',
      )
    } finally {
      wait(false)
    }
  }
  return (
    <form className="sc-form" onSubmit={register}>
      <h1>코드 등록</h1>
      <p>
        {name}님, 선생님이 알려 주신 코드를 입력하세요. 한 번만 등록하면 수업 기간 동안 두 서비스를 모두
        무료로 쓸 수 있어요.
      </p>
      <label>
        학급 코드
        <input
          autoComplete="off"
          spellCheck={false}
          name="code"
          required
          maxLength={18}
          placeholder="XXXX-XXXX-XXXX"
        />
      </label>
      {!!options?.length && (
        <label>
          학습 기록을 남길 학생
          <select value={child} onChange={(e) => choose(e.target.value)}>
            {options.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name}
              </option>
            ))}
            <option value="">새 프로필 만들기</option>
          </select>
        </label>
      )}
      {!child && (
        <label>
          내 우주의 별명 (실명 제외)
          <input required name="nickname" maxLength={10} defaultValue={name.slice(0, 10)} />
        </label>
      )}
      <small>
        한 계정에 한 학생만 연결해요. 개인 진도와 학급 이용률을 위해 등록일과 마지막 학습 시각을
        저장해요. 학교에서 쓴 문장은 공개 랭킹에 올리지 않아요.
      </small>
      {message && <p role="alert">{message}</p>}
      <button disabled={pending || !options} className="sc-start">
        {pending ? '확인 중…' : '코드 등록하고 시작하기'}
      </button>
    </form>
  )
}

function Desk({ value, uid }: { value: Access; uid: string }) {
  const [record, set] = useState<Awaited<ReturnType<typeof schoolProgress>>>()
  useEffect(() => {
    let live = true
    void schoolProgress(uid, value.reader.id)
      .then((data) => {
        if (live) set(data)
      })
      .catch(() => {})
    return () => {
      live = false
    }
  }, [value.reader.id, uid])
  return (
    <div className="sc-center">
      <span className="sc-tag">
        {value.room.label} · {when(value.room.until)}까지 무료
      </span>
      <h1>{value.reader.name}, 오늘은 어디로 갈까?</h1>
      <p>
        {record
          ? '비춤 어휘 ' + record.days + ' / 365일 · 비춤 픽쳐북 ' + record.written + '문장'
          : '나만의 우주에 기록이 쌓여요.'}
      </p>
      <div className="sc-doors">
        <a className="tg-sky" href={wordverseHome + '?school=1'}>
          <b>비춤 어휘</b>
          <span>색으로 낱말 뜻 맞히기 →</span>
        </a>
        <Link className="tg-book" to="/school/books">
          <b>비춤 픽쳐북</b>
          <span>그림책 고르기 →</span>
        </Link>
      </div>
      <Link className="sc-start" to="/school/records">
        내 학습 기록 보기
      </Link>
    </div>
  )
}

function Enrolled({ value, uid }: { value: Access; uid: string }) {
  const [ready, setReady] = useState<boolean>()
  useEffect(() => {
    setReady(chooseReader(uid, value.reader))
  }, [uid, value.reader])
  if (!ready)
    return (
      <SchoolFrame>
        <p className="sc-center">
          {ready === false
            ? '학습 기록을 저장하려면 이 브라우저의 저장 공간을 허용해 주세요.'
            : '내 우주로 가는 중…'}
        </p>
      </SchoolFrame>
    )
  return (
    <Routes>
      <Route
        path="books"
        element={
          <SchoolFrame>
            <div className="sc-shelf">
              <Link to="/school/">← 우리 교실</Link>
              <h1>우리 반 책장</h1>
              <BookGroups
                books={getEditableCatalogItems()}
                render={(book, single) => <BookCard school book={book} open single={single} />}
              />
            </div>
          </SchoolFrame>
        }
      />
      <Route
        path="books/:bookId"
        element={
          <PlayErrorBoundary back="/school/books">
            <PlayPage school />
          </PlayErrorBoundary>
        }
      />
      <Route path="review" element={<PlayErrorBoundary back="/school/books"><ReviewPage school /></PlayErrorBoundary>} />
      <Route path="records" element={<MyPage school />} />
      <Route
        path="*"
        element={
          <SchoolFrame>
            <Desk value={value} uid={uid} />
          </SchoolFrame>
        }
      />
    </Routes>
  )
}
export default function SchoolPage({ restoring = false }: { restoring?: boolean }) {
  const user = useUserAccountStore((s) => (restoring ? null : s.getActiveAccount()))
  const { access, error, retry } = useSchoolAccess()
  useEffect(() => {
    const old = document.title
    document.title = '비춤 어휘 · 비춤 픽쳐북 · 우리 교실'
    return () => {
      document.title = old
    }
  }, [])
  if (user && access) return <Enrolled value={access} uid={user.uid} key={user.uid + access.reader.id} />
  return (
    <SchoolFrame restoring={restoring}>
      {!user ? (
        <div className="sc-center">
          <span className="sc-tag">학교에서 함께 · 전 과정 무료</span>
          <h1>우리 반 별빛 교실</h1>
          <p>별을 이으며 낱말을 만나고, 문장을 써서 그림책을 펼쳐요.</p>
          <div className="sc-welcome" aria-hidden>
            <div className="tg-sky" />
            <div className="tg-book" />
          </div>
          <h2>회원가입하고 나만의 우주를 완성해 볼래?</h2>
          <p>가입한 뒤 선생님이 준 코드를 한 번만 등록해요.</p>
          <div className="sc-actions">
            <Link className="sc-start" to="/school/signup">
              가입하고 코드 등록하기
            </Link>
            <Link className="sc-alt" to="/school/login">
              로그인하고 코드 등록
            </Link>
          </div>
        </div>
      ) : user.uid.startsWith('local:') ? (
        <p className="sc-center">학교 코드는 온라인 계정으로 로그인해야 등록할 수 있어요.</p>
      ) : error ? (
        <div className="sc-center">
          <h1>지금은 학교 코드를 확인할 수 없어요</h1>
          <p>비춤 어휘는 99일 차까지 무료예요. 비춤 픽쳐북에서 그림책도 읽어 보세요.</p>
          <div className="sc-actions">
            <Link to="/together/" className="sc-start">
              비춤 어휘와 비춤 픽쳐북으로 가기
            </Link>
            <button className="sc-alt" onClick={retry}>
              다시 확인하기
            </button>
          </div>
        </div>
      ) : access === null ? (
        <Join key={user.uid} uid={user.uid} name={user.name} />
      ) : (
        <p className="sc-center">우리 교실을 찾고 있어요…</p>
      )}
      <Samples />
    </SchoolFrame>
  )
}
