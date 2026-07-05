// src/pages/student/StudentGame.jsx  →  /play/game
// Full Kahoot-like student game screen:
// • Real environment backgrounds
// • Question text shown on-screen + 4 colored answer buttons
// • Game toolbar: 🔊 Sound + 10 emoji reactions + score — always visible
// • Avatar with accessories fitted to correct positions
// • Confetti on correct, sad animation on wrong
// • Live centered leaderboard between questions

import { useState, useEffect, useCallback, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  useSessionPoll, useReactionPoll,
  submitAnswer, sendReaction, recordViolation,
} from '../../utils/gameSession'
import { useAntiCheat, enterFullscreen, exitFullscreen, isFullscreen, MAX_WARNINGS } from '../../utils/antiCheat'
import {
  playCorrect, playWrong, playLeaderboard,
  playQuestionMusic, playTap, playCountdown,
  playEmojiPop, stopBg, setMasterVolume,
  playQuestionStart, playStreakMilestone,
} from '../../utils/audioEngine'
import EnvironmentScene from '../../components/student/EnvironmentScene'
import { AntiCheatGate, AntiCheatWarning, AutoSubmitScreen } from '../../components/student/AntiCheatScreens'
import '../../styles/Student.css'
import '../../styles/Environments.css'

/* ── Answer button config ────────────────────────────────── */
const ANS = [
  { shape:'▲', color:'#1B4FE8', cls:'c0', label:'Blue'   },
  { shape:'◆', color:'#111827', cls:'c1', label:'Dark'   },
  { shape:'●', color:'#E53935', cls:'c2', label:'Red'    },
  { shape:'■', color:'#F5A623', cls:'c3', label:'Yellow' },
]

/* Collection (ungraded) question types */
const COLLECTION_TYPES = new Set(['poll', 'scale', 'brain', 'drop'])

/* For questions the instructor explicitly marked ungraded, the reveal shows an
 * aggregate of the class's responses instead of correct/wrong. Option-based
 * types render vote bars; free-text types render the responses as a word cloud. */
const OPTION_REVEAL_TYPES = new Set(['mcq', 'tf', 'image', 'speed'])
const TEXT_REVEAL_TYPES = new Set(['type', 'fill_blank', 'numeric', 'drag_text'])

/* Whether a question should show the participatory reveal (badge + aggregate).
 * True for the built-in collection types and any ungraded-marked question. */
const isParticipatory = (q) => !!q && (COLLECTION_TYPES.has(q.type) || q.question_type === 'ungraded')

/* A question is graded (shows Correct/Wrong feedback) only when it is a
 * non-collection type, explicitly marked graded, and awards points. This
 * mirrors the backend `is_scored` rule so ungraded questions never get the
 * graded reveal — they get the neutral "Response recorded!" view instead. */
const isQuestionGraded = (q) =>
  !!q &&
  !COLLECTION_TYPES.has(q.type) &&
  q.question_type !== 'ungraded' &&
  q.pointsMode !== 'none'

/* ── Inline aggregate views for student reveal (collection Qs) ── */
const POLL_COLORS_S = ['#1B4FE8','#12B76A','#E53935','#F5A623','#8E24AA','#16A085']

function StudentPollReveal({ q, session }) {
  const opts   = Array.isArray(q.options) ? q.options : []
  const counts = session?.voteCounts || {}
  const total  = Math.max(Object.values(counts).reduce((s, v) => s + Number(v), 0), 1)
  return (
    <div style={{ width:'100%', maxWidth:420, display:'flex', flexDirection:'column', gap:8, animation:'fadeUp .4s .2s cubic-bezier(.22,1,.36,1) both' }}>
      {opts.map((opt, i) => {
        const count = Number(counts[String(i)] ?? 0)
        const pct   = Math.round(count / total * 100)
        const col   = POLL_COLORS_S[i % POLL_COLORS_S.length]
        return (
          <div key={i}>
            <div style={{ display:'flex', justifyContent:'space-between', marginBottom:3 }}>
              <span style={{ fontFamily:'Lexend', fontWeight:700, fontSize:13, color:'rgba(255,255,255,.9)' }}>{typeof opt === 'object' ? opt.name : opt}</span>
              <span style={{ fontFamily:'Lexend', fontWeight:800, fontSize:13, color:col }}>{pct}%</span>
            </div>
            <div style={{ height:26, background:'rgba(255,255,255,.12)', borderRadius:6, overflow:'hidden' }}>
              <div style={{ height:'100%', width:pct+'%', minWidth:count>0?28:0, background:col, borderRadius:6, transition:'width .7s cubic-bezier(.22,1,.36,1)', display:'flex', alignItems:'center', justifyContent:'flex-end', paddingRight:6 }}>
                {pct > 8 && <span style={{ fontFamily:'Lexend', fontWeight:800, fontSize:11, color:'#fff' }}>{count}</span>}
              </div>
            </div>
          </div>
        )
      })}
    </div>
  )
}

function StudentScaleReveal({ q, session }) {
  const answersMap = session?.answersMap || {}
  const meta  = q.meta || {}
  const min   = meta.min ?? 1
  const max   = meta.max ?? (meta.steps ?? 5)
  const vals  = Object.values(answersMap).map(Number).filter(v => !isNaN(v))
  const avg   = vals.length ? (vals.reduce((s, v) => s + v, 0) / vals.length).toFixed(1) : '—'
  const dist  = {}
  for (let v = min; v <= max; v++) dist[v] = 0
  vals.forEach(v => { if (v >= min && v <= max) dist[v] = (dist[v] || 0) + 1 })
  const maxBin = Math.max(...Object.values(dist), 1)
  return (
    <div style={{ textAlign:'center', animation:'fadeUp .4s .2s cubic-bezier(.22,1,.36,1) both' }}>
      <div style={{ fontFamily:'Lexend', fontWeight:900, fontSize:56, color:'#F5A623', lineHeight:1 }}>{avg}</div>
      <div style={{ fontFamily:'Lexend', fontWeight:600, fontSize:12, color:'rgba(255,255,255,.6)', marginBottom:10 }}>class average</div>
      <div style={{ display:'flex', alignItems:'flex-end', justifyContent:'center', gap:5, height:48 }}>
        {Object.entries(dist).map(([val, count]) => (
          <div key={val} style={{ display:'flex', flexDirection:'column', alignItems:'center', gap:2 }}>
            <div style={{ width:28, height:Math.max(3, Math.round(count/maxBin*44)), background:'#1368CE', borderRadius:'3px 3px 0 0', transition:'height .6s' }}/>
            <span style={{ fontSize:10, fontWeight:800, color:'rgba(255,255,255,.55)' }}>{val}</span>
          </div>
        ))}
      </div>
      <div style={{ display:'flex', justifyContent:'space-between', marginTop:4, fontSize:11, color:'rgba(255,255,255,.5)', fontWeight:600, padding:'0 4px' }}>
        <span>{meta.minLabel || ''}</span><span>{meta.maxLabel || ''}</span>
      </div>
    </div>
  )
}

function StudentBrainReveal({ session }) {
  const answersMap = session?.answersMap || {}
  const responses  = Object.values(answersMap).filter(v => v && String(v).trim())
  const IDEA_COLORS = ['rgba(30,100,255,.55)','rgba(18,183,106,.55)','rgba(229,57,53,.45)','rgba(245,166,35,.55)','rgba(142,36,170,.5)','rgba(0,172,193,.5)']
  if (!responses.length) return null
  return (
    <div style={{ width:'100%', maxWidth:420, display:'flex', flexWrap:'wrap', gap:8, justifyContent:'center', animation:'fadeUp .4s .2s cubic-bezier(.22,1,.36,1) both' }}>
      {responses.slice(0, 12).map((r, i) => (
        <div key={i} style={{ background:IDEA_COLORS[i%IDEA_COLORS.length], borderRadius:20, padding:'6px 14px', fontFamily:'Lexend', fontWeight:700, fontSize:13, color:'#fff', border:'1px solid rgba(255,255,255,.2)' }}>
          {String(r).slice(0, 60)}{String(r).length > 60 ? '…' : ''}
        </div>
      ))}
    </div>
  )
}

/* ── Emoji reactions ─────────────────────────────────────── */
const REACTS = ['😮','😂','🔥','💯','❤️','👏','🎉','😱','🤔','😭']

/* ── Avatar accessory positions (Kahoot-style) ──────────── */
const ACC_POS = {
  '🎩': { pos:'hat'     }, '🎪': { pos:'hat'     },
  '🎓': { pos:'hat'     }, '🧢': { pos:'hat'     },
  '👑': { pos:'crown'   },
  '🕶️': { pos:'goggles' }, '🎭': { pos:'goggles' },
  '🪄': { pos:'wand'    },
  '🎤': { pos:'mic'     },
  '⭐': { pos:'star'    }, '🏆': { pos:'star'    }, '🔮': { pos:'star' },
}

function AvatarWithAcc({ character, accessory, bgColor, size = 38 }) {
  const info   = ACC_POS[accessory] || { pos:'star' }
  const accSize = Math.round(size * 0.44) + 'px'

  const accStyle = (() => {
    const base = { position:'absolute', lineHeight:1, fontSize:accSize, pointerEvents:'none' }
    switch (info.pos) {
      case 'hat':     return { ...base, top:'-32%',  left:'50%', transform:'translateX(-50%)' }
      case 'crown':   return { ...base, top:'-35%',  left:'50%', transform:'translateX(-50%)' }
      case 'goggles': return { ...base, top:'27%',   left:'50%', transform:'translateX(-50%)' }
      case 'wand':    return { ...base, top:'12%',   right:'-28%', transform:'rotate(22deg)' }
      case 'mic':     return { ...base, bottom:'-18%',left:'50%', transform:'translateX(-50%)' }
      case 'star':    return { ...base, top:'-15%',  right:'-15%' }
      default:        return { ...base, top:'-15%',  right:'-15%' }
    }
  })()

  return (
    <div style={{
      position:'relative', width:size, height:size, flexShrink:0,
      background: bgColor || '#0057B8', borderRadius:'50%',
      display:'flex', alignItems:'center', justifyContent:'center',
      fontSize:size * 0.54, border:'2px solid rgba(255,255,255,.35)',
    }}>
      <span style={{ lineHeight:1 }}>{character}</span>
      {accessory && <span style={accStyle}>{accessory}</span>}
    </div>
  )
}

