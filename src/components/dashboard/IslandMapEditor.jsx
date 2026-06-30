import { useEffect, useRef, useState } from 'react'
import { getIsland, saveIslandPins } from '../../utils/gameSession'
import { ISLAND_MAP_BY_ID, ISLAND_MAPS } from '../../utils/quizData'

/* Instructor tool: drag each level's pin onto the island to design the map.
   Positions are stored normalized (0..1) so they render at any size. */

const clamp01 = (v) => Math.max(0, Math.min(1, v))

/* Serpentine starting layout (normalized), matching the student auto-layout feel. */
function autoPins(n) {
  const perRow = Math.min(Math.max(n, 1), 4)
  const rows = Math.ceil(n / perRow)
  const out = []
  for (let i = 0; i < n; i++) {
    const row = Math.floor(i / perRow)
    const inRow = i - row * perRow
    let fx = perRow === 1 ? 0.5 : inRow / (perRow - 1)
    if (row % 2 === 1) fx = 1 - fx
    out.push({ x: 0.15 + fx * 0.7, y: rows === 1 ? 0.5 : 0.2 + (row / (rows - 1)) * 0.6 })
  }
  return out
}

export default function IslandMapEditor({ island, toast, onClose }) {
  const [loading, setLoading] = useState(true)
  const [error, setError]     = useState('')
  const [count, setCount]     = useState(0)
  const [pins, setPins]       = useState([])
  const [mapImage, setMapImage] = useState(null)
  const [saving, setSaving]   = useState(false)
  const boxRef = useRef(null)
  const dragRef = useRef(null)

  useEffect(() => {
    let active = true
    getIsland(island.id).then(d => {
      if (!active) return
      const n = d.totalLevels || 0
      let base = Array.isArray(d.pins) && d.pins.length ? d.pins.map(p => ({ x: clamp01(p.x), y: clamp01(p.y) })) : autoPins(n)
      // keep length in sync with the level count
      if (base.length < n) base = [...base, ...autoPins(n).slice(base.length)]
      if (base.length > n) base = base.slice(0, n)
      setMapImage(d.island?.map_image || null)
      setCount(n); setPins(base); setLoading(false)
    }).catch(() => { setError('Could not load this island.'); setLoading(false) })
    return () => { active = false }
  }, [island.id])

  const posFromEvent = (e) => {
    const r = boxRef.current.getBoundingClientRect()
    return { x: clamp01((e.clientX - r.left) / r.width), y: clamp01((e.clientY - r.top) / r.height) }
  }
  const onMove = (e) => {
    if (dragRef.current == null) return
    const p = posFromEvent(e)
    setPins(prev => prev.map((pin, i) => (i === dragRef.current ? p : pin)))
  }
  const endDrag = () => { dragRef.current = null }

  const save = async () => {
    setSaving(true)
    try {
      await saveIslandPins(island.id, pins)
      toast?.('Island map saved! ✅')
      onClose()
    } catch {
      toast?.('Could not save the map.')
    } finally {
      setSaving(false)
    }
  }

  const resetAuto = async () => {
    setSaving(true)
    try {
      await saveIslandPins(island.id, [])   // empty → server stores null → student auto-layout
      setPins(autoPins(count))
      toast?.('Reset to automatic layout.')
    } catch {
      toast?.('Could not reset.')
    } finally {
      setSaving(false)
    }
  }

  const trail = pins.map((p, i) => `${i === 0 ? 'M' : 'L'} ${(p.x * 1000).toFixed(1)} ${(p.y * 640).toFixed(1)}`).join(' ')

  // Preview the instructor's chosen map theme behind the pins.
  const theme = ISLAND_MAP_BY_ID[island.environment] || ISLAND_MAPS[0]
  const themeBg = `linear-gradient(170deg, ${theme.colors[0]}, ${theme.colors[1]} 50%, ${theme.colors[2]})`

  return (
    <div className="modal-ov" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="modal-box" style={{ maxWidth:620, width:'96vw' }}>
        <div className="modal-title">🗺️ Design Island Map — {island.title}</div>
        <div className="modal-sub">Drag each numbered pin onto the island to place that level.</div>

        {loading && <div style={{ textAlign:'center', padding:'30px', color:'var(--muted)' }}>Loading…</div>}
        {error && <div style={{ textAlign:'center', padding:'18px', color:'var(--danger, #d92d20)' }}>{error}</div>}
        {!loading && !error && count === 0 && (
          <div style={{ textAlign:'center', padding:'28px', color:'var(--muted)' }}>Add questions to this quiz first — the island has no levels yet.</div>
        )}

        {!loading && !error && count > 0 && (
          <>
            <div
              ref={boxRef}
              onPointerMove={onMove}
              onPointerUp={endDrag}
              onPointerLeave={endDrag}
              style={{ position:'relative', width:'100%', aspectRatio:'1000 / 640', borderRadius:14, overflow:'hidden', touchAction:'none', background:themeBg, userSelect:'none' }}>
              <img src={mapImage?.url || theme.img} alt="map background" draggable={false} style={{ position:'absolute', inset:0, width:'100%', height:'100%', objectFit:'cover', pointerEvents:'none' }} />
              <svg viewBox="0 0 1000 640" preserveAspectRatio="none" style={{ position:'absolute', inset:0, width:'100%', height:'100%' }}>
                <path d={trail} fill="none" stroke="rgba(255,255,255,.9)" strokeWidth="9" strokeLinecap="round" strokeDasharray="2 26" />
              </svg>

              {pins.map((p, i) => (
                <div
                  key={i}
                  onPointerDown={() => { dragRef.current = i }}
                  title={`Level ${i + 1}`}
                  style={{
                    position:'absolute', left:`${p.x * 100}%`, top:`${p.y * 100}%`, transform:'translate(-50%,-50%)',
                    width:42, height:42, borderRadius:'50%', background: i === 0 ? '#FFB703' : '#1f8ad6',
                    border:'3px solid #fff', color:'#fff', fontFamily:'Lexend', fontWeight:800, fontSize:16,
                    display:'flex', alignItems:'center', justifyContent:'center', cursor:'grab', boxShadow:'0 4px 10px rgba(0,0,0,.4)',
                    touchAction:'none',
                  }}>
                  {i === count - 1 ? '🏆' : i + 1}
                </div>
              ))}
            </div>

            <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginTop:16, gap:10 }}>
              <button className="btn btn-sm" style={{ background:'var(--bg2)', color:'var(--muted)', border:'1px solid var(--border)' }} onClick={resetAuto} disabled={saving}>↺ Reset to auto</button>
              <div style={{ display:'flex', gap:10 }}>
                <button className="btn btn-sm" style={{ background:'var(--bg2)', color:'var(--muted)', border:'1px solid var(--border)' }} onClick={onClose}>Cancel</button>
                <button className="btn btn-primary btn-sm" onClick={save} disabled={saving}>{saving ? 'Saving…' : '💾 Save map'}</button>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
