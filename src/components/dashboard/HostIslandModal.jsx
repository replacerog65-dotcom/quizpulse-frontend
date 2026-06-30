import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import QRCode from 'qrcode'
import { hostIslandSession, endIslandSession, getIslandSessionRuns } from '../../utils/gameSession'
import { exportIslandToPDF, exportIslandToExcel, exportIslandToCSV } from '../../utils/exportUtils'

/* ── Host an Island session ───────────────────────────────
   Mints a PIN + QR-able join link for an island and shows a live monitor of
   the students working through the map. Self-paced: there is no "start the
   questions" step — students play as soon as they join. */
export default function HostIslandModal({ island, toast, onClose }) {
  const [session, setSession]   = useState(null)   // { id, pin, join_url, ... }
  const [qr, setQr]             = useState('')      // QR data URL
  const [runs, setRuns]         = useState([])
  const [loading, setLoading]   = useState(true)
  const [ending, setEnding]     = useState(false)
  const [error, setError]       = useState('')
  const pollRef = useRef(null)

  // Open the session once.
  useEffect(() => {
    let active = true
    hostIslandSession(island.id)
      .then(s => {
        if (!active) return
        setSession(s)
        setLoading(false)
        // Encode the link against this app's real origin so the QR and the copy
        // link always match (the backend FRONTEND_URL may differ from where the
        // dashboard is actually served).
        const url = `${window.location.origin}/play/map/${s.pin}`
        QRCode.toDataURL(url, { width: 240, margin: 1 }).then(setQr).catch(() => {})
      })
      .catch(() => { if (active) { setError('Could not start the session.'); setLoading(false) } })
    return () => { active = false }
  }, [island.id])

  // Poll the live monitor while the session is open.
  useEffect(() => {
    if (!session?.id) return
    const load = async () => {
      try {
        const data = await getIslandSessionRuns(session.id)
        setRuns(data.runs || [])
      } catch { /* transient */ }
    }
    load()
    pollRef.current = setInterval(load, 3000)
    return () => clearInterval(pollRef.current)
  }, [session?.id])

  const playUrl = `${window.location.origin}/play/map/${session?.pin || ''}`

  const copy = (text) => {
    navigator.clipboard?.writeText(text).then(() => toast?.('Copied! 📋')).catch(() => {})
  }

  const end = async () => {
    if (!session?.id) { onClose(); return }
    setEnding(true)
    await endIslandSession(session.id)
    clearInterval(pollRef.current)
    toast?.('Session ended.')
    onClose()
  }

  const completed = runs.filter(r => r.completed).length
  const topScore = runs.reduce((m, r) => Math.max(m, r.score || 0), 0)

  const exportAs = async (fmt) => {
    if (!runs.length) { toast?.('No students have joined yet.'); return }
    try {
      const fns = { pdf: exportIslandToPDF, excel: exportIslandToExcel, csv: exportIslandToCSV }
      await fns[fmt](island, runs)
      toast?.(`Exported ${fmt.toUpperCase()} 📄`)
    } catch {
      toast?.('Export failed. Please try again.')
    }
  }

  // Dark "Ocean Deep" lobby palette (matches the live-session lobby screen).
  const AMBER = '#F5A623'
  const panel = { background: 'rgba(0,0,0,.4)', border: '1px solid rgba(255,255,255,.15)' }

  // Render through a portal to <body> so the full-screen page escapes the
  // dashboard's transformed content panel (which would otherwise clip a
  // position:fixed element to its own box).
  return createPortal(
    <div style={{
      position: 'fixed', inset: 0, zIndex: 4000,
      background: 'linear-gradient(180deg,#0b3556 0%,#082139 58%,#04111f 100%)',
      color: '#fff', display: 'flex', flexDirection: 'column', fontFamily: 'Lexend, sans-serif',
    }}>
      {/* ── Top bar ── */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap', padding: '14px 22px', borderBottom: '1px solid rgba(255,255,255,.1)', background: 'rgba(0,0,0,.25)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
          <span style={{ fontFamily: 'var(--font-disp)', fontWeight: 800, fontSize: 18, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>🚀 Host — {island.title}</span>
          <span style={{ background: 'rgba(245,166,35,.25)', border: '1px solid rgba(245,166,35,.5)', borderRadius: 100, padding: '3px 12px', fontWeight: 800, fontSize: 12, color: '#FFD700', flexShrink: 0 }}>LIVE</span>
        </div>
        <div style={{ display: 'flex', gap: 10, flexShrink: 0 }}>
          <button className="btn btn-sm" style={{ background: 'rgba(255,255,255,.12)', color: '#fff', border: '1px solid rgba(255,255,255,.25)' }} onClick={onClose}>Keep running · Close</button>
          <button className="btn btn-sm" style={{ background: '#E53935', color: '#fff', border: 'none' }} onClick={end} disabled={ending}>
            {ending ? 'Ending…' : '⏹ End session'}
          </button>
        </div>
      </div>

      {loading && <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'rgba(255,255,255,.6)' }}>Starting session…</div>}
      {error && <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#ff8a80' }}>{error}</div>}

      {!loading && !error && session && (
        <div style={{ flex: 1, display: 'flex', gap: 22, padding: 22, overflow: 'hidden', flexWrap: 'wrap', alignContent: 'flex-start' }}>
          {/* ── LEFT: join panel ── */}
          <div style={{ flex: '0 1 380px', minWidth: 280, display: 'flex', flexDirection: 'column', gap: 16, overflowY: 'auto' }}>
            <div style={{ ...panel, borderRadius: 22, padding: '24px 20px', textAlign: 'center' }}>
              <div style={{ fontSize: 12, fontWeight: 700, color: 'rgba(255,255,255,.55)', textTransform: 'uppercase', letterSpacing: '.14em' }}>Game PIN</div>
              <div style={{ fontWeight: 800, fontSize: 'clamp(44px,7vw,68px)', letterSpacing: 10, color: AMBER, lineHeight: 1.15 }}>{session.pin}</div>
              <button className="btn btn-sm" style={{ marginTop: 6, background: 'rgba(255,255,255,.12)', color: '#fff', border: '1px solid rgba(255,255,255,.25)' }} onClick={() => copy(playUrl)}>🔗 Copy join link</button>
              <div style={{ marginTop: 8, fontSize: 12, color: 'rgba(255,255,255,.5)', wordBreak: 'break-all' }}>{playUrl}</div>
              <div style={{ marginTop: 16, display: 'flex', justifyContent: 'center' }}>
                {qr
                  ? <img src={qr} alt="Join QR code" width={210} height={210} style={{ borderRadius: 14, background: '#fff', padding: 10, boxShadow: '0 8px 32px rgba(0,0,0,.4)' }} />
                  : <div style={{ width: 210, height: 210, display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'rgba(255,255,255,.5)' }}>QR…</div>}
              </div>
            </div>

            {/* How students join */}
            <div style={{ ...panel, borderRadius: 20, padding: '16px 20px' }}>
              <div style={{ fontWeight: 800, fontSize: 14, color: AMBER, marginBottom: 10 }}>📱 How students join</div>
              {[
                ['1️⃣', 'Open the join link or go to the play page'],
                ['2️⃣', 'Enter the PIN or scan the QR code'],
                ['3️⃣', 'Pick a nickname and a buddy'],
                ['4️⃣', 'Play the island map at their own pace'],
              ].map(([n, t]) => (
                <div key={n} style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 7, fontSize: 13.5, color: 'rgba(255,255,255,.82)', fontWeight: 600 }}>
                  <span>{n}</span><span>{t}</span>
                </div>
              ))}
            </div>
          </div>

          {/* ── RIGHT: live monitor ── */}
          <div style={{ flex: '1 1 460px', minWidth: 300, display: 'flex', flexDirection: 'column', gap: 12, overflow: 'hidden' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 9, background: 'rgba(18,183,106,.2)', border: '1px solid rgba(18,183,106,.4)', borderRadius: 100, padding: '8px 18px' }}>
                <div style={{ width: 10, height: 10, background: '#12B76A', borderRadius: '50%' }} />
                <span style={{ fontWeight: 800, fontSize: 15, color: '#fff' }}>
                  {runs.length} joined{completed ? ` · ✅ ${completed} finished` : ''}{topScore ? ` · ⭐ ${topScore.toLocaleString()}` : ''}
                </span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                {[['pdf', '📄 PDF'], ['excel', '📊 Excel'], ['csv', '🧾 CSV']].map(([fmt, label]) => (
                  <button key={fmt} onClick={() => exportAs(fmt)} disabled={!runs.length}
                    title={runs.length ? `Export ${label.split(' ')[1]}` : 'No students yet'}
                    style={{
                      fontFamily: 'Lexend', fontWeight: 700, fontSize: 12.5, padding: '8px 14px', borderRadius: 100,
                      cursor: runs.length ? 'pointer' : 'not-allowed', opacity: runs.length ? 1 : 0.45,
                      background: 'rgba(245,166,35,.18)', color: '#FFD700', border: '1px solid rgba(245,166,35,.45)',
                    }}>
                    {label}
                  </button>
                ))}
              </div>
            </div>

            {runs.length === 0 ? (
              <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', textAlign: 'center', color: 'rgba(255,255,255,.6)', ...panel, background: 'rgba(0,0,0,.3)', borderRadius: 16, borderStyle: 'dashed', padding: 22 }}>
                Waiting for students to join…
              </div>
            ) : (
              <div style={{ flex: 1, display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: 10, overflowY: 'auto', alignContent: 'flex-start', paddingRight: 4 }}>
                {runs.map(r => {
                  const total = Math.max(1, r.total_levels)
                  const pct = r.completed ? 100 : Math.round((r.current_level / total) * 100)
                  const badges = Array.isArray(r.achievements_detail) ? r.achievements_detail : []
                  return (
                    <div key={r.player_uid} style={{ display: 'flex', alignItems: 'flex-start', gap: 12, padding: '12px 14px', borderRadius: 12, background: 'rgba(255,255,255,.08)', border: '1px solid rgba(255,255,255,.15)' }}>
                      <div style={{ fontSize: 24, width: 38, height: 38, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'rgba(255,255,255,.12)', border: '1px solid rgba(255,255,255,.22)', flexShrink: 0 }}>
                        {r.avatar?.character || '🦊'}
                      </div>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                          <span style={{ fontFamily: 'var(--font-disp)', fontWeight: 700, fontSize: 14, color: '#fff', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{r.nickname}</span>
                          <span style={{ fontSize: 12, color: '#FFD700', flexShrink: 0, fontWeight: 800 }}>⭐ {Number(r.score || 0).toLocaleString()}</span>
                        </div>
                        <div style={{ height: 8, background: 'rgba(255,255,255,.15)', borderRadius: 100, overflow: 'hidden', margin: '6px 0' }}>
                          <div style={{ height: '100%', width: `${pct}%`, background: r.completed ? '#12B76A' : 'linear-gradient(90deg,#1368CE,#F5A623)', borderRadius: 100, transition: 'width .3s' }} />
                        </div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, color: 'rgba(255,255,255,.65)', fontWeight: 600 }}>
                          <span>{r.completed ? '✅ Completed all levels' : `🚩 Level ${r.current_level} / ${total}`}</span>
                          <span>{r.levels_passed} cleared</span>
                        </div>
                        {/* Achievement badges earned so far */}
                        {badges.length > 0 && (
                          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5, marginTop: 7 }}>
                            {badges.map(b => (
                              <span key={b.id} title={b.reward ? `${b.title} · ${b.reward}` : b.title}
                                style={{ display: 'inline-flex', alignItems: 'center', gap: 4, background: 'rgba(245,166,35,.16)', border: '1px solid rgba(245,166,35,.4)', borderRadius: 100, padding: '2px 9px', fontSize: 11, fontWeight: 700, color: '#FFE08A' }}>
                                <span>{b.icon}</span>{b.title}{b.count > 1 ? ` ×${b.count}` : ''}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        </div>
      )}
    </div>,
    document.body,
  )
}