/* ── Confetti ────────────────────────────────────────────── */
const CF = ['#F5A623','#0057B8','#12B76A','#E53935','#FFD700','#FF6B6B','#4ECDC4','#DDA0DD']
function Confetti({ active }) {
  if (!active) return null
  return (
    <div className="confetti-wrap">
      {Array.from({length:50}).map((_,i)=>(
        <div key={i} className="confetti-piece" style={{
          left:Math.random()*100+'%', width:8+Math.random()*8, height:8+Math.random()*8,
          background:CF[i%CF.length], borderRadius:Math.random()>.5?'50%':2,
          '--cx':(Math.random()-.5)*220+'px','--cr':Math.random()*1440-720+'deg',
          animationDuration:1.5+Math.random()*1.3+'s', animationDelay:Math.random()*0.4+'s',
        }}/>
      ))}
    </div>
  )
}

/* ── Floating reaction popup ─────────────────────────────── */
function ReactionPop({ r }) {
  const x = useRef(8 + Math.random()*78).current
  const y = useRef(20 + Math.random()*45).current
  return (
    <div className="reaction-popup" style={{ left:x+'%', bottom:y+'%' }}>
      <span className="reaction-emoji">{r.emoji}</span>
      <span className="reaction-name">{r.playerName}</span>
    </div>
  )
}

/* ── Countdown timer bar ─────────────────────────────────── */
function TimerBar({ timeLimit, questionStart, onExpire }) {
  const [rem, setRem] = useState(timeLimit)
  const fired = useRef(false)
  useEffect(() => {
    fired.current = false; setRem(timeLimit)
    const id = setInterval(() => {
      if (!questionStart) return
      const left = Math.max(0, timeLimit - (Date.now()-questionStart)/1000)
      setRem(Math.ceil(left))
      if (left <= 5 && left > 0) playCountdown(Math.ceil(left))
      if (left === 0 && !fired.current) { fired.current = true; onExpire?.() }
    }, 500)
    return () => clearInterval(id)
  }, [timeLimit, questionStart, onExpire])
  const pct = rem/timeLimit*100
  const col = rem>timeLimit*.5 ? '#12B76A' : rem>timeLimit*.2 ? '#F5A623' : '#E53935'
  return (
    <div className="q-timer-wrap">
      <div className="q-timer-bar">
        <div className="q-timer-fill" style={{ width:pct+'%', background:col }}/>
      </div>
      <div className="q-timer-num" style={{ color:col }}>{rem}</div>
    </div>
  )
}

/* ══════════════════════════════════════════════════════════
   ANSWER PANEL — per-question-type input UIs
══════════════════════════════════════════════════════════ */

const BTN = {
  base: {
    fontFamily:'Lexend', fontWeight:800, fontSize:18, color:'#fff',
    background:'#0057B8', border:'none', borderRadius:14, padding:'16px 28px',
    cursor:'pointer', boxShadow:'0 8px 24px rgba(0,0,0,.28)',
    WebkitTapHighlightColor:'transparent',
  },
}

function SubmitBar({ disabled, onClick, label = 'Submit answer' }) {
  return (
    <button onClick={onClick} disabled={disabled}
      style={{
        ...BTN.base,
        width:'92%', alignSelf:'center', marginTop:14,
        background: disabled ? 'rgba(255,255,255,.18)' : '#12B76A',
        opacity: disabled ? .6 : 1,
        cursor: disabled ? 'not-allowed' : 'pointer',
      }}>
      {label}
    </button>
  )
}

/* ── MCQ-shape (mcq single, image, speed, poll) ───────────── */
function MCQButtons({ q, onPick }) {
  const allOpts = Array.isArray(q.options) ? q.options : []
  const isImageChoice = q.type === 'image'

  // Build a list of {ansConfig, originalIndex, opt} keeping only options the instructor filled in.
  // Original indices are preserved so submitted answer values match what grading expects.
  const visibleButtons = ANS.slice(0, 4)
    .map((a, i) => ({ a, i, opt: allOpts[i] }))
    .filter(({ opt }) => {
      if (isImageChoice) return true // image slots always visible
      if (!opt) return false
      return typeof opt === 'string' ? opt.trim().length > 0 : !!(opt?.url || opt?.name)
    })

  const n = visibleButtons.length

  return (
    <div style={{ flex:1, display:'grid', gridTemplateColumns:'1fr 1fr', gridTemplateRows: n>2?'1fr 1fr':'1fr', gap:0 }}>
      {visibleButtons.map(({ a, i, opt }) => {
        const imgUrl = isImageChoice && opt && typeof opt === 'object' ? opt.url : null
        const label  = typeof opt === 'string' ? opt : (opt?.name || '')
        return (
          <button key={i} onClick={() => onPick(i, i)}
            style={{
              display:'flex', flexDirection:'column', alignItems:'center', justifyContent:'center',
              gap:12, border:'none', cursor:'pointer', position:'relative', overflow:'hidden',
              padding:'8px 14px',
              background: a.color, transition:'all .18s cubic-bezier(.34,1.56,.64,1)',
              WebkitTapHighlightColor:'transparent',
            }}
            onMouseDown={e => e.currentTarget.style.transform='scale(.93)'}
            onMouseUp={e   => e.currentTarget.style.transform='scale(1)'}
            aria-label={label || a.label}>
            {imgUrl ? (
              <>
                {/* Image fills the button, shape overlaid */}
                <img src={imgUrl} alt="" style={{ position:'absolute', inset:0, width:'100%', height:'100%', objectFit:'cover', opacity:.65, pointerEvents:'none' }}/>
                <span style={{ position:'relative', zIndex:1, fontSize:'clamp(36px,9vw,64px)', filter:'drop-shadow(0 3px 8px rgba(0,0,0,.55))', lineHeight:1 }}>
                  {a.shape}
                </span>
              </>
            ) : (
              <span style={{ fontSize:'clamp(28px,6vw,48px)', filter:'drop-shadow(0 3px 6px rgba(0,0,0,.25))', lineHeight:1 }}>
                {a.shape}
              </span>
            )}
            {/* Answer text so students can answer from their own screen */}
            {label && (
              <span style={{
                position:'relative', zIndex:1, fontFamily:'Lexend', fontWeight:800,
                fontSize:'clamp(15px,3.2vw,24px)', color:'#fff', lineHeight:1.25,
                textAlign:'center', textShadow:'0 2px 6px rgba(0,0,0,.55)',
                maxWidth:'94%', wordBreak:'break-word',
              }}>
                {label}
              </span>
            )}
          </button>
        )
      })}
    </div>
  )
}

/* ── MCQ as a labelled radio list (H5P-style) — used in Islands ──
   Shows each answer's text with a radio bullet and a Check button,
   instead of the colored shape buttons used in live host sessions. */
function MCQList({ q, onPick }) {
  const allOpts = Array.isArray(q.options) ? q.options : []

  // Keep only filled-in options, preserving original indices so the submitted
  // value matches what grading expects.
  const rows = allOpts
    .map((opt, i) => ({ opt, i }))
    .filter(({ opt }) => {
      if (opt == null) { return false }
      return typeof opt === 'string' ? opt.trim().length > 0 : !!(opt?.url || opt?.name || opt?.text)
    })

  const [selected, setSelected] = useState(null)

  const labelFor = (opt) => {
    if (typeof opt === 'string') { return opt }
    return opt?.text || opt?.name || ''
  }

  return (
    <div style={{ flex:1, display:'flex', flexDirection:'column', gap:10 }}>
      <div style={{ display:'flex', flexDirection:'column', gap:8 }}>
        {rows.map(({ opt, i }) => {
          const isSel = selected === i
          return (
            <button key={i} onClick={() => setSelected(i)} aria-pressed={isSel}
              style={{
                display:'flex', alignItems:'center', gap:12, textAlign:'left',
                padding:'14px 16px', borderRadius:12, cursor:'pointer',
                background: isSel ? 'rgba(255,255,255,1)' : 'rgba(255,255,255,.92)',
                border: isSel ? '2px solid #1B4FE8' : '2px solid rgba(15,23,42,.12)',
                color:'#0f172a', fontFamily:'Lexend', fontWeight:600, fontSize:'clamp(14px,2.6vw,17px)',
                transition:'all .15s', WebkitTapHighlightColor:'transparent',
              }}>
              <span style={{
                flexShrink:0, width:20, height:20, borderRadius:'50%',
                border: isSel ? '6px solid #1B4FE8' : '2px solid rgba(15,23,42,.45)',
                background:'#fff', boxSizing:'border-box', transition:'all .15s',
              }} />
              <span>{labelFor(opt)}</span>
            </button>
          )
        })}
      </div>

      <button
        disabled={selected === null}
        onClick={() => { if (selected !== null) { onPick(selected, selected) } }}
        style={{
          alignSelf:'flex-start', marginTop:4, display:'flex', alignItems:'center', gap:8,
          padding:'11px 24px', borderRadius:100, border:'none',
          background: selected === null ? 'rgba(255,255,255,.3)' : '#1B4FE8',
          color:'#fff', fontFamily:'Lexend', fontWeight:800, fontSize:15,
          cursor: selected === null ? 'not-allowed' : 'pointer',
          opacity: selected === null ? .6 : 1, transition:'all .15s',
        }}>
        ✓ Check
      </button>
    </div>
  )
}

