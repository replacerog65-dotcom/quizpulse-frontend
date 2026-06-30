import { Routes, Route, Navigate, useLocation } from 'react-router-dom'
import { useEffect } from 'react'
import Navbar from './components/Navbar'
import Footer from './components/Footer'
import Home            from './pages/Home'
import Login           from './pages/Login'
import Signup          from './pages/Signup'
import ForgotPassword  from './pages/ForgotPassword'
import ResetPassword   from './pages/ResetPassword'
import Dashboard       from './pages/Dashboard'
import StudentJoin    from './pages/student/StudentJoin'
import StudentWaiting from './pages/student/StudentWaiting'
import StudentGame    from './pages/student/StudentGame'
import StudentFinal   from './pages/student/StudentFinal'
import IslandGame     from './pages/student/IslandGame'
import { LanguageProvider } from './contexts/LanguageContext'
import './styles/transitions.css'

// Apply persisted settings before first render
;(function initSettings() {
  try {
    const s = JSON.parse(localStorage.getItem('qp_settings') || '{}')
    const root = document.documentElement
    if (s.theme)     root.dataset.theme    = s.theme
    if (s.fontSize)  root.dataset.fontsize = s.fontSize
    if (s.language)  { root.lang = s.language; root.dir = s.language === 'ar' ? 'rtl' : 'ltr' }
    if (s.highContrast) document.body.classList.add('hc-mode')
  } catch {}
})()

function ProtectedRoute({ children }) {
  if (!localStorage.getItem('qp_token')) {
    return <Navigate to="/login" replace />
  }
  return <LanguageProvider>{children}</LanguageProvider>
}

// Guards student mid-game routes: must have joined a session first.
// Redirects to /play if session data is missing (e.g. direct URL access).
function StudentRoute({ children }) {
  const hasSession = sessionStorage.getItem('qp_pin') && sessionStorage.getItem('qp_player')
  if (!hasSession) {
    return <Navigate to="/play" replace />
  }
  return children
}

const STANDALONE  = ['/dashboard', '/play', '/login', '/signup', '/forgot-password', '/reset-password']
const SHOW_FOOTER = ['/']

function ScrollTop() {
  const { pathname } = useLocation()
  useEffect(() => { window.scrollTo({ top:0, behavior:'smooth' }) }, [pathname])
  return null
}

export default function App() {
  const { pathname } = useLocation()
  const isStandalone = STANDALONE.some(p => pathname.startsWith(p))
  const showFooter   = SHOW_FOOTER.includes(pathname)

  return (
    <>
      <ScrollTop />
      {!isStandalone && <Navbar />}
      <main className={isStandalone ? '' : 'page-main'}>
        <Routes>
          {/* ── Public pages ── */}
          <Route path="/"                element={<Home />} />
          <Route path="/join"            element={<Navigate to="/play" />} />
          <Route path="/login"           element={<Login />} />
          <Route path="/signup"          element={<Signup />} />
          <Route path="/forgot-password" element={<ForgotPassword />} />
          <Route path="/reset-password"  element={<ResetPassword />} />

          {/* ── Instructor (protected) ── */}
          <Route path="/dashboard"   element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />
          <Route path="/dashboard/*" element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />

          {/* ── Student live quiz experience ── */}
          <Route path="/play"         element={<StudentJoin />} />
          <Route path="/play/waiting" element={<StudentRoute><StudentWaiting /></StudentRoute>} />
          <Route path="/play/game"    element={<StudentRoute><StudentGame /></StudentRoute>} />
          <Route path="/play/final"   element={<StudentRoute><StudentFinal /></StudentRoute>} />

          {/* ── Self-paced Island Map practice (no session/host needed) ── */}
          <Route path="/play/island/:islandId" element={<IslandGame />} />

          {/* ── Hosted Island session — students join via PIN/QR ── */}
          <Route path="/play/map/:pin" element={<IslandGame />} />

          <Route path="*" element={<Navigate to="/" />} />
        </Routes>
      </main>
      {!isStandalone && showFooter && <Footer />}
    </>
  )
}
