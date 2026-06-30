import { useState } from 'react'
import { Link, useNavigate, useLocation } from 'react-router-dom'
import '../styles/Auth.css'
import api from '../lib/api'
import { resetEcho } from '../lib/echo'

const IconMail = () => (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <rect x="2" y="4" width="20" height="16" rx="2"/>
    <path d="m2 7 10 7 10-7"/>
  </svg>
)
const IconLock = () => (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <rect x="3" y="11" width="18" height="11" rx="2"/>
    <path d="M7 11V7a5 5 0 0 1 10 0v4"/>
  </svg>
)
const IconEye = () => (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/>
    <circle cx="12" cy="12" r="3"/>
  </svg>
)
const IconEyeOff = () => (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94"/>
    <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19"/>
    <path d="m1 1 22 22"/>
  </svg>
)
const IconAlert = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }}>
    <circle cx="12" cy="12" r="10"/>
    <line x1="12" y1="8" x2="12" y2="12"/>
    <line x1="12" y1="16" x2="12.01" y2="16"/>
  </svg>
)

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export default function Login() {
  const [form,     setForm]     = useState({ email: '', pass: '' })
  const [errors,   setErrors]   = useState({})
  const [loading,  setLoading]  = useState(false)
  const [showPass, setShowPass] = useState(false)
  const navigate = useNavigate()
  const location = useLocation()

  const setField = k => e => {
    setForm(f => ({ ...f, [k]: e.target.value }))
    setErrors(prev => ({ ...prev, [k]: '' }))
  }

  const validate = () => {
    const errs = {}
    if (!form.email.trim())            errs.email = 'Email address is required.'
    else if (!EMAIL_RE.test(form.email)) errs.email = 'Enter a valid email address.'
    if (!form.pass)                    errs.pass  = 'Password is required.'
    setErrors(errs)
    return Object.keys(errs).length === 0
  }

  const handleLogin = async (e) => {
    e.preventDefault()
    if (!validate()) return
    setLoading(true)
    try {
      const { data } = await api.post('/auth/login', { email: form.email, password: form.pass })
      localStorage.setItem('qp_token', data.token)
      localStorage.setItem('qp_user', JSON.stringify(data.user))
      resetEcho()
      navigate(location.state?.from || '/dashboard')
    } catch (err) {
      setErrors({ pass: err.response?.data?.message || 'Invalid email or password.' })
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="auth-root">

      {/* ══ LEFT BRAND PANEL ══════════════════════════════ */}
      <div className="auth-brand">
        <div className="ab-blob ab-blob-1" />
        <div className="ab-blob ab-blob-2" />
        <div className="ab-blob ab-blob-3" />

        <div className="ab-content">
          <div className="ab-logo anim-in anim-in-0">⚡ GamifiedQuiz</div>

          <h2 className="ab-headline anim-in anim-in-1">
            Power Up<br />
            <span className="ab-headline-gold">Your Classroom</span>
          </h2>
          <p className="ab-sub anim-in anim-in-2">
            The free, gamified quiz platform that turns any lesson into an exciting live game.
          </p>

          {/* Stats */}
          <div className="ab-stats anim-in anim-in-3">
            {[
              { val: '50K+', lbl: 'Instructors' },
              { val: '2M+',  lbl: 'Students' },
              { val: '100%', lbl: 'Free Forever' },
            ].map(s => (
              <div key={s.lbl} className="ab-stat">
                <div className="ab-stat-val">{s.val}</div>
                <div className="ab-stat-lbl">{s.lbl}</div>
              </div>
            ))}
          </div>

          {/* Feature list */}
          <ul className="ab-features anim-in anim-in-4">
            {[
              ['⚡', 'Start live sessions with a single click'],
              ['📊', 'Real-time leaderboards & analytics'],
              ['🎮', 'Gamified experience students actually love'],
              ['🔒', 'Anti-cheat & tab-lock monitoring built-in'],
            ].map(([ic, txt]) => (
              <li key={txt}>
                <span className="ab-feat-icon">{ic}</span>
                {txt}
              </li>
            ))}
          </ul>

        </div>
      </div>

      {/* ══ RIGHT FORM ════════════════════════════════════ */}
      <div className="auth-form-side">
        <div className="auth-card">

          <div className="auth-card-logo anim-in anim-in-0">⚡ GamifiedQuiz</div>
          <div className="auth-card-eyebrow anim-in anim-in-1">Instructor Login</div>
          <h1 className="auth-card-title anim-in anim-in-2">Welcome back 👋</h1>
          <p className="auth-card-sub anim-in anim-in-3">Sign in to your instructor dashboard to manage quizzes and live sessions.</p>

          <form className="auth-form-new anim-in anim-in-4" onSubmit={handleLogin}>

            {/* Email */}
            <div className="af-field">
              <label className="af-label">Email address</label>
              <div className={`af-input-wrap${errors.email ? ' af-input-wrap--error' : ''}`}>
                <span className="af-icon"><IconMail /></span>
                <input
                  className="af-input"
                  type="email"
                  placeholder="you@school.ac.tz"
                  value={form.email}
                  onChange={setField('email')}
                  autoComplete="email"
                />
              </div>
              {errors.email && <div className="af-field-error"><IconAlert />{errors.email}</div>}
            </div>

            {/* Password */}
            <div className="af-field">
              <div className="af-label-row">
                <label className="af-label">Password</label>
                <Link to="/forgot-password" className="af-forgot">Forgot password?</Link>
              </div>
              <div className={`af-input-wrap${errors.pass ? ' af-input-wrap--error' : ''}`}>
                <span className="af-icon"><IconLock /></span>
                <input
                  className="af-input"
                  type={showPass ? 'text' : 'password'}
                  placeholder="Your password"
                  value={form.pass}
                  onChange={setField('pass')}
                  autoComplete="current-password"
                />
                <button
                  type="button"
                  className="af-eye"
                  onClick={() => setShowPass(p => !p)}
                  tabIndex={-1}
                  title={showPass ? 'Hide password' : 'Show password'}
                >
                  {showPass ? <IconEyeOff /> : <IconEye />}
                </button>
              </div>
              {errors.pass && <div className="af-field-error"><IconAlert />{errors.pass}</div>}
            </div>

            <button type="submit" className="af-btn" disabled={loading}>
              {loading ? <><span className="af-spinner" />Signing in…</> : 'Sign In to Dashboard →'}
            </button>
          </form>

          <div className="af-divider"><span>or</span></div>

          <div className="af-links">
            <p>Don't have an account? <Link to="/signup">Create free account →</Link></p>
            <p>Are you a student? <Link to="/play">Join with a game PIN →</Link></p>
          </div>

          <button className="af-back" onClick={() => navigate('/')}>← Back to home</button>
        </div>
      </div>

    </div>
  )
}