/* ── MCQ multi-select (mcq with answer_mode:'multi') ──────── */
function MCQMulti({ q, onSubmit }) {
  const opts = Array.isArray(q.options) ? q.options : []
  const [picked, setPicked] = useState(new Set())
  const toggle = i => {
    const next = new Set(picked)
    next.has(i) ? next.delete(i) : next.add(i)
    setPicked(next)
  }
  return (
    <div style={{ flex:1, display:'flex', flexDirection:'column', padding:16, gap:10 }}>
      <div style={{ textAlign:'center', fontFamily:'Lexend', fontWeight:700, fontSize:13, color:'rgba(255,255,255,.85)' }}>
        Tap all that apply
      </div>
      <div style={{ flex:1, display:'grid', gridTemplateColumns:'1fr 1fr', gap:10 }}>
        {opts.slice(0, 4).map((opt, i) => {
          const on = picked.has(i)
          return (
            <button key={i} onClick={() => toggle(i)}
              style={{
                display:'flex', alignItems:'center', justifyContent:'center', gap:10,
                background: ANS[i]?.color || '#0057B8', color:'#fff',
                fontFamily:'Lexend', fontWeight:800, fontSize:16, padding:'18px 12px',
                borderRadius:14, cursor:'pointer',
                border: on ? '4px solid #fff' : '4px solid transparent',
                opacity: on ? 1 : .82,
                transition:'all .15s', WebkitTapHighlightColor:'transparent',
              }}>
              <span style={{ fontSize:28 }}>{ANS[i]?.shape}</span>
              <span style={{ flex:1, textAlign:'left' }}>{typeof opt === 'object' ? (opt?.name || `Option ${i + 1}`) : opt}</span>
              {on && <span style={{ fontSize:22 }}>✅</span>}
            </button>
          )
        })}
      </div>
      <SubmitBar disabled={picked.size === 0}
        onClick={() => onSubmit([...picked].sort((a,b)=>a-b).join(','))}/>
    </div>
  )
}

/* ── True / False ─────────────────────────────────────────── */
function TFButtons({ onPick }) {
  return (
    <div style={{ flex:1, display:'grid', gridTemplateColumns:'1fr 1fr', gap:0 }}>
      <button onClick={() => onPick('true', 0)}
        style={{ background:'#1B4FE8', border:'none', cursor:'pointer', color:'#fff',
          display:'flex', flexDirection:'column', gap:14, alignItems:'center', justifyContent:'center' }}>
        <span style={{ fontSize:'clamp(60px,15vw,100px)' }}>▲</span>
        <span style={{ fontFamily:'Lexend', fontWeight:800, fontSize:26 }}>TRUE</span>
      </button>
      <button onClick={() => onPick('false', 1)}
        style={{ background:'#111827', border:'none', cursor:'pointer', color:'#fff',
          display:'flex', flexDirection:'column', gap:14, alignItems:'center', justifyContent:'center' }}>
        <span style={{ fontSize:'clamp(60px,15vw,100px)' }}>◆</span>
        <span style={{ fontFamily:'Lexend', fontWeight:800, fontSize:26 }}>FALSE</span>
      </button>
    </div>
  )
}

/* ── Free text (type, brain) ──────────────────────────────── */
function TextEntry({ q, onSubmit, multi = false }) {
  const [val, setVal] = useState('')
  return (
    <div style={{ flex:1, display:'flex', flexDirection:'column', padding:20, gap:12, alignItems:'stretch' }}>
      <div style={{ textAlign:'center', fontFamily:'Lexend', fontWeight:700, fontSize:13, color:'rgba(255,255,255,.85)' }}>
        {q.type === 'brain' ? '💡 Share your idea' : '✏️ Type your answer'}
      </div>
      {multi ? (
        <textarea value={val} onChange={e=>setVal(e.target.value)} rows={4}
          placeholder="Your answer…" autoFocus
          style={{
            background:'rgba(255,255,255,.95)', border:'none', borderRadius:14,
            padding:'16px 18px', fontFamily:'Lexend', fontSize:18, color:'#111', outline:'none', resize:'none',
          }}/>
      ) : (
        <input value={val} onChange={e=>setVal(e.target.value)}
          placeholder="Your answer…" autoFocus
          style={{
            background:'rgba(255,255,255,.95)', border:'none', borderRadius:14,
            padding:'18px 18px', fontFamily:'Lexend', fontSize:22, color:'#111', outline:'none',
            textAlign:'center',
          }}/>
      )}
      <SubmitBar disabled={val.trim() === ''} onClick={() => onSubmit(val.trim())}/>
    </div>
  )
}

/* ── Fill in the blank ────────────────────────────────────── */
function FillBlankEntry({ q, onSubmit }) {
  // Count blanks from the question text. Default to 1.
  const blanks = Math.max(1, (q.text || '').split(/_{2,}/).length - 1) || 1
  const [vals, setVals] = useState(Array.from({ length: blanks }, () => ''))
  const setAt = (i, v) => setVals(prev => prev.map((x, ix) => ix === i ? v : x))
  return (
    <div style={{ flex:1, display:'flex', flexDirection:'column', padding:20, gap:10 }}>
      <div style={{ textAlign:'center', fontFamily:'Lexend', fontWeight:700, fontSize:13, color:'rgba(255,255,255,.85)' }}>
        Fill in the blanks
      </div>
      {vals.map((v, i) => (
        <input key={i} value={v} onChange={e => setAt(i, e.target.value)}
          placeholder={`Blank ${i+1}`} autoFocus={i===0}
          style={{
            background:'rgba(255,255,255,.95)', border:'none', borderRadius:12,
            padding:'14px 16px', fontFamily:'Lexend', fontSize:18, color:'#111', outline:'none', textAlign:'center',
          }}/>
      ))}
      <SubmitBar disabled={vals.some(v => v.trim() === '')}
        onClick={() => onSubmit(vals.map(v => v.trim()).join('|'))}/>
    </div>
  )
}

/* ── Drag the words into the blanks ───────────────────────── */
function DragTextEntry({ q, onSubmit }) {
  // Split the passage on ___ blanks; segments.length === blanks + 1.
  const segments = (q.text || '').split(/_{2,}/)
  const blanks = Math.max(1, segments.length - 1)
  // Word bank from the server (shuffled correct fills + distractors).
  const bank = Array.isArray(q.options) ? q.options.map(String) : []

  // placed[blankIdx] = bank index (into `bank`) currently dropped there, or null.
  const [placed, setPlaced] = useState(Array.from({ length: blanks }, () => null))
  const [selected, setSelected] = useState(null) // tap-to-place: selected bank index
  const usedSet = new Set(placed.filter(v => v !== null))

  const assign = (blankIdx, bankIdx) => {
    setPlaced(prev => {
      const next = [...prev]
      // If this word already sits in another blank, clear it there first.
      const existing = next.indexOf(bankIdx)
      if (existing !== -1) next[existing] = null
      next[blankIdx] = bankIdx
      return next
    })
    setSelected(null)
  }
  const clearBlank = (blankIdx) => setPlaced(prev => prev.map((v, i) => (i === blankIdx ? null : v)))

  const chipStyle = (active) => ({
    display:'inline-block', padding:'8px 14px', margin:4, borderRadius:10, cursor:'pointer',
    background: active ? '#FFD700' : 'rgba(255,255,255,.95)', color:'#111',
    fontFamily:'Lexend', fontWeight:700, fontSize:15, userSelect:'none',
    border: active ? '2px solid #fff' : '2px solid transparent', touchAction:'manipulation',
  })

  return (
    <div style={{ flex:1, display:'flex', flexDirection:'column', padding:18, gap:14 }}>
      {/* Passage with inline drop-zones */}
      <div style={{ background:'rgba(255,255,255,.95)', color:'#111', borderRadius:14, padding:'18px 20px', lineHeight:2.1, fontFamily:'Lexend', fontSize:16 }}>
        {segments.map((seg, i) => (
          <span key={i}>
            {seg}
            {i < blanks && (
              <span
                onDragOver={e => e.preventDefault()}
                onDrop={e => { e.preventDefault(); const b = parseInt(e.dataTransfer.getData('text/plain'), 10); if (!Number.isNaN(b)) assign(i, b) }}
                onClick={() => { if (placed[i] !== null) clearBlank(i); else if (selected !== null) assign(i, selected) }}
                style={{
                  display:'inline-block', minWidth:90, margin:'0 4px', padding:'4px 10px', borderRadius:8,
                  borderBottom:'2px solid #1368CE', background: placed[i] !== null ? '#E8F0FE' : 'rgba(19,104,206,.08)',
                  textAlign:'center', fontWeight:700, cursor:'pointer', verticalAlign:'middle',
                }}>
                {placed[i] !== null ? bank[placed[i]] : `    `}
              </span>
            )}
          </span>
        ))}
      </div>

      {/* Word bank */}
      <div style={{ textAlign:'center', fontFamily:'Lexend', fontWeight:700, fontSize:12, color:'rgba(255,255,255,.7)' }}>
        Drag (or tap) a word into each blank
      </div>
      <div style={{ display:'flex', flexWrap:'wrap', justifyContent:'center' }}>
        {bank.map((word, bIdx) => {
          const used = usedSet.has(bIdx)
          if (used) return null
          return (
            <span key={bIdx}
              draggable
              onDragStart={e => e.dataTransfer.setData('text/plain', String(bIdx))}
              onClick={() => setSelected(sel => (sel === bIdx ? null : bIdx))}
              style={chipStyle(selected === bIdx)}>
              {word}
            </span>
          )
        })}
      </div>

      <SubmitBar disabled={placed.some(v => v === null)}
        onClick={() => onSubmit(placed.map(b => (b === null ? '' : bank[b])).join('|'))}/>
    </div>
  )
}

/* ── Numeric ──────────────────────────────────────────────── */
function NumericEntry({ onSubmit }) {
  const [val, setVal] = useState('')
  return (
    <div style={{ flex:1, display:'flex', flexDirection:'column', padding:20, gap:12 }}>
      <div style={{ textAlign:'center', fontFamily:'Lexend', fontWeight:700, fontSize:13, color:'rgba(255,255,255,.85)' }}>
        🔢 Enter a number
      </div>
      <input type="number" inputMode="decimal" value={val} onChange={e=>setVal(e.target.value)}
        placeholder="0" autoFocus
        style={{
          background:'rgba(255,255,255,.95)', border:'none', borderRadius:14,
          padding:'22px 18px', fontFamily:'Lexend', fontSize:36, fontWeight:800,
          color:'#111', outline:'none', textAlign:'center',
        }}/>
      <SubmitBar disabled={val === '' || isNaN(Number(val))} onClick={() => onSubmit(String(Number(val)))}/>
    </div>
  )
}

