import { ANS_COLORS } from '../../utils/quizData'

const ANS_SHAPES = ['▲', '◆', '●', '■']

export function MCQEditor({ q, onChange }) {
  const setAns = (i,v) => onChange({ ...q, answers: q.answers.map((a,ai) => ai===i ? {...a,t:v} : a) })
  const setOk  = i     => onChange({ ...q, answers: q.answers.map((a,ai) => ({...a,c:ai===i})) })
  return (
    <div className="cr-answers">
      {q.answers.map((a,i) => (
        <div key={i}
          className={`cr-ans-box ${a.c?'correct':''}`}
          onClick={() => setOk(i)}
          style={{ background: ANS_COLORS[i], border: a.c ? '3px solid #fff' : '3px solid rgba(255,255,255,.25)' }}>
          <span className="cr-ans-shape">{ANS_SHAPES[i]}</span>
          <input className="cr-ans-input" placeholder={`Answer ${'ABCD'[i]}`} value={a.t}
            onClick={e => e.stopPropagation()}
            onChange={e => { e.stopPropagation(); setAns(i,e.target.value) }} />
          {a.c && <span style={{ color:'#fff', marginLeft:'auto', fontSize:20, flexShrink:0 }}>✓</span>}
        </div>
      ))}
    </div>
  )
}

export function TFEditor({ q, onChange }) {
  return (
    <div style={{ display:'flex', gap:16, marginTop:8 }}>
      {[true,false].map(val => (
        <div key={String(val)} onClick={() => onChange({...q,correct:val})}
          style={{
            flex:1, padding:'32px 16px', borderRadius:'var(--r-xl)', textAlign:'center', cursor:'pointer',
            border:'3px solid',
            borderColor: q.correct===val ? (val?'var(--green)':'var(--red)') : 'rgba(255,255,255,.18)',
            background:  q.correct===val ? (val?'rgba(18,183,106,.15)':'rgba(229,57,53,.15)') : 'rgba(255,255,255,.08)',
            transition:'all .22s',
          }}>
          <div style={{ fontSize:48, marginBottom:12 }}>{val?'✅':'❌'}</div>
          <div style={{ fontFamily:'var(--font-disp)', fontWeight:800, fontSize:22, color:'#fff' }}>{val?'True':'False'}</div>
          {q.correct===val && <div style={{ fontSize:12, color:val?'#6EE7B7':'#FCA5A5', marginTop:8 }}>Correct answer</div>}
        </div>
      ))}
    </div>
  )
}

export function TypeEditor({ q, onChange }) {
  return (
    <div style={{ display:'flex', flexDirection:'column', gap:12, marginTop:8 }}>
      <div style={{ background:'rgba(255,255,255,.10)', borderRadius:'var(--r-lg)', padding:'28px', textAlign:'center', minHeight:130, display:'flex', flexDirection:'column', alignItems:'center', justifyContent:'center', gap:12 }}>
        <div style={{ fontSize:40 }}>⌨️</div>
        <div style={{ color:'rgba(255,255,255,.65)', fontSize:14, marginBottom:8 }}>Students will type their answer — set the correct answer below</div>
        <input
          style={{ width:'100%', maxWidth:420, background:'#fff', border:'2.5px solid var(--green)', borderRadius:'var(--r-sm)', padding:'13px 18px', fontSize:16, fontFamily:'var(--font-disp)', fontWeight:700, color:'var(--text)', outline:'none', textAlign:'center' }}
          placeholder="Enter correct answer…"
          value={q.correctAnswer||''}
          onChange={e => onChange({...q,correctAnswer:e.target.value})}
        />
      </div>
      <div style={{ fontSize:12, color:'rgba(255,255,255,.4)', textAlign:'center' }}>Matching is case-insensitive. Keep answers short and unambiguous.</div>
    </div>
  )
}

