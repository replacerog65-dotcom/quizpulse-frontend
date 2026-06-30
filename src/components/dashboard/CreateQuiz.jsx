// src/components/dashboard/CreateQuiz.jsx
import { useState, useRef, useEffect } from 'react'
import { Q_TYPES, ALL_TYPES, makeQuestion, LIVE_ENVIRONMENTS, TYPE_LABEL, TYPE_ICON } from '../../utils/quizData'
import QuestionEditor from './QuestionEditors'
import api from '../../lib/api'
import { questionToApi, apiQuestionToUi, COLLECTION_Q_TYPES } from '../../utils/questionTransforms'
import { MediaPickerModal, MediaZone } from './MediaPickerModal'
import { extractDocumentAssets, DOC_ACCEPT } from '../../utils/documentText'
import { validateImageFile } from '../../utils/fileValidation'

/* Question types the AI generator can produce (must map cleanly to the editor). */
const AI_TYPES = ['mcq', 'tf', 'type', 'fill_blank', 'numeric', 'matching', 'puzzle']

/* ── Convert AI-generated question → UI format ──────────── */
function aiQuestionToUi(aiQ) {
  const type = aiQ?.type
  const q = makeQuestion(AI_TYPES.includes(type) ? type : 'mcq')
  q.text = aiQ?.text || ''

  if (type === 'mcq') {
    const options = Array.isArray(aiQ.options) ? aiQ.options : []
    const correct = Number.isInteger(aiQ.correct_index) ? aiQ.correct_index : 0
    q.answers = options.map((t, i) => ({ t: String(t ?? ''), c: i === correct }))
    if (q.answers.length && !q.answers.some(a => a.c)) q.answers[0].c = true
  } else if (type === 'tf') {
    q.correct = aiQ.correct !== false
  } else if (type === 'type') {
    q.correctAnswer = String(aiQ.answer ?? '')
  } else if (type === 'fill_blank') {
    q.blankAnswers = Array.isArray(aiQ.answers) && aiQ.answers.length ? aiQ.answers.map(String) : ['']
  } else if (type === 'numeric') {
    q.correctAnswer = String(aiQ.answer ?? '')
    q.tolerance = String(aiQ.tolerance ?? 0)
  } else if (type === 'matching') {
    if (Array.isArray(aiQ.pairs) && aiQ.pairs.length) {
      q.pairs = aiQ.pairs.map(p => ({ left: String(p?.left ?? ''), right: String(p?.right ?? '') }))
    }
  } else if (type === 'puzzle') {
    if (Array.isArray(aiQ.pieces) && aiQ.pieces.length) q.pieces = aiQ.pieces.map(String)
  }

  // Carry any image the AI grounded this question in (persisted server-side
  // during generation) so it shows in the editor and reaches students.
  if (aiQ.media && aiQ.media.url) q.media = aiQ.media

  return q
}

/* ── Image themes ────────────────────────────────────────── */
const IMAGE_THEMES = [
  { id:'img1', label:'Ocean Sunset',  url:'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?w=1200&q=80' },
  { id:'img2', label:'Forest',        url:'https://images.unsplash.com/photo-1448375240586-882707db888b?w=1200&q=80' },
  { id:'img3', label:'City Night',    url:'https://images.unsplash.com/photo-1477959858617-67f85cf4f1df?w=1200&q=80' },
  { id:'img4', label:'Mountains',     url:'https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?w=1200&q=80' },
  { id:'img5', label:'Galaxy',        url:'https://images.unsplash.com/photo-1462331940025-496dfbfc7564?w=1200&q=80' },
  { id:'img6', label:'Abstract',      url:'https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=1200&q=80' },
]
const COLOR_THEMES = [
  { id:'c1', label:'Ocean Blue',    value:'#003E85' },
  { id:'c2', label:'Deep Red',      value:'#C0392B' },
  { id:'c3', label:'Forest Green',  value:'#145A32' },
  { id:'c4', label:'Royal Purple',  value:'#6C3483' },
  { id:'c5', label:'Midnight',      value:'#0D1B3E' },
  { id:'c6', label:'Dark Teal',     value:'#0E6655' },
  { id:'c7', label:'Charcoal',      value:'#2C2C2C' },
  { id:'c8', label:'Navy Gold',     value:'#1A237E' },
]

/* ── Type Picker Modal ───────────────────────────────────── */
function TypePickerModal({ onPick, onClose }) {
  const groups = [
    { group: 'Test Knowledge',    items: Q_TYPES.knowledge },
    { group: 'Collection Options', items: Q_TYPES.collection },
  ]

  return (
    <div className="modal-ov" onClick={e => e.target===e.currentTarget && onClose()}>
      <div className="tp-box">
        <h2 style={{ fontFamily:'var(--font-disp)', fontSize:20, fontWeight:800, marginBottom:20, color:'var(--text)' }}>
          Choose Question Type
        </h2>
        {groups.map(({group,items}) => (
          <div key={group} style={{ marginBottom:20 }}>
            <div className="tp-section">{group}</div>
            <div className="tp-grid">
              {items.map(t => (
                <div key={t.id} className="tp-card" onClick={() => { onPick(t.id); onClose() }}>
                  <div className="tp-icon">{t.icon}</div>
                  <div className="tp-lbl">{t.label}</div>
                  <div className="tp-desc">{t.desc}</div>
                </div>
              ))}
            </div>
          </div>
        ))}
        <button className="btn btn-sm btn-full"
          style={{ background:'var(--bg2)', color:'var(--muted)', border:'1px solid var(--border)' }}
          onClick={onClose}>Cancel</button>
      </div>
    </div>
  )
}