/* ── Scale / rating slider ────────────────────────────────── */
function ScaleEntry({ q, onSubmit }) {
  const meta = q.meta || {}
  const min = meta.min ?? 1
  const max = meta.max ?? (meta.steps ?? 5)
  const [val, setVal] = useState(Math.round((min + max) / 2))
  return (
    <div style={{ flex:1, display:'flex', flexDirection:'column', padding:20, gap:16 }}>
      <div style={{ textAlign:'center', fontFamily:'Lexend', fontWeight:700, fontSize:13, color:'rgba(255,255,255,.85)' }}>
        Drag to rate
      </div>
      <div style={{ fontFamily:'Lexend', fontWeight:900, fontSize:72, color:'#FFD700', textAlign:'center', lineHeight:1 }}>
        {val}
      </div>
      <input type="range" min={min} max={max} value={val} onChange={e=>setVal(Number(e.target.value))}
        style={{ width:'92%', alignSelf:'center', accentColor:'#FFD700', height:36 }}/>
      <div style={{ display:'flex', justifyContent:'space-between', padding:'0 6%', fontFamily:'Lexend', fontWeight:700, fontSize:13, color:'rgba(255,255,255,.8)' }}>
        <span>{meta.minLabel || min}</span>
        <span>{meta.maxLabel || max}</span>
      </div>
      <SubmitBar onClick={() => onSubmit(String(val))}/>
    </div>
  )
}

/* ── Puzzle — drag-free reorder (up/down arrows) ──────────── */
// opts[i] may be {text, origIdx} (from LiveQuestionResource shuffle) or a plain string.
function getPuzzleText(opt) { return typeof opt === 'object' && opt !== null ? opt.text : String(opt ?? '') }
function getPuzzleOrigIdx(opt, fallbackIdx) { return typeof opt === 'object' && opt !== null ? opt.origIdx : fallbackIdx }

function PuzzleEntry({ q, onSubmit }) {
  const opts = Array.isArray(q.options) ? q.options : []
  const [order, setOrder] = useState(opts.map((_, i) => i))
  const move = (idx, dir) => {
    const ni = idx + dir
    if (ni < 0 || ni >= order.length) return
    const next = [...order]; [next[idx], next[ni]] = [next[ni], next[idx]]
    setOrder(next)
  }
  const handleSubmit = () => {
    // Submit original indices in the order the student arranged them.
    // This matches what checkPuzzle expects ("0,1,2,3" = correct original order).
    const ans = order.map(i => getPuzzleOrigIdx(opts[i], i)).join(',')
    onSubmit(ans)
  }
  return (
    <div style={{ flex:1, display:'flex', flexDirection:'column', padding:16, gap:8 }}>
      <div style={{ textAlign:'center', fontFamily:'Lexend', fontWeight:700, fontSize:13, color:'rgba(255,255,255,.85)' }}>
        🧩 Reorder the pieces
      </div>
      <div style={{ flex:1, display:'flex', flexDirection:'column', gap:8, overflowY:'auto' }}>
        {order.map((optIdx, i) => (
          <div key={optIdx}
            style={{
              display:'flex', alignItems:'center', gap:10, padding:'12px 14px',
              background:'rgba(255,255,255,.92)', borderRadius:12, color:'#111',
              fontFamily:'Lexend', fontWeight:700, fontSize:16,
            }}>
            <span style={{ fontWeight:900, color:'#0057B8', minWidth:24 }}>{i+1}.</span>
            <span style={{ flex:1 }}>{getPuzzleText(opts[optIdx])}</span>
            <button onClick={()=>move(i,-1)} disabled={i===0}
              style={{ background:'#0057B8', color:'#fff', border:'none', borderRadius:8, width:36, height:36, fontSize:18, cursor: i===0?'not-allowed':'pointer', opacity:i===0?.4:1 }}>▲</button>
            <button onClick={()=>move(i,+1)} disabled={i===order.length-1}
              style={{ background:'#0057B8', color:'#fff', border:'none', borderRadius:8, width:36, height:36, fontSize:18, cursor: i===order.length-1?'not-allowed':'pointer', opacity:i===order.length-1?.4:1 }}>▼</button>
          </div>
        ))}
      </div>
      <SubmitBar onClick={handleSubmit}/>
    </div>
  )
}

/* ── Matching pairs — tap-left then tap-right ─────────────── */
// right[j] may be {text, origIdx} (from LiveQuestionResource shuffle) or a plain string.
function getMatchText(item) { return typeof item === 'object' && item !== null ? item.text : String(item ?? '') }
function getMatchOrigIdx(item, fallback) { return typeof item === 'object' && item !== null ? item.origIdx : fallback }

function MatchingEntry({ q, onSubmit }) {
  const left  = q.options?.left  || []
  const right = q.options?.right || []
  const [pairs, setPairs] = useState({})        // {leftIdx: shuffledRightIdx}
  const [activeLeft, setActiveLeft] = useState(null)
  const usedRight = new Set(Object.values(pairs))

  const pickLeft = i => setActiveLeft(i)
  const pickRight = j => {
    if (activeLeft === null) return
    setPairs(p => ({ ...p, [activeLeft]: j }))
    setActiveLeft(null)
  }
  const clear = i => setPairs(p => { const next = { ...p }; delete next[i]; return next })

  const complete = Object.keys(pairs).length === left.length

  const handleSubmit = () => {
    // Submit leftIdx:rightOrigIdx pairs so checkMatching can compare to stored correct_answer.
    const ans = Object.entries(pairs)
      .map(([l, j]) => `${l}:${getMatchOrigIdx(right[Number(j)], Number(j))}`)
      .join(',')
    onSubmit(ans)
  }

  return (
    <div style={{ flex:1, display:'flex', flexDirection:'column', padding:14, gap:10 }}>
      <div style={{ textAlign:'center', fontFamily:'Lexend', fontWeight:700, fontSize:13, color:'rgba(255,255,255,.85)' }}>
        Tap a left item, then its match on the right
      </div>
      <div style={{ flex:1, display:'grid', gridTemplateColumns:'1fr 1fr', gap:8, overflowY:'auto' }}>
        <div style={{ display:'flex', flexDirection:'column', gap:6 }}>
          {left.map((l, i) => {
            const matched = pairs[i] !== undefined
            const active  = activeLeft === i
            return (
              <button key={i} onClick={() => matched ? clear(i) : pickLeft(i)}
                style={{
                  background: active ? '#FFD700' : matched ? 'rgba(18,183,106,.6)' : 'rgba(255,255,255,.92)',
                  color: active || matched ? '#111' : '#111',
                  border: active ? '3px solid #fff' : '3px solid transparent',
                  borderRadius:10, padding:'10px 12px', fontFamily:'Lexend', fontWeight:700, fontSize:14,
                  cursor:'pointer', textAlign:'left',
                }}>
                {l}{matched && ` → ${getMatchText(right[pairs[i]])}`}
              </button>
            )
          })}
        </div>
        <div style={{ display:'flex', flexDirection:'column', gap:6 }}>
          {right.map((r, j) => {
            const used = usedRight.has(j)
            return (
              <button key={j} onClick={() => !used && pickRight(j)}
                disabled={used || activeLeft === null}
                style={{
                  background: used ? 'rgba(255,255,255,.3)' : 'rgba(255,255,255,.92)',
                  color: used ? 'rgba(0,0,0,.4)' : '#111',
                  border:'3px solid transparent', borderRadius:10,
                  padding:'10px 12px', fontFamily:'Lexend', fontWeight:700, fontSize:14,
                  cursor: used || activeLeft === null ? 'not-allowed' : 'pointer', textAlign:'left',
                  opacity: activeLeft === null && !used ? .65 : 1,
                }}>
                {getMatchText(r)}
              </button>
            )
          })}
        </div>
      </div>
      <SubmitBar disabled={!complete} onClick={handleSubmit}/>
    </div>
  )
}

/* ── Poll — election-style clickable options ──────────────── */
const POLL_COLORS = ['#1B4FE8','#12B76A','#E53935','#F5A623','#8E24AA','#16A085']

function PollEntry({ q, onSubmit }) {
  const [picked, setPicked] = useState(null)
  const opts = Array.isArray(q.options) ? q.options : []

  return (
    <div style={{ flex:1, display:'flex', flexDirection:'column', padding:16, gap:10 }}>
      <div style={{ textAlign:'center', fontFamily:'Lexend', fontWeight:700, fontSize:13, color:'rgba(255,255,255,.85)' }}>
        🗳️ Tap your choice
      </div>
      <div style={{ flex:1, display:'flex', flexDirection:'column', gap:10, overflowY:'auto' }}>
        {opts.map((opt, i) => {
          const sel = picked === i
          const col = POLL_COLORS[i % POLL_COLORS.length]
          return (
            <button key={i} onClick={() => setPicked(i)}
              style={{
                display:'flex', alignItems:'center', gap:14,
                padding:'16px 20px', borderRadius:14, border:'none', cursor:'pointer',
                background: sel ? col : 'rgba(255,255,255,.92)',
                color: sel ? '#fff' : '#111',
                fontFamily:'Lexend', fontWeight:800, fontSize:16,
                boxShadow: sel ? `0 4px 20px ${col}66` : '0 2px 8px rgba(0,0,0,.1)',
                transform: sel ? 'scale(1.03)' : 'scale(1)',
                transition:'all .18s cubic-bezier(.34,1.56,.64,1)',
                WebkitTapHighlightColor:'transparent',
              }}
              onMouseDown={e => { e.currentTarget.style.transform = 'scale(.96)' }}
              onMouseUp={e   => { e.currentTarget.style.transform = sel ? 'scale(1.03)' : 'scale(1)' }}>
              <span style={{
                width:32, height:32, borderRadius:'50%', flexShrink:0,
                background: sel ? 'rgba(255,255,255,.25)' : col,
                display:'flex', alignItems:'center', justifyContent:'center',
                fontFamily:'Lexend', fontWeight:900, fontSize:14,
                color:'#fff',
              }}>
                {String.fromCharCode(65 + i)}
              </span>
              <span style={{ flex:1, textAlign:'left' }}>{typeof opt === 'object' ? (opt?.name || `Option ${i + 1}`) : opt}</span>
              {sel && <span style={{ fontSize:22 }}>✓</span>}
            </button>
          )
        })}
      </div>
      <SubmitBar disabled={picked === null} onClick={() => onSubmit(String(picked))}/>
    </div>
  )
}

