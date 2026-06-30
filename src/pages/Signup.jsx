import { useState, useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import '../styles/Auth.css'
import api from '../lib/api'
import { resetEcho } from '../lib/echo'

/* ── Icons ─────────────────────────────────────────────── */
const IconUser = () => (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/>
    <circle cx="12" cy="7" r="4"/>
  </svg>
)
const IconMail = () => (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <rect x="2" y="4" width="20" height="16" rx="2"/>
    <path d="m2 7 10 7 10-7"/>
  </svg>
)
const IconBuilding = () => (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>
    <polyline points="9 22 9 12 15 12 15 22"/>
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

/* ── Password strength ─────────────────────────────────── */
function passScore(p) {
  if (!p) return 0
  let s = 0
  if (p.length >= 8)  s++
  if (p.length >= 12) s++
  if (/[A-Z]/.test(p) && /[a-z]/.test(p)) s++
  if (/[0-9]/.test(p)) s++
  if (/[^A-Za-z0-9]/.test(p)) s++
  return Math.min(s, 4)
}
const STRENGTH_LABELS = ['', 'Weak', 'Fair', 'Good', 'Strong']
const STRENGTH_COLORS = ['', '#E53935', '#F5A623', '#12B76A', '#059669']

function PasswordStrength({ pass }) {
  if (!pass) return null
  const score = passScore(pass)
  return (
    <div className="pass-strength-row">
      <div className="pass-strength-bars">
        {[1, 2, 3, 4].map(i => (
          <div key={i} className="psb" style={{ background: i <= score ? STRENGTH_COLORS[score] : undefined }} />
        ))}
      </div>
      <span className="pass-strength-lbl" style={{ color: STRENGTH_COLORS[score] }}>
        {STRENGTH_LABELS[score]}
      </span>
    </div>
  )
}

/* ── Features for the left panel ───────────────────────── */
const FEATURES = [
  { icon: '⚡', label: 'Live Sessions',   desc: 'Launch a quiz with a PIN in seconds' },
  { icon: '📊', label: 'Live Analytics',  desc: 'Watch scores and answers update live' },
  { icon: '🎮', label: 'Gamified Mode',   desc: 'Leaderboards, timers, celebration FX' },
  { icon: '📚', label: 'Quiz Library',    desc: 'Save, reuse & share your quizzes'    },
]

/* ── Welcome screen after signup ───────────────────────── */
function WelcomeScreen({ name, hasToken, navigate }) {
  const [count, setCount] = useState(5)
  const firstName = name.split(' ')[0]

  useEffect(() => {
    const t = setInterval(() => setCount(c => {
      if (c <= 1) { clearInterval(t); navigate(hasToken ? '/dashboard' : '/login'); return 0 }
      return c - 1
    }), 1000)
    return () => clearInterval(t)
  }, [])

  return (
    <div className="ws-page">
      <div className="ws-orb ws-orb-1" />
      <div className="ws-orb ws-orb-2" />
      <div className="ws-orb ws-orb-3" />
      {Array.from({ length: 18 }, (_, i) => (
        <div key={i} className="ws-confetti" style={{
          left: `${5 + i * 5.2}%`,
          animationDelay: `${(i * 0.17).toFixed(2)}s`,
          animationDuration: `${2.4 + (i % 4) * 0.5}s`,
          background: ['#F5A623','#fff','#12B76A','#60A5FA','#FFD700'][i % 5],
          width: i % 3 === 0 ? 10 : 7, height: i % 3 === 0 ? 10 : 7,
          borderRadius: i % 2 === 0 ? '50%' : 3,
        }} />
      ))}
      <div className="ws-card">
        <div className="ws-brand">⚡ GamifiedQuiz</div>
        <div className="ws-trophy-wrap">
          <div className="ws-trophy-ring" />
          <div className="ws-trophy-icon">🏆</div>
        </div>
        <h1 className="ws-title">You're All Set,<br /><span className="ws-name">{firstName}!</span></h1>
        <p className="ws-sub">Your free instructor account is ready. Start building quizzes, hosting live sessions, and tracking results in minutes.</p>
        <div className="ws-features">
          {FEATURES.map(f => (
            <div key={f.label} className="ws-feat">
              <div className="ws-feat-icon">{f.icon}</div>
              <div className="ws-feat-label">{f.label}</div>
              <div className="ws-feat-desc">{f.desc}</div>
            </div>
          ))}
        </div>
        <button className="ws-cta" onClick={() => navigate(hasToken ? '/dashboard' : '/login')}>
          {hasToken ? '🚀 Go to Dashboard' : '🔑 Sign In to Dashboard'} →
        </button>
        <p className="ws-countdown">Redirecting automatically in <strong>{count}s</strong>…</p>
      </div>
    </div>
  )
}

/* ══════════════════════════════════════════════════════════
   SIGNUP PAGE
══════════════════════════════════════════════════════════ */
export default function Signup() {
  const [form,       setForm]       = useState({ name: '', email: '', school: '', pass: '', confirm: '' })
  const [error,      setError]      = useState('')
  const [done,       setDone]       = useState(false)
  const [loading,    setLoading]    = useState(false)
  const [showPass,   setShowPass]   = useState(false)
  const [showConf,   setShowConf]   = useState(false)
  const navigate = useNavigate()

  const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

  const set = k => e => { setForm(f => ({ ...f, [k]: e.target.value })); setError('') }

  const handleSignup = async (e) => {
    e.preventDefault()
    if (!form.name.trim())                   { setError('Please enter your full name.');                   return }
    if (!form.email.trim())                  { setError('Please enter your email address.');               return }
    if (!EMAIL_RE.test(form.email))          { setError('Enter a valid email address (e.g. you@school.ac.tz).'); return }
    if (!form.pass || form.pass.length < 8)  { setError('Password must be at least 8 characters.');       return }
    if (form.pass !== form.confirm)          { setError('Passwords do not match.');                        return }
    setLoading(true)
    try {
      const { data } = await api.post('/auth/register', {
        name: form.name, email: form.email,
        password: form.pass, password_confirmation: form.confirm,
        institution: form.school,
      })
      if (data.token) {
        localStorage.setItem('qp_token', data.token)
        localStorage.setItem('qp_user', JSON.stringify(data.user))
        resetEcho()
      }
      setDone(true)
    } catch (err) {
      const msgs = err.response?.data?.errors
      setError(msgs ? Object.values(msgs).flat().join(' ') : (err.response?.data?.message || 'Registration failed.'))
    } finally {
      setLoading(false)
    }
  }

  if (done) return <WelcomeScreen name={form.name} hasToken={!!localStorage.getItem('qp_token')} navigate={navigate} />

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
            Everything Free.<br />
            <span className="ab-headline-gold">From Day One.</span>
          </h2>
          <p className="ab-sub anim-in anim-in-2">
            No credit card. No trial period. No subscription — ever. Every feature unlocked the moment you sign up.
          </p>

          {/* Stats */}
          <div className="ab-stats anim-in anim-in-3">
            {[
              { val: '50K+',  lbl: 'Teachers' },
              { val: '10K+',  lbl: 'Quizzes made' },
              { val: '0 TZS', lbl: 'Cost' },
            ].map(s => (
              <div key={s.lbl} className="ab-stat">
                <div className="ab-stat-val">{s.val}</div>
                <div className="ab-stat-lbl">{s.lbl}</div>
              </div>
            ))}
          </div>

          {/* Perks */}
          <ul className="ab-features anim-in anim-in-4">
            {[
              ['♾️', 'Unlimited quizzes & questions'],
              ['👥', 'Unlimited students per session'],
              ['📱', 'Works on every device'],
              ['🎉', 'No subscription, no credit card'],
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
          <div className="auth-card-eyebrow anim-in anim-in-1">Free Instructor Account</div>
          <h1 className="auth-card-title anim-in anim-in-2">Create your account 🚀</h1>
          <p className="auth-card-sub anim-in anim-in-3">Join 50,000+ teachers. No credit card required.</p>

          <form className="auth-form-new anim-in anim-in-4" onSubmit={handleSignup}>

            {/* Name + School */}
            <div className="af-row">
              <div className="af-field">
                <label className="af-label">Full name</label>
                <div className="af-input-wrap">
                  <span className="af-icon"><IconUser /></span>
                  <input className="af-input" type="text" placeholder="Your full name"
                    value={form.name} onChange={set('name')} autoComplete="name" />
                </div>
              </div>
              <div className="af-field">
                <label className="af-label">School / Institution</label>
                <div className="af-input-wrap">
                  <span className="af-icon"><IconBuilding /></span>
                  <input className="af-input" type="text" placeholder="e.g. Univ. of Dodoma"
                    value={form.school} onChange={set('school')} autoComplete="organization" />
                </div>
              </div>
            </div>

            {/* Email */}
            <div className="af-field">
              <label className="af-label">Email address</label>
              <div className="af-input-wrap">
                <span className="af-icon"><IconMail /></span>
                <input className="af-input" type="email" placeholder="you@school.ac.tz"
                  value={form.email} onChange={set('email')} autoComplete="email" />
              </div>
            </div>

            {/* Password + Confirm */}
            <div className="af-row">
              <div className="af-field">
                <label className="af-label">Password</label>
                <div className="af-input-wrap">
                  <span className="af-icon"><IconLock /></span>
                  <input className="af-input" type={showPass ? 'text' : 'password'} placeholder="Min 8 characters"
                    value={form.pass} onChange={set('pass')} autoComplete="new-password" />
                  <button type="button" className="af-eye" onClick={() => setShowPass(p => !p)} tabIndex={-1}>
                    {showPass ? <IconEyeOff /> : <IconEye />}
                  </button>
                </div>
              </div>
              <div className="af-field">
                <label className="af-label">Confirm password</label>
                <div className="af-input-wrap">
                  <span className="af-icon"><IconLock /></span>
                  <input className="af-input" type={showConf ? 'text' : 'password'} placeholder="Repeat password"
                    value={form.confirm} onChange={set('confirm')} autoComplete="new-password" />
                  <button type="button" className="af-eye" onClick={() => setShowConf(p => !p)} tabIndex={-1}>
                    {showConf ? <IconEyeOff /> : <IconEye />}
                  </button>
                </div>
              </div>
            </div>

            {/* Password strength */}
            <PasswordStrength pass={form.pass} />

            {error && (
              <div key={error} className="af-error">
                <IconAlert />
                {error}
              </div>
            )}

            <button type="submit" className="af-btn af-btn-gold" disabled={loading}>
              {loading ? <><span className="af-spinner" style={{ borderTopColor: '#1a1000' }} />Creating account…</> : '🚀 Create Free Account'}
            </button>

            <p className="af-terms">
              By signing up you agree to our <a href="#">Terms of Service</a> and <a href="#">Privacy Policy</a>.
            </p>
          </form>

          <div className="af-divider"><span>or</span></div>

          <div className="af-links">
            <p>Already have an account? <Link to="/login">Sign in →</Link></p>
            <p>Are you a student? <Link to="/play">Join with a game PIN →</Link></p>
          </div>

          <button className="af-back" onClick={() => navigate('/')}>← Back to home</button>
        </div>
      </div>

    </div>
  )
}
