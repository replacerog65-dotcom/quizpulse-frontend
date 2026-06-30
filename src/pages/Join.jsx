import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import '../styles/Auth.css'

export default function Join() {
  const [pin,   setPin]   = useState('')
  const [nick,  setNick]  = useState('')
  const [error, setError] = useState('')
  const navigate = useNavigate()

  const handleJoin = (e) => {
    e.preventDefault()
    if (pin.length < 6) { setError('Please enter a valid 6-digit game PIN.'); return }
    if (!nick.trim())   { setError('Please enter a nickname to continue.');    return }
    setError('')
    navigate('/play', { state: { pin, name: nick.trim() } })
  }

  return (
    <div className="auth-page">
      <div className="auth-body">
        {/* LEFT */}
        <div className="auth-panel">
          <div className="auth-panel-circle" style={{ width:400, height:400, bottom:-120, right:-80 }} />
          <div className="auth-panel-circle" style={{ width:250, height:250, top:-60, left:-60, background:'rgba(245,166,35,.06)' }} />
          <div style={{ position:'relative', zIndex:2 }}>
            <span className="auth-panel-tag">Students</span>
            <span className="auth-panel-icon">🎮</span>
            <h2 className="auth-panel-title">Join a Live<br />Quiz in Seconds</h2>
            <p className="auth-panel-sub">
              Your teacher will display a 6-digit PIN on screen. Type it here along with a nickname — no account, no download.
            </p>
            <ul className="auth-panel-list">
              {[['📱','Works on any device'],['👤','No account required'],['⚡','Join in 10 seconds'],['🏆','Live leaderboard'],['🔒','Safe & anonymous']].map(([ic,t]) => (
                <li key={t}><span className="auth-bullet">{ic}</span>{t}</li>
              ))}
            </ul>
            <div className="pin-demo-box">
              <span className="pin-demo-lbl">Example Game PIN</span>
              <span className="pin-demo-val">837 261</span>
              <span style={{ fontSize:12, color:'rgba(255,255,255,.55)' }}>Your teacher will share the real PIN</span>
            </div>
          </div>
        </div>

        {/* RIGHT */}
        <div className="auth-form-panel">
          <div className="auth-form-box">
            <div className="auth-eyebrow">Student Access</div>
            <h1 className="auth-form-title">Enter Your Game PIN</h1>
            <p className="auth-form-sub">Type the PIN your teacher shared and choose a nickname to jump into the live quiz.</p>

            <form className="auth-form" onSubmit={handleJoin}>
              <div className="field">
                <label>Game PIN (6 digits)</label>
                <input className="pin-big-input" type="text" inputMode="numeric" maxLength={6}
                  placeholder="· · · · · ·" value={pin}
                  onChange={e => { setPin(e.target.value.replace(/\D/g,'').slice(0,6)); setError('') }} />
              </div>
              <div className="field">
                <label>Your Nickname</label>
                <input className="input" type="text" placeholder="e.g. BrainStorm99" maxLength={20}
                  value={nick} onChange={e => { setNick(e.target.value); setError('') }} />
              </div>
              {error && <div className="auth-msg auth-msg-err">{error}</div>}
              <button type="submit" className="btn btn-primary btn-lg btn-full"
                disabled={pin.length < 6 || !nick.trim()}>
                ⚡ Enter Quiz Room
              </button>
              <p className="auth-switch">
                Are you a teacher? <Link to="/login">Log in here →</Link>
              </p>
              <div className="auth-free-badge">🎓 Students always join for free — no account ever needed</div>
            </form>

            <button className="back-home-btn" onClick={() => navigate('/')}>← Back to Home</button>
          </div>
        </div>
      </div>
    </div>
  )
}