export function PinEditor({ q, onChange }) {
  const click = e => {
    const r = e.currentTarget.getBoundingClientRect()
    onChange({ ...q, pinX: ((e.clientX-r.left)/r.width*100).toFixed(1), pinY: ((e.clientY-r.top)/r.height*100).toFixed(1) })
  }
  return (
    <div style={{ display:'flex', flexDirection:'column', gap:12, marginTop:8 }}>
      <div style={{ position:'relative', background:'rgba(255,255,255,.10)', borderRadius:'var(--r-lg)', overflow:'hidden', minHeight:200, cursor:'crosshair', border:'2px dashed rgba(255,255,255,.25)' }} onClick={click}>
        {q.media ? (
          <img src={q.media.url} alt="media" style={{ width:'100%', objectFit:'cover', display:'block', minHeight:200 }} />
        ) : (
          <div style={{ display:'flex', flexDirection:'column', alignItems:'center', justifyContent:'center', padding:'48px', textAlign:'center', minHeight:200 }}>
            <div style={{ fontSize:36, marginBottom:10 }}>📍</div>
            <div style={{ color:'rgba(255,255,255,.55)', fontSize:14 }}>Add an image above, then click to place the answer pin</div>
          </div>
        )}
        {q.pinX && q.pinY && (
          <div style={{ position:'absolute', left:q.pinX+'%', top:q.pinY+'%', transform:'translate(-50%,-100%)', fontSize:32, pointerEvents:'none', filter:'drop-shadow(0 2px 4px rgba(0,0,0,.6))' }}>📍</div>
        )}
      </div>
      {q.pinX && <div style={{ fontSize:12, color:'rgba(255,255,255,.5)', textAlign:'center' }}>Pin at ({q.pinX}%, {q.pinY}%) — click to reposition</div>}
    </div>
  )
}

export function PuzzleEditor({ q, onChange }) {
  const upd  = (i,v) => onChange({ ...q, pieces: q.pieces.map((p,pi) => pi===i?v:p) })
  const move = (i,d) => {
    const p = [...q.pieces], j = i+d
    if (j<0||j>=p.length) return
    ;[p[i],p[j]] = [p[j],p[i]]
    onChange({ ...q, pieces:p })
  }
  return (
    <div style={{ display:'flex', flexDirection:'column', gap:10, marginTop:8 }}>
      <div style={{ color:'rgba(255,255,255,.65)', fontSize:13, marginBottom:4 }}>
        Enter items in the <strong style={{ color:'var(--gold)' }}>correct order</strong>. Students see them shuffled.
      </div>
      {q.pieces.map((p,i) => (
        <div key={i} style={{ display:'flex', gap:10, alignItems:'center' }}>
          <div style={{ width:30, height:30, borderRadius:8, background:ANS_COLORS[i%4], display:'flex', alignItems:'center', justifyContent:'center', color:'#fff', fontFamily:'var(--font-disp)', fontWeight:800, fontSize:13, flexShrink:0 }}>{i+1}</div>
          <input style={{ flex:1, background:'rgba(255,255,255,.88)', border:'2px solid transparent', borderRadius:'var(--r-sm)', padding:'12px 14px', fontSize:14, fontWeight:600, color:'var(--text)', outline:'none', transition:'border-color .2s' }}
            placeholder={`Item ${i+1}…`} value={p} onChange={e => upd(i,e.target.value)} />
          <div style={{ display:'flex', flexDirection:'column', gap:2 }}>
            <button style={{ background:'rgba(255,255,255,.15)', border:'none', borderRadius:5, padding:'4px 8px', cursor:'pointer', color:'#fff', fontSize:11 }} onClick={() => move(i,-1)}>▲</button>
            <button style={{ background:'rgba(255,255,255,.15)', border:'none', borderRadius:5, padding:'4px 8px', cursor:'pointer', color:'#fff', fontSize:11 }} onClick={() => move(i,1)}>▼</button>
          </div>
        </div>
      ))}
      <button style={{ background:'rgba(255,255,255,.10)', border:'1.5px dashed rgba(255,255,255,.3)', borderRadius:'var(--r-sm)', padding:'11px', color:'rgba(255,255,255,.65)', fontSize:13, fontWeight:700, cursor:'pointer' }}
        onClick={() => onChange({ ...q, pieces:[...q.pieces,''] })}>+ Add item</button>
    </div>
  )
}

