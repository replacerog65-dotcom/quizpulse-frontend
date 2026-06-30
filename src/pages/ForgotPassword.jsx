import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import '../styles/Auth.css'
import api from '../lib/api'

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

const IconMail = () => (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <rect x="2" y="4" width="20" height="16" rx="2"/>
    <path d="m2 7 10 7 10-7"/>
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

export default function ForgotPassword() {
  const [email,   setEmail]   = useState('')
  const [error,   setError]   = useState('')
  const [sent,    setSent]    = useState(false)
  const [loading, setLoading] = useState(false)
  const navigate = useNavigate()

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!email.trim())          { setError('Please enter your email address.'); return }
    if (!EMAIL_RE.test(email))  { setError('Enter a valid email address.');      return }
    setError('')
    setLoading(true)
    try {
      await api.post('/auth/forgot-password', { email })
      setSent(true)
    } catch (err) {
      // Always show the generic success message to prevent email enumeration
      if (err.response?.status === 429) {
        setError('Too many attempts. Please wait a few minutes and try again.')
      } else {
        setSent(true)
      }
    } finally {
      setLoading(false)
    }
  }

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
            Recover Your<br />
            <span className="ab-headline-gold">Account Access</span>
          </h2>
          <p className="ab-sub anim-in anim-in-2">
            Enter your registered email and we'll send you a secure link to reset your password.
          </p>
          <ul className="ab-features anim-in anim-in-3">
            {[
              ['🔐', 'Secure one-time reset link'],
              ['⏱️', 'Link expires after 60 minutes'],
              ['📧', 'Check spam if you don\'t see it'],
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
          <div className="auth-card-eyebrow anim-in anim-in-1">Account Recovery</div>
          <h1 className="auth-card-title anim-in anim-in-2">Forgot your password?</h1>
          <p className="auth-card-sub anim-in anim-in-3">
            No worries — enter your email below and we'll send you a reset link.
          </p>

          {sent ? (
            <div className="anim-in anim-in-4" style={{ textAlign: 'center', padding: '24px 0' }}>
              <div style={{ color: '#12B76A', marginBottom: 12 }}><IconCheck /></div>
              <div style={{ fontFamily: 'var(--font-disp)', fontWeight: 800, fontSize: 18, marginBottom: 8, color: 'var(--text)' }}>
                Check your inbox!
              </div>
              <p style={{ color: 'var(--muted)', fontSize: 14, lineHeight: 1.6 }}>
                If <strong>{email}</strong> is registered, you'll receive a reset link shortly.
                Check your spam folder if it doesn't appear within a minute.
              </p>
              <button className="af-btn" style={{ marginTop: 24 }} onClick={() => navigate('/login')}>
                ← Back to Sign In
              </button>
            </div>
          ) : (
            <form className="auth-form-new anim-in anim-in-4" onSubmit={handleSubmit}>
              <div className="af-field">
                <label className="af-label">Email address</label>
                <div className={`af-input-wrap${error ? ' af-input-wrap--error' : ''}`}>
                  <span className="af-icon"><IconMail /></span>
                  <input
                    className="af-input"
                    type="email"
                    placeholder="you@school.ac.tz"
                    value={email}
                    onChange={e => { setEmail(e.target.value); setError('') }}
                    autoComplete="email"
                    autoFocus
                  />
                </div>
                {error && <div className="af-field-error"><IconAlert />{error}</div>}
              </div>

              <button type="submit" className="af-btn" disabled={loading}>
                {loading ? <><span className="af-spinner" />Sending link…</> : 'Send Reset Link →'}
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
