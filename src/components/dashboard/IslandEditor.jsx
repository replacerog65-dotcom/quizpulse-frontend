import { useEffect, useRef, useState } from 'react'
import { ISLAND_MAPS, ALL_TYPES, TYPE_LABEL, TYPE_ICON, makeQuestion } from '../../utils/quizData'
import { questionToApi, apiQuestionToUi } from '../../utils/questionTransforms'
import { createIsland, updateIsland, getIslandAdmin, generateLevelQuestions } from '../../utils/gameSession'
import QuestionEditor from './QuestionEditors'
import { MediaZone, MediaPickerModal } from './MediaPickerModal'
import api from '../../lib/api'

/* Dark panel so the (light-on-dark) shared QuestionEditor renders legibly. */
const Q_PANEL = { background: 'linear-gradient(165deg,#0b2740,#123a5c)', borderRadius: 14, padding: 16, display: 'flex', flexDirection: 'column', gap: 12 }

/* Question types the AI generator can produce per level (must map to the editor). */
const AI_TYPES = ['mcq', 'tf', 'type', 'fill_blank', 'drag_text', 'numeric', 'matching', 'puzzle']

/* Convert an AI-generated question (+ its level tag) into the editor's UI shape. */
function aiQuestionToUi(aiQ) {
  const type = AI_TYPES.includes(aiQ?.type) ? aiQ.type : 'mcq'
  const q = makeQuestion(type)
  q.text = aiQ?.text || ''
  if (Number.isInteger(aiQ?.level)) q.level = aiQ.level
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
  } else if (type === 'drag_text') {
    q.blankAnswers = Array.isArray(aiQ.answers) && aiQ.answers.length ? aiQ.answers.map(String) : ['']
    q.distractors = Array.isArray(aiQ.distractors) ? aiQ.distractors.map(String) : []
  } else if (type === 'numeric') {
    q.correctAnswer = String(aiQ.answer ?? '')
    q.tolerance = String(aiQ.tolerance ?? 0)
  } else if (type === 'matching') {
    if (Array.isArray(aiQ.pairs) && aiQ.pairs.length) q.pairs = aiQ.pairs.map(p => ({ left: String(p?.left ?? ''), right: String(p?.right ?? '') }))
  } else if (type === 'puzzle') {
    if (Array.isArray(aiQ.pieces) && aiQ.pieces.length) q.pieces = aiQ.pieces.map(String)
  }
  return q
}

/* Resize a level-config array to `n` levels, preserving existing entries. */
function resizeLevelConfig(config, n) {
  const out = []
  for (let i = 0; i < n; i++) out.push(config[i] || { title: '', blueprints: [] })
  return out
}

