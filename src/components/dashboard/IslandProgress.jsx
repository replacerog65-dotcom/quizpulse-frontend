import { useEffect, useState } from 'react'
import { getIslandRuns, getIslandAnalytics } from '../../utils/gameSession'

/* Instructor view of every student's self-paced Island progress for one island.
   Polls every few seconds so it doubles as a near-live monitor. */
export default function IslandProgress({ island, onClose }) {
  const [runs, setRuns]       = useState([])
  const [analytics, setAnalytics] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError]     = useState('')

  useEffect(() => {
    let active = true
    const load = async () => {
      try {
        const [data, stats] = await Promise.all([
          getIslandRuns(island.id),
          getIslandAnalytics(island.id).catch(() => null),
        ])
        if (active) { setRuns(data); setAnalytics(stats); setError(''); setLoading(false) }
      } catch {
        if (active) { setError('Could not load progress.'); setLoading(false) }
      }
    }
    load()
    const t = setInterval(load, 4000)
    return () => { active = false; clearInterval(t) }
  }, [island.id])

  const ago = (iso) => {
    if (!iso) return '—'
    const s = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 1000))
    if (s < 60) return `${s}s ago`
    if (s < 3600) return `${Math.round(s / 60)}m ago`
    return `${Math.round(s / 3600)}h ago`
  }

  return (
    <div className="modal-ov" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="modal-box" style={{ maxWidth:560, width:'95vw' }}>
        <div className="modal-title">🏝️ Island Progress — {island.title}</div>
        <div className="modal-sub">{runs.length} player{runs.length === 1 ? '' : 's'} · updates live</div>

        {loading && <div style={{ textAlign:'center', padding:'24px', color:'var(--muted)' }}>Loading…</div>}
        {error && <div style={{ textAlign:'center', padding:'16px', color:'var(--danger, #d92d20)' }}>{error}</div>}
        {!loading && !error && runs.length === 0 && (
          <div style={{ textAlign:'center', padding:'28px', color:'var(--muted)' }}>
            No one has played the island yet.<br />Share the 🏝️ Play link from the island card.
          </div>
        )}

        <div style={{ display:'flex', flexDirection:'column', gap:8, maxHeight:'60vh', overflowY:'auto' }}>
          {runs.map(r => {
            const total = Math.max(1, r.total_levels)
            const pct = r.completed ? 100 : Math.round((r.current_level / total) * 100)
            return (
              <div key={r.player_uid} style={{ display:'flex', alignItems:'center', gap:12, padding:'10px 12px', borderRadius:12, background:'var(--bg2)', border:'1px solid var(--border)' }}>
                <div style={{ fontSize:26, width:38, height:38, borderRadius:'50%', display:'flex', alignItems:'center', justifyContent:'center', background:'#fff', border:'1px solid var(--border)' }}>
                  {r.avatar?.character || '🦊'}
                </div>
                <div style={{ flex:1, minWidth:0 }}>
                  <div style={{ display:'flex', justifyContent:'space-between', alignItems:'baseline', gap:8 }}>
                    <span style={{ fontFamily:'var(--font-disp)', fontWeight:700, fontSize:14, color:'var(--text)', overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>{r.nickname}</span>
                    <span style={{ fontSize:11, color:'var(--muted)', flexShrink:0 }}>{ago(r.last_activity_at)}</span>
                  </div>
                  <div style={{ height:8, background:'rgba(0,0,0,.08)', borderRadius:100, overflow:'hidden', margin:'5px 0' }}>
                    <div style={{ height:'100%', width:`${pct}%`, background: r.completed ? '#12B76A' : 'linear-gradient(90deg,#1368CE,#FFD700)', borderRadius:100, transition:'width .3s' }} />
                  </div>
                  <div style={{ display:'flex', justifyContent:'space-between', fontSize:11, color:'var(--muted)' }}>
                    <span>{r.completed ? '✅ Completed' : `Level ${r.current_level} / ${total}`}</span>
                    <span>⭐ {Number(r.score || 0).toLocaleString()} pts</span>
                  </div>
                </div>
              </div>
            )
          })}
        </div>

        {!loading && !error && analytics && <StuckAnalytics analytics={analytics} />}

        <div style={{ marginTop:16, textAlign:'right' }}>
          <button className="btn btn-sm" style={{ background:'var(--bg2)', color:'var(--muted)', border:'1px solid var(--border)' }} onClick={onClose}>Close</button>
        </div>
      </div>
    </div>
  )
}

/* Class-wide struggle insight: which level is retried most and which questions
   are missed most often — so the instructor can see where students get stuck. */
function StuckAnalytics({ analytics }) {
  const levels = analytics.levels || []
  const questions = analytics.questions || []
  const hardest = analytics.hardest_level
  const maxFails = Math.max(1, ...levels.map(l => l.fails || 0))
  const anyData = levels.some(l => (l.attempts || 0) > 0)

  if (!anyData) {
    return (
      <div style={{ marginTop:18, paddingTop:14, borderTop:'1px solid var(--border)', fontSize:12, color:'var(--muted)', textAlign:'center' }}>
        Struggle analytics appear once students start completing levels.
      </div>
    )
  }

  return (
    <div style={{ marginTop:18, paddingTop:14, borderTop:'1px solid var(--border)' }}>
      <div style={{ fontFamily:'var(--font-disp)', fontWeight:800, fontSize:14, color:'var(--text)', marginBottom:2 }}>🧗 Where students get stuck</div>
      {typeof hardest === 'number' && (
        <div style={{ fontSize:12, color:'var(--muted)', marginBottom:10 }}>
          Hardest level: <b style={{ color:'var(--danger, #d92d20)' }}>Level {hardest + 1}</b> · {levels[hardest]?.fails || 0} retries · {levels[hardest]?.stuck || 0} student{(levels[hardest]?.stuck || 0) === 1 ? '' : 's'} stuck
        </div>
      )}

      {/* Per-level fail bars */}
      <div style={{ display:'flex', alignItems:'flex-end', gap:6, height:78, padding:'4px 2px' }}>
        {levels.map(l => {
          const h = Math.round(((l.fails || 0) / maxFails) * 60) + 4
          const isHard = l.level === hardest && (l.fails || 0) > 0
          return (
            <div key={l.level} title={`Level ${l.level + 1}: ${l.fails || 0} retries, ${l.passed || 0} passes`}
              style={{ flex:1, display:'flex', flexDirection:'column', alignItems:'center', gap:3, minWidth:0 }}>
              <div style={{ width:'100%', maxWidth:26, height:h, borderRadius:5, background: isHard ? 'linear-gradient(180deg,#f97066,#d92d20)' : 'linear-gradient(180deg,#9db8d8,#1368CE)', transition:'height .3s' }} />
              <span style={{ fontSize:9, color:'var(--muted)' }}>{l.level + 1}</span>
            </div>
          )
        })}
      </div>
      <div style={{ fontSize:10, color:'var(--muted)', textAlign:'center', marginTop:2 }}>Retries per level (taller = harder)</div>

      {/* Most-missed questions */}
      {questions.length > 0 && (
        <div style={{ marginTop:14 }}>
          <div style={{ fontFamily:'var(--font-disp)', fontWeight:800, fontSize:13, color:'var(--text)', marginBottom:6 }}>❓ Most-missed questions</div>
          <div style={{ display:'flex', flexDirection:'column', gap:6 }}>
            {questions.slice(0, 5).map(q => (
              <div key={q.id} style={{ display:'flex', alignItems:'center', gap:10, padding:'8px 10px', borderRadius:10, background:'var(--bg2)', border:'1px solid var(--border)' }}>
                <div style={{ flex:1, minWidth:0, fontSize:12, color:'var(--text)', overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>{q.text}</div>
                <div style={{ flexShrink:0, fontSize:11, fontWeight:700, color:'var(--danger, #d92d20)' }}>{q.wrong}/{q.seen} wrong · {Math.round((q.wrong_rate || 0) * 100)}%</div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
