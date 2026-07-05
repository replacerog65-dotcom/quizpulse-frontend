// src/components/dashboard/LiveSession.jsx
// Instructor live session — full Kahoot-like experience:
// • Real environment backgrounds (same as students see)
// • QR code + PIN in lobby
// • Environment scene behind question canvas
// • Live leaderboard with avatar chips
// • Reaction overlays from students

import { useState, useEffect, useRef, useCallback } from 'react'
import QRCodeLib from 'qrcode'

const JOIN_URL = `${window.location.origin}/play`
import { LIVE_ENVIRONMENTS } from '../../utils/quizData'
import {
  createSession, pushQuestion, revealResults,
  showLeaderboard, endSession, getSession, useReactionPoll,
} from '../../utils/gameSession'
import { getEcho } from '../../lib/echo'
import EnvironmentScene from '../student/EnvironmentScene'
import { playLeaderboard, playWinner, playQuestionMusic, stopBg } from '../../utils/audioEngine'
import '../../styles/Environments.css'

/* ── Demo data ──────────────────────────────────────────── */
const DEMO_Q = [
  { text:'🌍 What is the capital of Tanzania?', options:['Dar es Salaam','Dodoma','Arusha','Mwanza'], correct:1, timeLimit:30 },
  { text:'🔬 Powerhouse of the cell?', options:['Nucleus','Ribosome','Mitochondria','Golgi body'], correct:2, timeLimit:25 },
  { text:'💻 What does HTML stand for?', options:['Hyper Text Markup Language','High Tech Modern Language','Hyper Transfer Mode Language','Home Tool Markup Language'], correct:0, timeLimit:30 },
  { text:'📐 Value of π to 2 decimal places?', options:['3.12','3.14','3.16','3.18'], correct:1, timeLimit:20 },
]
const DEMO_BOARD = [
  {id:'d1',name:'Zawadi M.',score:5200,streak:3,avatar:{character:'🦊',accessory:'👑',bg:'#0057B8'}},
  {id:'d2',name:'Brian K.',score:4850,streak:2,avatar:{character:'🐯',accessory:'🎩',bg:'#12B76A'}},
  {id:'d3',name:'Amina J.',score:4600,streak:1,avatar:{character:'🦄',accessory:'🎪',bg:'#8B5CF6'}},
  {id:'d4',name:'John O.',score:4200,streak:0,avatar:{character:'🐺',accessory:'🕶️',bg:'#E53935'}},
  {id:'d5',name:'Sarah M.',score:3900,streak:0,avatar:{character:'🐸',accessory:'🎓',bg:'#F5A623'}},
]
const ANS_META = [
  {shape:'▲', bg:'#1B4FE8', label:'Blue'},
  {shape:'◆', bg:'#111827', label:'Dark'},
  {shape:'●', bg:'#E53935', label:'Red'},
  {shape:'■', bg:'#F5A623', label:'Yellow'},
]

/* Collection (ungraded) question types */
const COLLECTION_TYPES = new Set(['poll', 'scale', 'brain', 'drop'])

/* Coerce backend question.options into a flat array the answer grid can render.
   Puzzle and matching get their own host views, not colored answer buttons. */
/* Option items may be plain strings or {text, origIdx} (LiveQuestionResource shuffle). */
const optText = (x) => (x && typeof x === 'object' ? x.text : x) ?? ''

function getDisplayOptions(q) {
  if (!q) return []
  if (q.type === 'puzzle' || q.type === 'matching') return []
  if (Array.isArray(q.options)) return q.options
  if (q.type === 'tf') return ['True', 'False']
  return []
}

/* Short hint for open-answer types (no clickable options on host screen). */
const OPEN_HINT = {
  type:       'Students type their answer on their phones',
  fill_blank: 'Students fill in the blanks on their phones',
  numeric:    'Students type a number on their phones',
  drop:       'Students drop a pin on the map on their phones',
  brain:      'Open brainstorm — responses appear after reveal',
  scale:      'Students rate on a slider on their phones',
  puzzle:     'Students reorder pieces on their phones',
  matching:   'Students drag pairs to match on their phones',
}

/* ── Avatar composite with fitted accessory ─────────────── */
const ACC_POSITIONS = {
  '🎩': { top:'-30%', left:'50%', transform:'translateX(-50%)', fontSize:'0.48em' },
  '🎪': { top:'-30%', left:'50%', transform:'translateX(-50%)', fontSize:'0.48em' },
  '🎓': { top:'-28%', left:'50%', transform:'translateX(-50%)', fontSize:'0.46em' },
  '🧢': { top:'-26%', left:'50%', transform:'translateX(-50%)', fontSize:'0.44em' },
  '👑': { top:'-32%', left:'50%', transform:'translateX(-50%)', fontSize:'0.5em' },
  '🕶️': { top:'28%',  left:'50%', transform:'translateX(-50%)', fontSize:'0.48em' },
  '🎭': { top:'25%',  left:'50%', transform:'translateX(-50%)', fontSize:'0.46em' },
  '🪄': { top:'15%',  right:'-25%', transform:'rotate(20deg)', fontSize:'0.42em' },
  '🎤': { bottom:'-16%', left:'50%', transform:'translateX(-50%)', fontSize:'0.38em' },
  '⭐': { top:'-18%', right:'-18%', fontSize:'0.38em' },
  '🏆': { top:'-18%', right:'-18%', fontSize:'0.36em' },
  '🔮': { top:'-18%', right:'-18%', fontSize:'0.38em' },
}

function AvatarBadge({ avatar, size = 40, style = {} }) {
  const char = avatar?.character || '🦊'
  const acc  = avatar?.accessory  || ''
  const bg   = avatar?.bg         || '#0057B8'
  const pos  = ACC_POSITIONS[acc] || { top:'-15%', right:'-15%', fontSize:'0.38em' }

  return (
    <div style={{
      width: size, height: size, borderRadius: '50%',
      background: bg, display: 'flex', alignItems: 'center', justifyContent: 'center',
      fontSize: size * 0.55, position: 'relative', flexShrink: 0,
      border: '2px solid rgba(255,255,255,.3)', ...style,
    }}>
      <span>{char}</span>
      {acc && (
        <span style={{ position: 'absolute', lineHeight: 1, ...pos }}>{acc}</span>
      )}
    </div>
  )
}

/* ── Real scannable QR Code ──────────────────────────────── */
function QRCode({ value, size = 140 }) {
  const canvasRef = useRef(null)
  useEffect(() => {
    if (!canvasRef.current || !value) return
    QRCodeLib.toCanvas(canvasRef.current, value, {
      width: size,
      margin: 2,
      color: { dark: '#0057B8', light: '#ffffff' },
    })
  }, [value, size])
  return <canvas ref={canvasRef} style={{ borderRadius: 8 }} />
}

/* ── Sound visualizer ───────────────────────────────────── */
function SoundViz({ color = '#F5A623' }) {
  return (
    <div style={{ display:'flex', alignItems:'flex-end', gap:3, height:26 }}>
      {[.4,.8,.6,1,.5,.9,.3,.7].map((h,i) => (
        <div key={i} style={{
          width:4, background:color, borderRadius:2, minHeight:4,
          animation:`soundBounce ${.4+h*.4}s ease infinite alternate`,
          animationDelay: i*.07+'s',
        }}/>
      ))}
    </div>
  )
}

/* ── Timer bar ──────────────────────────────────────────── */
function TimerBar({ timeLimit, start, onExpire }) {
  const [rem, setRem] = useState(timeLimit)
  const fired = useRef(false)
  useEffect(() => {
    fired.current = false; setRem(timeLimit)
    const id = setInterval(() => {
      const left = Math.max(0, timeLimit - (Date.now()-start)/1000)
      setRem(Math.ceil(left))
      if (left === 0 && !fired.current) { fired.current=true; onExpire?.() }
    }, 500)
    return () => clearInterval(id)
  }, [timeLimit, start, onExpire])
  const pct = rem/timeLimit*100
  const col = rem>timeLimit*.5?'#12B76A':rem>timeLimit*.2?'#F5A623':'#E53935'
  return (
    <div className="live-timer-wrap">
      <div className="live-timer-bar">
        <div className="live-timer-fill" style={{ width:pct+'%', background:col }}/>
      </div>
      <div className="live-timer-num" style={{ color:col }}>{rem}</div>
    </div>
  )
}

/* ── Confetti ───────────────────────────────────────────── */
const CF = ['#F5A623','#0057B8','#12B76A','#E53935','#FFD700','#FF6B6B','#DDA0DD']
function Confetti({ active }) {
  if (!active) return null
  return (
    <div style={{ position:'absolute', inset:0, pointerEvents:'none', zIndex:30, overflow:'hidden' }}>
      {Array.from({length:60}).map((_,i) => (
        <div key={i} style={{
          position:'absolute', top:-20, left:Math.random()*100+'%',
          width:7+Math.random()*9, height:7+Math.random()*9,
          background:CF[i%CF.length], borderRadius:Math.random()>.5?'50%':2,
          animation:`confettiFall ${1.8+Math.random()*1.5}s linear both`,
          animationDelay:Math.random()*0.8+'s',
          '--cx':(Math.random()-.5)*220+'px','--cr':Math.random()*1440-720+'deg',
        }}/>
      ))}
      <style>{`@keyframes confettiFall{0%{transform:translateX(0) rotate(0deg) scale(1);opacity:1}100%{transform:translateX(var(--cx)) translateY(110vh) rotate(var(--cr)) scale(.3);opacity:0}}`}</style>
    </div>
  )
}

