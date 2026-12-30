import ReviewPage from './pages/ReviewPage'
import { useEffect } from 'react'
import { BrowserRouter, Navigate, Outlet, Route, Routes, useMatch } from 'react-router-dom'
import { SchoolProvider } from './components/SchoolContext'
import SchoolPage from './pages/SchoolPage'
import { PersistGate } from './components/PersistGate'
import { RequireMaster } from './components/RequireMaster'
import { RequireUserOrMaster } from './components/RequireUserOrMaster'
import BookshelfPage from './pages/BookshelfPage'
import EditorPage from './pages/EditorPage'
import TogetherPage from './pages/TogetherPage'
import TrialPage from './pages/TrialPage'
import MigratePage from './pages/MigratePage'
import { PagesCutover } from './components/PagesCutover'
import HomePage from './pages/HomePage'
import MasterLoginPage from './pages/MasterLoginPage'
import MasterSetupPage from './pages/MasterSetupPage'
import { EditorErrorBoundary } from './components/EditorErrorBoundary'
import { PlayErrorBoundary } from './components/PlayErrorBoundary'
import PlayPage from './pages/PlayPage'
import LoginPage from './pages/LoginPage'
import SignupPage from './pages/SignupPage'
import RankingPage from './pages/RankingPage'
import MyPage from './pages/MyPage'
import CheckoutPage from './pages/CheckoutPage'
import MembersPage from './pages/MembersPage'
import StatsPage from './pages/StatsPage'
import PassesPage from './pages/PassesPage'
import AdminEditorPage from './pages/AdminEditorPage'
import { RequireAdmin } from './components/RequireAdmin'
import { prewarmCatalogPacks } from './lib/prewarmPacks'

function Library() {
  const home = useMatch('/together')
  const family = useMatch('/family')
  const classroom = useMatch('/school')
  const entrance = Boolean(home || family || classroom)
  useEffect(() => {
    if (!entrance) prewarmCatalogPacks()
  }, [entrance])
  return (
    <PersistGate
      fallback={
        // Keep the entrance mounted so an open film or lens survives session restoration.
        home || family ? (
          <SchoolProvider restoring>
            <Outlet context={{ restoring: true }} />
          </SchoolProvider>
        ) : classroom ? <SchoolPage restoring /> : undefined
      }
    >
      <SchoolProvider>
        <Outlet />
      </SchoolProvider>
    </PersistGate>
  )
}

export default function App() {
  return (
    <BrowserRouter basename={import.meta.env.BASE_URL}>
      <PagesCutover />
      <Routes>
        <Route path="/trial" element={<TrialPage />} />
        <Route path="/school/trial" element={<TrialPage school />} />
        <Route path="/migrate" element={<MigratePage />} />
        <Route element={<Library />}>
          <Route path="/together" element={<TogetherPage />} />
          <Route path="/family" element={<TogetherPage />} />
          <Route path="/school/login" element={<LoginPage school />} />
          <Route path="/school/signup" element={<SignupPage school />} />
          <Route path="/school/*" element={<SchoolPage />} />
          <Route path="/" element={<HomePage />} />
          <Route path="/review" element={<PlayErrorBoundary><ReviewPage /></PlayErrorBoundary>} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/signup" element={<SignupPage />} />
          <Route path="/setup" element={<Navigate to="/signup" replace />} />
          <Route path="/ranking" element={<RankingPage />} />
          <Route path="/checkout" element={<CheckoutPage />} />
          <Route path="/members" element={<MembersPage />} />
          <Route path="/stats" element={<StatsPage />} />
          <Route path="/passes" element={<PassesPage />} />
          <Route
            path="/mypage"
            element={
              <RequireUserOrMaster>
                <MyPage />
              </RequireUserOrMaster>
            }
          />
          <Route
            path="/admin"
            element={
              <RequireAdmin>
                <EditorErrorBoundary>
                  <AdminEditorPage />
                </EditorErrorBoundary>
              </RequireAdmin>
            }
          />
          <Route
            path="/bookshelf"
            element={
              <RequireUserOrMaster>
                <BookshelfPage />
              </RequireUserOrMaster>
            }
          />
          <Route
            path="/play/:bookId"
            element={
              // 로그인 없이도 열린다 — 권한이 없으면 PlayPage가 앞의 몇 문장만 체험으로 보여 준다
              <PlayErrorBoundary>
                <PlayPage />
              </PlayErrorBoundary>
            }
          />
          <Route path="/master/setup" element={<MasterSetupPage />} />
          <Route path="/master/login" element={<MasterLoginPage />} />
          <Route
            path="/editor"
            element={
              <RequireMaster>
                <EditorErrorBoundary>
                  <EditorPage />
                </EditorErrorBoundary>
              </RequireMaster>
            }
          />
          <Route path="/player" element={<Navigate to="/bookshelf" replace />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </BrowserRouter>
  )
}
