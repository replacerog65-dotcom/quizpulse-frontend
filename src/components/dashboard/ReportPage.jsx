import { useState, useEffect } from 'react'
import api from '../../lib/api'
import { exportSessionToPDF, exportSessionToExcel } from '../../utils/exportUtils'

/* ── Helpers ────────────────────────────────────────────── */
function formatDate(iso) {
  if (!iso) return '—'
  return new Date(iso).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' })
}

function formatDuration(start, end) {
  if (!start || !end) return null
  const mins = Math.round((new Date(end) - new Date(start)) / 60000)
  return mins < 1 ? '<1m' : `${mins}m`
}

const UNGRADED = new Set(['poll', 'scale', 'brain', 'drop', 'pin'])

/* ── Gradient stat card ─────────────────────────────────── */
const STAT_THEMES = [
  { bg: 'linear-gradient(135deg,#0057B8,#1B4FE8)', shadow: 'rgba(0,87,184,.35)' },
  { bg: 'linear-gradient(135deg,#12B76A,#0A9A5A)', shadow: 'rgba(18,183,106,.3)' },
  { bg: 'linear-gradient(135deg,#F5A623,#D4880A)', shadow: 'rgba(245,166,35,.35)' },
  { bg: 'linear-gradient(135deg,#8E24AA,#5E1080)', shadow: 'rgba(142,36,170,.3)' },
]

function GradStat({ icon, value, label, i }) {
  const t = STAT_THEMES[i % STAT_THEMES.length]
  return (
    <div className={`rp-gs fade-up fade-up-${i + 1}`}
      style={{ background: t.bg, boxShadow: `0 8px 28px ${t.shadow}` }}>
      <div className="rp-gs-icon">{icon}</div>
      <div className="rp-gs-val">{value ?? '—'}</div>
      <div className="rp-gs-lbl">{label}</div>
    </div>
  )
}

/* ── Loading skeleton ───────────────────────────────────── */
function Skeleton() {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16, padding: '8px 0' }}>
      <div className="rp-skeleton" style={{ height: 80, borderRadius: 16 }} />
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(260px,1fr))', gap: 14 }}>
        {[1, 2, 3].map(i => <div key={i} className="rp-skeleton" style={{ height: 140, borderRadius: 16 }} />)}
      </div>
    </div>
  )
}