/* ── Floating reaction popup ────────────────────────────── */
function ReactionFloat({ r }) {
  const x = useRef(10 + Math.random()*75).current
  const y = useRef(10 + Math.random()*50).current
  return (
    <div style={{
      position:'absolute', left:x+'%', bottom:y+'%', zIndex:40,
      display:'flex', flexDirection:'column', alignItems:'center', gap:4,
      pointerEvents:'none',
      animation:'reactionFloat 2.5s ease forwards',
    }}>
      <span style={{ fontSize:52, filter:'drop-shadow(0 4px 10px rgba(0,0,0,.6))' }}>{r.emoji}</span>
      <span style={{
        fontFamily:'Lexend', fontSize:12, fontWeight:800, color:'#fff',
        background:'rgba(0,0,0,.7)', padding:'3px 10px', borderRadius:100,
        whiteSpace:'nowrap', boxShadow:'0 2px 8px rgba(0,0,0,.4)',
      }}>{r.playerName}</span>
    </div>
  )
}

/* ── Hex color → rgba helper ────────────────────────────── */
function hexToRgba(hex, alpha) {
  const r = parseInt(hex.slice(1,3), 16)
  const g = parseInt(hex.slice(3,5), 16)
  const b = parseInt(hex.slice(5,7), 16)
  return `rgba(${r},${g},${b},${alpha})`
}