export function PollEditor({ q, onChange }) {
  const upd = (i,v) => onChange({ ...q, options: q.options.map((o,oi) => oi===i?v:o) })
  const COLORS = ['#1B4FE8','#12B76A','#E53935','#F5A623','#8E24AA','#16A085']
  return (
    <div style={{ display:'flex', flexDirection:'column', gap:10, marginTop:8 }}>
      <div style={{ color:'rgba(255,255,255,.65)', fontSize:13, marginBottom:4 }}>Add poll options — students vote, live results shown</div>
      {q.options.map((o,i) => (
        <div key={i} style={{ display:'flex', gap:10, alignItems:'center' }}>
          <div style={{ width:14, height:14, borderRadius:'50%', background:COLORS[i%COLORS.length], flexShrink:0 }} />
          <input style={{ flex:1, background:'rgba(255,255,255,.88)', border:'none', borderRadius:'var(--r-sm)', padding:'12px 14px', fontSize:14, fontWeight:600, color:'var(--text)', outline:'none' }}
            placeholder={`Option ${i+1}…`} value={o} onChange={e => upd(i,e.target.value)} />
          {q.options.length > 2 && (
            <button style={{ background:'rgba(229,57,53,.2)', border:'none', borderRadius:6, padding:'6px 9px', cursor:'pointer', color:'#FCA5A5' }}
              onClick={() => onChange({ ...q, options:q.options.filter((_,oi)=>oi!==i) })}>✕</button>
          )}
        </div>
      ))}
      {q.options.length < 6 && (
        <button style={{ background:'rgba(255,255,255,.10)', border:'1.5px dashed rgba(255,255,255,.3)', borderRadius:'var(--r-sm)', padding:'11px', color:'rgba(255,255,255,.65)', fontSize:13, fontWeight:700, cursor:'pointer' }}
          onClick={() => onChange({ ...q, options:[...q.options,''] })}>+ Add option</button>
      )}
    </div>
  )
}

export function ScaleEditor({ q, onChange }) {
  return (
    <div style={{ display:'flex', flexDirection:'column', gap:16, marginTop:8 }}>
      <div style={{ background:'rgba(255,255,255,.10)', borderRadius:'var(--r-lg)', padding:'24px' }}>
        <div style={{ display:'flex', justifyContent:'space-between', marginBottom:14 }}>
          <span style={{ fontSize:13, color:'rgba(255,255,255,.65)' }}>{q.minLabel||'Strongly Disagree'}</span>
          <span style={{ fontSize:13, color:'rgba(255,255,255,.65)' }}>{q.maxLabel||'Strongly Agree'}</span>
        </div>
        <div style={{ display:'flex', gap:10, justifyContent:'center' }}>
          {Array.from({ length:q.steps||5 }, (_,i) => (
            <div key={i} style={{ width:48, height:48, borderRadius:12, background:`rgba(27,79,232,${.2+i*.16})`, border:'2px solid rgba(255,255,255,.2)', display:'flex', alignItems:'center', justifyContent:'center', color:'#fff', fontFamily:'var(--font-disp)', fontWeight:800, fontSize:18 }}>{i+1}</div>
          ))}
        </div>
      </div>
      <div style={{ display:'flex', gap:12 }}>
        <div style={{ flex:1 }}>
          <div style={{ fontSize:11, color:'rgba(255,255,255,.5)', marginBottom:6, textTransform:'uppercase', letterSpacing:'.06em', fontWeight:700 }}>Min Label</div>
          <input style={{ width:'100%', background:'rgba(255,255,255,.88)', border:'none', borderRadius:'var(--r-sm)', padding:'10px 12px', fontSize:13, outline:'none', color:'var(--text)' }}
            value={q.minLabel||'Strongly Disagree'} onChange={e => onChange({...q,minLabel:e.target.value})} />
        </div>
        <div style={{ flex:1 }}>
          <div style={{ fontSize:11, color:'rgba(255,255,255,.5)', marginBottom:6, textTransform:'uppercase', letterSpacing:'.06em', fontWeight:700 }}>Max Label</div>
          <input style={{ width:'100%', background:'rgba(255,255,255,.88)', border:'none', borderRadius:'var(--r-sm)', padding:'10px 12px', fontSize:13, outline:'none', color:'var(--text)' }}
            value={q.maxLabel||'Strongly Agree'} onChange={e => onChange({...q,maxLabel:e.target.value})} />
        </div>
        <div style={{ width:90 }}>
          <div style={{ fontSize:11, color:'rgba(255,255,255,.5)', marginBottom:6, textTransform:'uppercase', letterSpacing:'.06em', fontWeight:700 }}>Steps</div>
          <select style={{ width:'100%', background:'rgba(255,255,255,.88)', border:'none', borderRadius:'var(--r-sm)', padding:'10px 12px', fontSize:13, outline:'none', color:'var(--text)', cursor:'pointer' }}
            value={q.steps||5} onChange={e => onChange({...q,steps:Number(e.target.value)})}>
            {[3,4,5,6,7,10].map(n => <option key={n} value={n}>{n}</option>)}
          </select>
        </div>
      </div>
    </div>
  )
}