/* ── Drop pin — tap an image to place a pin ───────────────── */
function DropPinEntry({ q, onSubmit }) {
  const [pin, setPin] = useState(null) // {x, y} as percentages
  const imgUrl = q.media?.url
  const place = e => {
    const r = e.currentTarget.getBoundingClientRect()
    const x = ((e.clientX - r.left) / r.width)  * 100
    const y = ((e.clientY - r.top)  / r.height) * 100
    setPin({ x: +x.toFixed(2), y: +y.toFixed(2) })
  }
  return (
    <div style={{ flex:1, display:'flex', flexDirection:'column', padding:12, gap:8 }}>
      <div style={{ textAlign:'center', fontFamily:'Lexend', fontWeight:700, fontSize:13, color:'rgba(255,255,255,.85)' }}>
        🗺️ Tap the image to drop your pin
      </div>
      <div onClick={place} style={{
        flex:1, position:'relative', borderRadius:14, overflow:'hidden',
        background: imgUrl ? `url(${imgUrl}) center/contain no-repeat #000` : 'rgba(255,255,255,.1)',
        cursor:'crosshair', minHeight:200,
      }}>
        {pin && (
          <div style={{
            position:'absolute', left:`${pin.x}%`, top:`${pin.y}%`, transform:'translate(-50%,-100%)',
            fontSize:40, filter:'drop-shadow(0 4px 6px rgba(0,0,0,.5))',
          }}>📍</div>
        )}
      </div>
      <SubmitBar disabled={!pin} onClick={() => onSubmit(`${pin.x},${pin.y}`)}/>
    </div>
  )
}

/* ── Top-level dispatcher ─────────────────────────────────── */
export function AnswerPanel({ q, onAnswer, variant }) {
  if (!q) return null
  // MCQ-single style: simple tap → submit one index
  const isMCQSingle =
    (q.type === 'mcq' || q.type === 'image' || q.type === 'speed') &&
    (q.answer_mode !== 'multi')

  // Islands render text-labelled radio rows (H5P-style) instead of the colored
  // shape buttons used in live host sessions. Image-choice still uses shapes.
  const useList = variant === 'island' && q.type !== 'image'

  if (isMCQSingle)                return useList ? <MCQList q={q} onPick={onAnswer}/> : <MCQButtons q={q} onPick={onAnswer}/>
  if (q.type === 'poll')          return <PollEntry q={q} onSubmit={s => onAnswer(s)}/>
  if (q.type === 'mcq' && q.answer_mode === 'multi') return <MCQMulti q={q} onSubmit={s => onAnswer(s)}/>
  if (q.type === 'tf')            return <TFButtons onPick={onAnswer}/>
  if (q.type === 'type')          return <TextEntry q={q} onSubmit={s => onAnswer(s)}/>
  if (q.type === 'brain')         return <TextEntry q={q} onSubmit={s => onAnswer(s)} multi/>
  if (q.type === 'fill_blank')    return <FillBlankEntry q={q} onSubmit={s => onAnswer(s)}/>
  if (q.type === 'drag_text')     return <DragTextEntry q={q} onSubmit={s => onAnswer(s)}/>
  if (q.type === 'numeric')       return <NumericEntry onSubmit={s => onAnswer(s)}/>
  if (q.type === 'scale')         return <ScaleEntry q={q} onSubmit={s => onAnswer(s)}/>
  if (q.type === 'puzzle')        return <PuzzleEntry q={q} onSubmit={s => onAnswer(s)}/>
  if (q.type === 'matching')      return <MatchingEntry q={q} onSubmit={s => onAnswer(s)}/>
  if (q.type === 'drop')          return <DropPinEntry q={q} onSubmit={s => onAnswer(s)}/>
  if (q.type === 'pin')           return <DropPinEntry q={q} onSubmit={s => onAnswer(s)}/>

  // Unknown type — fall back to MCQ if there are options, otherwise text
  if (Array.isArray(q.options) && q.options.length) return useList ? <MCQList q={q} onPick={onAnswer}/> : <MCQButtons q={q} onPick={onAnswer}/>
  return <TextEntry q={q} onSubmit={s => onAnswer(s)}/>
}

