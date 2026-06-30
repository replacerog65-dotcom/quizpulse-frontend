// src/pages/Home.jsx
// Original layout with CSS classes preserved + animations layered on top:
// - Subtle cursor glow (tiny dot that follows cursor)
// - Scroll-reveal on sections
// - Hero parallax gradient on mouse move
// - Animated SVG underline
// - Animated counters
// - Card hover (already in CSS) + floating hero cards

import { useState, useEffect, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import '../styles/Home.css'

/* ── Data ────────────────────────────────────────────────── */
const QUIZ_TYPES_HOME = [
  { icon:'🧩', label:'Puzzle',          desc:'Unscramble words and piece together answers.',       players:'12K+', color:'#F5A623' },
  { icon:'✅', label:'True or False',   desc:'Rapid-fire binary questions — think fast.',          players:'18K+', color:'#0A8A4A' },
  { icon:'🔢', label:'PIN Quiz',        desc:'Join a live quiz room using a 6-digit game PIN.',   players:'9K+',  color:'#0057B8' },
  { icon:'🔵', label:'Multiple Choice', desc:'4-option questions with live leaderboard updates.', players:'25K+', color:'#C0392B' },
  { icon:'✏️', label:'Fill the Blank',  desc:'Complete the sentence with the correct word.',      players:'7K+',  color:'#8E24AA' },
  { icon:'⚡', label:'Speed Round',     desc:'Race the clock — fastest correct answer wins.',     players:'14K+', color:'#16A085' },
]
const HOW = [
  { num:'01', icon:'👩‍🏫', title:'Teacher Creates Quiz',    desc:'Sign up. Pick from 10,000+ quizzes or build your own. No subscription.' },
  { num:'02', icon:'📋',  title:'Share the Game PIN',      desc:'Start a session to get a unique 6-digit PIN. Share on screen or send it.' },
  { num:'03', icon:'📱',  title:'Students Join Instantly', desc:'Students open the site, type the PIN and a nickname — zero accounts, zero downloads.' },
  { num:'04', icon:'🏆',  title:'Play Live & Get Results', desc:'Live leaderboard after every answer. Export detailed results when done.' },
]
const FAQS = [
  { q:'Is GamifiedQuiz free forever?',            a:'Yes — 100% free. No subscription, no paywalls, no limits on quizzes, questions, or users.' },
  { q:'Do students need to register?',         a:'No. Students only need the 6-digit game PIN from their teacher and a nickname.' },
  { q:'How many quizzes can teachers create?', a:'Unlimited. Create as many quizzes as you want across any subject.' },
  { q:'What quiz formats are available?',      a:'Multiple Choice, True/False, Fill the Blank, PIN Quiz, Word Puzzle, Speed Rounds, and more.' },
  { q:'Can teachers use the quiz library?',    a:'Yes! Browse thousands of community-made quizzes. Copy and customise any of them for free.' },
  { q:'Does it work on mobile phones?',        a:'Absolutely. GamifiedQuiz is fully responsive — students join from any phone or tablet.' },
]
const MARQUEE_ITEMS = [
  '⚡ Unlimited Quizzes','🎯 No Student Registration','🧩 Puzzle Quizzes','✅ True or False',
  '🔢 PIN Quiz','📱 Works on Any Device','🏆 Live Leaderboard','♾️ Always Free','⚡ Speed Rounds',
  '🔵 Multiple Choice','✏️ Fill the Blank','🎓 10,000+ Templates',
]

/* ── Tiny cursor glow (subtle, not distracting) ─────────── */
function CursorGlow() {
  const ref = useRef(null)
  useEffect(() => {
    const el = document.createElement('div')
    el.style.cssText = `
      position:fixed; width:24px; height:24px; border-radius:50%;
      background:radial-gradient(circle, rgba(245,166,35,.35) 0%, transparent 70%);
      pointer-events:none; z-index:9998; transform:translate(-50%,-50%);
      transition:left .08s linear, top .08s linear;
    `
    document.body.appendChild(el)
    ref.current = el
    const fn = e => { el.style.left = e.clientX+'px'; el.style.top = e.clientY+'px' }
    window.addEventListener('mousemove', fn)
    return () => { window.removeEventListener('mousemove', fn); el.remove() }
  }, [])
  return null
}

/* ── Scroll-reveal hook ──────────────────────────────────── */
function useReveal(delay = 0) {
  const ref = useRef(null)
  const [visible, setVisible] = useState(false)
  useEffect(() => {
    const el = ref.current; if (!el) return
    const obs = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) { setVisible(true); obs.disconnect() }
    }, { threshold: 0.12 })
    obs.observe(el)
    return () => obs.disconnect()
  }, [])
  const style = {
    opacity: visible ? 1 : 0,
    transform: visible ? 'translateY(0)' : 'translateY(30px)',
    transition: `opacity .65s cubic-bezier(.22,1,.36,1) ${delay}ms, transform .65s cubic-bezier(.22,1,.36,1) ${delay}ms`,
  }
  return [ref, style]
}