export function DropEditor({ q, onChange }) {
  return (
    <div style={{ display:'flex', flexDirection:'column', gap:12, marginTop:8 }}>
      <div style={{ background:'rgba(255,255,255,.10)', borderRadius:'var(--r-lg)', padding:'32px', textAlign:'center', minHeight:160, display:'flex', flexDirection:'column', alignItems:'center', justifyContent:'center', gap:10, border:'2px dashed rgba(255,255,255,.2)' }}>
        <div style={{ fontSize:44 }}>🗺️</div>
        <div style={{ color:'rgba(255,255,255,.65)', fontSize:14 }}>Students click on an interactive map to drop their pin</div>
      </div>
      <div>
        <div style={{ fontSize:11, color:'rgba(255,255,255,.5)', marginBottom:6, textTransform:'uppercase', letterSpacing:'.06em', fontWeight:700 }}>Location Hint (optional)</div>
        <input style={{ width:'100%', background:'rgba(255,255,255,.88)', border:'none', borderRadius:'var(--r-sm)', padding:'12px 14px', fontSize:14, outline:'none', color:'var(--text)' }}
          placeholder="e.g. Somewhere in East Africa…" value={q.mapHint||''} onChange={e => onChange({...q,mapHint:e.target.value})} />
      </div>
    </div>
  )
}

export function BrainEditor({ q, onChange }) {
  return (
    <div style={{ display:'flex', flexDirection:'column', gap:12, marginTop:8 }}>
      <div style={{ background:'rgba(255,255,255,.10)', borderRadius:'var(--r-lg)', padding:'32px', textAlign:'center', minHeight:160, display:'flex', flexDirection:'column', alignItems:'center', justifyContent:'center', gap:10 }}>
        <div style={{ fontSize:44 }}>💡</div>
        <div style={{ color:'rgba(255,255,255,.65)', fontSize:14 }}>Students type open-ended ideas — all responses appear live on screen</div>
      </div>
      <div>
        <div style={{ fontSize:11, color:'rgba(255,255,255,.5)', marginBottom:6, textTransform:'uppercase', letterSpacing:'.06em', fontWeight:700 }}>Optional Prompt</div>
        <input style={{ width:'100%', background:'rgba(255,255,255,.88)', border:'none', borderRadius:'var(--r-sm)', padding:'12px 14px', fontSize:14, outline:'none', color:'var(--text)' }}
          placeholder="e.g. What are the causes of climate change?" value={q.prompt||''} onChange={e => onChange({...q,prompt:e.target.value})} />
      </div>
    </div>
  )
}

export function FillBlankEditor({ q, onChange }) {
  const blanks = Math.max(1, (q.text || '').split(/_{2,}/).length - 1)
  const answers = q.blankAnswers || Array.from({ length: blanks }, () => '')
  const upd = (i, v) => {
    const next = [...answers]; next[i] = v
    onChange({ ...q, blankAnswers: next })
  }
  return (
    <div style={{ display:'flex', flexDirection:'column', gap:12, marginTop:8 }}>
      <div style={{ background:'rgba(255,255,255,.10)', borderRadius:'var(--r-lg)', padding:'20px', textAlign:'center' }}>
        <div style={{ fontSize:32, marginBottom:8 }}>✏️</div>
        <div style={{ color:'rgba(255,255,255,.65)', fontSize:13 }}>
          Use <strong style={{ color:'#FFD700' }}>___</strong> (3+ underscores) in the question text to mark each blank
        </div>
      </div>
      {blanks > 0 ? (
        <div style={{ display:'flex', flexDirection:'column', gap:8 }}>
          <div style={{ fontSize:11, color:'rgba(255,255,255,.5)', textTransform:'uppercase', letterSpacing:'.06em', fontWeight:700 }}>Correct Answers (in order)</div>
          {Array.from({ length: blanks }, (_, i) => (
            <div key={i} style={{ display:'flex', alignItems:'center', gap:10 }}>
              <div style={{ width:26, height:26, borderRadius:8, background:ANS_COLORS[i%4], display:'flex', alignItems:'center', justifyContent:'center', color:'#fff', fontWeight:800, fontSize:12, flexShrink:0 }}>{i+1}</div>
              <input style={{ flex:1, background:'rgba(255,255,255,.88)', border:'none', borderRadius:'var(--r-sm)', padding:'11px 14px', fontSize:14, fontWeight:600, color:'var(--text)', outline:'none' }}
                placeholder={`Answer for blank ${i+1}…`} value={answers[i]||''} onChange={e => upd(i, e.target.value)} />
            </div>
          ))}
        </div>
      ) : (
        <div style={{ fontSize:12, color:'rgba(255,255,255,.4)', textAlign:'center' }}>Add blanks to the question text above first</div>
      )}
    </div>
  )
}