export default function IslandEditor({ island, toast, onClose, onSaved }) {
  // Tracks the persisted island. Starts from the prop (true edit) but is also
  // set the first time we create on the fly (e.g. AI-generate before saving),
  // so later saves update that island instead of creating duplicates.
  const [savedIsland, setSavedIsland] = useState(island)
  const isEdit = !!savedIsland
  const [title, setTitle]             = useState(island?.title || '')
  const [description, setDescription] = useState(island?.description || '')
  const [studyContent, setStudyContent] = useState(island?.study_content || '')
  const [studyFile, setStudyFile]     = useState(island?.study_file || null)
  const [uploadingStudy, setUploadingStudy] = useState(false)
  const [environment, setEnvironment] = useState(island?.environment || ISLAND_MAPS[0].id)
  const [mapImage, setMapImage]       = useState(island?.map_image || null)
  const [uploadingMap, setUploadingMap] = useState(false)
  const [levels, setLevels]           = useState(island?.levels || 6)
  const [acWarnings, setAcWarnings]   = useState(island?.anticheat_max_warnings ?? '') // '' = app default
  const [levelConfig, setLevelConfig] = useState(() => resizeLevelConfig(island?.level_config || [], island?.levels || 6))
  const [quizId, setQuizId]           = useState(island?.quiz_id || '')
  const [questions, setQuestions]     = useState([])
  const [quizzes, setQuizzes]         = useState([])
  const [loading, setLoading]         = useState(isEdit)
  const [saving, setSaving]           = useState(false)
  const [generating, setGenerating]   = useState(false)
  const [showAddType, setShowAddType] = useState(false)
  const [imagePick, setImagePick]     = useState(null) // { qId, slot }
  const studyFileRef = useRef(null)
  const mapImageRef = useRef(null)

  // Keep the per-level config array in step with the map-size slider.
  useEffect(() => { setLevelConfig(c => resizeLevelConfig(c, levels)) }, [levels])

  // Quizzes available to link (optional content source).
  useEffect(() => {
    api.get('/quizzes').then(({ data }) => setQuizzes(data.data || [])).catch(() => {})
  }, [])

  // Load the island's own questions + per-level config when editing.
  useEffect(() => {
    if (!island) return
    getIslandAdmin(island.id)
      .then(full => {
        setQuestions((full.questions || []).map(apiQuestionToUi))
        if (Array.isArray(full.level_config)) setLevelConfig(resizeLevelConfig(full.level_config, full.levels || levels))
        if (full.map_image) setMapImage(full.map_image)
        setAcWarnings(typeof full.anticheat_max_warnings === 'number' ? full.anticheat_max_warnings : '')
      })
      .catch(() => toast?.('Could not load island content.'))
      .finally(() => setLoading(false))
  }, [island?.id]) // eslint-disable-line react-hooks/exhaustive-deps

  const addQuestion = (type) => { setQuestions(qs => [...qs, makeQuestion(type)]); setShowAddType(false) }
  const removeQuestion = (id) => setQuestions(qs => qs.filter(q => q.id !== id))
  const replaceQuestion = (id, updated) => setQuestions(qs => qs.map(q => (q.id === id ? updated : q)))

  /* ── Per-level type config helpers ── */
  const setLevelTitle = (li, title) => setLevelConfig(c => c.map((lv, i) => i === li ? { ...lv, title } : lv))
  const toggleLevelType = (li, type) => setLevelConfig(c => c.map((lv, i) => {
    if (i !== li) return lv
    const has = (lv.blueprints || []).some(b => b.type === type)
    const blueprints = has
      ? lv.blueprints.filter(b => b.type !== type)
      : [...(lv.blueprints || []), { type, count: 3 }]
    return { ...lv, blueprints }
  }))
  const setBlueprintCount = (li, type, count) => setLevelConfig(c => c.map((lv, i) => i === li
    ? { ...lv, blueprints: lv.blueprints.map(b => b.type === type ? { ...b, count: Math.max(1, Math.min(20, Number(count) || 1)) } : b) }
    : lv))

  // Only levels that actually declare blueprints are sent (others auto-group).
  const cleanLevelConfig = () => {
    const cleaned = levelConfig
      .slice(0, Number(levels))
      .map(lv => ({ title: (lv.title || '').trim() || null, blueprints: (lv.blueprints || []).filter(b => b.type) }))
    return cleaned.some(lv => lv.blueprints.length) ? cleaned : null
  }

  const generate = async () => {
    if (!title.trim()) { toast?.('Give the island a title first.'); return }
    const config = cleanLevelConfig()
    if (!config) { toast?.('Assign at least one question type to a level first.'); return }
    if (!studyContent.trim()) { toast?.('Add study material to generate from.'); return }
    setGenerating(true)
    try {
      // Persist first (creating the island if it doesn't exist yet) so the
      // backend generates against the latest level config and we have an id.
      const saved = await persist()
      const aiQuestions = await generateLevelQuestions(saved.id, { material: studyContent.trim() })
      const ui = aiQuestions.map(aiQuestionToUi)
      setQuestions(qs => [...qs, ...ui])
      toast?.(`Generated ${ui.length} question${ui.length === 1 ? '' : 's'} ✨`)
    } catch (e) {
      toast?.(e?.response?.data?.message || 'Generation failed. Check your AI key and try again.')
    } finally {
      setGenerating(false)
    }
  }

  const uploadMapImage = async (file) => {
    if (!file) return
    setUploadingMap(true)
    try {
      const formData = new FormData()
      formData.append('file', file)
      const { data } = await api.post('/media/upload', formData, { headers: { 'Content-Type': 'multipart/form-data' } })
      setMapImage({ url: data.url, name: data.name || file.name, mime: data.mime || file.type })
    } catch (e) {
      toast?.(e?.response?.data?.message || 'Could not upload that image (PNG/JPG, max 10 MB).')
    } finally {
      setUploadingMap(false)
    }
  }

  const uploadStudyFile = async (file) => {
    if (!file) return
    setUploadingStudy(true)
    try {
      const formData = new FormData()
      formData.append('file', file)
      const { data } = await api.post('/media/upload', formData, { headers: { 'Content-Type': 'multipart/form-data' } })
      setStudyFile({ url: data.url, name: data.name || file.name, mime: data.mime || file.type })
    } catch (e) {
      toast?.(e?.response?.data?.message || 'Could not upload that file (PDF or image, max 10 MB).')
    } finally {
      setUploadingStudy(false)
    }
  }

  // Persist the island without closing the editor (also used before AI-generate
  // so the backend sees the latest per-level config). Returns the saved island.
  const persist = async () => {
    const payload = {
      title: title.trim(),
      description: description.trim() || null,
      study_content: studyContent.trim() || null,
      study_file: studyFile,
      environment,
      map_image: mapImage,
      levels: Number(levels),
      level_config: cleanLevelConfig(),
      anticheat_max_warnings: acWarnings === '' ? null : Number(acWarnings),
      quiz_id: quizId ? Number(quizId) : null,
      questions: questions.map(questionToApi),
    }
    const saved = savedIsland
      ? await updateIsland(savedIsland.id, payload)
      : await createIsland(payload)
    setSavedIsland(saved)
    return saved
  }

  const save = async () => {
    if (!title.trim()) { toast?.('Give the island a title.'); return }
    setSaving(true)
    try {
      const saved = await persist()
      toast?.(isEdit ? 'Island updated! ✅' : 'Island created! 🏝️')
      onSaved?.(saved)
    } catch (e) {
      toast?.(e?.response?.data?.message || 'Could not save the island.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="modal-ov" style={{ padding: 0 }} onClick={e => e.target === e.currentTarget && onClose()}>
      {/* Full-screen panel that fits the viewport height exactly: header / scrolling body / footer.
          Deliberately NOT using .modal-box (its popIn transform + max-height:90vh fight a fixed panel). */}
      <div style={{ position: 'fixed', inset: 0, height: '100dvh', background: '#fff', color: 'var(--text)', display: 'flex', flexDirection: 'column', overflow: 'hidden', zIndex: 501 }}>

        {/* Header — pinned to the top. */}
        <div style={{ flexShrink: 0, padding: '18px 28px 14px', background: 'linear-gradient(135deg,#002D70,#0057B8)', color: '#fff' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
            <div style={{ minWidth: 0 }}>
              <div style={{ fontFamily: 'var(--font-disp)', fontWeight: 800, fontSize: 20, color: '#fff', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {isEdit ? '✏️ Edit Island' : '🏝️ Create Island'}
                {title.trim() && <span style={{ color: 'rgba(255,255,255,.75)', fontWeight: 600 }}> — {title.trim()}</span>}
              </div>
              <div style={{ fontSize: 13, color: 'rgba(255,255,255,.8)', marginTop: 2 }}>Add study material, choose a map and map size, then build the questions.</div>
            </div>
            <button type="button" onClick={onClose} aria-label="Close"
              style={{ flexShrink: 0, width: 34, height: 34, borderRadius: '50%', border: 'none', background: 'rgba(255,255,255,.18)', color: '#fff', fontSize: 18, cursor: 'pointer', lineHeight: 1 }}>✕</button>
          </div>
        </div>

        {/* Body — fills the space between header and footer and scrolls on its own. */}
        <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', padding: '10px 28px 18px' }}>
        {loading ? (
          <div style={{ padding: 30, textAlign: 'center', color: 'var(--muted)' }}>Loading…</div>
        ) : (
          <>
            {/* ── 1. Details ── */}
            <label className="ie-label">Title</label>
            <input className="ie-input" value={title} onChange={e => setTitle(e.target.value)} maxLength={200} placeholder="e.g. Animals Around the World" />

            <label className="ie-label">Description <span style={{ color: 'var(--muted)' }}>(optional)</span></label>
            <input className="ie-input" value={description} onChange={e => setDescription(e.target.value)} maxLength={1000} placeholder="What will students practise?" />

            {/* ── 2. Study material ── */}
            <label className="ie-label">📖 Study material <span style={{ color: 'var(--muted)' }}>(optional — students read this before answering)</span></label>
            <textarea className="ie-input" rows={6} style={{ resize: 'vertical', lineHeight: 1.5 }}
              value={studyContent} onChange={e => setStudyContent(e.target.value)} maxLength={20000}
              placeholder="Paste the reading passage / notes the student should study…" />
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 8 }}>
              {studyFile ? (
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flex: 1, background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 10, padding: '8px 12px' }}>
                  <span>📎</span>
                  <a href={studyFile.url} target="_blank" rel="noreferrer" style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', color: 'var(--blue, #1368CE)' }}>{studyFile.name || 'attached file'}</a>
                  <button className="myq-btn del" type="button" onClick={() => setStudyFile(null)}>🗑</button>
                </div>
              ) : (
                <button className="btn btn-sm" type="button" style={{ background: 'var(--bg2)', color: 'var(--text)', border: '1px solid var(--border)' }}
                  onClick={() => studyFileRef.current?.click()} disabled={uploadingStudy}>
                  {uploadingStudy ? 'Uploading…' : '📎 Attach file (PDF or image)'}
                </button>
              )}
              <input ref={studyFileRef} type="file" accept="application/pdf,image/png,image/jpeg,image/gif,image/webp" style={{ display: 'none' }}
                onChange={e => { uploadStudyFile(e.target.files?.[0]); e.target.value = '' }} />
            </div>

            {/* ── 3. Choose a map ── */}
            <label className="ie-label">🗺️ Choose a map <span style={{ color: 'var(--muted)' }}>(students play on this map when they join)</span></label>
            <div className="ie-env-grid">
              {ISLAND_MAPS.map(m => (
                <button key={m.id} type="button" onClick={() => setEnvironment(m.id)}
                  className={`ie-env-card ${m.bg} ${!mapImage && environment === m.id ? 'selected' : ''}`}
                  style={{ backgroundImage: `linear-gradient(180deg, rgba(0,0,0,.1), rgba(0,0,0,.45)), url(${m.img})`, backgroundSize: 'cover', backgroundPosition: 'center', textShadow: '0 1px 3px rgba(0,0,0,.9)' }}>
                  <span className="ie-env-emoji">{m.emoji}</span>
                  <span className="ie-env-label">{m.label}</span>
                  <span className="ie-env-desc">{m.desc}</span>
                </button>
              ))}
            </div>

            {/* ── 3b. Or upload your own map image ── */}
            <label className="ie-label" style={{ marginTop: 10 }}>Or upload your own map <span style={{ color: 'var(--muted)' }}>(optional — overrides the chosen map; students see this behind the level pins)</span></label>
            {mapImage ? (
              <div style={{ position: 'relative', borderRadius: 12, overflow: 'hidden', border: '1px solid var(--border)' }}>
                <img src={mapImage.url} alt={mapImage.name || 'map background'} style={{ width: '100%', maxHeight: 220, objectFit: 'cover', display: 'block' }} />
                <div style={{ position: 'absolute', top: 8, right: 8, display: 'flex', gap: 6 }}>
                  <button className="btn btn-sm" type="button" style={{ background: 'rgba(0,0,0,.6)', color: '#fff', border: 'none' }}
                    onClick={() => mapImageRef.current?.click()} disabled={uploadingMap}>{uploadingMap ? 'Uploading…' : '↻ Replace'}</button>
                  <button className="myq-btn del" type="button" onClick={() => setMapImage(null)}>🗑</button>
                </div>
              </div>
            ) : (
              <button className="btn btn-sm" type="button" style={{ background: 'var(--bg2)', color: 'var(--text)', border: '1px solid var(--border)' }}
                onClick={() => mapImageRef.current?.click()} disabled={uploadingMap}>
                {uploadingMap ? 'Uploading…' : '🖼️ Upload map image (e.g. a world map)'}
              </button>
            )}
            <input ref={mapImageRef} type="file" accept="image/png,image/jpeg,image/gif,image/webp" style={{ display: 'none' }}
              onChange={e => { uploadMapImage(e.target.files?.[0]); e.target.value = '' }} />

            {/* ── 4. Map size ── */}
            <label className="ie-label">Map size — levels: <strong>{levels}</strong></label>
            <input type="range" min={1} max={20} value={levels} onChange={e => setLevels(Number(e.target.value))} style={{ width: '100%' }} />

            {/* ── 4b. Anti-cheat ── */}
            <label className="ie-label">🛡️ Anti-cheat warnings <span style={{ color: 'var(--muted)' }}>(tab-switch / fullscreen-exit warnings before auto-submit — blank uses the default)</span></label>
            <input className="ie-input" type="number" min={0} max={10} placeholder="Default"
              value={acWarnings} onChange={e => setAcWarnings(e.target.value)} style={{ maxWidth: 160 }} />

            {/* ── 5. Per-level question types ── */}
            <label className="ie-label">🎚️ Level question types <span style={{ color: 'var(--muted)' }}>(optional — assign each level its own types so the AI can draft them)</span></label>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {levelConfig.slice(0, Number(levels)).map((lv, li) => (
                <div key={li} style={{ background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 12, padding: '10px 12px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                    <span style={{ fontWeight: 800, fontSize: 13, color: 'var(--text)', whiteSpace: 'nowrap' }}>Level {li + 1}</span>
                    <input className="ie-input" style={{ margin: 0, height: 32, fontSize: 13 }} placeholder="Level title (optional)"
                      value={lv.title || ''} onChange={e => setLevelTitle(li, e.target.value)} maxLength={120} />
                  </div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                    {AI_TYPES.map(type => {
                      const bp = (lv.blueprints || []).find(b => b.type === type)
                      const active = !!bp
                      return (
                        <span key={type} style={{ display: 'inline-flex', alignItems: 'center', gap: 4, padding: '4px 8px', borderRadius: 100, border: '1.5px solid', borderColor: active ? 'var(--blue, #1368CE)' : 'var(--border)', background: active ? 'rgba(19,104,206,.12)' : 'var(--bg)' }}>
                          <button type="button" onClick={() => toggleLevelType(li, type)}
                            style={{ background: 'none', border: 'none', cursor: 'pointer', fontWeight: 700, fontSize: 12, color: active ? 'var(--blue, #1368CE)' : 'var(--muted)' }}>
                            {TYPE_ICON[type]} {TYPE_LABEL[type]}
                          </button>
                          {active && (
                            <input type="number" min={1} max={20} value={bp.count}
                              onChange={e => setBlueprintCount(li, type, e.target.value)}
                              style={{ width: 38, border: '1px solid var(--border)', borderRadius: 6, padding: '1px 4px', fontSize: 12, textAlign: 'center' }} />
                          )}
                        </span>
                      )
                    })}
                  </div>
                </div>
              ))}
            </div>
            <button className="btn btn-sm" type="button" style={{ marginTop: 10, background: 'linear-gradient(135deg,#7c3aed,#1368CE)', color: '#fff', border: 'none' }}
              onClick={generate} disabled={generating}>
              {generating ? '✨ Generating…' : '✨ Generate questions per level (AI)'}
            </button>
            {!studyContent.trim() && <div style={{ fontSize: 11, color: 'var(--muted)', marginTop: 4 }}>Add study material above to generate questions. The island saves automatically when you generate.</div>}

            {/* ── 6. Questions ── */}
            <label className="ie-label" style={{ marginTop: 14 }}>Questions</label>
            <div style={{ fontSize: 12, color: 'var(--muted)', marginBottom: 8 }}>
              Add any number of questions of any type (incl. drag-the-words). Optionally link a quiz to borrow its questions when this island has none of its own.
            </div>

            <select className="ie-input" value={quizId} onChange={e => setQuizId(e.target.value)}>
              <option value="">🔗 No linked quiz (use the questions below)</option>
              {quizzes.map(q => <option key={q.id} value={q.id}>Link quiz: {q.title}</option>)}
            </select>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 12, marginTop: 12 }}>
              {questions.map((q, idx) => (
                <div key={q.id} style={Q_PANEL}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span style={{ color: '#fff', fontWeight: 800 }}>{idx + 1}. {TYPE_ICON[q.type]} {TYPE_LABEL[q.type] || q.type}</span>
                    <label style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 4, color: 'rgba(255,255,255,.85)', fontSize: 12, fontWeight: 700 }}>
                      Level
                      <select value={Number.isInteger(q.level) ? q.level : ''} onChange={e => replaceQuestion(q.id, { ...q, level: e.target.value === '' ? null : Number(e.target.value) })}
                        style={{ borderRadius: 8, border: 'none', padding: '4px 8px', fontWeight: 700, fontSize: 12 }}>
                        <option value="">Auto</option>
                        {Array.from({ length: Number(levels) }, (_, i) => <option key={i} value={i}>{i + 1}</option>)}
                      </select>
                    </label>
                    <button className="myq-btn del" type="button" onClick={() => removeQuestion(q.id)}>🗑</button>
                  </div>
                  <textarea
                    style={{ width: '100%', background: 'rgba(255,255,255,.95)', border: 'none', borderRadius: 10, padding: '12px 16px', fontFamily: 'inherit', fontSize: 15, fontWeight: 600, color: '#111', outline: 'none', resize: 'vertical' }}
                    rows={['drag_text', 'fill_blank'].includes(q.type) ? 3 : 1}
                    placeholder={['drag_text', 'fill_blank'].includes(q.type) ? 'Passage with ___ blanks…' : `Question ${idx + 1}…`}
                    value={q.text} onChange={e => replaceQuestion(q.id, { ...q, text: e.target.value })} />
                  <MediaZone media={q.media} onInsert={m => replaceQuestion(q.id, { ...q, media: m })} onRemove={() => replaceQuestion(q.id, { ...q, media: null })} />
                  <QuestionEditor q={q} onChange={updated => replaceQuestion(q.id, updated)} onPickMedia={slot => setImagePick({ qId: q.id, slot })} />
                </div>
              ))}
            </div>

            <div style={{ position: 'relative', marginTop: 10 }}>
              <button className="btn btn-sm" type="button" style={{ background: 'var(--bg2)', color: 'var(--text)', border: '1px solid var(--border)' }} onClick={() => setShowAddType(s => !s)}>➕ Add question</button>
              {showAddType && (
                <div style={{ position: 'absolute', zIndex: 20, marginTop: 6, background: '#fff', border: '1px solid var(--border)', borderRadius: 10, boxShadow: 'var(--sh-xl)', padding: 6, display: 'grid', gridTemplateColumns: 'repeat(2,minmax(150px,1fr))', gap: 2, maxHeight: 260, overflowY: 'auto' }}>
                  {ALL_TYPES.map(t => (
                    <button key={t.id} type="button" className="btn btn-sm" style={{ background: 'transparent', color: 'var(--text)', textAlign: 'left', justifyContent: 'flex-start' }} onClick={() => addQuestion(t.id)}>
                      {t.icon} {t.label}
                    </button>
                  ))}
                </div>
              )}
            </div>

          </>
        )}
        </div>

        {/* Sticky footer — actions stay reachable at the bottom of the viewport. */}
        {!loading && (
          <div style={{ flexShrink: 0, display: 'flex', justifyContent: 'flex-end', gap: 10, padding: '14px 28px', borderTop: '1px solid var(--border)', background: 'inherit' }}>
            <button className="btn btn-sm" type="button" style={{ background: 'var(--bg2)', color: 'var(--muted)', border: '1px solid var(--border)' }} onClick={onClose}>Cancel</button>
            <button className="btn btn-primary btn-sm" type="button" onClick={save} disabled={saving}>{saving ? 'Saving…' : (isEdit ? '💾 Save changes' : '🏝️ Create island')}</button>
          </div>
        )}
      </div>

      {imagePick && (
        <MediaPickerModal
          onInsert={media => {
            setQuestions(qs => qs.map(q => {
              if (q.id !== imagePick.qId) return q
              const answers = (q.answers || []).map((a, i) => i === imagePick.slot ? { ...a, url: media.url || '', name: media.name || media.alt || '' } : a)
              return { ...q, answers }
            }))
            setImagePick(null)
          }}
          onClose={() => setImagePick(null)}
        />
      )}
    </div>
  )
}
