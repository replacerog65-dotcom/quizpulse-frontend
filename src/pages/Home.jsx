// src/pages/Home.jsx
// Single-view landing page: hero only — Sign Up (teachers) + Join as Student (PIN).

import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import '../styles/Home.css'

const MARQUEE_ITEMS = [
  '⚡ Unlimited Quizzes','🎯 No Student Registration','🧩 Puzzle Quizzes','✅ True or False',
  '🔢 PIN Quiz','📱 Works on Any Device','🏆 Live Leaderboard','♾️ Always Free','⚡ Speed Rounds',
  '🔵 Multiple Choice','✏️ Fill the Blank','🎓 10,000+ Templates',
]

/* ── Marquee (scrolls left → right) ──────────────────────── */
function MarqueeTicker() {
  const doubled = [...MARQUEE_ITEMS, ...MARQUEE_ITEMS]
  return (
    <div className="marquee-wrap">
      <div className="marquee-track">
        {doubled.map((item, i) => <span key={i} className="marquee-item">{item}</span>)}
      </div>
    </div>
  )
}

/* ── Tiny cursor glow (subtle, not distracting) ─────────── */
function CursorGlow() {
  useEffect(() => {
    const el = document.createElement('div')
    el.style.cssText = `
      position:fixed; width:24px; height:24px; border-radius:50%;
      background:radial-gradient(circle, rgba(245,166,35,.35) 0%, transparent 70%);
      pointer-events:none; z-index:9998; transform:translate(-50%,-50%);
      transition:left .08s linear, top .08s linear;
    `
    document.body.appendChild(el)
    const fn = e => { el.style.left = e.clientX+'px'; el.style.top = e.clientY+'px' }
    window.addEventListener('mousemove', fn)
    return () => { window.removeEventListener('mousemove', fn); el.remove() }
  }, [])
  return null
}

