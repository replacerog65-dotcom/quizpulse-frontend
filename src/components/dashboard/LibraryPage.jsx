import { useState, useEffect, useCallback, useRef } from 'react'
import api from '../../lib/api'
import { ALL_TYPES } from '../../utils/quizData'

const TYPE_MAP = Object.fromEntries(ALL_TYPES.map(t => [t.id, { icon: t.icon, label: t.label }]))

const DIFFICULTY_COLORS = {
  easy:   { bg: '#dcfce7', col: '#16a34a' },
  medium: { bg: '#fef9c3', col: '#a16207' },
  hard:   { bg: '#fee2e2', col: '#dc2626' },
}

const PLATFORMS = [
  { id: 'opentdb',    name: 'Open Trivia DB',  emoji: '🧠', desc: 'Thousands of community-verified trivia questions across 24 categories', url: 'opentdb.com',        color: '#4F46E5' },
  { id: 'trivia-api', name: 'The Trivia API',  emoji: '⚡', desc: 'Modern trivia questions with tag-based search and difficulty filtering',  url: 'the-trivia-api.com', color: '#0891B2' },
]

const SORT_OPTIONS = [
  { id: 'newest',      label: '🕒 Newest' },
  { id: 'most_played', label: '🔥 Most Played' },
]

/* ── Subject → emoji ─────────────────────────────────────── */
const SUBJECT_EMOJI_MAP = {
  science: '🔬', biology: '🧬', chemistry: '⚗️', physics: '⚛️',
  math: '📐', mathematics: '📐', algebra: '🔢', geometry: '📐',
  history: '🏛️', geography: '🌍', civics: '🏛️', government: '🏛️',
  english: '📖', literature: '📚', reading: '📗', writing: '✍️',
  art: '🎨', music: '🎵', drama: '🎭',
  sports: '⚽', health: '❤️', pe: '🏃',
  technology: '💻', computer: '💻', programming: '👨‍💻',
  economics: '📊', business: '💼', accounting: '🧾',
  language: '🗣️', french: '🇫🇷', spanish: '🇪🇸', swahili: '🌍', arabic: '📜',
  religion: '🕌', ethics: '⚖️', social: '👥', psychology: '🧠',
}
const subjectEmoji = (s) => {
  const key = (s || '').toLowerCase()
  for (const [k, v] of Object.entries(SUBJECT_EMOJI_MAP)) {
    if (key.includes(k)) return v
  }
  return '📚'
}

/* ── Deterministic card gradient ────────────────────────── */
const CARD_PALETTE = [
  ['#667eea','#764ba2'], ['#f093fb','#f5576c'], ['#4facfe','#00f2fe'],
  ['#43e97b','#38f9d7'], ['#fa709a','#fee140'], ['#a18cd1','#fbc2eb'],
  ['#fccb90','#d57eeb'], ['#a1c4fd','#c2e9fb'], ['#fd7043','#ff8a65'],
  ['#26c6da','#00acc1'],
]
const cardGradient = (str = '') => {
  let h = 0
  for (let i = 0; i < str.length; i++) h = ((h * 31) + str.charCodeAt(i)) >>> 0
  const [a, b] = CARD_PALETTE[h % CARD_PALETTE.length]
  return `linear-gradient(135deg, ${a} 0%, ${b} 100%)`
}

/* ── Skeleton ────────────────────────────────────────────── */
function SkeletonCard() {
  return (
    <div style={{ background:'#fff', borderRadius:'var(--r-lg)', padding:18, border:'1px solid var(--border)', display:'flex', flexDirection:'column', gap:10 }}>
      {[80,60,40,32].map((w,i) => (
        <div key={i} style={{ height:i===0?18:12, width:w+'%', background:'linear-gradient(90deg,var(--bg2) 25%,rgba(0,0,0,.04) 50%,var(--bg2) 75%)', backgroundSize:'200% 100%', animation:'shimmer 1.4s infinite', borderRadius:6 }} />
      ))}
    </div>
  )
}

function SkeletonMini() {
  return (
    <div style={{ width:176, height:200, borderRadius:'var(--r-lg)', flexShrink:0, background:'linear-gradient(90deg,var(--bg2) 25%,rgba(0,0,0,.04) 50%,var(--bg2) 75%)', backgroundSize:'200% 100%', animation:'shimmer 1.4s infinite' }} />
  )
}

/* ── Mini quiz card (discovery rows) ────────────────────── */
function MiniQuizCard({ quiz, toast }) {
  const [fav,   setFav]   = useState(quiz.is_favorited || false)
  const [using, setUsing] = useState(false)
  const bg = cardGradient(quiz.title)

  const handleUse = async (e) => {
    e.stopPropagation()
    setUsing(true)
    try {
      await api.post(`/library/${quiz.id}/use`)
      toast?.(`"${quiz.title}" copied to your quizzes! ✅`)
    } catch { toast?.('Failed to copy quiz.') }
    finally { setUsing(false) }
  }

  const handleFav = async (e) => {
    e.stopPropagation()
    try {
      const { data } = await api.post(`/library/${quiz.id}/favorite`)
      setFav(data.favorited)
      toast?.(data.favorited ? 'Added to favorites ⭐' : 'Removed from favorites')
    } catch {}
  }

  return (
    <div style={{ width:176, flexShrink:0, borderRadius:'var(--r-lg)', overflow:'hidden', background:'#fff', border:'1px solid var(--border)', boxShadow:'var(--sh)', display:'flex', flexDirection:'column', transition:'transform .18s, box-shadow .18s', cursor:'default' }}
      onMouseEnter={e => { e.currentTarget.style.transform='translateY(-5px)'; e.currentTarget.style.boxShadow='0 10px 28px rgba(0,0,0,.13)' }}
      onMouseLeave={e => { e.currentTarget.style.transform=''; e.currentTarget.style.boxShadow='var(--sh)' }}
    >
      <div style={{ height:90, background:bg, display:'flex', alignItems:'center', justifyContent:'center', position:'relative', flexShrink:0 }}>
        <span style={{ fontSize:36, filter:'drop-shadow(0 2px 6px rgba(0,0,0,.3))' }}>{quiz.subject || '📚'}</span>
        <button onClick={handleFav}
          style={{ position:'absolute', top:6, right:6, width:26, height:26, borderRadius:13, background:'rgba(0,0,0,.28)', border:'none', cursor:'pointer', fontSize:13, color:fav?'#fbbf24':'#fff', display:'flex', alignItems:'center', justifyContent:'center', backdropFilter:'blur(4px)' }}>
          {fav ? '⭐' : '☆'}
        </button>
      </div>
      <div style={{ padding:'10px 12px 12px', flex:1, display:'flex', flexDirection:'column', gap:5 }}>
        <div style={{ fontWeight:700, fontSize:12, color:'var(--text)', lineHeight:1.35, display:'-webkit-box', WebkitLineClamp:2, WebkitBoxOrient:'vertical', overflow:'hidden' }}>
          {quiz.title}
        </div>
        <div style={{ fontSize:10, color:'var(--muted)', fontWeight:600 }}>
          {quiz.question_count ?? 0} Qs{quiz.plays > 0 ? ` · ${quiz.plays} plays` : ''}
        </div>
        <button className="btn btn-blue btn-sm" style={{ marginTop:'auto', fontSize:11, padding:'6px 0', width:'100%' }} onClick={handleUse} disabled={using}>
          {using ? '⏳ Copying…' : '+ Use This Quiz'}
        </button>
      </div>
    </div>
  )
}