export function DragTextEditor({ q, onChange }) {
  const blanks = Math.max(1, (q.text || '').split(/_{2,}/).length - 1)
  const answers = q.blankAnswers || Array.from({ length: blanks }, () => '')
  const distractors = q.distractors || []
  const updAns = (i, v) => {
    const next = [...answers]; next[i] = v
    onChange({ ...q, blankAnswers: next })
  }
  const setDistractors = (raw) => onChange({ ...q, distractors: raw.split(',').map(s => s.trim()).filter(Boolean) })
  return (
    <div style={{ display:'flex', flexDirection:'column', gap:12, marginTop:8 }}>
      <div style={{ background:'rgba(255,255,255,.10)', borderRadius:'var(--r-lg)', padding:'20px', textAlign:'center' }}>
        <div style={{ fontSize:32, marginBottom:8 }}>🧲</div>
        <div style={{ color:'rgba(255,255,255,.65)', fontSize:13 }}>
          Use <strong style={{ color:'#FFD700' }}>___</strong> (3+ underscores) in the question text to mark each blank.
          Students drag the words into the blanks.
        </div>
      </div>
      {blanks > 0 ? (
        <div style={{ display:'flex', flexDirection:'column', gap:8 }}>
          <div style={{ fontSize:11, color:'rgba(255,255,255,.5)', textTransform:'uppercase', letterSpacing:'.06em', fontWeight:700 }}>Correct word for each blank (in order)</div>
          {Array.from({ length: blanks }, (_, i) => (
            <div key={i} style={{ display:'flex', alignItems:'center', gap:10 }}>
              <div style={{ width:26, height:26, borderRadius:8, background:ANS_COLORS[i%4], display:'flex', alignItems:'center', justifyContent:'center', color:'#fff', fontWeight:800, fontSize:12, flexShrink:0 }}>{i+1}</div>
              <input style={{ flex:1, background:'rgba(255,255,255,.88)', border:'none', borderRadius:'var(--r-sm)', padding:'11px 14px', fontSize:14, fontWeight:600, color:'var(--text)', outline:'none' }}
                placeholder={`Word for blank ${i+1}…`} value={answers[i]||''} onChange={e => updAns(i, e.target.value)} />
            </div>
          ))}
        </div>
      ) : (
        <div style={{ fontSize:12, color:'rgba(255,255,255,.4)', textAlign:'center' }}>Add blanks to the question text above first</div>
      )}
      <div>
        <div style={{ fontSize:11, color:'rgba(255,255,255,.5)', marginBottom:6, textTransform:'uppercase', letterSpacing:'.06em', fontWeight:700 }}>Extra distractor words <span style={{ textTransform:'none', opacity:.7 }}>(optional, comma-separated)</span></div>
        <input style={{ width:'100%', background:'rgba(255,255,255,.88)', border:'none', borderRadius:'var(--r-sm)', padding:'11px 14px', fontSize:14, fontWeight:600, color:'var(--text)', outline:'none' }}
          placeholder="e.g. scavenging, dexterous" value={distractors.join(', ')} onChange={e => setDistractors(e.target.value)} />
        <div style={{ fontSize:12, color:'rgba(255,255,255,.4)', marginTop:6 }}>Distractors are added to the word bank to make it harder. Matching is case-insensitive.</div>
      </div>
    </div>
  )
}