/* ── Main ────────────────────────────────────────────────── */
export default function Home() {
  const navigate = useNavigate()
  const [pin,    setPin]    = useState('')
  const [loaded, setLoaded] = useState(false)
  const [mouse,  setMouse]  = useState({ x: 50, y: 50 })

  useEffect(() => { const t = setTimeout(() => setLoaded(true), 60); return () => clearTimeout(t) }, [])

  // Subtle parallax on hero
  useEffect(() => {
    const fn = e => setMouse({ x: e.clientX / window.innerWidth * 100, y: e.clientY / window.innerHeight * 100 })
    window.addEventListener('mousemove', fn)
    return () => window.removeEventListener('mousemove', fn)
  }, [])

  // Entry animation helper
  const anim = (delay, from = 'bottom') => ({
    opacity:   loaded ? 1 : 0,
    transform: loaded ? 'none' : from === 'right' ? 'translateX(48px)' : 'translateY(24px)',
    transition: `opacity .7s cubic-bezier(.22,1,.36,1) ${delay}ms, transform .7s cubic-bezier(.22,1,.36,1) ${delay}ms`,
  })

  return (
    <div className="landing-page">
      <CursorGlow />

      {/* ── HERO ─────────────────────────────────────────────── */}
      <section className="hero hero-only" style={{
        background: `radial-gradient(ellipse at ${mouse.x}% ${mouse.y}%, #1A72D4 0%, #003E85 45%, #002060 100%)`,
      }}>
        {/* Animated dot grid overlay */}
        <div style={{
          position:'absolute', inset:0, pointerEvents:'none', zIndex:0,
          backgroundImage:'linear-gradient(rgba(255,255,255,.025) 1px,transparent 1px),linear-gradient(90deg,rgba(255,255,255,.025) 1px,transparent 1px)',
          backgroundSize:'50px 50px',
          animation:'gridDrift 25s linear infinite',
        }}/>

        {/* Floating particles */}
        <div className="hero-bg">
          {Array.from({length:22}).map((_,i) => (
            <div key={i} className="hero-dot" style={{
              width: 4 + i%4*3+'px', height: 4+i%4*3+'px',
              left: (i*4.8)%100+'%', top: (i*7.3)%90+'%',
              opacity: .1+Math.random()*.3,
              animation: `heroFloat ${4+i*.35}s ease-in-out infinite alternate`,
              animationDelay: i*.22+'s',
            }}/>
          ))}
        </div>

        <div className="hero-content">
          {/* Left */}
          <div className="hero-left">
            <div className="hero-badge" style={anim(100)}>
              <span style={{ width:8, height:8, background:'#12B76A', borderRadius:'50%', animation:'pulse 1.5s infinite' }}/>
              Free Forever · Students Need No Account
            </div>

            <h1 className="hero-title" style={anim(200)}>
              Live Quiz Games<br/>
              <span className="hero-accent" style={{ position:'relative' }}>
                that Actually Teach
                {/* Animated SVG underline */}
                <svg style={{ position:'absolute', bottom:-10, left:0, width:'100%', height:10, overflow:'visible', pointerEvents:'none' }}
                  viewBox="0 0 300 10" preserveAspectRatio="none">
                  <path d="M0,7 Q75,1 150,5 Q225,9 300,3" stroke="#F5A623" strokeWidth="3"
                    fill="none" strokeLinecap="round"
                    style={{
                      strokeDasharray:350, strokeDashoffset: loaded ? 0 : 350,
                      transition:'stroke-dashoffset 1.4s .6s cubic-bezier(.22,1,.36,1)',
                    }}/>
                </svg>
              </span>
            </h1>

            <p className="hero-sub" style={anim(320)}>
              GamifiedQuiz turns any classroom into a live game show. Teachers host, students join with a PIN — no sign-up, no downloads. Thousands of quizzes, zero cost.
            </p>

            {/* Student PIN join */}
            <div className="pin-join-box" style={anim(420)}>
              <div className="pin-join-label">Student? Enter your Game PIN →</div>
              <div className="pin-join-row">
                <input className="pin-input-hero" type="text" inputMode="numeric" maxLength={6}
                  placeholder="· · · · · ·" value={pin}
                  onChange={e => setPin(e.target.value.replace(/\D/g,'').slice(0,6))}/>
                <button className="pin-go-btn" disabled={pin.length < 6}
                  onClick={() => { navigate('/play'); window.scrollTo({top:0}) }}>
                  Join ⚡
                </button>
              </div>
            </div>

            <div className="hero-cta" style={anim(500)}>
              <button className="btn btn-primary btn-lg"
                onClick={() => { navigate('/signup'); window.scrollTo({top:0}) }}>
                Sign Up  — For Teachers
              </button>
              <button className="btn btn-ghost-dark btn-lg"
                onClick={() => { navigate('/play'); window.scrollTo({top:0}) }}>
                Join as Student
              </button>
            </div>
          </div>

          {/* Right — floating mockup cards */}
          <div className="hero-right" style={anim(280, 'right')}>
            {/* PIN badge */}
            <div className="hero-card hero-card-pin">
              <span className="pin-badge-lbl">Game PIN</span>
              <span className="pin-badge-val">837 261</span>
            </div>

            {/* Question card */}
            <div className="hero-card hero-card-main" style={{ padding:22 }}>
              <div className="card-bar"/>
              <div className="card-q">🌍 What is the capital of Tanzania?</div>
              <div className="card-opts">
                {[
                  { l:'A', t:'Dar es Salaam', ok:false },
                  { l:'B', t:'Dodoma',        ok:true  },
                  { l:'C', t:'Arusha',        ok:false },
                  { l:'D', t:'Mwanza',        ok:false },
                ].map(o => (
                  <div key={o.l} className={`card-opt${o.ok?' ok':''}`}>
                    <span className="card-opt-l">{o.l}</span>
                    {o.t}
                    {o.ok && <span style={{ marginLeft:'auto' }}>✓</span>}
                  </div>
                ))}
              </div>
              {/* Timer bar */}
              <div style={{ display:'flex', alignItems:'center', gap:10 }}>
                <div style={{ flex:1, height:5, background:'#f0f0f0', borderRadius:3, overflow:'hidden' }}>
                  <div style={{ height:'100%', width:'60%', background:'var(--gold)', borderRadius:3, animation:'timerDrain 30s linear infinite' }}/>
                </div>
                <span style={{ fontSize:12, color:'var(--muted)', fontWeight:600 }}>12s</span>
              </div>
            </div>

            {/* Leaderboard card */}
            <div className="hero-card hero-card-lb">
              <div className="lb-title">🏆 Leaderboard</div>
              {[{m:'🥇',n:'Zawadi M.',s:'5,200'},{m:'🥈',n:'Brian K.',s:'4,850'},{m:'🥉',n:'Amina J.',s:'4,600'}].map(r=>(
                <div key={r.n} className="lb-row">
                  <span>{r.m}</span>
                  <span className="lb-name">{r.n}</span>
                  <span className="lb-score">{r.s}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <MarqueeTicker/>

      {/* ── FOOTER ───────────────────────────────────────────── */}
      <footer className="simple-footer">
        <span className="simple-footer-logo">⚡ Gamified<strong>Quiz</strong></span>
        <span className="simple-footer-copy">© 2026 GamifiedQuiz · Free forever · No subscriptions</span>
      </footer>

      <style>{`
        @keyframes heroFloat { 0%{transform:translateY(0);opacity:.3} 100%{transform:translateY(-18px);opacity:.7} }
        @keyframes gridDrift  { 0%{background-position:0 0} 100%{background-position:50px 50px} }
        @keyframes timerDrain { from{width:100%} to{width:0%} }
        @keyframes pulse { 0%,100%{opacity:1;transform:scale(1)} 50%{opacity:.5;transform:scale(.75)} }
        @keyframes float  { 0%,100%{transform:translateY(0)} 50%{transform:translateY(-10px)} }
      `}</style>
    </div>
  )
}