/* ── Subject card for browse strip ─────────────────────── */
function SubjectBrowseCard({ subject, active, onClick }) {
  const emoji = subjectEmoji(subject)
  const bg    = cardGradient(subject)
  return (
    <button onClick={onClick} style={{
      flexShrink:0, width:96, padding:'12px 8px 10px', borderRadius:'var(--r-lg)', cursor:'pointer', transition:'all .18s',
      border:`2px solid ${active ? 'var(--blue)' : 'transparent'}`,
      background: active ? 'var(--blue-pale)' : '#fff',
      boxShadow: active ? '0 0 0 3px rgba(0,87,184,.15)' : 'var(--sh)',
      display:'flex', flexDirection:'column', alignItems:'center', gap:8,
    }}>
      <div style={{ width:48, height:48, borderRadius:12, background:bg, display:'flex', alignItems:'center', justifyContent:'center', fontSize:22, boxShadow:'0 3px 10px rgba(0,0,0,.14)' }}>
        {emoji}
      </div>
      <span style={{ fontSize:11, fontWeight:700, color: active ? 'var(--blue)' : 'var(--text)', textAlign:'center', lineHeight:1.2, wordBreak:'break-word' }}>
        {subject}
      </span>
    </button>
  )
}

/* ── Horizontal scroll row ──────────────────────────────── */
function ScrollRow({ title, items, loading, renderItem, emptyText }) {
  const rowRef = useRef(null)
  const scroll = (d) => rowRef.current?.scrollBy({ left: d * 210, behavior:'smooth' })

  return (
    <div>
      <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', marginBottom:12 }}>
        <div style={{ fontFamily:'var(--font-disp)', fontWeight:800, fontSize:15, color:'var(--text)' }}>{title}</div>
        {!loading && items.length > 4 && (
          <div style={{ display:'flex', gap:6 }}>
            <button onClick={() => scroll(-1)} style={{ width:28, height:28, borderRadius:'50%', border:'1.5px solid var(--border)', background:'#fff', cursor:'pointer', display:'flex', alignItems:'center', justifyContent:'center', fontSize:15 }}>‹</button>
            <button onClick={() => scroll(1)}  style={{ width:28, height:28, borderRadius:'50%', border:'1.5px solid var(--border)', background:'#fff', cursor:'pointer', display:'flex', alignItems:'center', justifyContent:'center', fontSize:15 }}>›</button>
          </div>
        )}
      </div>
      {loading ? (
        <div style={{ display:'flex', gap:14 }}>{[1,2,3,4].map(i => <SkeletonMini key={i} />)}</div>
      ) : items.length === 0 ? (
        <div style={{ fontSize:13, color:'var(--muted)', padding:'16px 0' }}>{emptyText}</div>
      ) : (
        <div ref={rowRef} style={{ display:'flex', gap:14, overflowX:'auto', paddingBottom:8, scrollbarWidth:'none', msOverflowStyle:'none' }}>
          {items.map(renderItem)}
        </div>
      )}
    </div>
  )
}

/* ── Quiz preview modal ─────────────────────────────────── */
function QuizPreviewModal({ quiz, onClose, canEdit = false, toast, onChanged }) {
  const [questions, setQuestions] = useState(null)
  const [loading,   setLoading]   = useState(true)
  const [error,     setError]     = useState('')
  const [deletingId, setDeletingId] = useState(null)
  const [changed,    setChanged]    = useState(false)

  useEffect(() => {
    // Owners read via the authenticated quiz endpoint so drafts (which aren't
    // public) load too; everyone else uses the public library preview endpoint.
    const req = canEdit
      ? api.get(`/quizzes/${quiz.id}/questions`)
      : api.get(`/library/${quiz.id}/questions`)
    req
      .then(({ data }) => setQuestions(data.questions || data.data || []))
      .catch(() => setError('Could not load questions for this quiz.'))
      .finally(() => setLoading(false))
  }, [quiz.id, canEdit])

  // Refresh the parent grid (to update the card's question count) only if
  // something was actually deleted.
  const close = () => { if (changed) onChanged?.(); onClose() }

  const handleDeleteQuestion = async (q) => {
    if (!window.confirm('Delete this question? This cannot be undone.')) return
    setDeletingId(q.id)
    try {
      await api.delete(`/quizzes/${quiz.id}/questions/${q.id}`)
      setQuestions(prev => (prev || []).filter(x => x.id !== q.id))
      setChanged(true)
      toast?.('Question deleted. 🗑')
    } catch {
      toast?.('Could not delete that question.')
    } finally {
      setDeletingId(null)
    }
  }

  const count = questions?.length ?? quiz.question_count ?? 0

  return (
    <div className="modal-ov" onClick={e => e.target === e.currentTarget && close()}>
      <div className="modal-box" style={{ maxWidth:660, maxHeight:'80vh', display:'flex', flexDirection:'column' }}>
        <div className="modal-title">📋 {quiz.title}</div>
        <div className="modal-sub" style={{ marginBottom:16 }}>
          {count} question{count === 1 ? '' : 's'}
          {quiz.author?.name && <span> · by <strong>{quiz.author.name}</strong></span>}
        </div>
        <div style={{ flex:1, overflowY:'auto', display:'flex', flexDirection:'column', gap:10 }}>
          {loading && (
            <div style={{ padding:'32px 0', textAlign:'center', color:'var(--muted)', fontSize:13 }}>Loading questions…</div>
          )}
          {error && (
            <div style={{ background:'#fee2e2', border:'1px solid #fca5a5', borderRadius:'var(--r)', padding:'12px 14px', color:'#dc2626', fontSize:13 }}>⚠️ {error}</div>
          )}
          {!loading && !error && questions?.length === 0 && (
            <div style={{ padding:'32px 0', textAlign:'center', color:'var(--muted)', fontSize:13 }}>
              No questions left in this quiz.
            </div>
          )}
          {questions?.map((q, i) => (
            <div key={q.id || i} style={{ background:'var(--bg2)', borderRadius:'var(--r)', padding:'12px 14px', border:'1px solid var(--border)' }}>
              <div style={{ display:'flex', alignItems:'center', gap:8, marginBottom:7 }}>
                <span style={{ fontSize:10, fontWeight:700, background:'var(--blue-pale)', color:'var(--blue)', borderRadius:100, padding:'1px 8px', whiteSpace:'nowrap' }}>
                  {TYPE_MAP[q.type]?.icon} {TYPE_MAP[q.type]?.label || q.type}
                </span>
                <span style={{ fontSize:11, color:'var(--muted)', fontWeight:600 }}>Q{i + 1}</span>
                {canEdit && (
                  <button onClick={() => handleDeleteQuestion(q)} disabled={deletingId === q.id}
                    title="Delete this question"
                    style={{ marginLeft:'auto', background:'#fee2e2', color:'#dc2626', border:'1px solid #fca5a5', borderRadius:8, padding:'2px 9px', fontSize:11, fontWeight:700, cursor: deletingId === q.id ? 'default' : 'pointer', whiteSpace:'nowrap' }}>
                    {deletingId === q.id ? '⏳' : '🗑 Delete'}
                  </button>
                )}
              </div>
              <div style={{ fontWeight:700, fontSize:13, color:'var(--text)', lineHeight:1.45, marginBottom:6 }}>{q.text}</div>
              {Array.isArray(q.options) && q.options.length > 0 && (
                <div style={{ display:'flex', flexWrap:'wrap', gap:5 }}>
                  {q.options.slice(0, 4).map((opt, oi) => {
                    const isCorrect = String(q.correct_answer) === String(oi)
                    return (
                      <span key={oi} style={{
                        fontSize:11, padding:'2px 10px', borderRadius:100, fontWeight: isCorrect ? 700 : 500,
                        background: isCorrect ? '#dcfce7' : 'rgba(0,0,0,.05)',
                        color:      isCorrect ? '#16a34a' : 'var(--muted)',
                        border:     `1px solid ${isCorrect ? '#86efac' : 'var(--border)'}`,
                      }}>
                        {isCorrect ? '✓ ' : ''}{opt}
                      </span>
                    )
                  })}
                </div>
              )}
            </div>
          ))}
        </div>
        <div style={{ marginTop:16, paddingTop:14, borderTop:'1px solid var(--border)' }}>
          <button className="btn btn-sm" style={{ background:'var(--bg2)', color:'var(--muted)', border:'1px solid var(--border)' }} onClick={close}>Close</button>
        </div>
      </div>
    </div>
  )
}