export function NumericEditor({ q, onChange }) {
  return (
    <div style={{ display:'flex', flexDirection:'column', gap:12, marginTop:8 }}>
      <div style={{ background:'rgba(255,255,255,.10)', borderRadius:'var(--r-lg)', padding:'20px', textAlign:'center' }}>
        <div style={{ fontSize:36 }}>🔢</div>
        <div style={{ color:'rgba(255,255,255,.65)', fontSize:13, marginTop:8 }}>Students type a number — set the correct value and tolerance below</div>
      </div>
      <div style={{ display:'flex', gap:12 }}>
        <div style={{ flex:2 }}>
          <div style={{ fontSize:11, color:'rgba(255,255,255,.5)', marginBottom:6, textTransform:'uppercase', letterSpacing:'.06em', fontWeight:700 }}>Correct Answer</div>
          <input type="number" style={{ width:'100%', background:'rgba(255,255,255,.88)', border:'2.5px solid var(--green)', borderRadius:'var(--r-sm)', padding:'12px 14px', fontSize:18, fontWeight:800, color:'var(--text)', outline:'none', textAlign:'center' }}
            placeholder="e.g. 42" value={q.correctAnswer||''} onChange={e => onChange({...q, correctAnswer:e.target.value})} />
        </div>
        <div style={{ flex:1 }}>
          <div style={{ fontSize:11, color:'rgba(255,255,255,.5)', marginBottom:6, textTransform:'uppercase', letterSpacing:'.06em', fontWeight:700 }}>Tolerance ±</div>
          <input type="number" min="0" style={{ width:'100%', background:'rgba(255,255,255,.88)', border:'none', borderRadius:'var(--r-sm)', padding:'12px 14px', fontSize:14, fontWeight:600, color:'var(--text)', outline:'none', textAlign:'center' }}
            placeholder="0" value={q.tolerance ?? ''} onChange={e => onChange({...q, tolerance:e.target.value})} />
        </div>
      </div>
      <div style={{ fontSize:12, color:'rgba(255,255,255,.4)', textAlign:'center' }}>Tolerance 0 = exact match. e.g. answer 3.14, tolerance 0.01 accepts 3.13–3.15</div>
    </div>
  )
}

export function MatchingEditor({ q, onChange }) {
  const pairs = q.pairs || [{ left:'', right:'' }, { left:'', right:'' }]
  const upd = (i, side, v) => {
    const next = pairs.map((p, pi) => pi === i ? { ...p, [side]: v } : p)
    onChange({ ...q, pairs: next })
  }
  const addPair = () => onChange({ ...q, pairs: [...pairs, { left:'', right:'' }] })
  const delPair = i => pairs.length > 2 && onChange({ ...q, pairs: pairs.filter((_, pi) => pi !== i) })
  return (
    <div style={{ display:'flex', flexDirection:'column', gap:10, marginTop:8 }}>
      <div style={{ display:'flex', gap:8, padding:'0 2px' }}>
        <div style={{ flex:1, fontSize:11, color:'rgba(255,255,255,.5)', fontWeight:700, textTransform:'uppercase', letterSpacing:'.06em', textAlign:'center' }}>Left Column</div>
        <div style={{ width:24 }} />
        <div style={{ flex:1, fontSize:11, color:'rgba(255,255,255,.5)', fontWeight:700, textTransform:'uppercase', letterSpacing:'.06em', textAlign:'center' }}>Right Column (match)</div>
        <div style={{ width:30 }} />
      </div>
      {pairs.map((p, i) => (
        <div key={i} style={{ display:'flex', gap:8, alignItems:'center' }}>
          <input style={{ flex:1, background:'rgba(255,255,255,.88)', border:'none', borderRadius:'var(--r-sm)', padding:'11px 13px', fontSize:14, fontWeight:600, color:'var(--text)', outline:'none' }}
            placeholder={`Left ${i+1}…`} value={p.left} onChange={e => upd(i, 'left', e.target.value)} />
          <span style={{ color:'rgba(255,255,255,.5)', fontSize:18, flexShrink:0 }}>→</span>
          <input style={{ flex:1, background:'rgba(255,255,255,.88)', border:'none', borderRadius:'var(--r-sm)', padding:'11px 13px', fontSize:14, fontWeight:600, color:'var(--text)', outline:'none' }}
            placeholder={`Right ${i+1}…`} value={p.right} onChange={e => upd(i, 'right', e.target.value)} />
          <button onClick={() => delPair(i)} disabled={pairs.length <= 2}
            style={{ background:'rgba(229,57,53,.2)', border:'none', borderRadius:6, padding:'6px 9px', cursor: pairs.length<=2?'not-allowed':'pointer', color:'#FCA5A5', opacity:pairs.length<=2?.4:1 }}>✕</button>
        </div>
      ))}
      {pairs.length < 8 && (
        <button style={{ background:'rgba(255,255,255,.10)', border:'1.5px dashed rgba(255,255,255,.3)', borderRadius:'var(--r-sm)', padding:'11px', color:'rgba(255,255,255,.65)', fontSize:13, fontWeight:700, cursor:'pointer' }}
          onClick={addPair}>+ Add pair</button>
      )}
      <div style={{ fontSize:12, color:'rgba(255,255,255,.4)', textAlign:'center' }}>Students tap to match each left item with its right counterpart</div>
    </div>
  )
}