/* ── Session card (index view) ──────────────────────────── */
function SessionCard({ r, onView, onExportExcel, onExportPDF, loading, exporting }) {
  const score    = Math.round(r.avg_score || 0)
  const pct      = Math.min(score, 100)
  const scoreCol = pct >= 70 ? '#12B76A' : pct >= 40 ? '#F5A623' : '#E53935'
  const dur      = formatDuration(r.started_at, r.ended_at)

  return (
    <div className="rp-session-card fade-up">
      {/* Top row */}
      <div className="rp-sc-top">
        <div className="rp-sc-icon">📊</div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div className="rp-sc-title">{r.quiz_title || 'Untitled Quiz'}</div>
          <div className="rp-sc-date">{formatDate(r.started_at)}</div>
        </div>
        {dur && (
          <span className="rp-sc-badge rp-sc-badge-gray">⏱ {dur}</span>
        )}
      </div>

      {/* Meta row */}
      <div className="rp-sc-meta">
        <span className="rp-sc-badge rp-sc-badge-blue">👥 {r.player_count || 0} players</span>
        <span className="rp-sc-badge rp-sc-badge-gold">🏆 Top {r.top_score || 0}</span>
        <span className="rp-sc-badge rp-sc-badge-gray">📍 {r.pin}</span>
      </div>

      {/* Score bar */}
      <div className="rp-sc-score-row">
        <span className="rp-sc-score-lbl">Avg Score</span>
        <div className="rp-sc-bar-wrap">
          <div className="rp-sc-bar-bg">
            <div className="rp-sc-bar-fill" style={{ width: pct + '%', background: scoreCol }} />
          </div>
          <span className="rp-sc-score-num" style={{ color: scoreCol }}>{score}</span>
        </div>
      </div>

      {/* Actions */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        <button className="rp-btn rp-btn-primary" style={{ width: '100%' }} onClick={onView} disabled={loading}>
          {loading ? '…' : '📊 View Details'}
        </button>
        <div style={{ display: 'flex', gap: 8 }}>
          <button className="rp-btn rp-btn-ghost" style={{ flex: 1 }} onClick={onExportExcel} disabled={exporting}>
            {exporting ? '…' : '📊 Excel'}
          </button>
          <button className="rp-btn rp-btn-ghost" style={{ flex: 1 }} onClick={onExportPDF} disabled={exporting}>
            {exporting ? '…' : '📄 PDF'}
          </button>
        </div>
      </div>
    </div>
  )
}

/* ── Bar chart (index view) ─────────────────────────────── */
function ScoreChart({ reports }) {
  const maxScore = Math.max(...reports.map(r => r.avg_score || 0), 1)
  return (
    <div className="rp-chart-wrap">
      <div className="rp-chart-bars">
        {reports.slice(0, 6).map((r, i) => {
          const pct    = Math.max(4, ((r.avg_score || 0) / maxScore) * 100)
          const score  = Math.round(r.avg_score || 0)
          const col    = score >= 70 ? '#12B76A' : score >= 40 ? '#F5A623' : '#1B4FE8'
          return (
            <div key={r.id} className="rp-chart-col"
              style={{ animationDelay: i * 0.04 + 's' }}>
              <span className="rp-chart-val" style={{ color: col }}>{score}</span>
              <div className="rp-chart-bar" style={{ height: pct + '%', background: `linear-gradient(180deg,${col}cc,${col})` }} />
              <span className="rp-chart-lbl">{(r.quiz_title || '').slice(0, 8)}</span>
            </div>
          )
        })}
      </div>
    </div>
  )
}

/* ── Question accuracy row (detail view) ────────────────── */
function QuestionRow({ q, players, idx }) {
  const allAns    = players.flatMap(p => p.answers.filter(a => a.question_id === q.id))
  const total     = allAns.length
  const correct   = allAns.filter(a => a.is_correct).length
  const pct       = total > 0 ? Math.round(correct / total * 100) : 0
  const isUng     = UNGRADED.has(q.type) || q.question_type === 'ungraded'
  const ungResponses = q.responses || []
  const respCount    = q.response_count ?? ungResponses.length ?? total
  const avgSec    = total > 0
    ? (allAns.reduce((s, a) => s + (a.response_time_ms || 0), 0) / total / 1000).toFixed(1)
    : null
  const barCol    = isUng ? '#94a3b8' : pct >= 70 ? '#12B76A' : pct >= 40 ? '#F5A623' : '#E53935'
  const badge     = isUng ? { bg: '#f1f5f9', col: '#64748b', txt: 'ungraded' }
    : pct >= 70  ? { bg: '#dcfce7', col: '#16a34a', txt: 'easy' }
    : pct >= 40  ? { bg: '#fef9c3', col: '#a16207', txt: 'medium' }
    : { bg: '#fee2e2', col: '#dc2626', txt: 'hard' }

  return (
    <div className="rp-q-row">
      <div className="rp-q-num"
        style={{ background: isUng ? '#f1f5f9' : `${barCol}18`, color: isUng ? '#94a3b8' : barCol }}>
        Q{idx + 1}
      </div>
      <div className="rp-q-body">
        <div className="rp-q-header">
          <span className="rp-q-text">{q.text}</span>
          <div className="rp-q-tags">
            <span className="rp-tag" style={{ background: '#f1f5f9', color: '#475569' }}>{q.type}</span>
            <span className="rp-tag" style={{ background: badge.bg, color: badge.col }}>{badge.txt}</span>
            {avgSec && <span className="rp-tag" style={{ background: '#f1f5f9', color: '#64748b' }}>⏱ {avgSec}s</span>}
          </div>
        </div>
        {!isUng ? (
          <>
            <div className="rp-q-bar-bg">
              <div className="rp-q-bar-fill"
                style={{ width: pct + '%', background: `linear-gradient(90deg,${barCol}aa,${barCol})` }} />
            </div>
            <div className="rp-q-stats">
              <span style={{ color: barCol, fontWeight: 700 }}>{pct}% correct</span>
              <span style={{ color: '#94a3b8' }}>{correct}/{total} students</span>
            </div>
          </>
        ) : (
          <>
            <div className="rp-q-stats">
              <span style={{ color: '#94a3b8' }}>{respCount} responded — participation only</span>
            </div>
            <UngradedBreakdown q={q} responses={ungResponses} />
          </>
        )}
      </div>
    </div>
  )
}

/* ── Aggregated responses for an ungraded/poll question ─── */
const POLL_COLORS_R = ['#1B4FE8', '#12B76A', '#E53935', '#F5A623', '#8E24AA', '#16A085']

function UngradedBreakdown({ q, responses }) {
  const options = Array.isArray(q.options) ? q.options : []
  const dist    = q.distribution || {}
  const total   = Math.max(responses.length, 1)

  // Option-based question (mcq/tf/poll/image): show a labelled vote bar per option.
  if (options.length > 0) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 8 }}>
        {options.map((opt, i) => {
          const count = Number(dist[String(i)] ?? 0)
          const pct   = Math.round(count / total * 100)
          const col   = POLL_COLORS_R[i % POLL_COLORS_R.length]
          const label = typeof opt === 'object' ? (opt.name ?? opt.text ?? '') : opt
          return (
            <div key={i}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, marginBottom: 2 }}>
                <span style={{ color: '#475569', fontWeight: 600 }}>{label}</span>
                <span style={{ color: col, fontWeight: 700 }}>{count} · {pct}%</span>
              </div>
              <div style={{ height: 16, background: '#f1f5f9', borderRadius: 5, overflow: 'hidden' }}>
                <div style={{ height: '100%', width: pct + '%', minWidth: count > 0 ? 4 : 0, background: col, borderRadius: 5, transition: 'width .5s' }} />
              </div>
            </div>
          )
        })}
      </div>
    )
  }

  // Free-text question (type/fill_blank/numeric): list every response.
  if (responses.length === 0) return null
  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 8 }}>
      {responses.map((r, i) => (
        <span key={i} title={r.nickname || ''}
          style={{ background: '#f1f5f9', color: '#334155', borderRadius: 14, padding: '4px 11px', fontSize: 12, fontWeight: 600, border: '1px solid #e2e8f0' }}>
          {String(r.value ?? '').slice(0, 80) || '—'}
        </span>
      ))}
    </div>
  )
}

