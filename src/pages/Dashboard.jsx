// src/pages/Dashboard.jsx
import { useState, useEffect, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import '../styles/Dashboard.css'
import { useToast, ToastContainer } from '../hooks/useToast'
import {
  Q_TYPES, ALL_TYPES,
  TYPE_LABEL, TYPE_ICON, ANS_COLORS, LIVE_ENVIRONMENTS, NAV_ITEMS, makeQuestion
} from '../utils/quizData'
import { exportToPDF, exportToExcel, generateSampleReport } from '../utils/exportUtils'
import api from '../lib/api'

// ── Sub-pages ────────────────────────────────────────────
import DashHome    from '../components/dashboard/DashHome'
import CreateQuiz  from '../components/dashboard/CreateQuiz'
import MyQuizzes   from '../components/dashboard/MyQuizzes'
import IslandHub   from '../components/dashboard/IslandHub'
import LibraryPage from '../components/dashboard/LibraryPage'
import ReportPage  from '../components/dashboard/ReportPage'
import LiveSession from '../components/dashboard/LiveSession'
import ProfileDropdown from '../components/dashboard/ProfileDropdown'

function apiQuizToUi(q) {
  return {
    id: q.id,
    title: q.title,
    questions: q.question_count ?? (q.questions?.length ?? 0),
    subject: q.subject || '📚',
    type: q.questions?.[0]?.type || 'mcq',
    status: q.is_draft ? 'edit' : 'start',
    plays: q.plays || 0,
    rating: 4.8,
    env: q.env || null,
    theme: q.theme || null,
  }
}

export default function Dashboard() {
  const navigate  = useNavigate()
  const { toasts, show: toast } = useToast()

  // Inactivity logout is enforced server-side: the backend expires idle
  // tokens, and the api 401 interceptor (src/lib/api.js) signs the user out
  // on the next request. No client-side idle timer.

  // ── State ────────────────────────────────────────────────
  const [subPage,    setSubPage]    = useState('dashboard')
  const [prevPage,   setPrevPage]   = useState(null)
  const [quizzes,    setQuizzes]    = useState([])
  const [editQuiz,      setEditQuiz]      = useState(null)
  const [liveQuiz, setLiveQuiz] = useState(null)
  const [profOpen,   setProfOpen]   = useState(false)
  const [sideOpen,   setSideOpen]   = useState(false)
  const [collapsed,  setCollapsed]  = useState(false)
  const [animKey,    setAnimKey]    = useState(0)

  const storedUser = JSON.parse(localStorage.getItem('qp_user') || '{}')
  const [profile,    setProfile]    = useState({
    name: storedUser.name || 'Teacher',
    role: 'Instructor',
    institution: storedUser.institution || '',
    email: storedUser.email || '',
    subject: storedUser.subject || '',
    avatarUrl: storedUser.avatar_url || null,
  })

  // ── Load quizzes from API ────────────────────────────────
  useEffect(() => {
    api.get('/quizzes').then(({ data }) => {
      const list = data.data || []
      setQuizzes(list.map(apiQuizToUi))
    }).catch(() => {})
  }, [])

  // ── Navigation with animation ────────────────────────────
  const goTo = useCallback((page) => {
    if (page === subPage) return
    setPrevPage(subPage)
    setSubPage(page)
    setAnimKey(k => k + 1)
    setSideOpen(false)
  }, [subPage])

  // ── Quiz actions ─────────────────────────────────────────
  const handleSave = (apiQuiz) => {
    const uiQuiz = apiQuizToUi(apiQuiz)
    setQuizzes(q => {
      const existing = q.findIndex(x => x.id === uiQuiz.id)
      return existing >= 0
        ? q.map(x => x.id === uiQuiz.id ? uiQuiz : x)
        : [uiQuiz, ...q]
    })
    setEditQuiz(null)
    goTo('quizzes')
  }

  const handleDelete = (id) => {
    api.delete(`/quizzes/${id}`).catch(() => {})
    setQuizzes(q => q.filter(x => x.id !== id))
    toast('Quiz deleted.')
  }

  const handleStart = (quiz) => {
    setLiveQuiz(quiz)
  }

  const handleEdit = async (quiz) => {
    try {
      const { data } = await api.get(`/quizzes/${quiz.id}`)
      setEditQuiz(data.data || data)
      goTo('create')
    } catch {
      toast('Failed to load quiz for editing.')
    }
  }

  const handleEditLibraryQuiz = async (quiz) => {
    await handleEdit(quiz)
  }

  // ── Export ────────────────────────────────────────────────
  const handleExportPDF = async (quiz) => {
    try {
      toast('Generating PDF…')
      const data = generateSampleReport(quiz.title)
      await exportToPDF(data, quiz.title)
      toast('PDF downloaded! ✅')
    } catch (e) { toast('PDF export failed — check console.') }
  }

  const handleExportExcel = async (quiz) => {
    try {
      toast('Generating Excel…')
      const data = generateSampleReport(quiz.title)
      await exportToExcel(data, quiz.title)
      toast('Excel downloaded! ✅')
    } catch (e) { toast('Excel export failed — check console.') }
  }

  // ── Render sub-page content ───────────────────────────────
  const renderContent = () => {
    const props = { quizzes, toast, goTo }
    switch (subPage) {
      case 'dashboard': return <DashHome    {...props} onStart={handleStart} />
      case 'create':    return <CreateQuiz  {...props} onSave={handleSave} editQuiz={editQuiz} />
      case 'quizzes':   return <MyQuizzes   {...props} onStart={handleStart} onDelete={handleDelete} onEdit={handleEdit} />
      case 'island':    return <IslandHub   toast={toast} />
      case 'library':   return <LibraryPage {...props} onEditQuiz={handleEditLibraryQuiz} />
      case 'report':    return <ReportPage  toast={toast} />
      default: return null
    }
  }

  const hour = new Date().getHours()
  const greeting = hour < 12 ? 'morning' : hour < 17 ? 'afternoon' : 'evening'

  return (
    <div className="dash">

      {/* ── MOBILE overlay ─────────────────────────────── */}
      {sideOpen && (
        <div className="dash-sb-overlay" onClick={() => setSideOpen(false)} />
      )}

      {/* ── SIDEBAR ────────────────────────────────────── */}
      <aside className={`dash-sb ${collapsed ? 'collapsed' : ''} ${sideOpen ? 'open' : ''}`}>

        {/* Logo */}
        <div className="dash-logo" onClick={() => navigate('/')}>
          <span className="dash-logo-bolt">⚡</span>
          <div className="dash-logo-text">
            <span>GamifiedQuiz</span>
            <span className="dash-logo-sub">Instructor Panel</span>
          </div>
        </div>

        {/* Nav items */}
        <nav className="dash-nav">
          {NAV_ITEMS.map(n => (
            <button key={n.id} className={`dash-nav-btn ${subPage === n.id ? 'active' : ''}`}
              onClick={() => goTo(n.id)} title={n.label}>
              <span className="dash-nav-icon">{n.icon}</span>
              <span className="dash-nav-label">{n.label}</span>
            </button>
          ))}
        </nav>

        <div className="dash-divider" />

        {/* Collapse / Expand toggle */}
        <button
          className="sb-collapse-btn"
          onClick={() => setCollapsed(c => !c)}
          title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          <span className="sb-collapse-icon">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="15 18 9 12 15 6" />
            </svg>
          </span>
          <span className="sb-collapse-label">
            {collapsed ? 'Expand Sidebar' : 'Collapse Sidebar'}
          </span>
        </button>

        {/* Home link */}
        <button className="dash-home-btn" onClick={() => navigate('/')} title="Back to Home">
          <span style={{ fontSize:16, flexShrink:0 }}>🏠</span>
          <span className="dash-nav-label">Back to Home</span>
        </button>
      </aside>

      {/* ── MAIN ────────────────────────────────────────── */}
      <div className="dash-main">
        {/* Top bar */}
        <div className="dash-topbar">
          <div className="dash-topbar-left">
            {/* Mobile hamburger */}
            <button className="dash-hamburger" onClick={() => setSideOpen(o => !o)}>
              <span /><span /><span />
            </button>
            <span className="dash-greeting">Good {greeting}, {profile.name.split(' ')[1]} 👋</span>
          </div>
          <div className="dash-topbar-right">
            <button className="dash-create-btn" style={{ background: 'var(--bg2)', color: 'var(--text)', border: '1px solid var(--border)' }} onClick={() => goTo('island')}>
              🏝️ GamifiedLevel Island
            </button>
            <button className="dash-create-btn" onClick={() => { setEditQuiz(null); goTo('create') }}>
              ✏️ Create Quiz
            </button>
            <div className="dash-av-wrap">
              <div className="dash-av" onClick={() => setProfOpen(o => !o)}
                style={{ padding: profile.avatarUrl ? 0 : undefined, overflow: 'hidden' }}>
                {profile.avatarUrl
                  ? <img src={profile.avatarUrl} alt="avatar"
                      style={{ width:'100%', height:'100%', objectFit:'cover', borderRadius:'50%' }} />
                  : profile.name.charAt(0)
                }
              </div>
              {profOpen && (
                <ProfileDropdown
                  profile={profile}
                  toast={toast}
                  onUpdate={f => { setProfile(p => ({...p,...f})) }}
                  onClose={() => setProfOpen(false)}
                  onSettingsSave={async (settings) => {
                    try {
                      await api.put('/profile/settings', settings)
                      setProfile(p => ({ ...p, settings }))
                      toast('Settings saved! ✅')
                    } catch { toast('Failed to save settings.') }
                  }}
                  onLogout={() => {
                    api.post('/auth/logout').catch(() => {})
                    localStorage.removeItem('qp_token')
                    localStorage.removeItem('qp_user')
                    setProfOpen(false)
                    navigate('/')
                  }}
                />
              )}
            </div>
          </div>
        </div>

        {/* Content */}
        <div className="dash-content" key={animKey}>
          <div className="fade-up">
            {renderContent()}
          </div>
        </div>
      </div>

      {/* ── LIVE SESSION overlay ─────────────────────────── */}
      {liveQuiz && (
        <LiveSession
          quiz={liveQuiz}
          onClose={() => setLiveQuiz(null)}
          toast={toast}
        />
      )}

      <ToastContainer toasts={toasts} />
    </div>
  )
}