const IMG_SHAPES = ['▲', '◆', '●', '■']

export function ImageEditor({ q, onChange, onPickMedia }) {
  const answers = q.answers || [
    { url:'', name:'', c:true  },
    { url:'', name:'', c:false },
    { url:'', name:'', c:false },
    { url:'', name:'', c:false },
  ]
  const setCorrect = i => onChange({ ...q, answers: answers.map((a, ai) => ({ ...a, c: ai === i })) })
  const clearImg   = i => onChange({ ...q, answers: answers.map((a, ai) => ai === i ? { ...a, url:'', name:'' } : a) })

  return (
    <div style={{ display:'flex', flexDirection:'column', gap:12, marginTop:8 }}>
      <div style={{ fontSize:12, color:'rgba(255,255,255,.65)', textAlign:'center', marginBottom:2 }}>
        🖼️ Click each slot to add an image · Click ○ to mark the correct answer
      </div>
      <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:10 }}>
        {ANS_COLORS.map((color, i) => {
          const a = answers[i] || { url:'', name:'', c:false }
          return (
            <div key={i}
              onClick={() => onPickMedia?.(i)}
              style={{ position:'relative', borderRadius:14, overflow:'hidden', background:color, minHeight:140, cursor:'pointer', userSelect:'none' }}>
              {a.url ? (
                <img src={a.url} alt={a.name || `Option ${i + 1}`}
                  style={{ width:'100%', height:'100%', minHeight:140, objectFit:'cover', display:'block', opacity:.72, pointerEvents:'none' }}/>
              ) : (
                <div style={{ display:'flex', flexDirection:'column', alignItems:'center', justifyContent:'center', minHeight:140, gap:8 }}>
                  <span style={{ fontSize:44, opacity:.85, filter:'drop-shadow(0 2px 4px rgba(0,0,0,.4))' }}>{IMG_SHAPES[i]}</span>
                  <span style={{ fontFamily:'var(--font-disp)', fontWeight:700, fontSize:13, color:'rgba(255,255,255,.9)' }}>Click to add image</span>
                </div>
              )}

              {/* ✓ Correct toggle — top-right */}
              <button
                onClick={e => { e.stopPropagation(); setCorrect(i) }}
                title="Mark as correct answer"
                style={{
                  position:'absolute', top:8, right:8, zIndex:10,
                  width:34, height:34, borderRadius:'50%', border:'3px solid #fff',
                  background: a.c ? '#12B76A' : 'rgba(0,0,0,.5)',
                  display:'flex', alignItems:'center', justifyContent:'center',
                  cursor:'pointer', fontSize:18, fontWeight:900, color:'#fff',
                  boxShadow:'0 2px 8px rgba(0,0,0,.4)', transition:'all .18s',
                }}>
                {a.c ? '✓' : ''}
              </button>

              {/* Shape label — bottom-left */}
              {a.url && (
                <span style={{ position:'absolute', bottom:10, left:12, fontSize:26, color:'#fff', filter:'drop-shadow(0 1px 4px rgba(0,0,0,.7))', pointerEvents:'none', zIndex:5 }}>
                  {IMG_SHAPES[i]}
                </span>
              )}

              {/* Remove image — bottom-right */}
              {a.url && (
                <button onClick={e => { e.stopPropagation(); clearImg(i) }}
                  style={{ position:'absolute', bottom:8, right:8, zIndex:10, background:'rgba(0,0,0,.6)', border:'none', borderRadius:8, padding:'4px 10px', color:'#fff', fontSize:11, fontWeight:700, cursor:'pointer' }}>
                  🗑️ Remove
                </button>
              )}

              {/* "Correct" green overlay badge */}
              {a.c && (
                <div style={{ position:'absolute', bottom:0, left:0, right:0, background:'rgba(18,183,106,.22)', borderTop:'2px solid #12B76A', padding:'4px 0', textAlign:'center', fontFamily:'var(--font-disp)', fontWeight:800, fontSize:11, color:'#6EE7B7', letterSpacing:'.05em', pointerEvents:'none', zIndex:4 }}>
                  CORRECT ANSWER
                </div>
              )}
            </div>
          )
        })}
      </div>
      {!answers.some(a => a.c) && (
        <div style={{ fontSize:12, color:'#F5A623', textAlign:'center' }}>⚠️ Click ○ on one image to mark it as correct</div>
      )}
    </div>
  )
}

