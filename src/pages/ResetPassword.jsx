import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import '../styles/Auth.css'
import api from '../lib/api'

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
const IconCheck = () => (
  <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="12" cy="12" r="10"/>
    <polyline points="9 12 11 14 15 10"/>
  </svg>
)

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

export default function ResetPassword() {
  const [searchParams] = useSearchParams()
  const token = searchParams.get('token') || ''
  const email = searchParams.get('email') || ''

  const [form,     setForm]     = useState({ password: '', confirm: '' })
  const [errors,   setErrors]   = useState({})
  const [loading,  setLoading]  = useState(false)
  const [done,     setDone]     = useState(false)
  const [showPass, setShowPass] = useState(false)
  const [showConf, setShowConf] = useState(false)
  const navigate = useNavigate()

  const setField = k => e => {
    setForm(f => ({ ...f, [k]: e.target.value }))
    setErrors(prev => ({ ...prev, [k]: '' }))
  }

  const validate = () => {
    const errs = {}
    if (!token || !email) errs.form = 'Invalid or expired reset link. Please request a new one.'
    if (!form.password || form.password.length < 8) errs.password = 'Password must be at least 8 characters.'
    if (form.password !== form.confirm) errs.confirm = 'Passwords do not match.'
    setErrors(errs)
    return Object.keys(errs).length === 0
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!validate()) return
    setLoading(true)
    try {
      await api.post('/auth/reset-password', {
        token,
        email,
        password: form.password,
        password_confirmation: form.confirm,
      })
      setDone(true)
    } catch (err) {
      const msg = err.response?.data?.errors?.token?.[0]
        || err.response?.data?.message
        || 'Reset failed. The link may have expired — please request a new one.'
      setErrors({ form: msg })
    } finally {
      setLoading(false)
    }
  }

  const isLinkMissing = !token || !email

  return (
    <div className="auth-root">

      {/* ── LEFT BRAND PANEL ── */}
      <div className="auth-brand">
        <div className="ab-blob ab-blob-1" />
        <div className="ab-blob ab-blob-2" />
        <div className="ab-blob ab-blob-3" />
        <div className="ab-content">
          <div className="ab-logo anim-in anim-in-0">⚡ GamifiedQuiz</div>
          <h2 className="ab-headline anim-in anim-in-1">
            Set a New<br />
            <span className="ab-headline-gold">Secure Password</span>
          </h2>
          <p className="ab-sub anim-in anim-in-2">
            Choose a strong password to protect your instructor account.
          </p>
          <ul className="ab-features anim-in anim-in-3">
            {[
              ['✅', 'At least 8 characters'],
              ['🔠', 'Mix uppercase & lowercase'],
              ['🔢', 'Include numbers or symbols'],
            ].map(([ic, txt]) => (
              <li key={txt}><span className="ab-feat-icon">{ic}</span>{txt}</li>
            ))}
          </ul>
        </div>
      </div>

      {/* ── RIGHT FORM ── */}
      <div className="auth-form-side">
        <div className="auth-card">

          <div className="auth-card-logo anim-in anim-in-0">⚡ GamifiedQuiz</div>
          <div className="auth-card-eyebrow anim-in anim-in-1">Password Reset</div>
          <h1 className="auth-card-title anim-in anim-in-2">Create new password</h1>
          <p className="auth-card-sub anim-in anim-in-3">
            {email ? <>Resetting password for <strong>{email}</strong></> : 'Enter your new password below.'}
          </p>

          {done ? (
            <div className="anim-in anim-in-4" style={{ textAlign: 'center', padding: '24px 0' }}>
              <div style={{ color: '#12B76A', marginBottom: 12 }}><IconCheck /></div>
              <div style={{ fontFamily: 'var(--font-disp)', fontWeight: 800, fontSize: 18, marginBottom: 8, color: 'var(--text)' }}>
                Password updated!
              </div>
              <p style={{ color: 'var(--muted)', fontSize: 14, lineHeight: 1.6 }}>
                Your password has been reset successfully. All existing sessions have been signed out.
              </p>
              <button className="af-btn" style={{ marginTop: 24 }} onClick={() => navigate('/login')}>
                Sign In with New Password →
              </button>
            </div>
          ) : isLinkMissing ? (
            <div className="anim-in anim-in-4" style={{ textAlign: 'center', padding: '24px 0' }}>
              <div style={{ fontSize: 48, marginBottom: 12 }}>🔗</div>
              <div style={{ fontFamily: 'var(--font-disp)', fontWeight: 800, fontSize: 18, marginBottom: 8, color: 'var(--text)' }}>
                Invalid reset link
              </div>
              <p style={{ color: 'var(--muted)', fontSize: 14, lineHeight: 1.6, marginBottom: 20 }}>
                This link is missing required information. Please request a new password reset.
              </p>
              <Link to="/forgot-password" className="af-btn" style={{ display: 'inline-block' }}>
                Request New Link →
              </Link>
            </div>
          ) : (
            <form className="auth-form-new anim-in anim-in-4" onSubmit={handleSubmit}>

              {errors.form && (
                <div className="af-error" style={{ marginBottom: 12 }}>
                  <IconAlert />{errors.form}
                  {' '}<Link to="/forgot-password" style={{ color: 'inherit', fontWeight: 700 }}>Request new link →</Link>
                </div>
              )}

              {/* New password */}
              <div className="af-field">
                <label className="af-label">New password</label>
                <div className={`af-input-wrap${errors.password ? ' af-input-wrap--error' : ''}`}>
                  <span className="af-icon"><IconLock /></span>
                  <input
                    className="af-input"
                    type={showPass ? 'text' : 'password'}
                    placeholder="Minimum 8 characters"
                    value={form.password}
                    onChange={setField('password')}
                    autoComplete="new-password"
                    autoFocus
                  />
                  <button type="button" className="af-eye" onClick={() => setShowPass(p => !p)} tabIndex={-1}>
                    {showPass ? <IconEyeOff /> : <IconEye />}
                  </button>
                </div>
                <PasswordStrength pass={form.password} />
                {errors.password && <div className="af-field-error"><IconAlert />{errors.password}</div>}
              </div>

              {/* Confirm password */}
              <div className="af-field">
                <label className="af-label">Confirm new password</label>
                <div className={`af-input-wrap${errors.confirm ? ' af-input-wrap--error' : ''}`}>
                  <span className="af-icon"><IconLock /></span>
                  <input
                    className="af-input"
                    type={showConf ? 'text' : 'password'}
                    placeholder="Repeat your new password"
                    value={form.confirm}
                    onChange={setField('confirm')}
                    autoComplete="new-password"
                  />
                  <button type="button" className="af-eye" onClick={() => setShowConf(p => !p)} tabIndex={-1}>
                    {showConf ? <IconEyeOff /> : <IconEye />}
                  </button>
                </div>
                {errors.confirm && <div className="af-field-error"><IconAlert />{errors.confirm}</div>}
              </div>

              <button type="submit" className="af-btn" disabled={loading}>
                {loading ? <><span className="af-spinner" />Resetting password…</> : 'Reset Password →'}
              </button>
            </form>
          )}

          <div className="af-divider"><span>or</span></div>
          <div className="af-links">
            <p>Remember your password? <Link to="/login">Back to Sign In →</Link></p>
          </div>

          <button className="af-back" onClick={() => navigate('/')}>← Back to home</button>
        </div>
      </div>

    </div>
  )
}