/* ── Small env preview backgrounds ──────────────────────── */
const ENV_PREV_BG = {
  classroom: 'linear-gradient(180deg,#E8F4FF 0%,#F5F0E8 40%,#C4956A 100%)',
  temple:    'linear-gradient(180deg,#E8540A 0%,#F39C12 50%,#1A0F08 100%)',
  military:  'linear-gradient(180deg,#0a1505 0%,#2A4A10 60%,#1a3a08 100%)',
  space:     'radial-gradient(ellipse at 50% 0%,#0a0540 0%,#000510 100%)',
  ocean:     'linear-gradient(180deg,#0066AA 0%,#003860 60%,#001830 100%)',
}

/* ── Themes Modal ────────────────────────────────────────── */
function ThemesModal({ onClose, onApply, currentEnv }) {
  const [tab, setTab]       = useState('env')
  const [activeC, setActiveC] = useState('c1')
  const [activeI, setActiveI] = useState(null)
  const [activeE, setActiveE] = useState(currentEnv || null)

  const handleApply = () => {
    if (tab === 'env' && activeE) {
      onApply({ type:'env', value: activeE })
    } else if (tab === 'image' && activeI) {
      const theme = IMAGE_THEMES.find(t => t.id === activeI)
      onApply({ type:'image', value: theme.url })
    } else {
      const theme = COLOR_THEMES.find(t => t.id === activeC)
      onApply({ type:'color', value: theme.value })
    }
    onClose()
  }

  return (
    <div className="modal-ov" onClick={e => e.target===e.currentTarget && onClose()}>
      <div className="th-box" style={{ width:460, maxWidth:'96vw' }}>
        <div className="th-hd">🎨 Themes <span className="th-x" onClick={onClose}>✕</span></div>
        <div style={{ display:'flex', background:'#f0f0f0', margin:'12px 18px 0', borderRadius:10, padding:4, gap:4 }}>
          {[['env','🌍 Environment'],['colors','🎨 Colors'],['image','🖼️ Images']].map(([id,lbl]) => (
            <button key={id} onClick={() => setTab(id)}
              style={{ flex:1, padding:'8px', borderRadius:7, border:'none', cursor:'pointer',
                fontFamily:'var(--font-disp)', fontWeight:700, fontSize:12,
                background: tab===id ? '#fff' : 'transparent',
                color: tab===id ? 'var(--blue)' : 'var(--muted)',
                boxShadow: tab===id ? 'var(--sh)' : 'none', transition:'all .18s' }}>
              {lbl}
            </button>
          ))}
        </div>
        <div className="th-body">
          {tab === 'colors' && (
            <>
              <div className="th-sec">Color Theme</div>
              <div style={{ display:'grid', gridTemplateColumns:'repeat(4,1fr)', gap:10 }}>
                {COLOR_THEMES.map(t => (
                  <div key={t.id} onClick={() => setActiveC(t.id)}
                    style={{ height:56, borderRadius:10, background:t.value, cursor:'pointer',
                      border: activeC===t.id ? '3px solid var(--gold)' : '3px solid transparent',
                      boxShadow: activeC===t.id ? '0 0 0 2px var(--blue)' : 'var(--sh)',
                      transform: activeC===t.id ? 'scale(1.06)' : 'none', transition:'all .18s',
                      display:'flex', alignItems:'center', justifyContent:'center' }}>
                    {activeC===t.id && <span style={{ color:'#fff', fontSize:18 }}>✓</span>}
                  </div>
                ))}
              </div>
              <div style={{ fontSize:12, color:'var(--muted)', marginTop:10, textAlign:'center' }}>
                {COLOR_THEMES.find(t=>t.id===activeC)?.label}
              </div>
            </>
          )}
          {tab === 'image' && (
            <>
              <div className="th-sec">Image Background</div>
              <div style={{ display:'grid', gridTemplateColumns:'repeat(2,1fr)', gap:10 }}>
                {IMAGE_THEMES.map(t => (
                  <div key={t.id} onClick={() => setActiveI(t.id)}
                    style={{ height:80, borderRadius:10, overflow:'hidden', cursor:'pointer', position:'relative',
                      border: activeI===t.id ? '3px solid var(--gold)' : '3px solid transparent',
                      boxShadow: activeI===t.id ? '0 0 0 2px var(--blue)' : 'var(--sh)',
                      transform: activeI===t.id ? 'scale(1.04)' : 'none', transition:'all .18s' }}>
                    <img src={t.url} alt={t.label} style={{ width:'100%', height:'100%', objectFit:'cover' }}/>
                    <div style={{ position:'absolute', inset:0, background:'rgba(0,0,0,.35)',
                      display:'flex', alignItems:'center', justifyContent:'center' }}>
                      <span style={{ fontFamily:'var(--font-disp)', fontSize:12, fontWeight:800, color:'#fff' }}>
                        {activeI===t.id ? '✓ ' : ''}{t.label}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
          {tab === 'env' && (
            <>
              <div className="th-sec">Live Environment</div>
              <div style={{ display:'grid', gridTemplateColumns:'repeat(3,1fr)', gap:10 }}>
                {LIVE_ENVIRONMENTS.map(env => {
                  const isSel = activeE === env.id
                  return (
                    <div key={env.id} onClick={() => setActiveE(env.id)}
                      style={{ borderRadius:10, overflow:'hidden', cursor:'pointer',
                        border: isSel ? '3px solid var(--gold)' : '3px solid transparent',
                        boxShadow: isSel ? '0 0 0 2px var(--blue)' : 'var(--sh)',
                        transform: isSel ? 'scale(1.04)' : 'none',
                        transition:'all .18s' }}>
                      <div style={{ height:68, background:ENV_PREV_BG[env.id]||'#003E85', position:'relative',
                        display:'flex', alignItems:'center', justifyContent:'center' }}>
                        <span style={{ fontSize:24 }}>{env.emoji}</span>
                        {isSel && (
                          <div style={{ position:'absolute', top:5, right:5, width:18, height:18,
                            background:'var(--gold)', borderRadius:'50%', display:'flex',
                            alignItems:'center', justifyContent:'center', fontSize:10, fontWeight:800 }}>✓</div>
                        )}
                      </div>
                      <div style={{ background:'#fff', padding:'7px 9px' }}>
                        <div style={{ fontFamily:'var(--font-disp)', fontSize:11, fontWeight:800, color:'var(--text)' }}>{env.label}</div>
                      </div>
                    </div>
                  )
                })}
              </div>
              <div style={{ fontSize:11, color:'var(--muted)', marginTop:8, textAlign:'center' }}>
                Students see this environment on their screens during the live session
              </div>
            </>
          )}
          <button className="btn btn-blue btn-sm" style={{ width:'100%', marginTop:16 }} onClick={handleApply}>
            Apply Theme
          </button>
        </div>
      </div>
    </div>
  )
}

/* ── Props Modal ─────────────────────────────────────────── */
function PropsModal({ q, onClose, onApply }) {
  const isCollection = COLLECTION_Q_TYPES.has(q?.type)
  const [time,   setTime]   = useState(String(q?.timeLimit || 30))
  const [maxPts, setMaxPts] = useState(Math.max(1, Math.min(100, q?.maxPoints ?? 100)))
  const [ans,    setAns]    = useState(q?.answerMode || 'single')
  const supportsMulti = ['mcq','image','speed'].includes(q?.type)

  return (
    <div className="modal-ov" onClick={e => e.target===e.currentTarget && onClose()}>
      <div className="pr-box">
        <div className="pr-hd">⚙️ Question Properties <span className="th-x" onClick={onClose}>✕</span></div>
        <div className="pr-body">
          {/* Question type (read-only) */}
          <div>
            <div className="pr-lbl">Question type</div>
            <div style={{ background:'var(--bg2)', border:'1px solid var(--border)', borderRadius:100, padding:'10px 16px', fontSize:13, fontWeight:700, color:'var(--blue)' }}>
              {ALL_TYPES.find(t=>t.id===q?.type)?.label || 'Multiple Choice'}
            </div>
          </div>

          {/* Time limit */}
          <div>
            <div className="pr-lbl">Time Limit</div>
            <select className="pr-sel" value={time} onChange={e=>setTime(e.target.value)}>
              {[['5','5s'],['10','10s'],['20','20s'],['30','30s'],['60','60s'],['90','90s'],['0','No limit']].map(([v,l])=>(
                <option key={v} value={v}>{l}</option>
              ))}
            </select>
          </div>

          {/* Points slider — hidden for collection/ungraded types */}
          {!isCollection && (
            <div>
              <div className="pr-lbl" style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:6 }}>
                <span>Max Points</span>
                <span style={{ fontFamily:'Lexend', fontWeight:900, fontSize:24, color:'var(--blue)', lineHeight:1 }}>{maxPts}</span>
              </div>
              <input
                type="range" min={1} max={100} value={maxPts}
                onChange={e => setMaxPts(Number(e.target.value))}
                style={{ width:'100%', accentColor:'var(--blue)', height:32, cursor:'pointer' }}
              />
              <div style={{ display:'flex', justifyContent:'space-between', fontSize:11, color:'var(--muted)', fontWeight:600, marginTop:4 }}>
                <span>1 pt</span>
                <span>100 pts</span>
              </div>
              {/* Time-decay explanation */}
              <div style={{ marginTop:10, background:'rgba(0,87,184,.07)', border:'1px solid rgba(0,87,184,.18)', borderRadius:10, padding:'10px 14px', fontSize:12, color:'var(--text)', fontWeight:600, lineHeight:1.5 }}>
                ⏱ <strong>Time-based scoring</strong><br/>
                Answer in the first 30% of the time → full <strong>{maxPts} pts</strong><br/>
                Answer later → points decay to <strong>0</strong> by the time limit<br/>
                🔥 Streak bonus: +5 pts per consecutive correct answer (max +25)
              </div>
            </div>
          )}
          {isCollection && (
            <div style={{ background:'rgba(99,102,241,.08)', border:'1px solid rgba(99,102,241,.25)', borderRadius:10, padding:'10px 14px', fontSize:12, color:'rgba(99,102,241,.9)', fontWeight:600 }}>
              🗳️ Participation question — no points awarded
            </div>
          )}

          {/* Answer mode — only for MCQ-style types */}
          {supportsMulti && (
            <div>
              <div className="pr-lbl">Answer Mode</div>
              <select className="pr-sel" value={ans} onChange={e=>setAns(e.target.value)}>
                <option value="single">Single answer</option>
                <option value="multi">Multiple answers</option>
              </select>
            </div>
          )}

          <button className="btn btn-blue" style={{ width:'100%' }}
            onClick={() => { onApply({ timeLimit: parseInt(time)||30, maxPoints: maxPts, answerMode: ans }); onClose() }}>
            Apply
          </button>
        </div>
      </div>
    </div>
  )
}
/* ── AI question generator modal ─────────────────────────── */
function AiGenerateModal({ onDone, onClose }) {
  const [material, setMaterial]     = useState('')
  const [count,    setCount]        = useState(5)
  const [types,    setTypes]        = useState(['mcq', 'tf'])
  const [difficulty, setDifficulty] = useState('medium')
  const [language, setLanguage]     = useState('English')
  const [loading,  setLoading]      = useState(false)
  const [error,    setError]        = useState('')
  const fileRef = useRef(null)
  const imgRef = useRef(null)
  const [reading, setReading] = useState(false)
  const [readStatus, setReadStatus] = useState('')
  const [images, setImages] = useState([]) // [{ url: dataURL, name }] sent to the multimodal AI
  const [docPdf, setDocPdf] = useState(null) // { url: dataURL, name } sent natively to Gemini

  const MAX_AI_IMAGES = 15

  const toggleType = id => setTypes(t => t.includes(id) ? t.filter(x => x !== id) : [...t, id])

  const readAsDataURL = f => new Promise(res => {
    const r = new FileReader()
    r.onload = () => res(String(r.result || ''))
    r.readAsDataURL(f)
  })

  const loadImages = async e => {
    const files = Array.from(e.target.files || [])
    e.target.value = ''
    if (!files.length) return
    setError('')
    const room = MAX_AI_IMAGES - images.length
    if (room <= 0) { setError(`You can attach up to ${MAX_AI_IMAGES} images.`); return }
    const next = []
    for (const f of files.slice(0, room)) {
      const v = await validateImageFile(f, { maxBytes: 5 * 1024 * 1024 })
      if (!v.ok) { setError(v.error); continue }
      next.push({ url: await readAsDataURL(f), name: f.name })
    }
    if (next.length) setImages(prev => [...prev, ...next])
  }

  const removeImage = i => setImages(prev => prev.filter((_, idx) => idx !== i))

  const loadFile = async e => {
    const f = e.target.files?.[0]
    e.target.value = '' // allow re-selecting the same file
    if (!f) return
    setError('')
    setReading(true)
    setReadStatus('')
    try {
      const res = await extractDocumentAssets(f, {
        maxChars: 200000,
        maxImages: MAX_AI_IMAGES,
        onProgress: p => {
          if (p.phase === 'ocr') {
            setReadStatus(p.page ? `Scanning image PDF — page ${p.page}/${p.total}…` : 'Scanning image PDF…')
          } else if (p.phase === 'render') {
            setReadStatus(`Capturing document — page ${p.page}/${p.total}…`)
          }
        },
      })
      if (!res.ok) { setError(res.error); return }
      setMaterial(res.text)
      // A small PDF is sent whole to Gemini (it reads every page); otherwise we
      // attach the document's rendered/embedded images instead.
      setDocPdf(res.pdf ? { url: res.pdf, name: f.name } : null)
      // Attach the document's visual pages/images (diagrams, charts) so the AI
      // sees the whole file as-is, not just the extracted text.
      if (res.images?.length) {
        setImages(prev => {
          const room = MAX_AI_IMAGES - prev.length
          const docImgs = res.images.slice(0, Math.max(0, room)).map((url, i) => ({ url, name: `${f.name} · p${i + 1}` }))
          return [...prev, ...docImgs]
        })
      }
    } finally {
      setReading(false)
      setReadStatus('')
    }
  }

  const generate = async () => {
    setError('')
    const hasMaterial = material.trim().length >= 20
    if (!hasMaterial && images.length === 0 && !docPdf) {
      setError('Add some lesson text, attach an image, or load a PDF.'); return
    }
    if (types.length === 0)          { setError('Pick at least one question type.'); return }
    setLoading(true)
    try {
      const payload = { count, types, difficulty, language }
      if (hasMaterial) payload.material = material.trim()
      if (images.length) payload.images = images.map(im => im.url)
      if (docPdf) payload.pdf = docPdf.url
      const { data } = await api.post('/quizzes/generate-questions', payload)
      const questions = data.questions || []
      if (!questions.length) { setError('No questions were generated. Try different material.'); return }
      onDone(questions)
    } catch (err) {
      setError(err?.response?.data?.message || 'Generation failed. Check your AI key and try again.')
    } finally {
      setLoading(false)
    }
  }

  const chip = (active) => ({
    padding:'6px 12px', borderRadius:100, border:'1.5px solid',
    borderColor: active ? 'var(--blue)' : 'var(--border)',
    background: active ? 'rgba(0,87,184,.12)' : '#fff',
    color: active ? 'var(--blue)' : 'var(--muted)',
    fontFamily:'var(--font-disp)', fontWeight:700, fontSize:12, cursor:'pointer', transition:'all .15s',
  })

  return (
    <div className="modal-ov" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="modal-box" style={{ maxWidth:560, width:'95vw' }}>
        <div className="modal-title">✨ Generate Questions with AI</div>
        <div className="modal-sub">Paste lesson text, load a file, or attach images (diagrams, photos) — the AI drafts questions you can edit before saving.</div>

        <textarea value={material} onChange={e => setMaterial(e.target.value)}
          placeholder="Paste your notes, lesson text, or summary here… (optional if you attach images)"
          style={{ width:'100%', minHeight:140, resize:'vertical', borderRadius:'var(--r-lg)', border:'1.5px solid var(--border)', padding:'12px 14px', fontSize:14, fontFamily:'var(--font-body)', marginBottom:8 }} />
        <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', gap:8, marginBottom:images.length ? 10 : 14, flexWrap:'wrap' }}>
          <div style={{ display:'flex', gap:8, flexWrap:'wrap' }}>
            <button className="btn btn-sm" style={{ background:'var(--bg2)', color:'var(--muted)', border:'1px solid var(--border)' }}
              disabled={reading}
              onClick={() => fileRef.current?.click()}>{reading ? (readStatus ? `🔎 ${readStatus}` : '⏳ Reading…') : '📄 Load file'}</button>
            <button className="btn btn-sm" style={{ background:'var(--bg2)', color:'var(--muted)', border:'1px solid var(--border)' }}
              disabled={images.length >= MAX_AI_IMAGES}
              onClick={() => imgRef.current?.click()}
              title={`Attach up to ${MAX_AI_IMAGES} images for the AI to see`}>🖼 Add image{images.length ? ` (${images.length}/${MAX_AI_IMAGES})` : ''}</button>
          </div>
          <span style={{ fontSize:12, color:'var(--muted)' }}>{material.length.toLocaleString()}/200,000</span>
          <input ref={fileRef} type="file" accept={DOC_ACCEPT} style={{ display:'none' }} onChange={loadFile} />
          <input ref={imgRef} type="file" accept="image/png,image/jpeg,image/webp,image/gif" multiple style={{ display:'none' }} onChange={loadImages} />
        </div>

        {docPdf && (
          <div style={{ display:'flex', alignItems:'center', gap:8, marginBottom:14, padding:'8px 12px', background:'rgba(0,87,184,.06)', border:'1px solid var(--border)', borderRadius:'var(--r-lg)' }}>
            <span style={{ fontSize:18 }}>📄</span>
            <span style={{ flex:1, fontSize:13, color:'var(--text)', fontWeight:600, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>
              {docPdf.name} <span style={{ color:'var(--muted)', fontWeight:500 }}>— full PDF sent to AI (reads every page)</span>
            </span>
            <button onClick={() => setDocPdf(null)} title="Remove PDF"
              style={{ border:'none', background:'transparent', color:'var(--muted)', fontSize:16, cursor:'pointer', padding:'0 4px' }}>×</button>
          </div>
        )}

        {images.length > 0 && (
          <div style={{ display:'flex', gap:8, flexWrap:'wrap', marginBottom:14 }}>
            {images.map((im, i) => (
              <div key={i} title={im.name} style={{ position:'relative', width:60, height:60, borderRadius:8, overflow:'hidden', border:'1px solid var(--border)' }}>
                <img src={im.url} alt={im.name} style={{ width:'100%', height:'100%', objectFit:'cover' }} />
                <button onClick={() => removeImage(i)} title="Remove"
                  style={{ position:'absolute', top:2, right:2, width:18, height:18, lineHeight:'16px', borderRadius:'50%', border:'none', background:'rgba(0,0,0,.65)', color:'#fff', fontSize:12, cursor:'pointer', padding:0 }}>×</button>
              </div>
            ))}
          </div>
        )}

        <div style={{ fontFamily:'var(--font-disp)', fontWeight:700, fontSize:13, marginBottom:6 }}>Question types</div>
        <div style={{ display:'flex', flexWrap:'wrap', gap:8, marginBottom:16 }}>
          {AI_TYPES.map(id => (
            <button key={id} onClick={() => toggleType(id)} style={chip(types.includes(id))}>
              {TYPE_ICON[id]} {TYPE_LABEL[id]}
            </button>
          ))}
        </div>

        <div style={{ display:'flex', gap:12, flexWrap:'wrap', marginBottom:18 }}>
          <label style={{ flex:1, minWidth:120, fontSize:13, fontWeight:700, color:'var(--muted)' }}>
            Number
            <input type="number" min={1} max={20} value={count}
              onChange={e => setCount(Math.max(1, Math.min(20, parseInt(e.target.value) || 1)))}
              style={{ width:'100%', marginTop:4, padding:'8px 10px', borderRadius:8, border:'1.5px solid var(--border)', fontSize:14 }} />
          </label>
          <label style={{ flex:1, minWidth:120, fontSize:13, fontWeight:700, color:'var(--muted)' }}>
            Difficulty
            <select value={difficulty} onChange={e => setDifficulty(e.target.value)}
              style={{ width:'100%', marginTop:4, padding:'8px 10px', borderRadius:8, border:'1.5px solid var(--border)', fontSize:14 }}>
              <option value="easy">Easy</option><option value="medium">Medium</option><option value="hard">Hard</option>
            </select>
          </label>
          <label style={{ flex:1, minWidth:120, fontSize:13, fontWeight:700, color:'var(--muted)' }}>
            Language
            <select value={language} onChange={e => setLanguage(e.target.value)}
              style={{ width:'100%', marginTop:4, padding:'8px 10px', borderRadius:8, border:'1.5px solid var(--border)', fontSize:14 }}>
              <option>English</option><option>Swahili</option><option>French</option>
            </select>
          </label>
        </div>

        {error && <div style={{ color:'var(--danger, #d92d20)', fontSize:13, marginBottom:12, textAlign:'center' }}>{error}</div>}

        <div style={{ display:'flex', gap:10 }}>
          <button className="btn btn-primary btn-full" disabled={loading} style={{ opacity: loading ? .6 : 1 }} onClick={generate}>
            {loading ? 'Generating…' : '✨ Generate'}
          </button>
          <button className="btn btn-sm" style={{ background:'var(--bg2)', color:'var(--muted)', border:'1px solid var(--border)', padding:'14px 20px' }} onClick={onClose}>Cancel</button>
        </div>
      </div>
    </div>
  )
}

/* ══════════════════════════════════════════════════════════
   MAIN CreateQuiz component
══════════════════════════════════════════════════════════ */
export default function CreateQuiz({ onSave, toast, editQuiz }) {
  const isEdit = Boolean(editQuiz?.id)

  const [qs, setQs]       = useState(() =>
    editQuiz?.questions?.length
      ? editQuiz.questions.map(apiQuestionToUi)
      : [makeQuestion('mcq')]
  )
  const [aq, setAq]       = useState(0)
  const [title, setTitle] = useState(editQuiz?.title || '')
  // Anti-cheat warning allowance before auto-submit. '' = use the app default.
  const [acWarnings, setAcWarnings] = useState(
    editQuiz?.anticheat_max_warnings ?? ''
  )
  const [theme, setTheme] = useState(() => {
    if (editQuiz?.theme?.type) return editQuiz.theme
    if (editQuiz?.theme_color) return { type:'color', value: editQuiz.theme_color }
    return { type:'color', value:'#003E85' }
  })
  const [showTP, setTP] = useState(false)
  const [showTH, setTH] = useState(false)
  const [showPR, setPR] = useState(false)
  const [showAI, setAI] = useState(false)
  const [saving, setSaving] = useState(false)
  const [imageSlot, setImageSlot] = useState(null) // null | 0-3 — which image-choice slot is being picked

  const submit = async (isDraft = false) => {
    if (!title.trim()) { toast('Please enter a quiz title.'); return }
    setSaving(true)
    try {
      const payload = {
        title: title.trim(),
        theme_color: theme.type === 'color' ? theme.value : null,
        theme,
        env: theme.type === 'env' ? theme.value : null,
        is_draft: isDraft,
        anticheat_max_warnings: acWarnings === '' ? null : Number(acWarnings),
        questions: qs.map((q, i) => ({
          ...questionToApi(q, i),
          ...(q._apiId ? { id: q._apiId } : {}),
        })),
      }
      const { data } = isEdit
        ? await api.put(`/quizzes/${editQuiz.id}`, payload)
        : await api.post('/quizzes', payload)
      onSave(data.data || data)
      toast(isDraft ? 'Draft saved! ✅' : `"${title.trim()}" ${isEdit ? 'updated' : 'published'}! ✅`)
    } catch (err) {
      const errors = err?.response?.data?.errors
      if (errors) {
        const first = Object.values(errors).flat()[0]
        toast(`Validation error: ${first}`)
        console.error('Quiz save validation errors:', errors)
      } else {
        toast('Failed to save quiz. Please try again.')
      }
    } finally {
      setSaving(false)
    }
  }

  const q       = qs[aq] || qs[0]
  const updateQ = upd => setQs(x => x.map((q2, i) => i === aq ? upd : q2))
  const addQ    = typeId => { const nq = makeQuestion(typeId); setQs(x => [...x, nq]); setAq(qs.length) }
  const addAiQs = aiList => {
    const mapped = aiList.map(aiQuestionToUi)
    if (!mapped.length) return
    setQs(x => { setAq(x.length); return [...x, ...mapped] })
    setAI(false)
    toast(`Added ${mapped.length} AI question${mapped.length > 1 ? 's' : ''} — review & edit before saving.`)
  }
  const delQ    = () => {
    if (qs.length < 2) { toast('Cannot delete the only question.'); return }
    setQs(x => x.filter((_, i) => i !== aq)); setAq(Math.max(0, aq - 1))
  }
  const dupQ = () => {
    const copy = { ...q, id: Date.now() + Math.random(), _apiId: undefined }
    setQs(x => { const n = [...x]; n.splice(aq + 1, 0, copy); return n })
    setAq(aq + 1)
    toast('Question duplicated!')
  }
  const toggleQuestionType = () =>
    updateQ({ ...q, question_type: q.question_type === 'graded' ? 'ungraded' : 'graded' })

  const typeInfo = ALL_TYPES.find(t => t.id === q.type) || Q_TYPES.knowledge[0]
  const canvasBg = theme.type === 'image'
    ? `url(${theme.value}) center/cover no-repeat`
    : theme.type === 'env'
    ? (ENV_PREV_BG[theme.value] || '#003E85')
    : theme.value

  return (
    <div style={{ display:'flex', flexDirection:'column', gap:14, height:'100%' }}>
      {/* ── Top header ── */}
      <div className="dash-page-header fade-up">
        <div>
          <div className="dash-page-title">{isEdit ? 'Edit Quiz' : 'Quiz Creator'}</div>
          <div className="dash-page-sub">
            <span style={{ width:8, height:8, background:'var(--blue)', borderRadius:'50%', display:'inline-block', marginRight:6 }}/>
            {typeInfo.label} · Click answer to mark correct · {qs.length} question{qs.length!==1?'s':''}
          </div>
        </div>
        <div style={{ display:'flex', gap:10, alignItems:'center' }}>
          <div title="Anti-cheat: tab-switch / fullscreen-exit warnings a student gets before the quiz auto-submits. Leave blank to use the default."
            style={{ display:'flex', alignItems:'center', gap:6, background:'#fff', border:'1.5px solid var(--border)', borderRadius:8, padding:'7px 10px' }}>
            <span style={{ fontSize:14 }}>🛡️</span>
            <input type="number" min={0} max={10} value={acWarnings}
              onChange={e=>setAcWarnings(e.target.value)} placeholder="def"
              style={{ width:42, border:'none', outline:'none', fontSize:13, fontFamily:'var(--font-disp)', fontWeight:700, color:'var(--text)', background:'transparent' }}/>
            <span style={{ fontSize:11, color:'var(--muted)', fontWeight:700 }}>warns</span>
          </div>
          <input
            style={{ background:'#fff', border:'1.5px solid var(--border)', borderRadius:8, padding:'9px 16px', fontSize:14, fontFamily:'var(--font-disp)', fontWeight:700, color:'var(--text)', outline:'none', minWidth:220 }}
            placeholder="Quiz title…" value={title} onChange={e=>setTitle(e.target.value)}/>
          <button className="btn btn-sm"
            style={{ background:'var(--bg2)', color:'var(--muted)', border:'1px solid var(--border)' }}
            disabled={saving}
            onClick={() => submit(true)}>
            {saving ? '⏳…' : '💾 Save Draft'}
          </button>
          <button className="btn btn-primary btn-sm" disabled={saving} onClick={() => submit(false)}>
            {saving ? '⏳ Saving…' : isEdit ? '✅ Update' : '🚀 Publish'}
          </button>
        </div>
      </div>

      {/* ── Layout ── */}
      <div style={{ display:'flex', gap:0, flex:1, minHeight:0 }} className="fade-up fade-up-1">
        {/* ── Left sidebar ── */}
        <div style={{ width:200, flexShrink:0,
          background:'linear-gradient(180deg, rgba(245,166,35,.75) 0%, rgba(212,137,26,.65) 100%)',
          borderRadius:'var(--r-lg) 0 0 var(--r-lg)',
          padding:'14px 11px', display:'flex', flexDirection:'column', gap:7,
          backdropFilter:'blur(8px)', overflowY:'auto',
          border:'1px solid rgba(245,166,35,.3)' }}>
          <div style={{ fontFamily:'var(--font-disp)', fontSize:11, fontWeight:800, color:'rgba(0,0,0,.5)', textTransform:'uppercase', letterSpacing:'.07em', padding:'4px 4px 8px' }}>
            Questions
          </div>
          {qs.map((q2, i) => {
            const ti = ALL_TYPES.find(t => t.id === q2.type)
            return (
              <div key={q2.id} onClick={()=>setAq(i)}
                style={{ background: aq===i ? '#fff' : 'rgba(255,255,255,.7)',
                  borderRadius:10, padding:'10px 12px', cursor:'pointer',
                  border: aq===i ? '2px solid var(--blue)' : '2px solid transparent',
                  boxShadow: aq===i ? '0 0 0 3px rgba(0,87,184,.12)' : 'none',
                  transition:'all .18s' }}>
                <div style={{ fontFamily:'var(--font-disp)', fontSize:13, fontWeight:700, color:'var(--text)', marginBottom:2 }}>
                  {ti?.icon} {i+1}. {ti?.label}
                </div>
                <div style={{ fontSize:11, color:'var(--muted)' }}>
                  {q2.text ? q2.text.slice(0,22)+'…' : 'No question yet'}
                </div>
                {q2.question_type === 'ungraded' && (
                  <div style={{ fontSize:10, color:'var(--blue)', marginTop:2, fontWeight:700 }}>📊 Ungraded</div>
                )}
              </div>
            )
          })}
          <div onClick={()=>setTP(true)}
            style={{ background:'rgba(255,255,255,.55)', border:'2px dashed rgba(0,0,0,.18)',
              borderRadius:10, padding:11, textAlign:'center', fontSize:13, fontWeight:700,
              color:'rgba(0,0,0,.5)', cursor:'pointer', transition:'all .18s', marginTop:5 }}
            onMouseEnter={e=>{e.currentTarget.style.background='#fff';e.currentTarget.style.borderColor='var(--blue)';e.currentTarget.style.color='var(--blue)'}}
            onMouseLeave={e=>{e.currentTarget.style.background='rgba(255,255,255,.55)';e.currentTarget.style.borderColor='rgba(0,0,0,.18)';e.currentTarget.style.color='rgba(0,0,0,.5)'}}>
            + Add Question
          </div>
          <div onClick={()=>setAI(true)}
            style={{ background:'linear-gradient(135deg,rgba(0,87,184,.15),rgba(139,92,246,.15))', border:'2px solid rgba(139,92,246,.45)',
              borderRadius:10, padding:11, textAlign:'center', fontSize:13, fontWeight:800,
              color:'var(--blue)', cursor:'pointer', transition:'all .18s', marginTop:8 }}
            onMouseEnter={e=>{e.currentTarget.style.background='linear-gradient(135deg,rgba(0,87,184,.28),rgba(139,92,246,.28))'}}
            onMouseLeave={e=>{e.currentTarget.style.background='linear-gradient(135deg,rgba(0,87,184,.15),rgba(139,92,246,.15))'}}>
            ✨ Generate with AI
          </div>
        </div>

        {/* ── Canvas ── */}
        <div style={{ flex:1, borderRadius:'0 var(--r-lg) var(--r-lg) 0',
          display:'flex', flexDirection:'column', padding:18, gap:12,
          position:'relative', overflowY:'auto', minHeight:0,
          background: canvasBg }}>
          {theme.type==='image' && (
            <div style={{ position:'absolute', inset:0, background:'rgba(0,20,60,.55)', borderRadius:'0 var(--r-lg) var(--r-lg) 0', zIndex:0 }}/>
          )}
          <div style={{ position:'relative', zIndex:1, display:'flex', flexDirection:'column', gap:12, flex:1 }}>
            {/* Graded / Ungraded toggle + settings summary chips */}
            <div style={{ display:'flex', alignItems:'center', gap:8, flexWrap:'wrap' }}>
              {/* Graded toggle — hidden for inherently collection types */}
              {!COLLECTION_Q_TYPES.has(q.type) && (
                <button onClick={toggleQuestionType}
                  style={{ padding:'6px 14px', borderRadius:100, border:'2px solid',
                    borderColor: q.question_type === 'ungraded' ? 'rgba(255,200,0,.6)' : 'rgba(255,255,255,.35)',
                    background: q.question_type === 'ungraded' ? 'rgba(255,200,0,.18)' : 'rgba(255,255,255,.12)',
                    color: q.question_type === 'ungraded' ? '#FFD700' : 'rgba(255,255,255,.75)',
                    fontFamily:'var(--font-disp)', fontWeight:700, fontSize:12, cursor:'pointer', transition:'all .18s' }}>
                  {q.question_type === 'ungraded' ? '📊 Ungraded (no points)' : '🏆 Graded (with points)'}
                </button>
              )}

              {/* ── Settings summary chips — click any to open Properties ── */}
              {/* Time chip */}
              <button onClick={() => setPR(true)}
                title="Click to change question properties"
                style={{ display:'flex', alignItems:'center', gap:5, padding:'5px 12px', borderRadius:100,
                  border:'1.5px solid rgba(255,255,255,.25)', background:'rgba(0,0,0,.28)',
                  color:'rgba(255,255,255,.85)', fontFamily:'var(--font-disp)', fontWeight:700, fontSize:12,
                  cursor:'pointer', transition:'all .18s', backdropFilter:'blur(6px)' }}
                onMouseEnter={e=>{e.currentTarget.style.background='rgba(255,255,255,.18)';e.currentTarget.style.borderColor='rgba(255,255,255,.5)'}}
                onMouseLeave={e=>{e.currentTarget.style.background='rgba(0,0,0,.28)';e.currentTarget.style.borderColor='rgba(255,255,255,.25)'}}>
                ⏱ {q.timeLimit === 0 || !q.timeLimit ? 'No limit' : `${q.timeLimit}s`}
              </button>

              {/* Points chip — only for graded questions */}
              {!COLLECTION_Q_TYPES.has(q.type) && q.question_type !== 'ungraded' && (
                <button onClick={() => setPR(true)}
                  title="Click to change point value"
                  style={{ display:'flex', alignItems:'center', gap:5, padding:'5px 12px', borderRadius:100,
                    border:'1.5px solid rgba(245,166,35,.5)', background:'rgba(245,166,35,.18)',
                    color:'#FFD700', fontFamily:'var(--font-disp)', fontWeight:800, fontSize:12,
                    cursor:'pointer', transition:'all .18s', backdropFilter:'blur(6px)' }}
                  onMouseEnter={e=>{e.currentTarget.style.background='rgba(245,166,35,.32)';e.currentTarget.style.borderColor='rgba(245,166,35,.75)'}}
                  onMouseLeave={e=>{e.currentTarget.style.background='rgba(245,166,35,.18)';e.currentTarget.style.borderColor='rgba(245,166,35,.5)'}}>
                  🏆 {q.maxPoints ?? 100} pts max · time-based
                </button>
              )}
            </div>

            {/* Question input */}
            <div style={{ background:'rgba(255,255,255,.92)', borderRadius:100, padding:'10px 24px', textAlign:'center', flexShrink:0 }}>
              <input
                style={{ background:'none', border:'none', outline:'none', width:'100%', textAlign:'center', fontFamily:'var(--font-disp)', fontSize:22, fontWeight:700, color:'var(--text)' }}
                placeholder={`Q${aq+1}: Start typing your question…`}
                value={q.text}
                onChange={e=>updateQ({...q,text:e.target.value})}/>
            </div>

            {/* Media zone */}
            <MediaZone media={q.media} onInsert={media=>updateQ({...q,media})} onRemove={()=>updateQ({...q,media:null})}/>

            {/* Question editor */}
            <QuestionEditor q={q} onChange={updateQ} onPickMedia={slot => setImageSlot(slot)}/>

            {/* Bottom actions */}
            <div style={{ display:'flex', gap:10, marginTop:'auto', paddingTop:8 }}>
              <button onClick={dupQ}
                style={{ flex:1, padding:'11px', borderRadius:'var(--r)', border:'2px solid rgba(255,255,255,.3)',
                  background:'rgba(255,255,255,.12)', color:'#fff', fontFamily:'var(--font-disp)',
                  fontWeight:700, fontSize:13, cursor:'pointer', transition:'all .18s',
                  display:'flex', alignItems:'center', justifyContent:'center', gap:8 }}
                onMouseEnter={e=>{e.currentTarget.style.background='rgba(255,255,255,.22)';e.currentTarget.style.borderColor='rgba(255,255,255,.5)'}}
                onMouseLeave={e=>{e.currentTarget.style.background='rgba(255,255,255,.12)';e.currentTarget.style.borderColor='rgba(255,255,255,.3)'}}>
                📋 Duplicate
              </button>
              <button onClick={delQ}
                style={{ flex:1, padding:'11px', borderRadius:'var(--r)', border:'2px solid rgba(229,57,53,.4)',
                  background:'rgba(229,57,53,.15)', color:'#FCA5A5', fontFamily:'var(--font-disp)',
                  fontWeight:700, fontSize:13, cursor:'pointer', transition:'all .18s',
                  display:'flex', alignItems:'center', justifyContent:'center', gap:8 }}
                onMouseEnter={e=>{e.currentTarget.style.background='rgba(229,57,53,.3)';e.currentTarget.style.color='#fff'}}
                onMouseLeave={e=>{e.currentTarget.style.background='rgba(229,57,53,.15)';e.currentTarget.style.color='#FCA5A5'}}>
                🗑️ Delete
              </button>
            </div>
          </div>

          {/* Right panel — inside canvas top-right */}
          <div style={{ position:'absolute', right:14, top:14, display:'flex', flexDirection:'row', gap:8, zIndex:10 }}>
            <div style={{ background:'var(--blue-pale)', borderRadius:'var(--r)', padding:'8px 14px', textAlign:'center', fontSize:12, fontWeight:700, color:'var(--blue)', cursor:'pointer', boxShadow:'var(--sh)', border:'2px solid var(--blue)', whiteSpace:'nowrap' }} onClick={()=>setTH(true)}>
              🎨 Themes
            </div>
            <div style={{ background:'rgba(255,255,255,.92)', borderRadius:'var(--r)', padding:'8px 14px', textAlign:'center', fontSize:12, fontWeight:700, color:'var(--text)', cursor:'pointer', boxShadow:'var(--sh)', border:'2px solid transparent', transition:'all .18s', whiteSpace:'nowrap' }}
              onMouseEnter={e=>e.currentTarget.style.borderColor='var(--blue)'}
              onMouseLeave={e=>e.currentTarget.style.borderColor='transparent'}
              onClick={()=>setPR(true)}>
              ⚙️ Properties
            </div>
          </div>
        </div>
      </div>

      {showTP && <TypePickerModal onPick={addQ} onClose={()=>setTP(false)} />}
      {showAI && <AiGenerateModal onDone={addAiQs} onClose={()=>setAI(false)} />}
      {showTH && <ThemesModal onApply={setTheme} onClose={()=>setTH(false)} currentEnv={theme.type==='env' ? theme.value : null}/>}
      {showPR && <PropsModal q={q} onApply={p=>updateQ({...q,...p})} onClose={()=>setPR(false)}/>}
      {imageSlot !== null && (
        <MediaPickerModal
          onInsert={media => {
            const answers = (q.answers || []).map((a, i) =>
              i === imageSlot ? { ...a, url: media.url || '', name: media.name || media.alt || '' } : a
            )
            updateQ({ ...q, answers })
            setImageSlot(null)
          }}
          onClose={() => setImageSlot(null)}
        />
      )}
    </div>
  )
}