/* ── Podium (detail view) ───────────────────────────────── */
function Podium({ players }) {
  const top3 = [...players].sort((a, b) => b.score - a.score).slice(0, 3)
  const order = [1, 0, 2] // silver, gold, bronze display order
  const heights = ['72px', '96px', '56px']
  const medals  = ['🥈', '🥇', '🥉']
  const colors  = ['#9ca3af', '#f59e0b', '#b45309']

  return (
    <div className="rp-podium">
      {order.map((rank, displayIdx) => {
        const p = top3[rank]
        if (!p) return <div key={rank} className="rp-podium-slot" />
        return (
          <div key={rank} className="rp-podium-slot"
            style={{ animationDelay: displayIdx * 0.1 + 's' }}>
            <div className="rp-podium-name">{medals[displayIdx]}<br />{p.nickname}</div>
            <div className="rp-podium-score" style={{ color: colors[displayIdx] }}>
              {(p.score || 0).toLocaleString()}
            </div>
            <div className="rp-podium-base"
              style={{ height: heights[displayIdx], background: `${colors[displayIdx]}22`, borderTop: `3px solid ${colors[displayIdx]}` }}>
              <span className="rp-podium-rank">#{rank + 1}</span>
            </div>
          </div>
        )
      })}
    </div>
  )
}

/* ── Player list row (detail view) ──────────────────────── */
function PlayerRow({ p, rank, questions }) {
  const ansMap   = Object.fromEntries(p.answers.map(a => [a.question_id, a]))
  const isTop    = rank < 3
  const rankIcon = rank === 0 ? '🥇' : rank === 1 ? '🥈' : rank === 2 ? '🥉' : `#${rank + 1}`
  const rankCol  = rank === 0 ? '#f59e0b' : rank === 1 ? '#9ca3af' : rank === 2 ? '#b45309' : 'var(--muted)'

  return (
    <div className={`rp-player-row${isTop ? ' rp-player-top' : ''}`}>
      <span className="rp-player-rank" style={{ color: rankCol }}>{rankIcon}</span>
      <span className="rp-player-name">{p.nickname}</span>
      <span className="rp-player-score">{(p.score || 0).toLocaleString()}</span>
      {p.streak > 0 && <span className="rp-player-streak">🔥{p.streak}</span>}
      <div className="rp-player-answers">
        {questions.map(q => {
          const a = ansMap[q.id]
          if (!a) return <span key={q.id} className="rp-ans-dot rp-ans-miss">—</span>
          if (UNGRADED.has(q.type)) return <span key={q.id} className="rp-ans-dot rp-ans-part">💬</span>
          return <span key={q.id} className={`rp-ans-dot ${a.is_correct ? 'rp-ans-ok' : 'rp-ans-ng'}`}>
            {a.is_correct ? '✓' : '✗'}
          </span>
        })}
      </div>
    </div>
  )
}