/* ── Discovery home ─────────────────────────────────────── */
function DiscoveryView({ subjects, trending, recent, discoverLoading, activeSubj, onSubjectClick, onBrowseAll, onSwitchToPlatforms, toast }) {
  return (
    <div style={{ display:'flex', flexDirection:'column', gap:28 }}>
      {/* Hero banner */}
      <div style={{
        background:'linear-gradient(135deg, #0057B8 0%, #003E85 55%, #001F5C 100%)',
        borderRadius:'var(--r-lg)', padding:'30px 32px',
        display:'flex', alignItems:'center', justifyContent:'space-between', gap:16, flexWrap:'wrap',
        position:'relative', overflow:'hidden',
      }}>
        <div style={{ position:'absolute', right:-16, bottom:-22, fontSize:140, opacity:.06, pointerEvents:'none', lineHeight:1 }}>📚</div>
        <div style={{ position:'absolute', left:'40%', top:-30, fontSize:100, opacity:.04, pointerEvents:'none' }}>🎓</div>
        <div style={{ position:'relative', zIndex:1, minWidth:0 }}>
          <div style={{ fontSize:11, fontWeight:700, color:'rgba(255,255,255,.6)', textTransform:'uppercase', letterSpacing:1.2, marginBottom:8 }}>🔭 Discover</div>
          <div style={{ fontFamily:'var(--font-disp)', fontWeight:900, fontSize:clamp(18,22), color:'#fff', marginBottom:10, lineHeight:1.2 }}>
            Ready-Made Quizzes for Every Lesson
          </div>
          <div style={{ fontSize:13, color:'rgba(255,255,255,.72)', lineHeight:1.55, maxWidth:420 }}>
            Browse thousands of quizzes by subject — copy to your library and launch a live session in seconds.
          </div>
        </div>
        <button className="btn"
          style={{ flexShrink:0, background:'#fff', color:'var(--blue)', fontWeight:800, fontSize:14, padding:'13px 28px', borderRadius:100, boxShadow:'0 4px 16px rgba(0,0,0,.25)', whiteSpace:'nowrap', zIndex:1, transition:'transform .15s' }}
          onClick={onBrowseAll}
          onMouseEnter={e => e.currentTarget.style.transform='scale(1.04)'}
          onMouseLeave={e => e.currentTarget.style.transform=''}>
          Browse All →
        </button>
      </div>

      {/* Subject browse */}
      {subjects.length > 0 && (
        <div>
          <div style={{ fontFamily:'var(--font-disp)', fontWeight:800, fontSize:15, color:'var(--text)', marginBottom:12 }}>📂 Browse by Subject</div>
          <div style={{ display:'flex', gap:10, overflowX:'auto', paddingBottom:8, scrollbarWidth:'none', msOverflowStyle:'none' }}>
            {subjects.map(s => (
              <SubjectBrowseCard key={s} subject={s} active={activeSubj === s} onClick={() => onSubjectClick(s)} />
            ))}
          </div>
        </div>
      )}

      {/* Trending */}
      <ScrollRow
        title="🔥 Trending Now"
        items={trending}
        loading={discoverLoading}
        emptyText="No trending quizzes yet — be the first to publish one!"
        renderItem={(q) => <MiniQuizCard key={q.id} quiz={q} toast={toast} />}
      />

      {/* Recent */}
      <ScrollRow
        title="🕒 Recently Added"
        items={recent}
        loading={discoverLoading}
        emptyText="No recent quizzes found."
        renderItem={(q) => <MiniQuizCard key={q.id} quiz={q} toast={toast} />}
      />

      {/* External platforms */}
      <div>
        <div style={{ fontFamily:'var(--font-disp)', fontWeight:800, fontSize:15, color:'var(--text)', marginBottom:12 }}>🌐 Browse External Platforms</div>
        <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fill,minmax(240px,1fr))', gap:12 }}>
          {PLATFORMS.map(p => (
            <div key={p.id} onClick={() => onSwitchToPlatforms(p.id)}
              style={{ background:'#fff', borderRadius:'var(--r-lg)', padding:'16px 20px', cursor:'pointer', border:`1px solid var(--border)`, boxShadow:'var(--sh)', display:'flex', gap:14, alignItems:'flex-start', transition:'all .18s' }}
              onMouseEnter={e => { e.currentTarget.style.transform='translateY(-3px)'; e.currentTarget.style.boxShadow='0 6px 20px rgba(0,0,0,.1)'; e.currentTarget.style.borderColor=p.color }}
              onMouseLeave={e => { e.currentTarget.style.transform=''; e.currentTarget.style.boxShadow='var(--sh)'; e.currentTarget.style.borderColor='var(--border)' }}>
              <div style={{ width:42, height:42, borderRadius:11, background:`${p.color}14`, border:`2px solid ${p.color}33`, display:'flex', alignItems:'center', justifyContent:'center', fontSize:20, flexShrink:0 }}>
                {p.emoji}
              </div>
              <div>
                <div style={{ fontFamily:'var(--font-disp)', fontWeight:800, fontSize:14, color:'var(--text)', marginBottom:3 }}>{p.name}</div>
                <div style={{ fontSize:12, color:'var(--muted)', lineHeight:1.4 }}>{p.desc}</div>
                <div style={{ fontSize:11, color:p.color, fontWeight:700, marginTop:5 }}>Browse & Import →</div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

// Tiny helper to avoid template literals inside inline styles
function clamp(min, preferred) { return `clamp(${min}px, 3vw, ${preferred}px)` }

/* ── Full quiz card (grid view) ─────────────────────────── */
function QuizCard({ quiz, tab, onFavorite, onDeleteQuiz, onEditQuiz, onQuestionsChanged, currentUserId, toast }) {
  const [fav,         setFav]         = useState(quiz.is_favorited || false)
  const [using,       setUsing]       = useState(false)
  const [deleting,    setDeleting]    = useState(false)
  const [showPreview, setShowPreview] = useState(false)

  const isOwner = currentUserId && quiz.author?.id === currentUserId

  const handleFav = async () => {
    try {
      const { data } = await api.post(`/library/${quiz.id}/favorite`)
      setFav(data.favorited)
      toast?.(data.favorited ? 'Added to favorites ⭐' : 'Removed from favorites')
      onFavorite?.(quiz.id, data.favorited)
    } catch { toast?.('Failed to update favorites.') }
  }

  const handleUse = async () => {
    setUsing(true)
    try {
      await api.post(`/library/${quiz.id}/use`)
      toast?.(`"${quiz.title}" copied to your quizzes! ✅`)
    } catch { toast?.('Failed to copy quiz.') }
    finally { setUsing(false) }
  }

  const handleDelete = async () => {
    if (!window.confirm(`Delete "${quiz.title}"? This cannot be undone.`)) return
    setDeleting(true)
    try {
      await api.delete(`/quizzes/${quiz.id}`)
      toast?.(`"${quiz.title}" deleted.`)
      onDeleteQuiz?.(quiz.id)
    } catch { toast?.('Failed to delete quiz.') }
    finally { setDeleting(false) }
  }

  const types = quiz.question_types || []
  const plays = quiz.plays || 0

  return (
    <div className="lib-card">
      <div style={{ display:'flex', alignItems:'flex-start', justifyContent:'space-between', gap:8 }}>
        <div style={{ display:'flex', alignItems:'center', gap:8 }}>
          <div style={{ width:40, height:40, borderRadius:10, background:cardGradient(quiz.title), display:'flex', alignItems:'center', justifyContent:'center', fontSize:20, flexShrink:0 }}>
            {quiz.subject || '📚'}
          </div>
          <div>
            <div className="lib-title" style={{ marginBottom:2 }}>{quiz.title}</div>
            {quiz.author && (
              <div style={{ fontSize:11, color:'var(--muted)' }}>
                by <strong>{quiz.author.name}</strong>
                {quiz.author.institution && ` · ${quiz.author.institution}`}
              </div>
            )}
          </div>
        </div>
        <button onClick={handleFav} title={fav ? 'Remove from favorites' : 'Save to favorites'}
          style={{ background:'none', border:'none', cursor:'pointer', fontSize:18, color:fav?'#f59e0b':'var(--muted)', flexShrink:0, padding:4, transition:'all .15s' }}>
          {fav ? '⭐' : '☆'}
        </button>
      </div>

      <div style={{ display:'flex', flexWrap:'wrap', gap:5 }}>
        <span className="lib-tag">{quiz.question_count ?? 0} questions</span>
        {plays > 0 && <span className="lib-tag gold">▶ {plays} plays</span>}
        {quiz.is_draft && <span className="lib-tag" style={{ background:'#fef9c3', color:'#a16207' }}>Draft</span>}
      </div>

      {types.length > 0 && (
        <div style={{ display:'flex', flexWrap:'wrap', gap:4 }}>
          {types.slice(0,4).map(type => {
            const m = TYPE_MAP[type]
            return m ? (
              <span key={type} style={{ display:'inline-flex', alignItems:'center', gap:3, background:'var(--bg2)', border:'1px solid var(--border)', borderRadius:100, padding:'2px 8px', fontSize:10, fontWeight:700, color:'var(--text)', whiteSpace:'nowrap' }}>
                {m.icon} {m.label}
              </span>
            ) : null
          })}
          {types.length > 4 && <span style={{ fontSize:10, color:'var(--muted)', fontWeight:700, padding:'2px 4px' }}>+{types.length-4} more</span>}
        </div>
      )}

      <div style={{ display:'flex', gap:8, marginTop:'auto', flexWrap:'wrap' }}>
        {/* View Questions — available on all tabs for public quizzes */}
        {(tab === 'public' || tab === 'favorites') && (
          <button className="btn btn-sm" style={{ background:'var(--bg2)', border:'1px solid var(--border)', color:'var(--text)' }}
            onClick={() => setShowPreview(true)} title="Preview questions">
            👁 View
          </button>
        )}

        {tab === 'public' && (
          <>
            <button className="btn btn-blue btn-sm" style={{ flex:1 }} onClick={handleUse} disabled={using}>
              {using ? '⏳ Copying…' : '+ Use This Quiz'}
            </button>
            {isOwner && (
              <button className="btn btn-sm" style={{ background:'#fee2e2', color:'#dc2626', border:'1px solid #fca5a5', flexShrink:0 }}
                onClick={handleDelete} disabled={deleting} title="Delete this quiz">
                {deleting ? '⏳' : '🗑'}
              </button>
            )}
          </>
        )}
        {tab === 'favorites' && (
          <>
            {quiz.is_public && (
              <button className="btn btn-blue btn-sm" style={{ flex:1 }} onClick={handleUse} disabled={using}>
                {using ? '⏳ Copying…' : '+ Use This Quiz'}
              </button>
            )}
            <button className="btn btn-sm" style={{ flex: quiz.is_public ? 0 : 1, background:'var(--bg2)', color:'var(--muted)', border:'1px solid var(--border)' }} onClick={handleFav}>
              ☆ Remove
            </button>
          </>
        )}
        {tab === 'drafts' && (
          <>
            <button className="btn btn-sm" style={{ background:'var(--bg2)', border:'1px solid var(--border)', color:'var(--text)' }}
              onClick={() => setShowPreview(true)} title="Preview questions">
              👁 View
            </button>
            <button className="btn btn-blue btn-sm" style={{ flex:1 }} onClick={() => onEditQuiz?.(quiz)}>✏ Edit</button>
            <button className="btn btn-sm" style={{ background:'#fee2e2', color:'#dc2626', border:'1px solid #fca5a5', flexShrink:0 }}
              onClick={handleDelete} disabled={deleting} title="Delete draft">
              {deleting ? '⏳' : '🗑'}
            </button>
          </>
        )}
      </div>

      {showPreview && (
        <QuizPreviewModal
          quiz={quiz}
          canEdit={tab === 'drafts' || isOwner}
          toast={toast}
          onChanged={() => onQuestionsChanged?.(quiz)}
          onClose={() => setShowPreview(false)}
        />
      )}
    </div>
  )
}

/* ── External question card ─────────────────────────────── */
function ExtQuestionCard({ q, idx, checked, onToggle }) {
  const dc = DIFFICULTY_COLORS[q.difficulty] || DIFFICULTY_COLORS.medium
  const allOpts = [q.correct_answer, ...q.incorrect_answers]

  return (
    <div onClick={() => onToggle(idx)}
      style={{ background: checked ? 'rgba(0,87,184,.04)' : '#fff', border:`2px solid ${checked ? 'var(--blue)' : 'var(--border)'}`, borderRadius:'var(--r-lg)', padding:'14px 16px', cursor:'pointer', transition:'all .15s', display:'flex', gap:12, alignItems:'flex-start' }}>
      <div style={{ width:22, height:22, borderRadius:6, border:`2px solid ${checked ? 'var(--blue)' : 'var(--border)'}`, background: checked ? 'var(--blue)' : '#fff', flexShrink:0, marginTop:1, display:'flex', alignItems:'center', justifyContent:'center', color:'#fff', fontSize:13, fontWeight:800, transition:'all .15s' }}>
        {checked ? '✓' : ''}
      </div>
      <div style={{ flex:1, minWidth:0 }}>
        <div style={{ fontWeight:700, fontSize:13, color:'var(--text)', marginBottom:6, lineHeight:1.4 }}>
          {idx + 1}. {q.text}
        </div>
        <div style={{ display:'flex', flexWrap:'wrap', gap:5, marginBottom:6 }}>
          {allOpts.slice(0,4).map((opt, i) => (
            <span key={i} style={{ fontSize:11, fontWeight:600, background: opt===q.correct_answer ? '#dcfce7' : 'var(--bg2)', color: opt===q.correct_answer ? '#16a34a' : 'var(--muted)', border:`1px solid ${opt===q.correct_answer ? '#86efac' : 'var(--border)'}`, borderRadius:100, padding:'2px 8px', whiteSpace:'nowrap', overflow:'hidden', maxWidth:160, textOverflow:'ellipsis' }}>
              {opt===q.correct_answer ? '✓ ' : ''}{opt}
            </span>
          ))}
        </div>
        <div style={{ display:'flex', gap:6 }}>
          {q.category && <span style={{ fontSize:10, fontWeight:700, background:'var(--blue-pale)', color:'var(--blue)', borderRadius:100, padding:'1px 7px' }}>{q.category}</span>}
          <span style={{ fontSize:10, fontWeight:700, background:dc.bg, color:dc.col, borderRadius:100, padding:'1px 7px' }}>{q.difficulty}</span>
        </div>
      </div>
    </div>
  )
}

/* ── Import modal ───────────────────────────────────────── */
function ImportModal({ selected, onImport, onClose }) {
  const [title,   setTitle]   = useState('')
  const [subject, setSubject] = useState('')
  const [loading, setLoading] = useState(false)

  const handleImport = async () => {
    if (!title.trim()) return
    setLoading(true)
    try {
      await onImport({ title: title.trim(), subject: subject.trim(), questions: selected })
      onClose()
    } finally { setLoading(false) }
  }

  return (
    <div className="modal-ov" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="modal-box" style={{ maxWidth:460 }}>
        <div className="modal-title">📥 Import {selected.length} Question{selected.length !== 1 ? 's' : ''}</div>
        <div className="modal-sub">These will be saved as a new MCQ quiz in your library.</div>
        <div style={{ display:'flex', flexDirection:'column', gap:12 }}>
          <div>
            <label style={{ fontSize:12, fontWeight:700, color:'var(--muted)', display:'block', marginBottom:4 }}>QUIZ TITLE *</label>
            <input className="input" style={{ width:'100%' }} placeholder="e.g. Science Trivia — Grade 10" value={title} onChange={e => setTitle(e.target.value)} autoFocus />
          </div>
          <div>
            <label style={{ fontSize:12, fontWeight:700, color:'var(--muted)', display:'block', marginBottom:4 }}>SUBJECT / CATEGORY (optional)</label>
            <input className="input" style={{ width:'100%' }} placeholder="e.g. Science, History, Math…" value={subject} onChange={e => setSubject(e.target.value)} />
          </div>
        </div>
        <div className="modal-actions" style={{ marginTop:20 }}>
          <button className="btn btn-primary btn-full" onClick={handleImport} disabled={!title.trim() || loading}>
            {loading ? '⏳ Importing…' : '📥 Import to My Library'}
          </button>
          <button className="btn btn-sm" style={{ background:'var(--bg2)', color:'var(--muted)', border:'1px solid var(--border)' }} onClick={onClose}>Cancel</button>
        </div>
      </div>
    </div>
  )
}

/* ══════════════════════════════════════════════════════════
   MAIN
══════════════════════════════════════════════════════════ */
const getCurrentUserId = () => {
  try { return JSON.parse(localStorage.getItem('qp_user') || '{}')?.id ?? null } catch { return null }
}

export default function LibraryPage({ toast, onEditQuiz }) {
  const currentUserId = getCurrentUserId()
  const [tab,      setTab]      = useState('public')
  const [search,   setSearch]   = useState('')
  const [quizzes,  setQuizzes]  = useState([])
  const [loading,  setLoading]  = useState(false)
  const [page,     setPage]     = useState(1)
  const [lastPage, setLastPage] = useState(1)
  const [showGrid, setShowGrid] = useState(false)   // exit discovery mode explicitly

  /* Filters */
  const [subjects,   setSubjects]   = useState([])
  const [activeSubj, setActiveSubj] = useState('')
  const [activeSort, setActiveSort] = useState('newest')
  const [activeType, setActiveType] = useState('')

  /* Discovery data */
  const [trending,        setTrending]        = useState([])
  const [recent,          setRecent]          = useState([])
  const [discoverLoading, setDiscoverLoading] = useState(false)

  /* External platforms */
  const [platform,    setPlatform]    = useState('opentdb')
  const [categories,  setCategories]  = useState([])
  const [catLoading,  setCatLoading]  = useState(false)
  const [selCategory, setSelCategory] = useState('')
  const [difficulty,  setDifficulty]  = useState('')
  const [extQuery,    setExtQuery]    = useState('')
  const [extResults,  setExtResults]  = useState([])
  const [extLoading,  setExtLoading]  = useState(false)
  const [extError,    setExtError]    = useState('')
  const [hasSearched, setHasSearched] = useState(false)
  const [checked,     setChecked]     = useState(new Set())
  const [showImport,  setShowImport]  = useState(false)
  const searchRef = useRef(null)

  // Discovery mode: public tab + no active filters + user hasn't explicitly requested grid
  const isDiscovery = tab === 'public' && !showGrid && !search.trim() && !activeSubj && !activeType

  /* ── Load quiz grid ─────────────────────────────────────── */
  const loadQuizzes = useCallback(async (t = tab, p = 1, q = search, subj = activeSubj, sort = activeSort, type = activeType) => {
    setLoading(true)
    try {
      const endpoint = t === 'favorites' ? '/library/favorites' : t === 'drafts' ? '/library/drafts' : '/library/public'
      const params = { page: p }
      if (q.trim()) params.search  = q.trim()
      if (subj)     params.subject = subj
      if (sort)     params.sort    = sort
      if (type)     params.type    = type
      const { data } = await api.get(endpoint, { params })
      const rows = data.data || []
      setQuizzes(p === 1 ? rows : prev => [...prev, ...rows])
      setLastPage(data.meta?.last_page || data.last_page || 1)
      setPage(p)
    } catch { toast?.('Failed to load quizzes.') }
    finally { setLoading(false) }
  }, [tab, search, activeSubj, activeSort, activeType, toast])

  /* ── Load discovery data (trending + recent) ────────────── */
  const loadDiscovery = useCallback(async () => {
    setDiscoverLoading(true)
    try {
      const [tRes, rRes] = await Promise.all([
        api.get('/library/public', { params: { sort: 'most_played', page: 1 } }),
        api.get('/library/public', { params: { sort: 'newest',      page: 1 } }),
      ])
      setTrending((tRes.data.data || []).slice(0, 10))
      setRecent((rRes.data.data   || []).slice(0, 10))
    } catch {}
    finally { setDiscoverLoading(false) }
  }, [])

  /* ── Load subjects once ─────────────────────────────────── */
  useEffect(() => {
    api.get('/library/subjects').then(({ data }) => setSubjects(data || [])).catch(() => {})
  }, [])

  /* ── On tab change ──────────────────────────────────────── */
  useEffect(() => {
    if (tab === 'platforms') return
    if (tab === 'public') { loadDiscovery(); return }
    loadQuizzes(tab, 1, search, activeSubj, activeSort, activeType)
  }, [tab])

  /* ── External platform categories ──────────────────────── */
  useEffect(() => {
    if (tab !== 'platforms') return
    setCatLoading(true); setCategories([]); setSelCategory(''); setExtResults([]); setExtError(''); setHasSearched(false); setChecked(new Set())
    api.get('/library/platform-categories', { params: { platform } })
      .then(({ data }) => setCategories(data || []))
      .catch(() => {})
      .finally(() => setCatLoading(false))
  }, [platform, tab])

  /* ── Switch tab ─────────────────────────────────────────── */
  const switchTab = (t) => {
    setTab(t); setSearch(''); setQuizzes([]); setActiveSubj(''); setActiveType(''); setActiveSort('newest'); setShowGrid(false)
    if (t !== 'platforms') loadQuizzes(t, 1, '', '', 'newest', '')
  }

  /* ── Switch to a specific platform from discovery ──────── */
  const handleSwitchToPlatforms = (platformId) => {
    setPlatform(platformId)
    switchTab('platforms')
  }

  /* ── Discovery actions ──────────────────────────────────── */
  const handleBrowseAll = () => {
    setActiveType(''); setActiveSubj(''); setShowGrid(true)
    loadQuizzes(tab, 1, '', '', activeSort, '')
  }

  const handleSubjectFromDiscovery = (subj) => {
    setActiveSubj(subj); setActiveType(''); setShowGrid(true)
    loadQuizzes(tab, 1, '', subj, activeSort, '')
  }

  /* ── Search / filter handlers ───────────────────────────── */
  const handleSearch = () => {
    setShowGrid(true)
    loadQuizzes(tab, 1, search, activeSubj, activeSort, activeType)
  }

  /* ── External search ────────────────────────────────────── */
  const runExtSearch = async () => {
    setExtLoading(true); setExtError(''); setExtResults([]); setChecked(new Set()); setHasSearched(true)
    try {
      const { data } = await api.get('/library/platform-search', {
        params: { platform, category: selCategory || undefined, difficulty: difficulty || undefined, q: extQuery || undefined, amount: 15 },
      })
      if (data?.error) { setExtError(data.error); setExtResults([]) }
      else             { setExtResults(Array.isArray(data?.results) ? data.results : []) }
    } catch (err) {
      setExtError(err.response?.data?.error || 'Search failed. Check your connection.')
    } finally { setExtLoading(false) }
  }

  const toggleCheck  = (idx) => setChecked(prev => { const n = new Set(prev); n.has(idx) ? n.delete(idx) : n.add(idx); return n })
  const toggleAll    = () => checked.size === extResults.length ? setChecked(new Set()) : setChecked(new Set(extResults.map((_,i) => i)))

  const handleImport = async ({ title, subject, questions }) => {
    try {
      const { data } = await api.post('/library/import-external', { title, subject, questions })
      toast?.(`✅ Imported "${title}" — ${data.question_count} questions added to your library!`)
      setChecked(new Set())
    } catch { toast?.('Import failed. Please try again.') }
  }

  const handleFavUpdate  = (quizId, isFav)  => { if (tab === 'favorites' && !isFav) setQuizzes(prev => prev.filter(q => q.id !== quizId)) }
  const handleDeleteQuiz = (quizId)          => setQuizzes(prev => prev.filter(q => q.id !== quizId))
  const selectedQuestions = [...checked].map(i => extResults[i])

  const TABS = [
    { id:'public',    label:'🌐 Public Quizzes' },
    { id:'favorites', label:'⭐ Favorites' },
    { id:'drafts',    label:'✏️ Drafts' },
    { id:'platforms', label:'🔗 Other Platforms' },
  ]

  return (
    <>
      {/* Header */}
      <div className="dash-page-header fade-up">
        <div>
          <div className="dash-page-title">Quiz Library</div>
          <div className="dash-page-sub">Discover quizzes from other teachers · search external platforms · manage your collection</div>
        </div>
      </div>

      {/* Tab bar */}
      <div style={{ display:'flex', gap:4, background:'var(--bg2)', borderRadius:'var(--r)', padding:4, width:'fit-content', flexWrap:'wrap' }} className="fade-up">
        {TABS.map(t => (
          <button key={t.id} onClick={() => switchTab(t.id)}
            style={{ padding:'9px 18px', borderRadius:'var(--r-sm)', border:'none', cursor:'pointer', fontFamily:'var(--font-disp)', fontWeight:700, fontSize:13, transition:'all .18s', background: tab===t.id ? '#fff' : 'transparent', color: tab===t.id ? 'var(--blue)' : 'var(--muted)', boxShadow: tab===t.id ? 'var(--sh)' : 'none', whiteSpace:'nowrap' }}>
            {t.label}
          </button>
        ))}
      </div>

      {/* ══ DISCOVERY VIEW (public tab, no search/filter active) ══ */}
      {tab === 'public' && isDiscovery && (
        <div className="fade-up">
          <DiscoveryView
            subjects={subjects}
            trending={trending}
            recent={recent}
            discoverLoading={discoverLoading}
            activeSubj={activeSubj}
            onSubjectClick={handleSubjectFromDiscovery}
            onBrowseAll={handleBrowseAll}
            onSwitchToPlatforms={handleSwitchToPlatforms}
            toast={toast}
          />
        </div>
      )}

      {/* ══ GRID VIEW (public tab searching, or favorites/drafts) ══ */}
      {tab !== 'platforms' && !isDiscovery && (
        <>
          {/* Search + sort */}
          <div style={{ display:'flex', gap:10, flexWrap:'wrap', alignItems:'center' }} className="fade-up">
            <div style={{ position:'relative', flex:'1 1 220px', maxWidth:340 }}>
              <input ref={searchRef} className="input" style={{ width:'100%', paddingLeft:36, borderRadius:100 }}
                placeholder="🔍 Search title, subject, description…" value={search}
                onChange={e => setSearch(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && handleSearch()} />
              <span style={{ position:'absolute', left:13, top:'50%', transform:'translateY(-50%)', fontSize:14, pointerEvents:'none' }}>🔍</span>
            </div>
            <button className="btn btn-blue btn-sm" onClick={handleSearch}>Search</button>
            {(activeSubj || activeType || search.trim() || showGrid) && (
              <button className="btn btn-sm" style={{ background:'var(--bg2)', color:'var(--muted)', border:'1px solid var(--border)' }}
                onClick={() => { setSearch(''); setActiveSubj(''); setActiveType(''); setShowGrid(false); setQuizzes([]) }}>
                ✕ Clear filters
              </button>
            )}
            {tab === 'public' && (
              <div style={{ display:'flex', gap:6, marginLeft:'auto' }}>
                {SORT_OPTIONS.map(s => (
                  <button key={s.id} onClick={() => { setActiveSort(s.id); loadQuizzes(tab, 1, search, activeSubj, s.id, activeType) }}
                    style={{ padding:'7px 14px', borderRadius:100, border:'none', cursor:'pointer', fontFamily:'var(--font-disp)', fontWeight:700, fontSize:12, transition:'all .15s', background: activeSort===s.id ? 'var(--blue)' : 'var(--bg2)', color: activeSort===s.id ? '#fff' : 'var(--muted)' }}>
                    {s.label}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Subject chips */}
          {tab === 'public' && subjects.length > 0 && (
            <div style={{ display:'flex', flexWrap:'wrap', gap:6 }} className="fade-up">
              <button onClick={() => { setActiveSubj(''); loadQuizzes(tab, 1, search, '', activeSort, activeType) }}
                style={{ padding:'5px 14px', borderRadius:100, border:'1.5px solid var(--border)', cursor:'pointer', fontWeight:700, fontSize:12, transition:'all .15s', background: activeSubj==='' ? 'var(--blue)' : '#fff', color: activeSubj==='' ? '#fff' : 'var(--muted)' }}>
                All
              </button>
              {subjects.map(s => (
                <button key={s} onClick={() => { setActiveSubj(s); loadQuizzes(tab, 1, search, s, activeSort, activeType) }}
                  style={{ padding:'5px 14px', borderRadius:100, border:'1.5px solid var(--border)', cursor:'pointer', fontWeight:700, fontSize:12, transition:'all .15s', background: activeSubj===s ? 'var(--blue)' : '#fff', color: activeSubj===s ? '#fff' : 'var(--text)' }}>
                  {s}
                </button>
              ))}
            </div>
          )}

          {/* Type chips */}
          {tab === 'public' && (
            <div style={{ display:'flex', flexWrap:'wrap', gap:5 }} className="fade-up">
              <span style={{ fontSize:11, fontWeight:700, color:'var(--muted)', alignSelf:'center', marginRight:4 }}>TYPE:</span>
              {[{ id:'', label:'Any' }, ...ALL_TYPES.slice(0,8)].map(t => (
                <button key={t.id} onClick={() => { setActiveType(t.id); loadQuizzes(tab, 1, search, activeSubj, activeSort, t.id) }}
                  style={{ padding:'4px 12px', borderRadius:100, border:`1.5px solid ${activeType===t.id ? 'var(--blue)' : 'var(--border)'}`, cursor:'pointer', fontWeight:700, fontSize:11, transition:'all .15s', background: activeType===t.id ? 'var(--blue-pale)' : '#fff', color: activeType===t.id ? 'var(--blue)' : 'var(--muted)' }}>
                  {t.icon ? `${t.icon} ` : ''}{t.label || 'Any'}
                </button>
              ))}
            </div>
          )}

          {/* Grid */}
          {loading && quizzes.length === 0 ? (
            <div className="lib-grid">{[1,2,3,4,5,6].map(i => <SkeletonCard key={i} />)}</div>
          ) : quizzes.length === 0 ? (
            <div style={{ textAlign:'center', padding:'56px 20px', background:'#fff', borderRadius:'var(--r-lg)', border:'1px solid var(--border)' }} className="fade-up">
              <div style={{ fontSize:52, marginBottom:12 }}>{tab==='favorites' ? '⭐' : tab==='drafts' ? '✏️' : '🌐'}</div>
              <div style={{ fontFamily:'var(--font-disp)', fontSize:17, fontWeight:800, color:'var(--text)', marginBottom:6 }}>
                {tab==='public' ? 'No quizzes found' : tab==='favorites' ? 'No favorites yet' : 'No drafts yet'}
              </div>
              <div style={{ fontSize:13, color:'var(--muted)' }}>
                {tab==='public' ? 'Try a different search or clear the filters.' : tab==='favorites' ? 'Star a public quiz to save it here.' : 'Save a quiz as draft to see it here.'}
              </div>
            </div>
          ) : (
            <div className="lib-grid fade-up">
              {quizzes.map(q => (
                <QuizCard key={q.id} quiz={q} tab={tab} toast={toast}
                  onFavorite={handleFavUpdate}
                  onDeleteQuiz={handleDeleteQuiz}
                  onEditQuiz={onEditQuiz}
                  onQuestionsChanged={() => loadQuizzes(tab, 1, search, activeSubj, activeSort, activeType)}
                  currentUserId={currentUserId}
                />
              ))}
            </div>
          )}

          {page < lastPage && !loading && (
            <div style={{ textAlign:'center' }}>
              <button className="btn btn-sm" style={{ background:'var(--bg2)', color:'var(--muted)', border:'1px solid var(--border)' }}
                onClick={() => loadQuizzes(tab, page+1, search, activeSubj, activeSort, activeType)}>
                Load more
              </button>
            </div>
          )}
          {loading && quizzes.length > 0 && (
            <div style={{ textAlign:'center', color:'var(--muted)', fontSize:13 }}>Loading…</div>
          )}
        </>
      )}

      {/* ══ EXTERNAL PLATFORMS ══ */}
      {tab === 'platforms' && (
        <>
          <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fill,minmax(260px,1fr))', gap:14 }} className="fade-up">
            {PLATFORMS.map(p => (
              <div key={p.id} onClick={() => setPlatform(p.id)}
                style={{ background:'#fff', borderRadius:'var(--r-lg)', padding:'16px 20px', border:`2px solid ${platform===p.id ? p.color : 'var(--border)'}`, boxShadow: platform===p.id ? `0 4px 20px ${p.color}28` : 'var(--sh)', cursor:'pointer', transition:'all .2s', display:'flex', gap:14, alignItems:'flex-start' }}>
                <div style={{ width:44, height:44, borderRadius:12, flexShrink:0, background:`${p.color}14`, display:'flex', alignItems:'center', justifyContent:'center', fontSize:22, border: platform===p.id ? `2px solid ${p.color}44` : '2px solid transparent' }}>
                  {p.emoji}
                </div>
                <div>
                  <div style={{ fontFamily:'var(--font-disp)', fontWeight:800, fontSize:14, color:'var(--text)', marginBottom:3 }}>
                    {p.name}
                    {platform===p.id && <span style={{ marginLeft:6, fontSize:11, background:p.color, color:'#fff', padding:'1px 7px', borderRadius:100 }}>Selected</span>}
                  </div>
                  <div style={{ fontSize:12, color:'var(--muted)', lineHeight:1.4 }}>{p.desc}</div>
                  <div style={{ fontSize:10, color:p.color, fontWeight:700, marginTop:4 }}>{p.url}</div>
                </div>
              </div>
            ))}
          </div>

          <div className="dash-panel fade-up" style={{ padding:20, display:'flex', flexDirection:'column', gap:14 }}>
            <div style={{ fontFamily:'var(--font-disp)', fontWeight:800, fontSize:15, color:'var(--text)' }}>
              🔍 Search {PLATFORMS.find(p2 => p2.id === platform)?.name}
            </div>
            <div style={{ display:'flex', flexWrap:'wrap', gap:10 }}>
              <div style={{ flex:'1 1 180px', minWidth:0 }}>
                <label style={{ fontSize:11, fontWeight:700, color:'var(--muted)', display:'block', marginBottom:4 }}>CATEGORY</label>
                <select className="input" value={selCategory} onChange={e => setSelCategory(e.target.value)} style={{ width:'100%', borderRadius:'var(--r-sm)' }}>
                  <option value="">Any category</option>
                  {catLoading ? <option disabled>Loading…</option> : categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </div>
              <div style={{ flex:'1 1 140px', minWidth:0 }}>
                <label style={{ fontSize:11, fontWeight:700, color:'var(--muted)', display:'block', marginBottom:4 }}>DIFFICULTY</label>
                <select className="input" value={difficulty} onChange={e => setDifficulty(e.target.value)} style={{ width:'100%', borderRadius:'var(--r-sm)' }}>
                  <option value="">Any</option>
                  <option value="easy">Easy</option>
                  <option value="medium">Medium</option>
                  <option value="hard">Hard</option>
                </select>
              </div>
              {platform === 'trivia-api' && (
                <div style={{ flex:'1 1 200px', minWidth:0 }}>
                  <label style={{ fontSize:11, fontWeight:700, color:'var(--muted)', display:'block', marginBottom:4 }}>KEYWORD / TAG</label>
                  <input className="input" style={{ width:'100%', borderRadius:'var(--r-sm)' }} placeholder="e.g. photosynthesis, python…" value={extQuery} onChange={e => setExtQuery(e.target.value)} onKeyDown={e => e.key==='Enter' && runExtSearch()} />
                </div>
              )}
              <div style={{ display:'flex', alignItems:'flex-end', flex:'0 0 auto' }}>
                <button className="btn btn-primary" onClick={runExtSearch} disabled={extLoading} style={{ padding:'10px 24px', borderRadius:'var(--r-sm)', minWidth:120 }}>
                  {extLoading ? '⏳ Searching…' : '🔍 Search'}
                </button>
              </div>
            </div>
          </div>

          {extError && (
            <div style={{ background:'#fee2e2', border:'1px solid #fca5a5', borderRadius:'var(--r-lg)', padding:'14px 18px', color:'#dc2626', fontWeight:600, fontSize:13 }}>
              ⚠️ {extError}
            </div>
          )}

          {extResults.length > 0 && (
            <>
              <div style={{ display:'flex', alignItems:'center', gap:12, flexWrap:'wrap' }}>
                <div style={{ fontFamily:'var(--font-disp)', fontWeight:800, fontSize:14, color:'var(--text)', flex:1 }}>{extResults.length} questions found</div>
                <button onClick={toggleAll} style={{ padding:'6px 14px', borderRadius:100, border:'1.5px solid var(--border)', cursor:'pointer', fontWeight:700, fontSize:12, background:'#fff', color:'var(--text)', transition:'all .15s' }}>
                  {checked.size === extResults.length ? 'Deselect All' : 'Select All'}
                </button>
                <span style={{ fontSize:12, color:'var(--muted)', fontWeight:600 }}>{checked.size} selected</span>
                {checked.size > 0 && (
                  <button className="btn btn-primary btn-sm" onClick={() => setShowImport(true)}>
                    📥 Import {checked.size} Question{checked.size !== 1 ? 's' : ''}
                  </button>
                )}
              </div>
              <div style={{ display:'flex', flexDirection:'column', gap:8 }}>
                {extResults.map((q, i) => <ExtQuestionCard key={i} q={q} idx={i} checked={checked.has(i)} onToggle={toggleCheck} />)}
              </div>
              {checked.size > 0 && (
                <div style={{ position:'sticky', bottom:16, zIndex:30, display:'flex', justifyContent:'center' }}>
                  <button className="btn btn-primary" onClick={() => setShowImport(true)} style={{ padding:'14px 36px', borderRadius:100, fontSize:15, boxShadow:'0 8px 32px rgba(0,87,184,.35)' }}>
                    📥 Import {checked.size} Selected Question{checked.size !== 1 ? 's' : ''}
                  </button>
                </div>
              )}
            </>
          )}

          {!extLoading && extResults.length === 0 && !extError && !hasSearched && (
            <div style={{ textAlign:'center', padding:'56px 20px', background:'#fff', borderRadius:'var(--r-lg)', border:'1px solid var(--border)' }}>
              <div style={{ fontSize:52, marginBottom:12 }}>🔗</div>
              <div style={{ fontFamily:'var(--font-disp)', fontSize:17, fontWeight:800, color:'var(--text)', marginBottom:6 }}>Search an external platform</div>
              <div style={{ fontSize:13, color:'var(--muted)' }}>Select a category and click Search to browse trivia questions from {PLATFORMS.find(p2 => p2.id === platform)?.name}.</div>
            </div>
          )}
          {!extLoading && extResults.length === 0 && !extError && hasSearched && (
            <div style={{ textAlign:'center', padding:'56px 20px', background:'#fff', borderRadius:'var(--r-lg)', border:'1px solid var(--border)' }}>
              <div style={{ fontSize:52, marginBottom:12 }}>🤷</div>
              <div style={{ fontFamily:'var(--font-disp)', fontSize:17, fontWeight:800, color:'var(--text)', marginBottom:6 }}>No questions found</div>
              <div style={{ fontSize:13, color:'var(--muted)' }}>Try a different category, difficulty, or keyword.</div>
            </div>
          )}
        </>
      )}

      {showImport && (
        <ImportModal selected={selectedQuestions} onImport={handleImport} onClose={() => setShowImport(false)} />
      )}
    </>
  )
}