export function SpeedEditor({ q, onChange }) {
  const setAns = (i,v) => onChange({ ...q, answers: q.answers.map((a,ai) => ai===i ? {...a,t:v} : a) })
  const setOk  = i     => onChange({ ...q, answers: q.answers.map((a,ai) => ({...a,c:ai===i})) })
  const answers = q.answers || [{ t:'',c:true },{ t:'',c:false },{ t:'',c:false },{ t:'',c:false }]
  return (
    <div style={{ display:'flex', flexDirection:'column', gap:12, marginTop:8 }}>
      <div style={{ background:'rgba(229,57,53,.15)', border:'1.5px solid rgba(229,57,53,.35)', borderRadius:'var(--r-sm)', padding:'10px 14px', fontSize:12, color:'rgba(255,255,255,.75)', textAlign:'center' }}>
        ⚡ Speed question — time limit is short and faster answers earn more points
      </div>
      <div className="cr-answers">
        {answers.map((a,i) => (
          <div key={i} className={`cr-ans-box ${a.c?'correct':''}`} onClick={() => setOk(i)}>
            <div className="cr-ans-color" style={{ background:ANS_COLORS[i] }} />
            <input className="cr-ans-input" placeholder={`Answer ${'ABCD'[i]}`} value={a.t ?? ''}
              onClick={e => e.stopPropagation()}
              onChange={e => { e.stopPropagation(); setAns(i,e.target.value) }} />
            {a.c && <span style={{ color:'var(--green)', marginLeft:'auto', fontSize:20 }}>✓</span>}
          </div>
        ))}
      </div>
    </div>
  )
}

// Dispatcher — onPickMedia is only used by ImageEditor (slot-specific image upload)
export default function QuestionEditor({ q, onChange, onPickMedia }) {
  switch (q.type) {
    case 'mcq':        return <MCQEditor       q={q} onChange={onChange} />
    case 'tf':         return <TFEditor        q={q} onChange={onChange} />
    case 'type':       return <TypeEditor      q={q} onChange={onChange} />
    case 'pin':        return <PinEditor       q={q} onChange={onChange} />
    case 'puzzle':     return <PuzzleEditor    q={q} onChange={onChange} />
    case 'poll':       return <PollEditor      q={q} onChange={onChange} />
    case 'scale':      return <ScaleEditor     q={q} onChange={onChange} />
    case 'drop':       return <DropEditor      q={q} onChange={onChange} />
    case 'brain':      return <BrainEditor     q={q} onChange={onChange} />
    case 'fill_blank': return <FillBlankEditor q={q} onChange={onChange} />
    case 'drag_text':  return <DragTextEditor  q={q} onChange={onChange} />
    case 'numeric':    return <NumericEditor   q={q} onChange={onChange} />
    case 'matching':   return <MatchingEditor  q={q} onChange={onChange} />
    case 'image':      return <ImageEditor     q={q} onChange={onChange} onPickMedia={onPickMedia} />
    case 'speed':      return <SpeedEditor     q={q} onChange={onChange} />
    default:           return null
  }
}