/* ══════════════════════════════════════════════════════════
   MAIN
══════════════════════════════════════════════════════════ */
export default function ReportPage({ toast }) {
  const [reports,     setReports]     = useState([])
  const [loading,     setLoading]     = useState(true)
  const [detail,      setDetail]      = useState(null)
  const [ldDetail,    setLdDetail]    = useState(false)
  const [exportingId, setExportingId] = useState(null)
  const [showAll,     setShowAll]     = useState(false)

  const RECENT_LIMIT = 7

  useEffect(() => {
    api.get('/reports')
      .then(({ data }) => setReports(data.data || []))
      .catch(() => toast?.('Failed to load reports.'))
      .finally(() => setLoading(false))
  }, [])

  const openDetail = async (report) => {
    setLdDetail(true)
    try {
      const { data } = await api.get(`/reports/${report.id}`)
      setDetail(data)
    } catch {
      toast?.('Failed to load session detail.')
    } finally {
      setLdDetail(false)
    }
  }

  const fetchDetailData = async (report) => {
    const { data } = await api.get(`/reports/${report.id}`)
    return data
  }

  const handleExportExcel = async (report) => {
    setExportingId(report.id)
    try {
      const data = await fetchDetailData(report)
      await exportSessionToExcel(data.session, data.players, data.summary)
      toast?.('Excel downloaded! ✅')
    } catch {
      toast?.('Export failed.')
    } finally {
      setExportingId(null)
    }
  }

  const handleExportPDF = async (report) => {
    setExportingId(report.id)
    try {
      const data = await fetchDetailData(report)
      await exportSessionToPDF(data.session, data.players, data.summary)
      toast?.('PDF downloaded! ✅')
    } catch {
      toast?.('Export failed.')
    } finally {
      setExportingId(null)
    }
  }

  /* ── Loading ── */
  if (loading) return (
    <div style={{ padding: '4px 0' }}>
      <div className="dash-page-header fade-up" style={{ marginBottom: 20 }}>
        <div className="dash-page-title">Reports &amp; Analytics</div>
      </div>
      <Skeleton />
    </div>
  )

  /* ── Detail view ── */
  if (detail) {
    const { session, questions, players, summary } = detail
    const sorted = [...players].sort((a, b) => b.score - a.score)

    return (
      <>
        {/* Hero */}
        <div className="rp-hero fade-up">
          <button className="rp-back-btn" onClick={() => setDetail(null)}>← Back</button>
          <div className="rp-hero-body">
            <div className="rp-hero-pin">PIN {session.pin}</div>
            <h1 className="rp-hero-title">{session.quiz_title}</h1>
            <div className="rp-hero-meta">
              <span>📅 {formatDate(session.started_at)}</span>
              {formatDuration(session.started_at, session.ended_at) && (
                <span>⏱ {formatDuration(session.started_at, session.ended_at)}</span>
              )}
              <span>👥 {summary.total_players} players</span>
            </div>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, flexShrink: 0 }}>
            <button className="rp-btn rp-btn-export" style={{ width: '100%' }}
              onClick={() => exportSessionToExcel(session, players, summary).then(() => toast?.('Excel downloaded! ✅')).catch(() => toast?.('Export failed.'))}>
              📊 Excel
            </button>
            <button className="rp-btn rp-btn-export" style={{ width: '100%' }}
              onClick={() => exportSessionToPDF(session, players, summary).then(() => toast?.('PDF downloaded! ✅')).catch(() => toast?.('Export failed.'))}>
              📄 PDF
            </button>
          </div>
        </div>

        {/* Stat cards */}
        <div className="rp-gs-grid">
          {[
            { icon: '👥', value: summary.total_players, label: 'Players' },
            { icon: '📊', value: summary.avg_score,     label: 'Avg Score' },
            { icon: '🏆', value: summary.top_score,     label: 'Top Score' },
            { icon: '✅', value: summary.completion_rate + '%', label: 'Completion' },
          ].map((s, i) => <GradStat key={s.label} {...s} i={i} />)}
        </div>

        {/* Question accuracy */}
        <div className="dash-panel fade-up">
          <div className="dash-panel-hd">
            <span className="dash-panel-title">📈 Question Accuracy</span>
            <span className="rp-panel-sub">{questions.length} questions</span>
          </div>
          <div className="rp-q-list">
            {questions.map((q, i) => (
              <QuestionRow key={q.id} q={q} players={players} idx={i} />
            ))}
          </div>
        </div>

        {/* Podium + player list */}
        <div className="dash-panel fade-up">
          <div className="dash-panel-hd">
            <span className="dash-panel-title">🏆 Player Results</span>
            <span className="rp-panel-sub">{sorted.length} players</span>
          </div>
          {sorted.length >= 2 && <Podium players={sorted} />}
          <div className="rp-player-list">
            <div className="rp-player-header">
              <span style={{ flex: '0 0 32px' }}>#</span>
              <span style={{ flex: 1 }}>Name</span>
              <span style={{ minWidth: 70, textAlign: 'right' }}>Score</span>
              <span style={{ minWidth: 32 }} />
              <div className="rp-player-answers">
                {questions.map((q, i) => (
                  <span key={q.id} className="rp-ans-dot rp-ans-hdr">Q{i + 1}</span>
                ))}
              </div>
            </div>
            {sorted.map((p, i) => (
              <PlayerRow key={p.id} p={p} rank={i} questions={questions} />
            ))}
          </div>
        </div>
      </>
    )
  }

  /* ── Index view ── */
  const totalPlayers = reports.reduce((a, r) => a + (r.player_count || 0), 0)
  const avgScore     = reports.length
    ? Math.round(reports.reduce((a, r) => a + (r.avg_score || 0), 0) / reports.length)
    : 0
  const topScore     = reports.reduce((a, r) => Math.max(a, r.top_score || 0), 0)

  return (
    <>
      <div className="dash-page-header fade-up">
        <div>
          <div className="dash-page-title">Reports &amp; Analytics</div>
          <div className="dash-page-sub">{reports.length} completed session{reports.length !== 1 ? 's' : ''}</div>
        </div>
      </div>

      {/* Overview stat cards */}
      <div className="rp-gs-grid">
        {[
          { icon: '📋', value: reports.length, label: 'Total Sessions' },
          { icon: '👥', value: totalPlayers,   label: 'Total Students' },
          { icon: '📊', value: avgScore,        label: 'Avg Score' },
          { icon: '🏆', value: topScore,        label: 'All-Time Top' },
        ].map((s, i) => <GradStat key={s.label} {...s} i={i} />)}
      </div>

      {reports.length === 0 ? (
        <div className="rp-empty fade-up">
          <div className="rp-empty-icon">📊</div>
          <div className="rp-empty-title">No sessions yet</div>
          <div className="rp-empty-sub">Run a live session to see your reports here.</div>
        </div>
      ) : (
        <>
          {/* Chart */}
          <div className="dash-panel fade-up fade-up-2">
            <div className="dash-panel-hd">
              <span className="dash-panel-title">📉 Avg Score per Session</span>
              <span className="rp-panel-sub">last {Math.min(reports.length, 6)}</span>
            </div>
            <ScoreChart reports={reports} />
          </div>

          {/* Session cards */}
          <div className="dash-panel-hd" style={{ paddingLeft: 4, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <span className="dash-panel-title">
              {showAll ? 'All Sessions' : `Recent Sessions (last ${Math.min(reports.length, RECENT_LIMIT)})`}
            </span>
            {reports.length > RECENT_LIMIT && (
              <button
                onClick={() => setShowAll(v => !v)}
                style={{
                  padding: '7px 18px', borderRadius: 100, border: '1.5px solid var(--border)',
                  background: showAll ? 'var(--blue)' : '#fff',
                  color: showAll ? '#fff' : 'var(--text)',
                  fontFamily: 'var(--font-disp)', fontWeight: 700, fontSize: 13,
                  cursor: 'pointer', transition: 'all .15s',
                }}>
                {showAll ? '← Show Less' : `📋 Full Report (${reports.length})`}
              </button>
            )}
          </div>
          <div className="rp-cards-grid">
            {(showAll ? reports : reports.slice(0, RECENT_LIMIT)).map((r, i) => (
              <div key={r.id} style={{ animationDelay: i * 0.04 + 's' }}>
                <SessionCard
                  r={r}
                  onView={() => openDetail(r)}
                  onExportExcel={() => handleExportExcel(r)}
                  onExportPDF={() => handleExportPDF(r)}
                  loading={ldDetail}
                  exporting={exportingId === r.id}
                />
              </div>
            ))}
          </div>
          {!showAll && reports.length > RECENT_LIMIT && (
            <div style={{ textAlign: 'center', paddingTop: 4 }}>
              <button onClick={() => setShowAll(true)}
                style={{ padding: '10px 32px', borderRadius: 100, border: 'none', background: 'var(--blue)', color: '#fff', fontFamily: 'var(--font-disp)', fontWeight: 700, fontSize: 14, cursor: 'pointer' }}>
                📋 View Full Report ({reports.length} sessions)
              </button>
            </div>
          )}
        </>
      )}
    </>
  )
}