/* ── Animated counter ────────────────────────────────────── */
function Counter({ target, suffix = '' }) {
  const [val, setVal] = useState(0)
  const [ref, sty]   = useReveal()
  const started      = useRef(false)
  useEffect(() => {
    if (sty.opacity !== 1 || started.current) return
    started.current = true
    const n = parseInt(target)
    let start = null
    const dur  = 1800
    const step = ts => {
      if (!start) start = ts
      const prog = Math.min((ts - start) / dur, 1)
      const ease = 1 - Math.pow(1 - prog, 3)
      setVal(Math.round(n * ease))
      if (prog < 1) requestAnimationFrame(step)
    }
    requestAnimationFrame(step)
  }, [sty.opacity, target])
  return <span ref={ref} style={sty}>{val}{suffix}</span>
}

/* ── Marquee ─────────────────────────────────────────────── */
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

/* ── Main ────────────────────────────────────────────────── */
export default function Home() {
  const navigate = useNavigate()
  const [pin,    setPin]    = useState('')
  const [faqIdx, setFaqIdx] = useState(null)
  const [loaded, setLoaded] = useState(false)
  const [mouse,  setMouse]  = useState({ x: 50, y: 50 })

  useEffect(() => { const t = setTimeout(() => setLoaded(true), 60); return () => clearTimeout(t) }, [])

  // Subtle parallax on hero
  useEffect(() => {
    const fn = e => setMouse({ x: e.clientX / window.innerWidth * 100, y: e.clientY / window.innerHeight * 100 })
    window.addEventListener('mousemove', fn)
    return () => window.removeEventListener('mousemove', fn)
  }, [])

  // Entry animation helper (for hero elements only)
  const anim = (delay, from = 'bottom') => ({
    opacity:   loaded ? 1 : 0,
    transform: loaded ? 'none' : from === 'right' ? 'translateX(48px)' : 'translateY(24px)',
    transition: `opacity .7s cubic-bezier(.22,1,.36,1) ${delay}ms, transform .7s cubic-bezier(.22,1,.36,1) ${delay}ms`,
  })

  // Scroll-reveal instances (one per section)
  const [howRef,     howStyle]     = useReveal(0)
  const [quizRef,    quizStyle]    = useReveal(0)
  const [faqRef,     faqStyle]     = useReveal(0)
  const [ctaRef,     ctaStyle]     = useReveal(0)

  return (
    <>
      <CursorGlow />

      {/* ── HERO ─────────────────────────────────────────────── */}
      <section className="hero" style={{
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
                onClick={() => document.getElementById('how')?.scrollIntoView({ behavior:'smooth' })}>
                See How It Works ↓
              </button>
            </div>

            <div className="hero-pills" style={anim(600)}>
              {['✅ No subscription','✅ Unlimited quizzes','✅ No student account','✅ Any device'].map(t => (
                <span key={t} className="hero-pill">{t}</span>
              ))}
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

        <MarqueeTicker/>

        {/* Stats */}
        <div className="hero-stats">
          {[['50','M+','Students Worldwide'],['2','M+','Active Teachers'],['10','K+','Quiz Templates'],['100','%','Free Forever']].map(([n,s,l]) => (
            <div key={l} className="hero-stat">
              <span className="hero-stat-val"><Counter target={n} suffix={s}/></span>
              <span className="hero-stat-lbl">{l}</span>
            </div>
          ))}
        </div>
      </section>

      {/* ── HOW IT WORKS ──────────────────────────────────────── */}
      <section id="how" className="home-section bg-white">
        <div className="container">
          <div ref={howRef} style={howStyle}>
            <div className="section-head">
              <span className="section-tag">How It Works</span>
              <h2 className="section-title">Up and Running<br/><em>in Under 60 Seconds</em></h2>
              <p className="section-sub">No setup hassle, no IT department needed. Just open, create, and play.</p>
            </div>

            <div className="steps-row">
              {HOW.map((s, i) => (
                <div key={s.num} className="step-card" style={{
                  animationDelay: i * 80 + 'ms',
                  transition:'transform .2s, box-shadow .2s',
                }}>
                  <div className="step-num">{s.num}</div>
                  <div className="step-icon">{s.icon}</div>
                  <h3 className="step-title">{s.title}</h3>
                  <p className="step-desc">{s.desc}</p>
                </div>
              ))}
            </div>

            <div className="how-callout">
              <span className="how-callout-icon">🎓</span>
              <div>
                <strong style={{ fontFamily:'var(--font-disp)', fontSize:17, display:'block', marginBottom:4 }}>
                  Students never need to create an account.
                </strong>
                <p style={{ fontSize:14, color:'rgba(255,255,255,.82)', margin:0 }}>
                  They join with only the 6-digit PIN their teacher shares — on any device, in seconds.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ── QUIZ TYPES ────────────────────────────────────────── */}
      <section id="quizzes" className="home-section bg-bg">
        <div className="container">
          <div ref={quizRef} style={quizStyle}>
            <div className="section-head">
              <span className="section-tag">Quiz Library</span>
              <h2 className="section-title">Thousands of Quizzes.<br/><em>Every Format. Every Subject.</em></h2>
              <p className="section-sub">Teachers use ready-made quizzes or build their own — unlimited, always free.</p>
            </div>

            <div className="quiz-types-grid">
              {QUIZ_TYPES_HOME.map((q, i) => (
                <div key={q.label} className="qt-card" style={{ '--qc': q.color }}>
                  <div style={{ fontSize:32 }}>{q.icon}</div>
                  <div>
                    <div style={{ fontFamily:'var(--font-disp)', fontSize:16, fontWeight:700, marginBottom:5 }}>{q.label}</div>
                    <div style={{ fontSize:14, color:'var(--muted)', lineHeight:1.6 }}>{q.desc}</div>
                  </div>
                  <div className="qt-card-foot">
                    <span style={{ fontSize:12, color:'var(--muted)', fontWeight:600 }}>👥 {q.players} played</span>
                    <span className="qt-free">FREE</span>
                  </div>
                </div>
              ))}
            </div>

            <div className="quiz-note">
              <span>📚</span>
              <span>Plus: Image Quizzes, Surveys, Word Clouds, Ranking Questions — new formats every month.</span>
            </div>
          </div>
        </div>
      </section>

      {/* ── FAQ ───────────────────────────────────────────────── */}
      <section id="faq" className="home-section bg-white">
        <div className="container">
          <div ref={faqRef} style={faqStyle}>
            <div className="section-head">
              <span className="section-tag">FAQ</span>
              <h2 className="section-title">Questions?<br/><em>We've Got Answers.</em></h2>
            </div>

            <div className="faq-list">
              {FAQS.map((item, i) => (
                <div key={i} className={`faq-item${faqIdx === i ? ' open' : ''}`}
                  onClick={() => setFaqIdx(faqIdx === i ? null : i)}>
                  <div className="faq-q">
                    <span>{item.q}</span>
                    <span className="faq-chevron">{faqIdx === i ? '−' : '+'}</span>
                  </div>
                  {faqIdx === i && <div className="faq-a">{item.a}</div>}
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ── CTA BANNER ────────────────────────────────────────── */}
      <div ref={ctaRef} style={ctaStyle}>
        <section className="home-section" style={{ background:'linear-gradient(135deg,#003E85,#0057B8,#1A72D4)', padding:'80px 0' }}>
          <div className="container" style={{ textAlign:'center' }}>
            <h2 style={{ fontFamily:'var(--font-disp)', fontSize:'clamp(28px,4vw,44px)', fontWeight:800, color:'#fff', marginBottom:16 }}>
              Ready to Gamify Your Classroom? 🚀
            </h2>
            <p style={{ fontSize:18, color:'rgba(255,255,255,.8)', maxWidth:520, margin:'0 auto 36px', lineHeight:1.7 }}>
              Join 2 million+ teachers using GamifiedQuiz to make learning exciting.
            </p>
            <div style={{ display:'flex', gap:14, justifyContent:'center', flexWrap:'wrap' }}>
              <button className="btn btn-primary btn-lg"
                onClick={() => { navigate('/signup'); window.scrollTo({top:0}) }}>
                Sign Up →
              </button>
              <button className="btn btn-ghost-dark btn-lg"
                onClick={() => { navigate('/play'); window.scrollTo({top:0}) }}>
                Try as Student
              </button>
            </div>
          </div>
        </section>
      </div>

      <style>{`
        @keyframes heroFloat { 0%{transform:translateY(0);opacity:.3} 100%{transform:translateY(-18px);opacity:.7} }
        @keyframes gridDrift  { 0%{background-position:0 0} 100%{background-position:50px 50px} }
        @keyframes timerDrain { from{width:100%} to{width:0%} }
        @keyframes pulse { 0%,100%{opacity:1;transform:scale(1)} 50%{opacity:.5;transform:scale(.75)} }
        @keyframes float  { 0%,100%{transform:translateY(0)} 50%{transform:translateY(-10px)} }
      `}</style>
    </>
  )
}