/* ── Recent-reaction strip (instructor) ─────────────────── */
function ReactionStrip({ log }) {
  if (!log.length) return null
  return (
    <div style={{
      position:'absolute', bottom:18, right:20, zIndex:50, pointerEvents:'none',
      display:'flex', flexDirection:'column', alignItems:'flex-end', gap:6,
    }}>
      {log.map(r => (
        <div key={r._id} style={{
          display:'flex', alignItems:'center', gap:8,
          background:'rgba(0,0,0,.72)', backdropFilter:'blur(10px)',
          border:'1px solid rgba(255,255,255,.22)', borderRadius:100,
          padding:'7px 16px', animation:'chipIn .3s cubic-bezier(.34,1.56,.64,1)',
          boxShadow:'0 4px 18px rgba(0,0,0,.35)',
        }}>
          <span style={{ fontSize:24 }}>{r.emoji}</span>
          <span style={{ fontFamily:'Lexend', fontWeight:700, fontSize:12, color:'#fff', maxWidth:130, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>
            {r.playerName}
          </span>
        </div>
      ))}
    </div>
  )
}

/* ── Environment picker with real previews ──────────────── */
const ENV_PREVIEW_BG = {
  classroom: 'linear-gradient(180deg,#E8F4FF 0%,#F5F0E8 40%,#C4956A 100%)',
  temple:    'linear-gradient(180deg,#E8540A 0%,#F39C12 50%,#1A0F08 100%)',
  military:  'linear-gradient(180deg,#0a1505 0%,#2A4A10 60%,#1a3a08 100%)',
  space:     'radial-gradient(ellipse at 50% 0%,#0a0540 0%,#000510 100%)',
  ocean:     'linear-gradient(180deg,#0066AA 0%,#003860 60%,#001830 100%)',
  savanna:   'linear-gradient(180deg,#8B0000 0%,#C0392B 20%,#E67E22 50%,#F39C12 70%,#5A3010 100%)',
  kili:      'linear-gradient(180deg,#0D47A1 0%,#1976D2 30%,#90CAF9 58%,#4A6820 78%,#2E4010 100%)',
  zanzibar:  'linear-gradient(180deg,#0288D1 0%,#00BCD4 40%,#00838F 62%,#F5DEB3 82%,#D4A954 100%)',
}
const ENV_ICONS = {
  classroom: ['🏫','🪟','📋','✏️'],
  temple:    ['🏛️','🪔','🌸','⛩️'],
  military:  ['🎖️','⛺','🔦','🔥'],
  space:     ['🚀','🪐','⭐','🌌'],
  ocean:     ['🌊','🐠','🐟','🪸'],
  savanna:   ['🌅','🦁','🦒','🐘'],
  kili:      ['🏔️','🐘','🦒','🦅'],
  zanzibar:  ['🏝️','🌴','⛵','🌊'],
}

function EnvPicker({ onPick, onClose, defaultEnvId }) {
  const [selected, setSelected] = useState(() =>
    defaultEnvId ? LIVE_ENVIRONMENTS.find(e => e.id === defaultEnvId) ?? null : null
  )

  return (
    <div className="modal-ov" onClick={e => e.target===e.currentTarget && onClose()}>
      <div className="modal-box" style={{ maxWidth:700, width:'95vw' }}>
        <div className="modal-title">🌍 Choose Live Environment</div>
        <div className="modal-sub">
          Students see this exact environment on their phones. Pick what fits your lesson!
        </div>
        <div style={{ display:'grid', gridTemplateColumns:'repeat(3,1fr)', gap:12, marginBottom:20 }}>
          {LIVE_ENVIRONMENTS.map(env => {
            const isSel = selected?.id === env.id
            return (
              <div key={env.id} onClick={() => setSelected(env)}
                style={{
                  borderRadius: 'var(--r-lg)', overflow:'hidden', cursor:'pointer',
                  border: isSel ? '3px solid var(--gold)' : '3px solid transparent',
                  boxShadow: isSel ? '0 0 0 2px var(--blue), 0 8px 24px rgba(0,87,184,.3)' : 'var(--sh)',
                  transform: isSel ? 'scale(1.04)' : 'none',
                  transition:'all .22s cubic-bezier(.34,1.56,.64,1)',
                }}>
                <div style={{ height:90, background:ENV_PREVIEW_BG[env.id]||'#003E85', position:'relative', overflow:'hidden', display:'flex', alignItems:'center', justifyContent:'center' }}>
                  <div style={{ display:'flex', gap:8, flexWrap:'wrap', justifyContent:'center', padding:'0 10px' }}>
                    {(ENV_ICONS[env.id]||['🌍']).map((ic,i) => (
                      <span key={i} style={{ fontSize:22, animation:`float ${2+i*.5}s ease-in-out infinite alternate`, animationDelay:i*.3+'s', filter:'drop-shadow(0 2px 4px rgba(0,0,0,.4))' }}>{ic}</span>
                    ))}
                  </div>
                  {isSel && (
                    <div style={{ position:'absolute', top:8, right:8, width:22, height:22, background:'var(--gold)', borderRadius:'50%', display:'flex', alignItems:'center', justifyContent:'center', fontSize:12, fontWeight:800, color:'var(--text)' }}>✓</div>
                  )}
                </div>
                <div style={{ background:'#fff', padding:'10px 12px', display:'flex', alignItems:'center', gap:8 }}>
                  <span style={{ fontSize:18 }}>{env.emoji}</span>
                  <div>
                    <div style={{ fontFamily:'var(--font-disp)', fontSize:13, fontWeight:800, color:'var(--text)' }}>{env.label}</div>
                    <div style={{ fontSize:11, color:'var(--muted)', marginTop:2 }}>{env.desc.slice(0,36)}…</div>
                  </div>
                </div>
              </div>
            )
          })}
        </div>

        <div style={{ display:'flex', gap:10 }}>
          <button className="btn btn-primary btn-full" disabled={!selected}
            style={{ opacity: selected ? 1 : .5, fontSize: 16, padding: '14px' }}
            onClick={() => { if (selected) onPick(selected) }}>
            ▶ Start{selected ? ` — ${selected.label}` : ' (choose environment)'}
          </button>
          <button className="btn btn-sm"
            style={{ background:'var(--bg2)', color:'var(--muted)', border:'1px solid var(--border)', padding:'14px 20px' }}
            onClick={onClose}>Cancel</button>
        </div>
      </div>
    </div>
  )
}

/* ── Live Leaderboard panel ─────────────────────────────── */
function LiveLeaderboard({ players, title = '🏆 Live Rankings' }) {
  const sorted = [...players].sort((a,b) => (b.score||0)-(a.score||0))
  return (
    <div style={{
      background:'rgba(0,0,0,.45)', backdropFilter:'blur(12px)',
      borderRadius:16, padding:'14px 16px',
      border:'1px solid rgba(255,255,255,.15)',
      minWidth:220, maxWidth:280, flexShrink:0,
    }}>
      <div style={{ fontFamily:'Lexend', fontWeight:800, fontSize:13, color:'#FFD700', marginBottom:10, textAlign:'center' }}>
        {title}
      </div>
      {sorted.slice(0,6).map((p,i) => (
        <div key={p.id||i} style={{
          display:'flex', alignItems:'center', gap:8, padding:'7px 8px',
          borderRadius:10, marginBottom:3,
          background: i===0 ? 'rgba(255,215,0,.15)' : i===1 ? 'rgba(192,192,192,.1)' : 'rgba(255,255,255,.05)',
          animation:`slideRight .3s ${i*.07}s var(--ease,cubic-bezier(.22,1,.36,1)) both`,
        }}>
          <span style={{ width:22, textAlign:'center', fontFamily:'Lexend', fontWeight:800, fontSize:14 }}>
            {i===0?'🥇':i===1?'🥈':i===2?'🥉':`#${i+1}`}
          </span>
          <AvatarBadge avatar={p.avatar} size={28}/>
          <span style={{ flex:1, fontSize:13, fontWeight:600, color:'#fff', overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>
            {p.name}
          </span>
          {(p.streak||0)>1 && <span style={{ fontSize:11, color:'#FF6432' }}>🔥{p.streak}</span>}
          <span style={{ fontFamily:'Lexend', fontWeight:800, color:'#FFD700', fontSize:13, flexShrink:0 }}>
            {(p.score||0).toLocaleString()}
          </span>
        </div>
      ))}
    </div>
  )
}

/* ══════════════════════════════════════════════════════════
   HOST-SIDE LIVE VIEWS  (one per interactive/ungraded type)
══════════════════════════════════════════════════════════ */

/** Puzzle: question phase shows shuffled order (same as students); reveal shows correct order */
function PuzzleHostView({ q, liveOptions, phase, aCount, pCount }) {
  const isReveal = phase === 'reveal'
  const showShuffled = !isReveal && Array.isArray(liveOptions) && liveOptions.length > 0

  if (showShuffled) {
    return (
      <div style={{ background:'rgba(255,255,255,.95)', borderRadius:'var(--r-lg)', padding:'20px 24px', display:'flex', flexDirection:'column', gap:8 }}>
        <div style={{ fontFamily:'Lexend', fontWeight:700, fontSize:13, color:'var(--muted)', textAlign:'center', marginBottom:6 }}>
          🧩 Shuffled order — same as students see · <strong>{aCount}/{pCount}</strong> arranged
        </div>
        {liveOptions.map((item, i) => (
          <div key={i} style={{ display:'flex', alignItems:'center', gap:12, padding:'11px 16px', background: ANS_META[i % 4]?.bg || '#555', borderRadius:10 }}>
            <span style={{ fontFamily:'Lexend', fontWeight:900, fontSize:20, color:'rgba(255,255,255,.6)', minWidth:28, textAlign:'center' }}>{i + 1}</span>
            <span style={{ fontFamily:'Lexend', fontWeight:700, fontSize:15, color:'#fff', flex:1 }}>
              {optText(item)}
            </span>
          </div>
        ))}
      </div>
    )
  }

  const pieces = Array.isArray(q.options) ? q.options : []
  return (
    <div style={{ background:'rgba(255,255,255,.95)', borderRadius:'var(--r-lg)', padding:'20px 24px', display:'flex', flexDirection:'column', gap:8 }}>
      <div style={{ fontFamily:'Lexend', fontWeight:700, fontSize:13, color:'var(--muted)', textAlign:'center', marginBottom:6 }}>
        🧩 Correct order revealed · <strong>{aCount}/{pCount}</strong> arranged
      </div>
      {pieces.map((p, i) => (
        <div key={i} style={{ display:'flex', alignItems:'center', gap:12, padding:'11px 16px', background: ANS_META[i % 4]?.bg || '#555', borderRadius:10 }}>
          <span style={{ fontFamily:'Lexend', fontWeight:900, fontSize:20, color:'rgba(255,255,255,.6)', minWidth:28, textAlign:'center' }}>{i + 1}</span>
          <span style={{ fontFamily:'Lexend', fontWeight:700, fontSize:15, color:'#fff', flex:1 }}>{optText(p)}</span>
        </div>
      ))}
    </div>
  )
}

/** Matching: question phase shows shuffled right column (same as students); reveal shows correct pairs */
function MatchingHostView({ q, liveOptions, phase, aCount, pCount }) {
  const isReveal = phase === 'reveal'
  const left = q.options?.left || []
  const showShuffled = !isReveal && liveOptions?.left && Array.isArray(liveOptions.right) && liveOptions.right.length > 0

  if (showShuffled) {
    const shuffledRight = liveOptions.right
    return (
      <div style={{ background:'rgba(255,255,255,.95)', borderRadius:'var(--r-lg)', padding:'20px 24px' }}>
        <div style={{ fontFamily:'Lexend', fontWeight:700, fontSize:13, color:'var(--muted)', textAlign:'center', marginBottom:14 }}>
          🔗 Shuffled pairs — same as students see · <strong>{aCount}/{pCount}</strong> matched
        </div>
        {left.map((l, i) => (
          <div key={i} style={{ display:'flex', alignItems:'center', gap:8, marginBottom:8 }}>
            <div style={{ flex:1, padding:'10px 14px', background:'#1368CE', borderRadius:10, fontFamily:'Lexend', fontWeight:700, fontSize:14, color:'#fff', textAlign:'center' }}>{optText(l)}</div>
            <span style={{ fontSize:22, color:'rgba(255,255,255,.7)' }}>↔</span>
            <div style={{ flex:1, padding:'10px 14px', background:'rgba(18,183,106,.6)', borderRadius:10, fontFamily:'Lexend', fontWeight:700, fontSize:14, color:'#fff', textAlign:'center' }}>
              {optText(shuffledRight[i]) || '?'}
            </div>
          </div>
        ))}
      </div>
    )
  }

  const right = q.options?.right || []
  return (
    <div style={{ background:'rgba(255,255,255,.95)', borderRadius:'var(--r-lg)', padding:'20px 24px' }}>
      <div style={{ fontFamily:'Lexend', fontWeight:700, fontSize:13, color:'var(--muted)', textAlign:'center', marginBottom:14 }}>
        🔗 Correct pairs revealed · <strong>{aCount}/{pCount}</strong> matched
      </div>
      {left.map((l, i) => (
        <div key={i} style={{ display:'flex', alignItems:'center', gap:8, marginBottom:8 }}>
          <div style={{ flex:1, padding:'10px 14px', background:'#1368CE', borderRadius:10, fontFamily:'Lexend', fontWeight:700, fontSize:14, color:'#fff', textAlign:'center' }}>{optText(l)}</div>
          <span style={{ fontSize:22, color:'rgba(255,255,255,.7)' }}>→</span>
          <div style={{ flex:1, padding:'10px 14px', background:'#12B76A', borderRadius:10, fontFamily:'Lexend', fontWeight:700, fontSize:14, color:'#fff', textAlign:'center' }}>{optText(right[i]) || '?'}</div>
        </div>
      ))}
    </div>
  )
}

/** Poll: election-style live vote bars */
function PollHostView({ q, session, aCount, pCount }) {
  const opts       = Array.isArray(q.options) ? q.options : []
  const counts     = session?.voteCounts || {}
  const totalVotes = Math.max(Object.values(counts).reduce((s, v) => s + Number(v), 0), 1)
  const POLL_COLORS = ['#1B4FE8','#12B76A','#E53935','#F5A623','#8E24AA','#16A085']

  return (
    <div style={{ background:'rgba(255,255,255,.95)', borderRadius:'var(--r-lg)', padding:'20px 24px', display:'flex', flexDirection:'column', gap:12 }}>
      <div style={{ fontFamily:'Lexend', fontWeight:700, fontSize:13, color:'var(--muted)', textAlign:'center' }}>
        🗳️ Live Votes — <strong>{aCount}</strong> of <strong>{pCount}</strong> voted
      </div>
      {opts.map((opt, i) => {
        const count = Number(counts[String(i)] ?? 0)
        const pct   = Math.round(count / totalVotes * 100)
        const col   = POLL_COLORS[i % POLL_COLORS.length]
        return (
          <div key={i}>
            <div style={{ display:'flex', justifyContent:'space-between', marginBottom:4 }}>
              <span style={{ fontFamily:'Lexend', fontWeight:700, fontSize:14, color:'var(--text)' }}>{opt}</span>
              <span style={{ fontFamily:'Lexend', fontWeight:800, fontSize:14, color:col }}>{count} vote{count !== 1 ? 's' : ''} · {pct}%</span>
            </div>
            <div style={{ height:30, background:'rgba(0,0,0,.08)', borderRadius:8, overflow:'hidden' }}>
              <div style={{
                height:'100%', width: pct + '%', minWidth: count > 0 ? 36 : 0,
                background: col, borderRadius:8, transition:'width .7s cubic-bezier(.22,1,.36,1)',
                display:'flex', alignItems:'center', justifyContent:'flex-end', paddingRight:8,
              }}>
                {pct > 8 && <span style={{ fontFamily:'Lexend', fontWeight:800, fontSize:12, color:'#fff' }}>{pct}%</span>}
              </div>
            </div>
          </div>
        )
      })}
    </div>
  )
}

/** Scale: live average number + histogram of ratings */
function ScaleHostView({ q, session, aCount, pCount }) {
  const answersMap = session?.answersMap || {}
  const values     = Object.values(answersMap).map(Number).filter(v => !isNaN(v))
  const meta       = q.meta || {}
  const min        = meta.min ?? 1
  const max        = meta.max ?? (meta.steps ?? 5)
  const avg        = values.length ? (values.reduce((s, v) => s + v, 0) / values.length).toFixed(1) : '—'

  const dist = {}
  for (let v = min; v <= max; v++) dist[v] = 0
  values.forEach(v => { if (v >= min && v <= max) dist[v] = (dist[v] || 0) + 1 })
  const maxBin = Math.max(...Object.values(dist), 1)

  return (
    <div style={{ background:'rgba(255,255,255,.95)', borderRadius:'var(--r-lg)', padding:'20px 24px', textAlign:'center' }}>
      <div style={{ fontFamily:'Lexend', fontWeight:700, fontSize:13, color:'var(--muted)', marginBottom:8 }}>
        ⭐ Live Ratings — <strong>{aCount}</strong> of <strong>{pCount}</strong> responded
      </div>
      <div style={{ fontFamily:'Lexend', fontWeight:900, fontSize:64, color:'#F5A623', lineHeight:1, marginBottom:16 }}>
        {avg}
      </div>
      <div style={{ display:'flex', alignItems:'flex-end', justifyContent:'center', gap:6, height:64 }}>
        {Object.entries(dist).map(([val, count]) => (
          <div key={val} style={{ display:'flex', flexDirection:'column', alignItems:'center', gap:3 }}>
            <div style={{ width:34, height:Math.max(4, Math.round(count / maxBin * 60)), background:'#1368CE', borderRadius:'4px 4px 0 0', transition:'height .6s' }}/>
            <span style={{ fontSize:11, fontWeight:800, color:'var(--muted)' }}>{val}</span>
          </div>
        ))}
      </div>
      <div style={{ display:'flex', justifyContent:'space-between', marginTop:6, fontSize:11, color:'var(--muted)', fontWeight:600 }}>
        <span>{meta.minLabel || ''}</span>
        <span>{meta.maxLabel || ''}</span>
      </div>
    </div>
  )
}

/** Brainstorm: scrolling list of live student responses */
function BrainHostView({ session, aCount, pCount }) {
  const answersMap = session?.answersMap || {}
  const responses  = Object.values(answersMap).filter(v => v && String(v).trim())
  const IDEA_COLORS = ['#E8F4FF','#FFF3E0','#E8F5E9','#FCE4EC','#F3E5F5','#E0F7FA','#FFFDE7','#EDE7F6']

  return (
    <div style={{ background:'rgba(255,255,255,.95)', borderRadius:'var(--r-lg)', padding:'20px 24px', display:'flex', flexDirection:'column', gap:10 }}>
      <div style={{ fontFamily:'Lexend', fontWeight:700, fontSize:13, color:'var(--muted)', textAlign:'center' }}>
        💡 Brainstorm — <strong>{responses.length}</strong> ideas so far from <strong>{pCount}</strong> students
      </div>
      <div style={{ display:'flex', flexWrap:'wrap', gap:8, maxHeight:200, overflowY:'auto' }}>
        {responses.length === 0 ? (
          <div style={{ width:'100%', textAlign:'center', color:'var(--muted)', fontSize:14, fontWeight:600, padding:'18px 0' }}>
            Waiting for ideas…
          </div>
        ) : responses.map((r, i) => (
          <div key={i} style={{
            background: IDEA_COLORS[i % IDEA_COLORS.length],
            borderRadius:20, padding:'7px 16px',
            fontFamily:'Lexend', fontWeight:700, fontSize:14, color:'var(--text)',
            animation:'chipIn .3s cubic-bezier(.34,1.56,.64,1)',
            border:'1px solid rgba(0,0,0,.07)',
          }}>
            {String(r).slice(0, 80)}{String(r).length > 80 ? '…' : ''}
          </div>
        ))}
      </div>
    </div>
  )
}

/** Drop / Pin: show image with student pins as dots; reveal shows target zone for pin */
function PinHostView({ q, session, aCount, pCount, phase }) {
  const answersMap = session?.answersMap || {}
  const isReveal = phase === 'reveal'
  const isGradedPin = q.type === 'pin'
  const target = q.meta?.target  // {x, y} — only present in instructor full question (QuestionResource)
  const radius = q.meta?.radius ?? 8

  const pins = Object.values(answersMap)
    .map(v => {
      const parts = String(v || '').split(',')
      const x = parseFloat(parts[0]); const y = parseFloat(parts[1])
      if (isNaN(x) || isNaN(y)) return null
      let correct = false
      if (isReveal && isGradedPin && target) {
        const dx = x - target.x; const dy = y - target.y
        correct = Math.sqrt(dx * dx + dy * dy) <= radius
      }
      return { x, y, correct }
    })
    .filter(Boolean)

  const correctCount = pins.filter(p => p.correct).length
  const imgUrl = q.media?.url

  return (
    <div style={{ background:'rgba(255,255,255,.95)', borderRadius:'var(--r-lg)', padding:'20px 24px' }}>
      <div style={{ fontFamily:'Lexend', fontWeight:700, fontSize:13, color:'var(--muted)', textAlign:'center', marginBottom:12 }}>
        {isReveal && isGradedPin
          ? <>📍 Results — <span style={{ color:'#12B76A' }}>{correctCount} correct</span> · {pins.length - correctCount} missed · {pCount} players</>
          : <>📍 {isGradedPin ? 'Student Pins' : 'Drop Pin'} — <strong>{pins.length}</strong> of <strong>{pCount}</strong> placed</>
        }
      </div>
      <div style={{ position:'relative', borderRadius:10, overflow:'hidden', minHeight:160, background: imgUrl ? '#000' : 'rgba(0,0,0,.06)', display:'flex', alignItems:'center', justifyContent:'center' }}>
        {imgUrl
          ? <img src={imgUrl} alt="question media" style={{ width:'100%', display:'block', maxHeight:260, objectFit:'contain' }}/>
          : <span style={{ fontSize:14, color:'var(--muted)', fontWeight:600 }}>No image attached</span>
        }
        {/* Target zone circle — shown at reveal for pin questions */}
        {isReveal && isGradedPin && target && (
          <div title="Correct zone" style={{
            position:'absolute', left:`${target.x}%`, top:`${target.y}%`,
            width:`${radius * 2}%`, height:`${radius * 2}%`,
            transform:'translate(-50%,-50%)',
            borderRadius:'50%', border:'3px solid #12B76A',
            background:'rgba(18,183,106,.22)',
            pointerEvents:'none',
          }}/>
        )}
        {pins.map((p, i) => (
          <div key={i} title={`Pin ${i + 1}${p.correct ? ' ✓' : ''}`} style={{
            position:'absolute', left:`${p.x}%`, top:`${p.y}%`,
            transform:'translate(-50%, -100%)',
            fontSize:20,
            filter: isReveal && isGradedPin
              ? (p.correct ? 'drop-shadow(0 0 6px #12B76A)' : 'drop-shadow(0 0 6px #E53935) grayscale(.6)')
              : 'drop-shadow(0 2px 4px rgba(0,0,0,.55))',
            opacity: isReveal && isGradedPin && !p.correct ? 0.6 : 1,
            animation:'chipIn .25s cubic-bezier(.34,1.56,.64,1)',
            pointerEvents:'none',
          }}>📍</div>
        ))}
      </div>
    </div>
  )
}

/* ══════════════════════════════════════════════════════════
   MAIN LiveSession Component
══════════════════════════════════════════════════════════ */
export default function LiveSession({ quiz, onClose, toast }) {
  const [phase,      setPhase]      = useState('env')
  const [env,        setEnv]        = useState(null)
  const [pin,        setPin]        = useState(null)
  const [session,    setSession]    = useState(null)
  const [curQIdx,    setCurQIdx]    = useState(0)
  const [reactions,    setReactions]    = useState([])
  const [reactionLog,  setReactionLog]  = useState([])
  const [confetti,     setConfetti]     = useState(false)
  const [showLB,       setShowLB]       = useState(true)
  const [loading,      setLoading]      = useState(false)
  const [answeredCount, setAnsweredCount] = useState(0)
  const pollRef            = useRef(null)
  const echoRef            = useRef(null)
  const shownReactionsRef  = useRef(new Set())

  /* ── Incoming student reactions via public channel ──── */
  const onReaction = useCallback(r => {
    const _id = Date.now() + Math.random()
    setReactions(p => [...p, { ...r, _id }])
    setReactionLog(p => [...p.slice(-5), { ...r, _id }])
    setTimeout(() => setReactions(p => p.filter(x => x._id !== _id)), 2600)
    setTimeout(() => setReactionLog(p => p.filter(x => x._id !== _id)), 6000)
  }, [])
  useReactionPoll(onReaction, pin)

  /* ── Poll session state + HTTP reaction fallback ───────── */
  useEffect(() => {
    if (!pin) return
    let cancelled = false
    const poll = async () => {
      while (!cancelled) {
        try {
          const s = await getSession(pin)
          if (!cancelled && s) {
            setSession(s)
            // HTTP fallback: show reactions received when Echo/WebSocket is down
            s.recentReactions?.forEach(r => {
              const key = `${r.playerName}:${r.emoji}:${r.ts}`
              if (!shownReactionsRef.current.has(key)) {
                shownReactionsRef.current.add(key)
                onReaction(r)
              }
            })
          }
        } catch (_) {}
        if (!cancelled) await new Promise(r => setTimeout(r, 1500))
      }
    }
    poll()
    return () => { cancelled = true }
  }, [pin, onReaction])

  /* ── Echo: player joins + answered progress ─────────── */
  useEffect(() => {
    if (!pin) return
    const echo = getEcho()
    const presence = echo.join(`session.${pin}`)
      .listen('.PlayerJoined', () => {
        // session poll will pick up the new player
      })
    const privateChannel = echo.private(`session.${pin}.host`)
      .listen('.PlayerAnswered', ({ answered_count }) => {
        setAnsweredCount(answered_count)
      })
    echoRef.current = { presence, privateChannel }
    return () => {
      echo.leave(`session.${pin}`)
      echo.leave(`session.${pin}.host`)
    }
  }, [pin])

  const pickEnv = async (e) => {
    setEnv(e)
    setLoading(true)
    try {
      const s = await createSession({ quizId: quiz?.id, env: e.id })
      setPin(s.pin)
      setSession(s)
      setPhase('lobby')
      toast?.(`Session ready! PIN: ${s.pin}`)
    } catch (err) {
      toast?.('Failed to create session. Check the backend.')
    } finally {
      setLoading(false)
    }
  }

  const nextQ = async () => {
    try {
      // All questions shown — end the session instead of pushing a non-existent next question
      if (phase !== 'lobby' && curQIdx + 1 >= questions.length) {
        await finish()
        return
      }
      const s = await pushQuestion(pin)
      if (!s) return
      setSession(s)
      setAnsweredCount(0)
      if (s.status === 'finished') {
        setPhase('finished')
        playWinner()
      } else {
        setCurQIdx(s.currentQ)
        setPhase('question')
        playQuestionMusic()
      }
    } catch (_) {
      toast?.('Failed to advance question.')
    }
  }

  const reveal = async () => {
    try {
      const s = await revealResults(pin)
      setSession(s)
      setPhase('reveal')
      setConfetti(true)
      setTimeout(() => setConfetti(false), 2500)
    } catch (_) {}
  }

  const lb = async () => {
    try {
      const s = await showLeaderboard(pin)
      setSession(s)
      setPhase('leaderboard')
      playLeaderboard()
    } catch (_) {}
  }

  const finish = async () => {
    await endSession(pin)
    setPhase('finished')
    playWinner()
  }

  const questions    = session?.questions || DEMO_Q
  const q            = questions[curQIdx]
  const liveOptions  = session?.currentQuestion?.options
  const players      = session?.players || DEMO_BOARD
  const pCount    = (session?.players || []).length
  const aCount    = answeredCount || Object.keys(session?.answersMap || {}).length

  /* ── Shared topbar ──────────────────────────────────── */
  const Topbar = ({ badge, extra, subtitle }) => (
    <div style={{
      display:'flex', alignItems:'center', justifyContent:'space-between',
      padding:'12px 20px', background:'rgba(0,0,0,.4)', backdropFilter:'blur(12px)',
      flexShrink:0, zIndex:20, position:'relative', gap:12,
      borderBottom:'1px solid rgba(255,255,255,.1)',
    }}>
      <div>
        <div style={{ display:'flex', alignItems:'center', gap:10 }}>
          <span style={{ fontFamily:'Lexend', fontWeight:800, fontSize:16, color:'#fff' }}>
            ⚡ {quiz?.title || 'Live Quiz'}
          </span>
          {badge}
        </div>
        {subtitle && <div style={{ fontSize:12, color:'rgba(255,255,255,.6)', marginTop:2 }}>{subtitle}</div>}
      </div>
      <div style={{ display:'flex', gap:8, alignItems:'center' }}>
        <SoundViz/>
        {extra}
        <button onClick={() => { endSession(pin); stopBg(); onClose() }}
          style={{ background:'rgba(229,57,53,.2)', border:'1px solid rgba(229,57,53,.5)', borderRadius:8, padding:'7px 14px', color:'#FCA5A5', fontFamily:'Lexend', fontWeight:700, fontSize:13, cursor:'pointer' }}>
          ✕ End
        </button>
      </div>
    </div>
  )

  /* ── Shared layout: env scene + content overlay ─────── */
  const Shell = ({ children }) => (
    <div style={{ position:'fixed', inset:0, zIndex:700, display:'flex', flexDirection:'column', overflow:'hidden' }}>
      {/* Quiz image theme backdrop (behind env scene) */}
      {quiz?.theme?.type === 'image' && (
        <div style={{ position:'absolute', inset:0, backgroundImage:`url(${quiz.theme.value})`, backgroundSize:'cover', backgroundPosition:'center', zIndex:0 }}/>
      )}
      {/* Real environment background */}
      {env && <EnvironmentScene env={env.id}/>}
      {/* Semi-transparent overlay — tinted with quiz theme color when set */}
      <div style={{
        position:'absolute', inset:0, zIndex:1,
        background: quiz?.theme?.type === 'color'
          ? hexToRgba(quiz.theme.value, 0.5)
          : 'rgba(0,15,50,.45)',
      }}/>
      {/* Content */}
      <div style={{ position:'relative', zIndex:2, flex:1, display:'flex', flexDirection:'column', overflow:'hidden' }}>
        {children}
      </div>
      {/* Confetti */}
      <Confetti active={confetti}/>
      {/* Reaction floaters */}
      <div style={{ position:'absolute', inset:0, zIndex:40, pointerEvents:'none' }}>
        {reactions.map(r => <ReactionFloat key={r._id} r={r}/>)}
      </div>
      {/* Persistent reaction log strip (bottom-right) */}
      <ReactionStrip log={reactionLog}/>
    </div>
  )

  /* ── Shared styles ──────────────────────────────────── */
  // Index of the correct option for the grid/answer-button types so reveal can
  // highlight it. tf stores 'true'/'false' (not an index); mcq/speed/image store
  // a numeric index; demo data uses q.correct (number). Guard against NaN so a
  // bad parse never silently hides the correct answer on reveal.
  const correctIdx = (() => {
    if (q?.type === 'tf') return q?.correct_answer === 'false' ? 1 : 0
    const n = (typeof q?.correct === 'number' && !Number.isNaN(q.correct))
      ? q.correct
      : Number(q?.correct_answer)
    return Number.isNaN(n) ? -1 : n
  })()

  const ansBtn = (i, opt, _ignored, voteCount) => {
    const isCorrectSlot = i === correctIdx
    const isImgOpt      = opt && typeof opt === 'object' && opt.url
    return (
      <div key={i} style={{
        display:'flex', alignItems:'center', gap:14,
        padding: isImgOpt ? '10px 16px' : '14px 20px',
        borderRadius:'var(--r-lg)', background:ANS_META[i]?.bg||'#333',
        opacity: phase==='reveal' ? (isCorrectSlot ? 1 : .45) : 1,
        border: isCorrectSlot && phase==='reveal' ? '3px solid #fff' : '3px solid transparent',
        transition:'all .3s', position:'relative', overflow:'hidden',
        minHeight: isImgOpt ? 72 : undefined,
      }}>
        {isImgOpt && (
          <img src={opt.url} alt="" style={{ position:'absolute', inset:0, width:'100%', height:'100%', objectFit:'cover', opacity:.28, pointerEvents:'none' }}/>
        )}
        <span style={{ fontSize:22, filter:'drop-shadow(0 2px 4px rgba(0,0,0,.3))', position:'relative', zIndex:1 }}>{ANS_META[i]?.shape}</span>
        {isImgOpt ? (
          <img src={opt.url} alt={opt.name || ''} style={{ height:50, maxWidth:100, objectFit:'cover', borderRadius:8, border:'2px solid rgba(255,255,255,.5)', position:'relative', zIndex:1, flexShrink:0 }}/>
        ) : (
          <span style={{ flex:1, fontFamily:'Lexend', fontWeight:700, fontSize:'clamp(16px,1.6vw,20px)', color:'#fff', position:'relative', zIndex:1 }}>{opt}</span>
        )}
        {phase==='reveal' && (
          <div style={{ display:'flex', alignItems:'center', gap:6, marginLeft:'auto', position:'relative', zIndex:1, flexShrink:0 }}>
            {isCorrectSlot && <span style={{ fontSize:22 }}>✅</span>}
            <span style={{ fontFamily:'Lexend', fontWeight:800, fontSize:13, color:'rgba(255,255,255,.85)' }}>
              {voteCount} chose
            </span>
          </div>
        )}
      </div>
    )
  }

  /* ════════════════════════════════════════════════════
     RENDER PHASES
  ════════════════════════════════════════════════════ */

  /* ── PHASE: ENV PICKER ────────────────────────────── */
  if (phase === 'env') {
    const envPickerBg = quiz?.theme?.type === 'image'
      ? `url(${quiz.theme.value}) center/cover no-repeat`
      : quiz?.theme?.type === 'color'
      ? hexToRgba(quiz.theme.value, 0.85)
      : 'rgba(0,30,80,.55)'
    return (
      <div style={{ position:'fixed', inset:0, zIndex:700, background:envPickerBg, backdropFilter:'blur(6px)', display:'flex', alignItems:'center', justifyContent:'center' }}>
        <EnvPicker onPick={pickEnv} onClose={onClose} defaultEnvId={quiz?.env} />
      </div>
    )
  }

  /* ── PHASE: LOBBY ─────────────────────────────────── */
  if (phase === 'lobby') return (
    <Shell>
      <Topbar
        badge={<span style={{ background:'rgba(245,166,35,.25)', border:'1px solid rgba(245,166,35,.5)', borderRadius:100, padding:'3px 12px', fontFamily:'Lexend', fontWeight:800, fontSize:12, color:'#FFD700' }}>LOBBY</span>}
        subtitle={`${env?.emoji} ${env?.label} environment · ${pCount} players joined`}
        extra={<></>}
      />
      <div style={{ flex:1, display:'flex', alignItems:'center', justifyContent:'center', padding:24, gap:40, flexWrap:'wrap' }}>
        {/* PIN + QR block */}
        <div style={{ display:'flex', flexDirection:'column', alignItems:'center', gap:20 }}>
          {/* Big PIN */}
          <div style={{
            background:'rgba(0,0,0,.5)', backdropFilter:'blur(16px)',
            border:'2px solid rgba(255,255,255,.2)',
            borderRadius:24, padding:'28px 48px', textAlign:'center',
          }}>
            <div style={{ fontSize:13, fontWeight:700, color:'rgba(255,255,255,.55)', textTransform:'uppercase', letterSpacing:'.14em', marginBottom:12 }}>
              Game PIN
            </div>
            <div style={{ fontFamily:'Lexend', fontSize:72, fontWeight:800, color:'#F5A623', letterSpacing:14, lineHeight:1 }}>
              {pin?.slice(0,3)} {pin?.slice(3)}
            </div>
            <div style={{ fontSize:13, color:'rgba(255,255,255,.45)', marginTop:10 }}>
              Join at <strong style={{ color:'#fff' }}>{JOIN_URL}</strong>
            </div>
          </div>
          {/* QR Code */}
          <div style={{ background:'#fff', borderRadius:16, padding:12, boxShadow:'0 8px 32px rgba(0,0,0,.4)', textAlign:'center' }}>
            <QRCode value={`${JOIN_URL}?pin=${pin}`} size={140}/>
            <div style={{ fontFamily:'Lexend', fontWeight:700, fontSize:11, color:'#555', marginTop:8 }}>
              Scan to join instantly
            </div>
          </div>
        </div>

        {/* Right block: instructions + player list */}
        <div style={{ display:'flex', flexDirection:'column', gap:16, maxWidth:420, flex:1 }}>
          {/* How-to card */}
          <div style={{
            background:'rgba(0,0,0,.4)', backdropFilter:'blur(12px)',
            border:'1px solid rgba(255,255,255,.15)', borderRadius:20, padding:'18px 22px',
          }}>
            <div style={{ fontFamily:'Lexend', fontWeight:800, fontSize:15, color:'#F5A623', marginBottom:12 }}>
              📱 How students join:
            </div>
            {[
              [`1️⃣`,`Go to ${JOIN_URL} on their phone`],
              ['2️⃣','Enter the PIN or scan the QR code'],
              ['3️⃣','Choose a nickname and avatar'],
              ['4️⃣','Wait for you to start!'],
            ].map(([n,t]) => (
              <div key={n} style={{ display:'flex', alignItems:'center', gap:10, marginBottom:8, fontSize:14, color:'rgba(255,255,255,.85)', fontWeight:600 }}>
                <span>{n}</span><span>{t}</span>
              </div>
            ))}
            <div style={{ marginTop:12, padding:'10px 14px', background:'rgba(245,166,35,.15)', border:'1px solid rgba(245,166,35,.35)', borderRadius:10, fontSize:13, color:'rgba(255,255,255,.8)', fontWeight:600 }}>
              📺 Students only see colored buttons — they read the question on THIS screen!
            </div>
          </div>

          {/* Player counter */}
          <div style={{ display:'flex', alignItems:'center', gap:10, background:'rgba(18,183,106,.2)', border:'1px solid rgba(18,183,106,.4)', borderRadius:100, padding:'12px 24px' }}>
            <div style={{ width:12, height:12, background:'#12B76A', borderRadius:'50%', animation:'pulse 1.5s infinite' }}/>
            <span style={{ fontFamily:'Lexend', fontWeight:800, fontSize:18, color:'#fff' }}>
              {pCount} player{pCount!==1?'s':''} in the lobby
            </span>
          </div>

          {/* Player chips with avatars */}
          {pCount > 0 && (
            <div style={{ display:'flex', flexWrap:'wrap', gap:8 }}>
              {(session?.players||[]).map(p => (
                <div key={p.id} style={{
                  display:'flex', alignItems:'center', gap:7,
                  background:'rgba(255,255,255,.15)', border:'1px solid rgba(255,255,255,.22)',
                  borderRadius:100, padding:'6px 14px 6px 6px',
                  fontFamily:'Lexend', fontWeight:700, fontSize:13, color:'#fff',
                  animation:'chipIn .3s cubic-bezier(.34,1.56,.64,1)',
                }}>
                  <AvatarBadge avatar={p.avatar} size={26}/>
                  <span>{p.name}</span>
                </div>
              ))}
            </div>
          )}

          <button className="btn btn-primary" style={{ fontSize:18, padding:'16px 32px', borderRadius:16, alignSelf:'flex-start' }} onClick={nextQ}>
            ▶ Start Quiz!
          </button>
        </div>
      </div>
    </Shell>
  )

  /* ── PHASE: QUESTION ──────────────────────────────── */
  if (phase === 'question' && q) return (
    <Shell>
      <Topbar
        badge={COLLECTION_TYPES.has(q?.type)
          ? <span style={{ background:'linear-gradient(90deg,rgba(99,102,241,.35),rgba(139,92,246,.35))', border:'1px solid rgba(139,92,246,.6)', borderRadius:100, padding:'3px 12px', fontFamily:'Lexend', fontWeight:800, fontSize:12, color:'#C4B5FD' }}>🗳️ COLLECTION</span>
          : <span style={{ background:'rgba(229,57,53,.25)', border:'1px solid rgba(229,57,53,.5)', borderRadius:100, padding:'3px 12px', fontFamily:'Lexend', fontWeight:800, fontSize:12, color:'#FCA5A5', animation:'pulse 2s infinite' }}>● LIVE</span>
        }
        subtitle={`Q${curQIdx+1}/${questions.length} · ${aCount}/${pCount} ${COLLECTION_TYPES.has(q?.type) ? 'responded' : 'answered'}`}
        extra={
          <>
            {pCount > 0 && (
              <div style={{ width:80, height:6, background:'rgba(255,255,255,.2)', borderRadius:3, overflow:'hidden' }}>
                <div style={{ height:'100%', background:'#F5A623', width:(pCount?aCount/pCount*100:0)+'%', transition:'width .5s', borderRadius:3 }}/>
              </div>
            )}
            <button onClick={reveal}
              style={{ background:'rgba(255,255,255,.15)', border:'1px solid rgba(255,255,255,.3)', borderRadius:8, padding:'7px 14px', color:'#fff', fontFamily:'Lexend', fontWeight:700, fontSize:13, cursor:'pointer' }}>
              ⏭ Reveal
            </button>
          </>
        }
      />

      <div style={{ flex:1, display:'flex', gap:16, padding:'20px 24px', overflow:'hidden' }}>
        {/* Main question card */}
        <div style={{ flex:1, display:'flex', flexDirection:'column', gap:14, overflow:'auto' }}>
          {/* Question box */}
          <div style={{
            background:'rgba(255,255,255,.95)', borderRadius:'var(--r-xl)',
            padding:'24px 32px', textAlign:'center', boxShadow:'0 20px 60px rgba(0,0,0,.4)',
          }}>
            <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', marginBottom:12 }}>
              <span style={{ fontFamily:'Lexend', fontWeight:700, fontSize:13, color:'var(--muted)' }}>
                Question {curQIdx+1}
              </span>
              <TimerBar timeLimit={q.timeLimit || q.time_limit || 30} start={session?.questionStart||Date.now()} onExpire={reveal}/>
            </div>
            <div style={{ fontFamily:'Lexend', fontSize:'clamp(24px,3.4vw,40px)', fontWeight:800, color:'var(--text)', lineHeight:1.3 }}>
              {q.text}
            </div>
            {q.media?.url && (
              <img src={q.media.url} alt="media" style={{ maxHeight:160, maxWidth:'100%', objectFit:'contain', borderRadius:12, marginTop:14 }}/>
            )}
          </div>

          {/* Type-aware answer / live-results panel */}
          {q.type === 'puzzle'  && <PuzzleHostView  q={q} liveOptions={liveOptions} phase={phase} aCount={aCount} pCount={pCount} />}
          {q.type === 'matching' && <MatchingHostView q={q} liveOptions={liveOptions} phase={phase} aCount={aCount} pCount={pCount} />}
          {q.type === 'poll'    && <PollHostView    q={q} session={session} aCount={aCount} pCount={pCount} />}
          {q.type === 'scale'   && <ScaleHostView   q={q} session={session} aCount={aCount} pCount={pCount} />}
          {q.type === 'brain'   && <BrainHostView   session={session} aCount={aCount} pCount={pCount} />}
          {(q.type === 'drop' || q.type === 'pin') && <PinHostView q={q} session={session} aCount={aCount} pCount={pCount} phase="question" />}
          {!['puzzle','matching','poll','scale','brain','drop','pin'].includes(q.type) && (() => {
            const opts = getDisplayOptions(q)
            if (opts.length > 0) {
              return (
                <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:10 }}>
                  {opts.map((opt, i) => {
                    const votes = session?.voteCounts?.[String(i)] ?? 0
                    return ansBtn(i, opt, i === correctIdx, votes)
                  })}
                </div>
              )
            }
            return (
              <div style={{ background:'rgba(255,255,255,.92)', borderRadius:'var(--r-lg)', padding:'28px 24px', textAlign:'center', fontFamily:'Lexend', fontWeight:700, fontSize:15, color:'var(--text)' }}>
                <div style={{ fontSize:36, marginBottom:8 }}>📱</div>
                {OPEN_HINT[q.type] || 'Students answer on their phones'}
              </div>
            )
          })()}

          {/* Context-aware student activity reminder */}
          <div style={{ background:'rgba(0,0,0,.3)', borderRadius:12, padding:'10px 18px', display:'flex', alignItems:'center', gap:10, flexShrink:0 }}>
            <span style={{ fontSize:20 }}>
              {q.type === 'poll' ? '🗳️'
                : q.type === 'scale' ? '⭐'
                : q.type === 'brain' ? '💡'
                : (q.type === 'drop' || q.type === 'pin') ? '📍'
                : q.type === 'puzzle' ? '🧩'
                : q.type === 'matching' ? '🔗'
                : '📱'}
            </span>
            <span style={{ fontFamily:'Lexend', fontWeight:700, fontSize:13, color:'rgba(255,255,255,.85)' }}>
              {q.type === 'poll'    ? 'Students vote on their phones — results update live above'
               : q.type === 'scale'   ? 'Students rate on a slider on their phones — average updates live above'
               : q.type === 'brain'   ? 'Students submit ideas on their phones — responses appear live above'
               : q.type === 'pin' ? 'Students tap to pin on image — graded by proximity to target zone'
               : q.type === 'drop' ? 'Students drop a pin on the map on their phones — dots appear live above'
               : q.type === 'puzzle'  ? 'Students reorder pieces on their phones — they see pieces shuffled'
               : q.type === 'matching' ? 'Students match pairs on their phones — they see the right column shuffled'
               : 'Students only see 4 colored buttons on their phone — they read the question here!'}
            </span>
          </div>
        </div>

        {/* Live leaderboard sidebar */}
        {showLB && (
          <div style={{ display:'flex', flexDirection:'column', gap:12, flexShrink:0 }}>
            <LiveLeaderboard players={players} title="🏆 Live Rankings"/>
            <button onClick={() => setShowLB(false)}
              style={{ background:'rgba(255,255,255,.1)', border:'1px solid rgba(255,255,255,.2)', borderRadius:8, padding:'6px', color:'rgba(255,255,255,.6)', fontFamily:'Lexend', fontWeight:700, fontSize:11, cursor:'pointer' }}>
              Hide Rankings
            </button>
          </div>
        )}
        {!showLB && (
          <button onClick={() => setShowLB(true)}
            style={{ alignSelf:'flex-start', background:'rgba(255,215,0,.2)', border:'1px solid rgba(255,215,0,.4)', borderRadius:8, padding:'8px 14px', color:'#FFD700', fontFamily:'Lexend', fontWeight:700, fontSize:13, cursor:'pointer', flexShrink:0 }}>
            🏆 Show Rankings
          </button>
        )}
      </div>

    </Shell>
  )

  /* ── PHASE: REVEAL ────────────────────────────────── */
  if (phase === 'reveal' && q) return (
    <Shell>
      <Topbar
        badge={<span style={{ background:'rgba(18,183,106,.25)', border:'1px solid rgba(18,183,106,.5)', borderRadius:100, padding:'3px 12px', fontFamily:'Lexend', fontWeight:800, fontSize:12, color:'#6EE7B7' }}>REVEAL</span>}
        subtitle={`Q${curQIdx+1} results · ${aCount} of ${pCount} answered`}
        extra={
          <div style={{ display:'flex', gap:8 }}>
            <button onClick={lb} style={{ background:'rgba(255,255,255,.15)', border:'1px solid rgba(255,255,255,.3)', borderRadius:8, padding:'7px 14px', color:'#fff', fontFamily:'Lexend', fontWeight:700, fontSize:13, cursor:'pointer' }}>📊 Leaderboard</button>
            <button onClick={nextQ} style={{ background:'var(--gold)', border:'none', borderRadius:8, padding:'7px 14px', color:'var(--text)', fontFamily:'Lexend', fontWeight:700, fontSize:13, cursor:'pointer' }}>
              {curQIdx+1 < questions.length ? '▶ Next Q' : '🏁 Finish'}
            </button>
          </div>
        }
      />
      <div style={{ flex:1, display:'flex', gap:16, padding:'20px 24px', overflow:'auto' }}>
        <div style={{ flex:1, display:'flex', flexDirection:'column', gap:14 }}>
          <div style={{ background:'rgba(255,255,255,.95)', borderRadius:'var(--r-xl)', padding:'20px 28px', boxShadow:'0 20px 60px rgba(0,0,0,.4)' }}>
            <div style={{ fontFamily:'Lexend', fontSize:'clamp(20px,2.8vw,30px)', fontWeight:800, color:'var(--text)', textAlign:'center', marginBottom:16 }}>
              {q.text}
            </div>
            {/* Reveal: type-aware results display */}
            {q.type === 'puzzle'  && <PuzzleHostView  q={q} liveOptions={liveOptions} phase={phase} aCount={aCount} pCount={pCount} />}
            {q.type === 'matching' && <MatchingHostView q={q} liveOptions={liveOptions} phase={phase} aCount={aCount} pCount={pCount} />}
            {q.type === 'poll'    && <PollHostView    q={q} session={session} aCount={aCount} pCount={pCount} />}
            {q.type === 'scale'   && <ScaleHostView   q={q} session={session} aCount={aCount} pCount={pCount} />}
            {q.type === 'brain'   && <BrainHostView   session={session} aCount={aCount} pCount={pCount} />}
            {(q.type === 'drop' || q.type === 'pin') && <PinHostView q={q} session={session} aCount={aCount} pCount={pCount} phase="reveal" />}
            {!['puzzle','matching','poll','scale','brain','drop','pin'].includes(q.type) && (() => {
              const opts  = getDisplayOptions(q)
              const total = Math.max(aCount, 1)
              if (opts.length === 0) {
                const rawAns = q.correct_answer ?? null
                const formattedAns = (() => {
                  if (!rawAns) return null
                  if (q.type === 'fill_blank' || q.type === 'drag_text') return rawAns.split('|').join(' · ')
                  if (q.type === 'numeric' && q.meta?.tolerance && q.meta.tolerance !== '0')
                    return `${rawAns} (±${q.meta.tolerance})`
                  return rawAns
                })()
                return (
                  <div style={{ padding:'20px 24px', background:'rgba(255,255,255,.95)', borderRadius:'var(--r-md)', textAlign:'center', fontFamily:'Lexend', fontWeight:700, fontSize:14, color:'var(--text)' }}>
                    <div style={{ color:'var(--muted)', marginBottom: formattedAns ? 12 : 0 }}>Open-answer · {aCount} of {pCount} responded</div>
                    {formattedAns && (
                      <div style={{ display:'inline-flex', alignItems:'center', gap:10, background:'rgba(18,183,106,.12)', border:'2px solid #12B76A', borderRadius:12, padding:'12px 24px' }}>
                        <span style={{ fontSize:22 }}>✅</span>
                        <div style={{ textAlign:'left' }}>
                          <div style={{ fontSize:11, color:'var(--muted)', fontWeight:600, textTransform:'uppercase', letterSpacing:'.05em', marginBottom:2 }}>Correct answer</div>
                          <div style={{ fontFamily:'Lexend', fontWeight:800, fontSize:18, color:'#047857', wordBreak:'break-word' }}>{formattedAns}</div>
                        </div>
                      </div>
                    )}
                  </div>
                )
              }
              return (
                <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:10 }}>
                  {opts.map((opt, i) => {
                    const votes     = session?.voteCounts?.[String(i)] ?? 0
                    const isCorrect = i === correctIdx
                    const isImgOpt  = opt && typeof opt === 'object' && opt.url
                    return (
                      <div key={i} style={{
                        display:'flex', alignItems:'center', gap:12, padding: isImgOpt ? '10px 14px' : '12px 16px',
                        borderRadius:'var(--r-lg)', background:ANS_META[i]?.bg||'#333',
                        opacity: isCorrect ? 1 : .5, border: isCorrect ? '3px solid #fff' : '3px solid transparent',
                        position:'relative', overflow:'hidden', minHeight: isImgOpt ? 70 : undefined,
                      }}>
                        <div style={{ position:'absolute', left:0, top:0, bottom:0, width:votes/total*100+'%', background:'rgba(255,255,255,.18)', transition:'width .6s' }}/>
                        {isImgOpt && <img src={opt.url} alt="" style={{ position:'absolute', inset:0, width:'100%', height:'100%', objectFit:'cover', opacity:.25, pointerEvents:'none' }}/>}
                        <span style={{ fontSize:20, position:'relative', zIndex:1 }}>{ANS_META[i]?.shape}</span>
                        {isImgOpt
                          ? <img src={opt.url} alt={opt.name||''} style={{ height:46, maxWidth:90, objectFit:'cover', borderRadius:6, border:'2px solid rgba(255,255,255,.5)', position:'relative', zIndex:1, flexShrink:0 }}/>
                          : <span style={{ flex:1, fontFamily:'Lexend', fontWeight:700, color:'#fff', position:'relative', fontSize:13, zIndex:1 }}>{opt}</span>}
                        {isCorrect && <span style={{ position:'relative', fontSize:18, zIndex:1 }}>✅</span>}
                        <span style={{ position:'relative', zIndex:1, fontFamily:'Lexend', fontWeight:800, color:'rgba(255,255,255,.9)', fontSize:13, flexShrink:0 }}>
                          {votes} ({Math.round(votes / total * 100)}%)
                        </span>
                      </div>
                    )
                  })}
                </div>
              )
            })()}
          </div>
        </div>
        <LiveLeaderboard players={players} title="📊 Updated Rankings"/>
      </div>
    </Shell>
  )

  /* ── PHASE: LEADERBOARD ───────────────────────────── */
  if (phase === 'leaderboard') return (
    <Shell>
      <Topbar
        badge={<span style={{ background:'rgba(255,215,0,.25)', border:'1px solid rgba(255,215,0,.5)', borderRadius:100, padding:'3px 12px', fontFamily:'Lexend', fontWeight:800, fontSize:12, color:'#FFD700' }}>LEADERBOARD</span>}
        subtitle={`After Q${curQIdx+1} of ${questions.length}`}
        extra={
          <button onClick={nextQ} style={{ background:'var(--gold)', border:'none', borderRadius:8, padding:'7px 18px', color:'var(--text)', fontFamily:'Lexend', fontWeight:700, fontSize:13, cursor:'pointer' }}>
            {curQIdx+1 < questions.length ? '▶ Next Question' : '🏁 Finish'}
          </button>
        }
      />
      <div style={{ flex:1, display:'flex', flexDirection:'column', alignItems:'center', justifyContent:'center', padding:'24px', gap:20 }}>
        <div style={{ fontSize:48, animation:'float 3s ease-in-out infinite' }}>🏆</div>
        <div style={{ fontFamily:'Lexend', fontSize:28, fontWeight:800, color:'#FFD700', textShadow:'0 2px 16px rgba(0,0,0,.5)', textAlign:'center' }}>
          Live Leaderboard
        </div>
        <div style={{
          background:'rgba(0,0,0,.5)', backdropFilter:'blur(16px)',
          borderRadius:24, padding:'18px 24px', width:'100%', maxWidth:580,
          border:'1px solid rgba(255,255,255,.15)', boxShadow:'0 24px 80px rgba(0,0,0,.5)',
        }}>
          {[...players].sort((a,b)=>(b.score||0)-(a.score||0)).slice(0,8).map((p,i) => (
            <div key={p.id||i} style={{
              display:'flex', alignItems:'center', gap:12, padding:'11px 14px',
              borderRadius:14, marginBottom:4,
              background: i===0?'rgba(255,215,0,.15)':i===1?'rgba(192,192,192,.1)':i===2?'rgba(205,127,50,.1)':'rgba(255,255,255,.05)',
              border: i<3?`1px solid rgba(255,215,0,${.4-i*.1})`:'1px solid transparent',
              animation: `slideRight .35s ${i*.07}s cubic-bezier(.22,1,.36,1) both`,
            }}>
              <span style={{ width:30, textAlign:'center', fontFamily:'Lexend', fontWeight:800, fontSize:18 }}>
                {i===0?'🥇':i===1?'🥈':i===2?'🥉':`#${i+1}`}
              </span>
              <AvatarBadge avatar={p.avatar} size={36}/>
              <span style={{ flex:1, fontWeight:700, color:'#fff', fontSize:15, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>{p.name}</span>
              {(p.streak||0)>1 && <span style={{ fontSize:13, color:'#FF6432' }}>🔥{p.streak}</span>}
              <span style={{ fontFamily:'Lexend', fontWeight:800, color:'#FFD700', fontSize:17 }}>
                {(p.score||0).toLocaleString()}
              </span>
            </div>
          ))}
        </div>
      </div>
    </Shell>
  )

  /* ── PHASE: FINISHED ──────────────────────────────── */
  if (phase === 'finished') return (
    <Shell>
      <div style={{ position:'absolute', inset:0, zIndex:3, display:'flex', flexDirection:'column' }}>
        <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', padding:'14px 20px', background:'rgba(0,0,0,.4)', backdropFilter:'blur(12px)', borderBottom:'1px solid rgba(255,255,255,.1)' }}>
          <div style={{ fontFamily:'Lexend', fontWeight:800, fontSize:18, color:'#fff' }}>🏁 Quiz Complete!</div>
          <button className="btn btn-primary btn-sm" onClick={() => { stopBg(); onClose() }}>✓ Close Session</button>
        </div>
        <div style={{ flex:1, display:'flex', flexDirection:'column', alignItems:'center', justifyContent:'center', gap:20, padding:24 }}>
          <div style={{ fontSize:72, animation:'float 3s ease-in-out infinite' }}>🏆</div>
          <div style={{ fontFamily:'Lexend', fontSize:32, fontWeight:800, color:'#fff', marginBottom:4 }}>Quiz Complete!</div>
          <div style={{ fontSize:16, color:'rgba(255,255,255,.7)' }}>{pCount} students played · PIN was {pin}</div>
          <div style={{
            background:'rgba(0,0,0,.5)', backdropFilter:'blur(16px)',
            borderRadius:24, padding:'18px 24px', width:'100%', maxWidth:540,
            border:'1px solid rgba(255,215,0,.3)',
          }}>
            <div style={{ fontFamily:'Lexend', fontWeight:800, fontSize:15, color:'#FFD700', marginBottom:12, textAlign:'center' }}>🎉 Final Rankings</div>
            {[...players].sort((a,b)=>(b.score||0)-(a.score||0)).slice(0,5).map((p,i) => (
              <div key={p.id||i} style={{ display:'flex', alignItems:'center', gap:12, padding:'10px 12px', borderRadius:12, marginBottom:4, background:`rgba(255,255,255,${.04+i*.01})` }}>
                <span style={{ width:28, fontFamily:'Lexend', fontWeight:800, fontSize:16, textAlign:'center' }}>{i===0?'🥇':i===1?'🥈':i===2?'🥉':`#${i+1}`}</span>
                <AvatarBadge avatar={p.avatar} size={32}/>
                <span style={{ flex:1, fontWeight:700, color:'#fff', fontSize:14 }}>{p.name}</span>
                <span style={{ fontFamily:'Lexend', fontWeight:800, color:'#FFD700', fontSize:16 }}>{(p.score||0).toLocaleString()}</span>
              </div>
            ))}
          </div>
          <button className="btn btn-primary btn-lg" style={{ marginTop:8 }} onClick={() => { stopBg(); onClose() }}>
            Done ✓
          </button>
        </div>
      </div>
    </Shell>
  )

  return null
}

/* ── Shared keyframes ─────────────────────────────────── */
const _style = document.createElement('style')
_style.textContent = `
@keyframes soundBounce{from{height:4px}to{height:24px}}
@keyframes chipIn{from{transform:scale(0)}to{transform:scale(1)}}
@keyframes slideRight{from{opacity:0;transform:translateX(20px)}to{opacity:1;transform:none}}
@keyframes pulse{0%,100%{opacity:1;transform:scale(1)}50%{opacity:.6;transform:scale(.85)}}
@keyframes float{0%,100%{transform:translateY(0)}50%{transform:translateY(-10px)}}
@keyframes reactionFloat{0%{transform:translateY(0) scale(0);opacity:0}15%{transform:translateY(-20px) scale(1.3);opacity:1}70%{opacity:1}100%{transform:translateY(-140px) scale(.7);opacity:0}}
`
if (typeof document !== 'undefined' && !document.getElementById('ls-keyframes')) {
  _style.id = 'ls-keyframes'
  document.head.appendChild(_style)
}
