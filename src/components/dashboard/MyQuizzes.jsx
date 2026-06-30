import { ALL_TYPES } from '../../utils/quizData'

/* ── Main MyQuizzes page ─────────────────────────────────── */
export default function MyQuizzes({ quizzes, onStart, onDelete, onEdit, toast }) {
  return (
    <>
      {/* ── Page header ──────────────────────────────────── */}
      <div className="dash-page-header fade-up">
        <div>
          <div className="dash-page-title">My Quizzes</div>
          <div className="dash-page-sub">{quizzes.length} quizzes total</div>
        </div>
        <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
          <button className="btn btn-primary btn-sm" onClick={onEdit}>✏️ Create New Quiz</button>
        </div>
      </div>

      {/* ── Quiz cards grid ───────────────────────────────── */}
      <div className="myq-grid">
        {quizzes.map((q, i) => {
          const ti = ALL_TYPES.find(t => t.id === q.type)
          return (
            <div key={q.id} className={`myq-card fade-up fade-up-${(i % 6) + 1}`}>
              <div className="myq-top">
                <div className="myq-icon">{q.subject}</div>
                <span className={`myq-status ${q.status === 'start' ? 'st-ready' : q.status === 'edit' ? 'st-draft' : 'st-preview'}`}>
                  {q.status === 'start' ? '● Ready' : q.status === 'edit' ? '✏ Draft' : '👁 Preview'}
                </span>
              </div>
              <div className="myq-title">{q.title}</div>
              <div className="myq-meta">{q.questions} questions · {ti?.icon} {ti?.label || q.type}</div>
              <div className="myq-meta" style={{ color: 'var(--blue-lt)' }}>
                ⭐ {q.rating} · ▶ {q.plays} plays
              </div>
              <div className="myq-actions">
                <button className="myq-btn start" onClick={() => onStart(q)}>▶ Start</button>
                <button className="myq-btn edit" onClick={() => onEdit(q)}>✏ Edit</button>
                <button className="myq-btn del" onClick={() => { onDelete(q.id); toast('Quiz deleted.') }}>🗑</button>
              </div>
            </div>
          )
        })}
      </div>
    </>
  )
}
