import { useState, useEffect } from 'react'
import { ALL_TYPES } from '../../utils/quizData'
import api from '../../lib/api'

function formatDate(iso) {
  if (!iso) return '—'
  return new Date(iso).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' })
}

function formatDuration(start, end) {
  if (!start || !end) return '—'
  const mins = Math.round((new Date(end) - new Date(start)) / 60000)
  return mins < 1 ? '<1m' : `${mins}m`
}

export default function DashHome({ quizzes, onStart, goTo, toast }) {
  const [reports, setReports] = useState([])
  const [rpLoad,  setRpLoad]  = useState(true)

  useEffect(() => {
    api.get('/reports')
      .then(({ data }) => setReports(data.data || []))
      .catch(() => {})
      .finally(() => setRpLoad(false))
  }, [])

  const exportCsv = (report) => {
    api.get(`/reports/${report.id}/export`, { responseType: 'blob' })
      .then(({ data }) => {
        const a = document.createElement('a')
        a.href = URL.createObjectURL(data)
        a.download = `session-${report.pin || report.id}-results.csv`
        a.click()
        toast?.('CSV downloaded! ✅')
      })
      .catch(() => toast?.('Export failed.'))
  }

  /* Compute real stats from reports */
  const totalStudents = reports.reduce((s, r) => s + (r.player_count || 0), 0)
  const avgScore      = reports.length
    ? Math.round(reports.reduce((s, r) => s + (r.avg_score || 0), 0) / reports.length)
    : 0

  return (
    <>
      <div className="dash-page-header fade-up">
        <div>
          <div className="dash-page-title">Instructor Dashboard</div>
          <div className="dash-page-sub">
            {new Date().toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
          </div>
        </div>
        <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
          <button className="btn btn-primary btn-sm" onClick={() => goTo('create')}>✏️ Create Quiz</button>
          <button className="btn btn-sm btn-ghost-white" onClick={() => goTo('library')}>📚 Library</button>
        </div>
      </div>

      {/* Stats */}
      <div className="dash-stats">
        {[
          { icon: '📋', label: 'Total Quizzes',   value: quizzes.length, badge: `${quizzes.length} created`,     up: true },
          { icon: '📊', label: 'Total Sessions',  value: reports.length, badge: `${reports.length} completed`,   up: true },
          { icon: '👥', label: 'Total Students',  value: totalStudents,  badge: 'across all sessions',            up: true },
          { icon: '⭐', label: 'Avg Score',       value: avgScore || '—', badge: 'across sessions',              up: avgScore >= 50 },
        ].map((s, i) => (
          <div key={s.label} className={`stat-card fade-up fade-up-${i + 1}`}>
            <div className="stat-icon">{s.icon}</div>
            <div className="stat-label">{s.label}</div>
            <div className="stat-value">{s.value}</div>
            <span className={`stat-badge ${s.up ? 'badge-up' : 'badge-dn'}`}>{s.badge}</span>
          </div>
        ))}
      </div>

      {/* Welcome */}
      <div className="dash-welcome fade-up fade-up-2">
        <div>
          <h2>Welcome back, Instructor! 👋</h2>
          <p>
            You have <strong>{quizzes.length}</strong> quiz{quizzes.length !== 1 ? 'zes' : ''} and <strong>{reports.length}</strong> completed session{reports.length !== 1 ? 's' : ''}.
          </p>
        </div>
        <div style={{ display: 'flex', gap: 10 }}>
          <button className="btn btn-primary btn-sm" onClick={() => goTo('create')}>✏️ Create Quiz</button>
        </div>
      </div>

      {/* My Quizzes */}
      <div className="dash-panel fade-up fade-up-3">
        <div className="dash-panel-hd">
          <span className="dash-panel-title">My Quizzes</span>
          <span className="dash-panel-link" onClick={() => goTo('quizzes')}>View all →</span>
        </div>
        <div className="qgrid-wrap">
          <div className="qgrid">
            {quizzes.slice(0, 6).map(q => {
              const ti = ALL_TYPES.find(t => t.id === q.type)
              return (
                <div key={q.id} className="qcard slide-right">
                  <div className="qcard-top">
                    <span style={{ fontSize: 20 }}>{q.subject}</span>
                    <span className="qcard-type-tag">{ti?.label || q.type}</span>
                  </div>
                  <div className="qcard-title">{q.title}</div>
                  <div className="qcard-meta"><strong>{q.questions}</strong> Questions</div>
                  <div className="qcard-foot">
                    <span className="qcard-plays">▶ {q.plays}</span>
                    {q.status === 'edit'    && <button className="qbtn edit"    onClick={() => goTo('create')}>Edit</button>}
                    {q.status === 'start'   && <button className="qbtn start"   onClick={() => onStart(q)}>Start</button>}
                    {q.status === 'preview' && <button className="qbtn preview" onClick={() => goTo('create')}>Preview</button>}
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      </div>

      {/* Recent Reports */}
      <div className="dash-panel fade-up fade-up-4">
        <div className="dash-panel-hd">
          <span className="dash-panel-title">Recent Reports</span>
          <span className="dash-panel-link" onClick={() => goTo('report')}>Full report →</span>
        </div>

        {rpLoad ? (
          <div style={{ padding: '28px 20px', textAlign: 'center', color: 'var(--muted)', fontSize: 13, fontWeight: 600 }}>
            Loading…
          </div>
        ) : reports.length === 0 ? (
          <div style={{ padding: '36px 20px', textAlign: 'center', color: 'var(--muted)' }}>
            <div style={{ fontSize: 36, marginBottom: 8 }}>📊</div>
            <div style={{ fontWeight: 700, marginBottom: 4 }}>No sessions yet</div>
            <div style={{ fontSize: 12 }}>Run a live quiz to see results here.</div>
          </div>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table className="dash-tbl">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Quiz Title</th>
                  <th>Avg Score</th>
                  <th>Players</th>
                  <th>Duration</th>
                  <th>Export</th>
                </tr>
              </thead>
              <tbody>
                {reports.slice(0, 5).map(r => {
                  const score = Math.round(r.avg_score || 0)
                  const pct   = Math.min(score, 100)
                  return (
                    <tr key={r.id} style={{ cursor: 'pointer' }} onClick={() => goTo('report')}>
                      <td style={{ whiteSpace: 'nowrap' }}>{formatDate(r.started_at)}</td>
                      <td style={{ fontWeight: 700 }}>{r.quiz_title || '—'}</td>
                      <td>
                        <div className="score-wrap">
                          <div className="score-bar">
                            <div className="score-fill" style={{ width: pct + '%' }} />
                          </div>
                          <span className="score-val">{score}</span>
                        </div>
                      </td>
                      <td>{r.player_count || 0}</td>
                      <td style={{ color: 'var(--muted)', whiteSpace: 'nowrap' }}>
                        {formatDuration(r.started_at, r.ended_at)}
                      </td>
                      <td onClick={e => e.stopPropagation()}>
                        <button className="export-btn" onClick={() => exportCsv(r)}>
                          📥 CSV
                        </button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </>
  )
}