/* ══════════════════════════════════════════════════════════
   MAIN
══════════════════════════════════════════════════════════ */
export default function StudentGame() {
  const navigate = useNavigate()
  const player   = JSON.parse(sessionStorage.getItem('qp_player') || 'null')
  const pin      = sessionStorage.getItem('qp_pin')

  const [session,   setSession]   = useState(null)
  const [phase,     setPhase]     = useState('question')
  const [chosen,    setChosen]    = useState(null)
  const [isCorrect, setCorrect]   = useState(null)
  const [isScored,  setScored]    = useState(true)
  const [pts,       setPts]       = useState(0)
  const [myScore,   setMyScore]   = useState(player?.score || 0)
  const [myStreak,  setMyStreak]  = useState(player?.streak || 0)
  const [reactions, setReactions] = useState([])
  const [confetti,  setConfetti]  = useState(false)
  const [muted,     setMuted]     = useState(false)
  const prevScore = useRef(player?.score || 0)

  useEffect(() => { playQuestionMusic(); return () => stopBg() }, [])
  useEffect(() => { if (!player || !pin) navigate('/play') }, [player, pin, navigate])

  /* ── Session polling ─────────────────────────────── */
  const phaseRef = useRef(phase)
  phaseRef.current = phase

  const onUpdate = useCallback(s => {
    setSession(s)
    const currentPhase = phaseRef.current
    switch (s.status) {
      case 'question':
        if (currentPhase !== 'question') {
          setPhase('question'); setChosen(null); setCorrect(null); setPts(0)
          playQuestionMusic()
          setTimeout(() => playQuestionStart(), 300)
        }
        break
      case 'reveal':
        if (currentPhase !== 'reveal') {
          setPhase('reveal')
          // Grading is decided by the question definition, not the answer
          // result — so ungraded questions always get the neutral reveal.
          const revealQ = s.questions?.[s.currentQ ?? 0]
          const graded = isQuestionGraded(revealQ)
          setScored(graded)
          const cache = JSON.parse(sessionStorage.getItem('qp_answer_cache') || 'null')
          if (cache && cache.questionIndex === s.currentQ) {
            setCorrect(cache.isCorrect)
            setPts(cache.pointsEarned || 0)
            setMyScore(cache.newScore || 0)
            setMyStreak(cache.newStreak || 0)
            prevScore.current = cache.newScore || 0
            if (!graded) { /* participatory: no sound judgment */ }
            else if (cache.isCorrect) {
              const streak = cache.newStreak || 0
              playCorrect(streak)
              setConfetti(true)
              setTimeout(() => setConfetti(false), 2500)
              if (streak >= 2) setTimeout(() => playStreakMilestone(streak), 900)
            } else playWrong()
          } else {
            // timed out without answering
            const me = s.players?.find(p => p.id === player?.id)
            setCorrect(false)
            if (me) { setMyScore(me.score || 0); setMyStreak(0) }
            if (graded) playWrong()
          }
        }
        break
      case 'leaderboard':
        if (currentPhase !== 'leaderboard') { setPhase('leaderboard'); playLeaderboard() }
        break
      case 'finished':
        stopBg(); navigate('/play/final')
        break
    }
  }, [player, navigate])
  useSessionPoll(pin, onUpdate)

  /* ── Reactions from other players ───────────────── */
  const onReaction = useCallback(r => {
    playEmojiPop()
    const _id = Date.now() + Math.random()
    setReactions(p => [...p, { ...r, _id }])
    setTimeout(() => setReactions(p => p.filter(x => x._id !== _id)), 2600)
  }, [])
  useReactionPoll(onReaction)

  /* ── Anti-cheat (exam mode) ──────────────────────── */
  // Fullscreen is entered when the student joins (StudentJoin). Here we enforce
  // it, block shortcuts/clipboard/right-click, and act on tab switches. Listeners
  // run for the whole quiz until the student is auto-submitted.
  const [terminated, setTerminated]         = useState(null)            // reason once auto-submitted
  const [warning, setWarning]               = useState(false)           // first tab-switch warning
  const [needFullscreen, setNeedFullscreen] = useState(!isFullscreen()) // prompt to (re)enter fullscreen
  const terminatedRef  = useRef(false)
  const tabSwitchesRef = useRef(0)
  const fsExitsRef     = useRef(0)
  const curQRef = useRef(0)
  curQRef.current = session?.currentQ ?? 0
  // Per-quiz warning allowance (set by the instructor); falls back to the
  // client default when the quiz doesn't specify one.
  const maxWarningsRef = useRef(MAX_WARNINGS)
  maxWarningsRef.current = session?.anticheatMaxWarnings ?? MAX_WARNINGS

  const terminate = useCallback((reason) => {
    if (terminatedRef.current) return
    terminatedRef.current = true
    setTerminated(reason)
    stopBg()
    exitFullscreen()
  }, [])

  const report = useCallback((type, detail = null) => {
    recordViolation(pin, player?.id, type, detail, curQRef.current).then(res => {
      // Backend auto-eliminates after config('anticheat.max_violations').
      if (res?.is_eliminated) terminate('eliminated')
    })
  }, [pin, player, terminate])

  const onTabSwitch = useCallback(() => {
    if (terminatedRef.current) return
    report('tab_switch', 'left quiz tab')
    tabSwitchesRef.current += 1
    // Warn up to the allowed number of times; auto-submit once it's exceeded.
    if (tabSwitchesRef.current > maxWarningsRef.current) terminate('tab_switch')
    else setWarning(true)
  }, [report, terminate])

  const onFullscreenExit = useCallback(() => {
    if (terminatedRef.current) return
    report('window_blur', 'exited fullscreen')
    fsExitsRef.current += 1
    // Re-prompt up to the allowed number of times; auto-submit once exceeded.
    if (fsExitsRef.current > maxWarningsRef.current) terminate('fullscreen')
    else setNeedFullscreen(true)   // re-entering fullscreen needs a user gesture
  }, [report, terminate])

  // Re-enter fullscreen after an exit or first-strike warning (needs a tap).
  const resumeFullscreen = useCallback(async () => {
    await enterFullscreen()
    // Only dismiss the overlay once fullscreen actually engaged; some browsers
    // reject the first request, and dismissing regardless would leave the student
    // playing outside fullscreen with no prompt. If the browser has no fullscreen
    // support at all, don't trap them on the gate.
    const supported = !!(document.documentElement.requestFullscreen || document.documentElement.webkitRequestFullscreen)
    if (isFullscreen() || !supported) {
      setNeedFullscreen(false)
      setWarning(false)
    } else {
      setWarning(false)
      setNeedFullscreen(true)
    }
  }, [])

  useAntiCheat({ active: !terminated, report, onTabSwitch, onFullscreenExit })

  // The instructor starts the quiz remotely, so there's no student gesture at the
  // start to enter fullscreen with. Whenever a question begins and we're not in
  // fullscreen, show the gate so the student taps to (re)enter — mirroring how the
  // island enters fullscreen when a level starts.
  useEffect(() => {
    if (!terminated && phase === 'question' && !isFullscreen()) {
      setNeedFullscreen(true)
    }
  }, [phase, terminated])

  /* ── Handlers ────────────────────────────────────── */
  // Accepts EITHER an MCQ button index (number) OR a pre-encoded string
  // (for type/numeric/matching/drop/etc). `tapIndex` is just for the SFX.
  const handleAnswer = async (answer, tapIndex = null) => {
    if (phase !== 'question' || chosen !== null) return
    if (tapIndex !== null) playTap(tapIndex); else playTap(0)
    setChosen(typeof answer === 'number' ? answer : answer)
    setPhase('answered')
    const responseTimeMs = session?.questionStart ? Math.max(0, Date.now() - session.questionStart) : 0
    try {
      const result = await submitAnswer(pin, player.id, answer, responseTimeMs)
      sessionStorage.setItem('qp_answer_cache', JSON.stringify({
        questionIndex: session?.currentQ ?? 0,
        isCorrect: result.is_correct,
        isScored: result.is_scored ?? true,
        pointsEarned: result.points_earned,
        newScore: result.score,
        newStreak: result.streak,
      }))
    } catch (_) {
      // answer submitted but result unknown — reveal phase will handle it
    }
  }

  const handleReact = (emoji) => {
    playEmojiPop()
    sendReaction(pin, player.id, emoji)
    const _id = Date.now()
    setReactions(p => [...p, { _id, playerName: player.name, emoji }])
    setTimeout(() => setReactions(p => p.filter(x => x._id !== _id)), 2600)
  }

  const toggleMute = () => {
    const next = !muted; setMuted(next); setMasterVolume(next ? 0 : 0.65)
  }

  if (!player) return null
  // Anti-cheat overlays take precedence over the game: a removed student sees the
  // terminal screen; a first tab-switch shows a warning; losing fullscreen prompts
  // a re-entry (a user gesture is required to go back into fullscreen).
  if (terminated) return <AutoSubmitScreen reason={terminated} score={myScore} onExit={() => { exitFullscreen(); navigate('/play') }} />
  if (warning) return <AntiCheatWarning onContinue={resumeFullscreen} />
  if (needFullscreen) return <AntiCheatGate onStart={resumeFullscreen} />
  if (!session) return (
    <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#001440', color: '#fff', fontFamily: 'Lexend', fontSize: 18 }}>
      Connecting to session…
    </div>
  )

  const env    = session?.env || 'classroom'
  // Use shuffled options/meta/media from currentQuestion (LiveQuestionResource),
  // but keep correct_answer and other fields from the full questions list for reveal.
  const _baseQ = session?.questions?.[session?.currentQ ?? 0]
  const _liveQ = session?.currentQuestion
  const curQ   = _baseQ && _liveQ
    ? { ..._baseQ, options: _liveQ.options, meta: _liveQ.meta, media: _liveQ.media }
    : _baseQ
  const graded = isQuestionGraded(curQ)
  const total  = session?.totalQuestions || session?.questions?.length || 0
  const qNum   = (session?.currentQ ?? 0) + 1
  const sorted = [...(session?.players || [])].sort((a, b) => (b.score || 0) - (a.score || 0))
  const myPos  = sorted.findIndex(p => p.id === player?.id) + 1

  /* ── Shared game toolbar ─────────────────────────── */
  const GameToolbar = () => (
    <div style={{
      display:'flex', alignItems:'center', justifyContent:'space-between',
      padding:'8px 12px', background:'rgba(0,0,0,.55)', backdropFilter:'blur(12px)',
      borderTop:'1px solid rgba(255,255,255,.1)', flexShrink:0, gap:8, zIndex:10,
    }}>
      {/* Sound toggle */}
      <button onClick={toggleMute} style={{
        display:'flex', alignItems:'center', gap:6, padding:'7px 13px', borderRadius:100,
        background: muted ? 'rgba(229,57,53,.22)' : 'rgba(245,166,35,.22)',
        border: muted ? '1.5px solid rgba(229,57,53,.5)' : '1.5px solid rgba(245,166,35,.5)',
        color:'#fff', fontFamily:'Lexend', fontWeight:700, fontSize:12, cursor:'pointer',
        flexShrink:0,
      }}>
        {muted ? '🔇' : '🔊'} {muted ? 'Muted' : 'Sound On'}
      </button>

      {/* 10 emoji reaction buttons */}
      <div style={{ display:'flex', gap:5, overflowX:'auto', flex:1, justifyContent:'center' }}>
        {REACTS.map(e => (
          <button key={e} onClick={() => handleReact(e)} style={{
            width:40, height:40, borderRadius:'50%', border:'1.5px solid rgba(255,255,255,.22)',
            background:'rgba(255,255,255,.12)', fontSize:20, cursor:'pointer',
            transition:'all .15s', flexShrink:0, display:'flex', alignItems:'center', justifyContent:'center',
          }}
          onMouseEnter={el => { el.currentTarget.style.transform='scale(1.18)'; el.currentTarget.style.background='rgba(255,255,255,.28)' }}
          onMouseLeave={el => { el.currentTarget.style.transform='scale(1)'; el.currentTarget.style.background='rgba(255,255,255,.12)' }}>
            {e}
          </button>
        ))}
      </div>

      {/* Score display */}
      <div style={{
        display:'flex', alignItems:'center', gap:6, background:'rgba(245,166,35,.2)',
        border:'1.5px solid rgba(245,166,35,.45)', borderRadius:100, padding:'6px 14px',
        fontFamily:'Lexend', fontWeight:800, fontSize:13, color:'#FFD700', flexShrink:0,
      }}>
        ⭐ {myScore.toLocaleString()}
      </div>
    </div>
  )

  return (
    <div style={{ position:'relative', width:'100vw', height:'100vh', overflow:'hidden', display:'flex', flexDirection:'column' }}>
      {/* Real environment background */}
      <EnvironmentScene env={env}/>
      {/* Dark overlay so UI stays readable */}
      <div style={{ position:'absolute', inset:0, background:'rgba(0,10,40,.42)', zIndex:0 }}/>

      <Confetti active={confetti}/>

      {/* Reaction floaters */}
      <div style={{ position:'absolute', inset:0, zIndex:30, pointerEvents:'none', overflow:'hidden' }}>
        {reactions.map(r => <ReactionPop key={r._id} r={r}/>)}
      </div>

      {/* Main content */}
      <div style={{ position:'relative', zIndex:1, flex:1, display:'flex', flexDirection:'column', overflow:'hidden' }}>

        {/* ── TOP BAR ── */}
        <div style={{
          display:'flex', alignItems:'center', justifyContent:'space-between',
          padding:'10px 14px', background:'rgba(0,0,0,.32)', backdropFilter:'blur(8px)',
          flexShrink:0, borderBottom:'1px solid rgba(255,255,255,.1)',
        }}>
          <div style={{ display:'flex', alignItems:'center', gap:10 }}>
            <AvatarWithAcc
              character={player.avatar?.character||'🦊'}
              accessory={player.avatar?.accessory||''}
              bgColor={player.avatar?.bg||'#0057B8'}
              size={36}
            />
            <div>
              <div style={{ fontFamily:'Lexend', fontWeight:800, fontSize:13, color:'#fff' }}>{player.name}</div>
              {myPos > 0 && <div style={{ fontSize:10, color:'rgba(255,255,255,.5)' }}>#{myPos} of {sorted.length}</div>}
            </div>
          </div>
          <div style={{ display:'flex', alignItems:'center', gap:8 }}>
            {myStreak > 1 && (
              <span style={{ background:'rgba(255,80,30,.85)', color:'#fff', fontFamily:'Lexend', fontWeight:800, fontSize:12, padding:'4px 11px', borderRadius:100, animation:'pulse 1.5s infinite' }}>
                🔥 {myStreak}×
              </span>
            )}
          </div>
        </div>

        {/* ════════ PHASE: QUESTION ════════ */}
        {phase === 'question' && (
          <div style={{ flex:1, display:'flex', flexDirection:'column' }}>
            {/* Participation badge for collection + ungraded-marked question types */}
            {isParticipatory(curQ) && (
              <div style={{
                background:'linear-gradient(90deg,rgba(99,102,241,.6),rgba(139,92,246,.6))',
                padding:'8px 20px', textAlign:'center',
                fontFamily:'Lexend', fontWeight:700, fontSize:12, color:'#fff',
                letterSpacing:'.06em', textTransform:'uppercase', flexShrink:0,
                borderBottom:'1px solid rgba(255,255,255,.12)',
              }}>
                🗳️ Participation — no points awarded
              </div>
            )}
            {/* Question text — shown on the student's own screen (drag_text renders
                its passage inside the answer panel, so skip it there) */}
            {curQ?.text && curQ.type !== 'drag_text' ? (
              <div style={{
                background:'rgba(0,0,0,.5)', padding:'14px 18px', textAlign:'center',
                fontFamily:'Lexend', fontWeight:800, fontSize:'clamp(16px,4.5vw,22px)', color:'#fff',
                lineHeight:1.35, flexShrink:0, borderBottom:'1px solid rgba(255,255,255,.08)',
                maxHeight:'26vh', overflowY:'auto',
              }}>
                {curQ.text}
              </div>
            ) : curQ?.type !== 'drag_text' && !COLLECTION_TYPES.has(curQ?.type) && (
              /* Fallback when a question has no text of its own */
              <div style={{
                background:'rgba(0,0,0,.45)', padding:'10px 20px', textAlign:'center',
                fontFamily:'Lexend', fontWeight:700, fontSize:12, color:'rgba(255,255,255,.85)',
                letterSpacing:'.07em', textTransform:'uppercase', flexShrink:0,
                borderBottom:'1px solid rgba(255,255,255,.08)',
              }}>
                📺 Look at the main screen — tap your answer below!
              </div>
            )}

            {/* Timer + question number */}
            <div style={{
              display:'flex', alignItems:'center', justifyContent:'space-between',
              padding:'8px 16px', background:'rgba(0,0,0,.2)', flexShrink:0,
            }}>
              <span style={{ fontFamily:'Lexend', fontWeight:800, fontSize:13, color:'rgba(255,255,255,.75)' }}>
                Q{qNum} / {total}
              </span>
              {curQ && session?.questionStart && (
                <TimerBar
                  timeLimit={curQ.timeLimit || 30}
                  questionStart={session.questionStart}
                  onExpire={() => { if (chosen === null) { setChosen(-1); setPhase('answered') } }}
                />
              )}
            </div>

            {/* ★ Type-aware answer panel — Kahoot-style per question type ★ */}
            <AnswerPanel q={curQ} onAnswer={(answer, tapIdx) => handleAnswer(answer, tapIdx ?? null)}/>

            {/* ★ GAME TOOLBAR — always visible ★ */}
            <GameToolbar/>
          </div>
        )}

        {/* ════════ PHASE: ANSWERED ════════ */}
        {phase === 'answered' && (
          <div style={{ flex:1, display:'flex', flexDirection:'column' }}>
            <div style={{ flex:1, display:'flex', flexDirection:'column', alignItems:'center', justifyContent:'center', gap:18, padding:24, textAlign:'center' }}>
              {chosen === -1 ? (
                <>
                  <div style={{ fontSize:72, animation:'correctBounce .5s cubic-bezier(.34,1.56,.64,1)' }}>⏰</div>
                  <div style={{ fontFamily:'Lexend', fontWeight:800, fontSize:22, color:'#fff' }}>Time's up!</div>
                  <div style={{ fontSize:14, color:'rgba(255,255,255,.7)' }}>Waiting for results…</div>
                </>
              ) : (
                <>
                  <div style={{ fontSize:72, animation:'correctBounce .5s cubic-bezier(.34,1.56,.64,1)' }}>✅</div>
                  <div style={{ fontFamily:'Lexend', fontWeight:800, fontSize:22, color:'#fff' }}>Answer locked in!</div>
                  <div style={{ fontSize:14, color:'rgba(255,255,255,.7)' }}>Waiting for other players…</div>
                  {chosen !== null && chosen !== -1 && (() => {
                    const isMcqIdx = typeof chosen === 'number' && ANS[chosen]
                    const rawOpt   = isMcqIdx ? curQ?.options?.[chosen] : null
                    const optText  = typeof rawOpt === 'string' ? rawOpt : (rawOpt?.name || '')
                    return (
                      <div style={{
                        display:'flex', alignItems:'center', gap:14, padding:'16px 28px',
                        borderRadius:18, fontFamily:'Lexend', fontSize:16, fontWeight:800, color:'#fff',
                        background: isMcqIdx ? ANS[chosen].color : 'rgba(0,87,184,.7)',
                        border:'3px solid rgba(255,255,255,.4)',
                        boxShadow:'0 8px 32px rgba(0,0,0,.25)', animation:'popIn .4s cubic-bezier(.34,1.56,.64,1)',
                        maxWidth:340, wordBreak:'break-word',
                      }}>
                        {isMcqIdx
                          ? <><span style={{ fontSize:32 }}>{ANS[chosen].shape}</span><span>Your answer: {optText || ANS[chosen].label}</span></>
                          : <span>Your answer: {String(chosen).slice(0, 80)}</span>}
                      </div>
                    )
                  })()}
                </>
              )}
              <div style={{ display:'flex', gap:8 }}>
                <div style={{ width:10, height:10, background:'rgba(255,255,255,.6)', borderRadius:'50%', animation:'wDot 1.4s ease infinite' }}/>
                <div style={{ width:10, height:10, background:'rgba(255,255,255,.6)', borderRadius:'50%', animation:'wDot 1.4s .22s ease infinite' }}/>
                <div style={{ width:10, height:10, background:'rgba(255,255,255,.6)', borderRadius:'50%', animation:'wDot 1.4s .44s ease infinite' }}/>
              </div>
            </div>
            <GameToolbar/>
          </div>
        )}

        {/* ════════ PHASE: REVEAL ════════ */}
        {phase === 'reveal' && (
          <div style={{ flex:1, display:'flex', flexDirection:'column' }}>
            <div style={{
              flex:1, display:'flex', flexDirection:'column', alignItems:'center', justifyContent:'center',
              gap:18, padding:24, textAlign:'center',
              background: !graded
                ? 'linear-gradient(160deg,rgba(0,87,184,.45),rgba(0,0,0,.6))'
                : isCorrect
                ? 'linear-gradient(160deg,rgba(18,183,106,.5),rgba(0,62,133,.6))'
                : 'linear-gradient(160deg,rgba(229,57,53,.5),rgba(0,0,0,.6))',
              animation:'fadeIn .3s ease',
            }}>
              {!graded ? (
                /* Participatory question — neutral feedback + live aggregate results */
                <>
                  <div style={{ fontSize:'clamp(42px,10vw,64px)', animation:'correctBounce .5s cubic-bezier(.34,1.56,.64,1)' }}>
                    {curQ?.type === 'poll' ? '🗳️' : curQ?.type === 'scale' ? '⭐' : curQ?.type === 'brain' ? '💡' : curQ?.type === 'drop' ? '📍' : '📊'}
                  </div>
                  <div style={{ fontFamily:'Lexend', fontWeight:800, fontSize:'clamp(20px,5vw,32px)', color:'#fff', animation:'correctBounce .5s .1s cubic-bezier(.34,1.56,.64,1) both' }}>
                    Response recorded!
                  </div>
                  <div style={{ background:'rgba(255,255,255,.12)', borderRadius:10, padding:'7px 18px', color:'rgba(255,255,255,.7)', fontSize:12, fontWeight:600, letterSpacing:'.04em', textTransform:'uppercase' }}>
                    No points — participation only
                  </div>
                  {/* Type-specific aggregate view. Built-in collection types keep
                      their bespoke views; ungraded-marked questions reuse the bar
                      chart (option types) or word cloud (free-text types). */}
                  {(curQ?.type === 'poll' || (curQ?.question_type === 'ungraded' && OPTION_REVEAL_TYPES.has(curQ?.type))) && <StudentPollReveal q={curQ} session={session}/>}
                  {curQ?.type === 'scale' && <StudentScaleReveal q={curQ} session={session}/>}
                  {(curQ?.type === 'brain' || (curQ?.question_type === 'ungraded' && TEXT_REVEAL_TYPES.has(curQ?.type))) && <StudentBrainReveal session={session}/>}
                </>
              ) : (
                /* Graded question — correct / wrong feedback */
                <>
                  <div style={{ fontFamily:'Lexend', fontWeight:800, fontSize:'clamp(40px,10vw,68px)', color:'#fff', animation:'correctBounce .5s cubic-bezier(.34,1.56,.64,1)' }}>
                    {isCorrect ? 'Correct!' : 'Wrong!'}
                  </div>
                  <div style={{ fontSize:'clamp(52px,12vw,80px)', animation:'correctBounce .5s .1s cubic-bezier(.34,1.56,.64,1) both' }}>
                    {isCorrect ? '✅' : '❌'}
                  </div>
                  {isCorrect && pts > 0 && (
                    <>
                      <div style={{ background:'rgba(255,255,255,.22)', border:'2.5px solid rgba(255,255,255,.38)', borderRadius:100, padding:'14px 48px', fontFamily:'Lexend', fontWeight:800, fontSize:'clamp(24px,6vw,38px)', color:'#fff', animation:'correctBounce .5s .2s cubic-bezier(.34,1.56,.64,1) both' }}>
                        +{pts.toLocaleString()} pts
                      </div>
                      {myStreak > 1 && (
                        <div style={{ display:'flex', alignItems:'center', gap:10, fontSize:15, fontWeight:700, color:'rgba(255,255,255,.9)' }}>
                          🔥 Streak! <span style={{ background:'#E53935', color:'#fff', fontFamily:'Lexend', fontWeight:800, fontSize:13, padding:'4px 12px', borderRadius:100 }}>{myStreak}×</span>
                        </div>
                      )}
                    </>
                  )}
                  {!isCorrect && curQ && (() => {
                    const type = curQ.type

                    // Pin: show a "your pin was off-target" message
                    if (type === 'pin') {
                      return (
                        <div style={{ background:'rgba(255,255,255,.15)', borderRadius:14, padding:'14px 24px', color:'rgba(255,255,255,.9)', fontSize:14, fontWeight:600, textAlign:'center', maxWidth:360, animation:'fadeUp .4s .3s cubic-bezier(.22,1,.36,1) both' }}>
                          📍 Your pin was off-target
                          <div style={{ fontFamily:'Lexend', fontSize:13, color:'rgba(255,255,255,.65)', marginTop:4 }}>The correct zone was in a different area</div>
                        </div>
                      )
                    }

                    // Matching: format correct pairs as "Left → Right"
                    if (type === 'matching') {
                      const left  = curQ.options?.left  || []
                      const right = curQ.options?.right || []
                      // correct_answer is "0:3,1:1,2:0,3:2" — parse to display pairs
                      const pairs = (curQ.correct_answer || '').split(',').map(p => {
                        const [l, r] = p.split(':').map(Number)
                        return { l: left[l] ?? `#${l+1}`, r: right[r] ?? `#${r+1}` }
                      }).filter(p => p.l && p.r)
                      return (
                        <div style={{ background:'rgba(255,255,255,.15)', borderRadius:14, padding:'14px 20px', color:'rgba(255,255,255,.9)', fontSize:14, fontWeight:600, textAlign:'center', maxWidth:380, animation:'fadeUp .4s .3s cubic-bezier(.22,1,.36,1) both' }}>
                          <div style={{ marginBottom:8 }}>Correct pairings:</div>
                          {pairs.map((p, i) => (
                            <div key={i} style={{ display:'flex', alignItems:'center', gap:8, marginBottom:4, justifyContent:'center' }}>
                              <span style={{ background:'#1368CE', borderRadius:8, padding:'4px 10px', fontFamily:'Lexend', fontWeight:700, fontSize:13, color:'#fff' }}>{p.l}</span>
                              <span style={{ color:'rgba(255,255,255,.6)' }}>→</span>
                              <span style={{ background:'#12B76A', borderRadius:8, padding:'4px 10px', fontFamily:'Lexend', fontWeight:700, fontSize:13, color:'#fff' }}>{p.r}</span>
                            </div>
                          ))}
                        </div>
                      )
                    }

                    // Other graded types — show formatted correct answer
                    const correctIdx = curQ.correct ?? (!isNaN(Number(curQ.correct_answer)) ? Number(curQ.correct_answer) : null)
                    const isMcqShape = correctIdx !== null && Array.isArray(curQ.options) && ANS[correctIdx] && curQ.options[correctIdx] !== undefined
                    const rawAns = curQ.correct_answer ?? null
                    const formattedFallback = (() => {
                      if (!rawAns) return '—'
                      if (type === 'fill_blank' || type === 'drag_text') return rawAns.split('|').join(' · ')
                      if (type === 'numeric' && curQ.meta?.tolerance && curQ.meta.tolerance !== '0')
                        return `${rawAns} (±${curQ.meta.tolerance})`
                      return rawAns
                    })()
                    const rawOpt = isMcqShape ? curQ.options[correctIdx] : null
                    const optLabel = rawOpt == null ? null
                      : typeof rawOpt === 'object' ? (rawOpt.name || `Image ${ANS[correctIdx]?.label}`)
                      : String(rawOpt)
                    return (
                      <div style={{ background:'rgba(255,255,255,.15)', borderRadius:14, padding:'14px 24px', color:'rgba(255,255,255,.9)', fontSize:14, fontWeight:600, textAlign:'center', maxWidth:360, animation:'fadeUp .4s .3s cubic-bezier(.22,1,.36,1) both' }}>
                        Correct answer:
                        <div style={{ fontFamily:'Lexend', fontSize:20, fontWeight:800, color:'#fff', marginTop:4, wordBreak:'break-word' }}>
                          {isMcqShape ? <>{ANS[correctIdx]?.shape} {optLabel}</> : formattedFallback}
                        </div>
                      </div>
                    )
                  })()}
                </>
              )}
              <div style={{ fontSize:12, color:'rgba(255,255,255,.45)', marginTop:4 }}>Waiting for instructor…</div>
            </div>
            <GameToolbar/>
          </div>
        )}

        {/* ════════ PHASE: LEADERBOARD ════════ */}
        {phase === 'leaderboard' && (
          <div style={{ flex:1, display:'flex', flexDirection:'column' }}>
            <div style={{
              flex:1, display:'flex', flexDirection:'column', alignItems:'center',
              justifyContent:'center', padding:'16px 20px', gap:14, overflowY:'auto',
            }}>
              <div style={{ fontSize:44, animation:'float 3s ease-in-out infinite' }}>🏆</div>
              <div style={{ fontFamily:'Lexend', fontSize:24, fontWeight:800, color:'#FFD700', textShadow:'0 2px 12px rgba(0,0,0,.5)', textAlign:'center' }}>
                Leaderboard
              </div>

              {/* Centered leaderboard card */}
              <div style={{
                background:'rgba(0,0,0,.55)', backdropFilter:'blur(16px)',
                borderRadius:24, padding:'16px 20px', width:'100%', maxWidth:460,
                border:'1px solid rgba(255,255,255,.15)', boxShadow:'0 24px 80px rgba(0,0,0,.5)',
              }}>
                {sorted.slice(0,8).map((p, i) => (
                  <div key={p.id} style={{
                    display:'flex', alignItems:'center', gap:10, padding:'10px 12px',
                    borderRadius:12, marginBottom:4,
                    background: p.id===player.id ? 'rgba(245,166,35,.2)' : i===0 ? 'rgba(255,215,0,.1)' : 'rgba(255,255,255,.04)',
                    border: p.id===player.id ? '1.5px solid rgba(245,166,35,.5)' : '1.5px solid transparent',
                    animation:`slideRight .35s ${i*.07}s cubic-bezier(.22,1,.36,1) both`,
                  }}>
                    <span style={{ width:26, textAlign:'center', fontFamily:'Lexend', fontWeight:800, fontSize:16 }}>
                      {i===0?'🥇':i===1?'🥈':i===2?'🥉':`#${i+1}`}
                    </span>
                    <AvatarWithAcc
                      character={p.avatar?.character||'🦊'}
                      accessory={p.avatar?.accessory||''}
                      bgColor={p.avatar?.bg||'#0057B8'}
                      size={30}
                    />
                    <span style={{ flex:1, fontSize:14, fontWeight:600, color:'#fff', overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>
                      {p.name}{p.id===player.id?' (you)':''}
                    </span>
                    {(p.streak||0)>1&&<span style={{fontSize:11,color:'#FF6432'}}>🔥{p.streak}</span>}
                    <span style={{ fontFamily:'Lexend', fontWeight:800, color:'#FFD700', fontSize:14, flexShrink:0 }}>
                      {(p.score||0).toLocaleString()}
                    </span>
                  </div>
                ))}
              </div>

              {/* My position badge */}
              {myPos > 0 && (
                <div style={{
                  background:'rgba(0,87,184,.3)', border:'2px solid rgba(245,166,35,.6)',
                  borderRadius:100, padding:'10px 28px', fontFamily:'Lexend', fontWeight:800,
                  color:'#fff', fontSize:15, display:'flex', alignItems:'center', gap:10,
                }}>
                  <span>Your position:</span>
                  <span style={{ color:'#F5A623', fontSize:20 }}>#{myPos}</span>
                </div>
              )}

              <div style={{ display:'flex', gap:8 }}>
                <div style={{ width:10, height:10, background:'rgba(255,255,255,.6)', borderRadius:'50%', animation:'wDot 1.4s ease infinite' }}/>
                <div style={{ width:10, height:10, background:'rgba(255,255,255,.6)', borderRadius:'50%', animation:'wDot 1.4s .22s ease infinite' }}/>
                <div style={{ width:10, height:10, background:'rgba(255,255,255,.6)', borderRadius:'50%', animation:'wDot 1.4s .44s ease infinite' }}/>
              </div>
            </div>
            <GameToolbar/>
          </div>
        )}
      </div>

      <style>{`
        @keyframes correctBounce{0%{transform:scale(.5);opacity:0}60%{transform:scale(1.2)}100%{transform:scale(1);opacity:1}}
        @keyframes popIn{from{opacity:0;transform:scale(.88) translateY(12px)}to{opacity:1;transform:none}}
        @keyframes fadeIn{from{opacity:0}to{opacity:1}}
        @keyframes fadeUp{from{opacity:0;transform:translateY(16px)}to{opacity:1;transform:none}}
        @keyframes float{0%,100%{transform:translateY(0)}50%{transform:translateY(-10px)}}
        @keyframes pulse{0%,100%{opacity:1;transform:scale(1)}50%{opacity:.5;transform:scale(.8)}}
        @keyframes wDot{0%,80%,100%{transform:scale(.2);opacity:.3}40%{transform:scale(1);opacity:1}}
        @keyframes slideRight{from{opacity:0;transform:translateX(16px)}to{opacity:1;transform:none}}
        @keyframes reactionFloat{0%{transform:translateY(0) scale(0);opacity:0}15%{transform:translateY(-20px) scale(1.3);opacity:1}70%{opacity:1}100%{transform:translateY(-140px) scale(.7);opacity:0}}
        @keyframes confettiFall{0%{transform:translateX(0) rotate(0deg) scale(1);opacity:1}100%{transform:translateX(var(--cx)) translateY(110vh) rotate(var(--cr)) scale(.3);opacity:0}}
        .confetti-wrap{position:fixed;inset:0;pointer-events:none;z-index:200;overflow:hidden}
        .confetti-piece{position:absolute;top:-20px;animation:confettiFall linear both}
        .reaction-popup{position:fixed;pointer-events:none;z-index:300;display:flex;flex-direction:column;align-items:center;gap:4px;animation:reactionFloat 2.5s ease forwards}
        .reaction-emoji{font-size:36px}
        .reaction-name{font-family:Lexend;font-size:11px;font-weight:800;color:#fff;background:rgba(0,0,0,.5);padding:2px 8px;border-radius:100px;white-space:nowrap}
      `}</style>
    </div>
  )
}
