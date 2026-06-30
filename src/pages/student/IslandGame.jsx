import { useState, useEffect, useRef, useCallback } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import {
  startIsland, gradeIslandAnswer, updateIslandProgress,
  joinIslandSession, gradeIslandSessionAnswer, completeIslandLevel,
  completeIslandSolo,
} from '../../utils/gameSession'
import { useAntiCheat, enterFullscreen, exitFullscreen, isFullscreen, MAX_WARNINGS } from '../../utils/antiCheat'
import { AntiCheatGate, AntiCheatWarning, AutoSubmitScreen } from '../../components/student/AntiCheatScreens'
import { AnswerPanel } from './StudentGame'
import { ISLAND_MAP_BY_ID, ISLAND_MAPS } from '../../utils/quizData'

/* Self-paced "Island Map" practice: questions are auto-grouped into levels;
   the next level unlocks only after you pass the previous one. Grading happens
   server-side; progress is saved both locally (instant resume) and to the
   backend per player so an instructor can monitor it. */

const BG = 'linear-gradient(170deg,#0b3a5b 0%,#0a6e8c 45%,#13a89e 100%)'
const PLAYER_KEY = 'qp_island_player'
const CHARACTERS = ['🦊', '🐯', '🐨', '🐲', '🦁', '🐼', '🦄', '🐸']

function loadPlayer() {
  try { return JSON.parse(localStorage.getItem(PLAYER_KEY) || 'null') } catch { return null }
}

function chunk(arr, n) {
  const out = []
  for (let i = 0; i < arr.length; i += n) out.push(arr.slice(i, i + n))
  return out
}

/* Group questions into levels. When questions carry an explicit `level` (set by
   the instructor's per-level type config), group by it; otherwise fall back to
   the legacy fixed-size chunking. We keep ALL configured levels (length =
   totalLevels) including ones with no questions yet, so the student map mirrors
   the level structure the instructor sees on their board. Empty levels render as
   "coming soon" and are skipped by the gating (see playableLevels below). */
function groupLevels(questions, levelSize, totalLevels) {
  const hasLevels = questions.some(q => Number.isInteger(q.level))
  if (!hasLevels) return chunk(questions, levelSize)
  const n = Math.max(totalLevels || 0, ...questions.map(q => (q.level ?? 0) + 1))
  const out = Array.from({ length: n }, () => [])
  questions.forEach(q => { out[Number.isInteger(q.level) ? q.level : 0].push(q) })
  return out
}

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v))

/* Serpentine ("Candy-Crush") auto-layout of level pins across an island.
   Returns { points:[{x,y}], width, height } in map coordinates. */
const MAP_W = 1000
function layoutNodes(n) {
  const perRow = Math.min(Math.max(n, 1), 4)
  const rows = Math.ceil(n / perRow)
  const padX = 150
  const topY = 150
  const rowGap = 170
  const usableW = MAP_W - 2 * padX
  const height = Math.max(440, topY + (rows - 1) * rowGap + 160)
  const points = []
  for (let i = 0; i < n; i++) {
    const row = Math.floor(i / perRow)
    const inRow = i - row * perRow
    let frac = perRow === 1 ? 0.5 : inRow / (perRow - 1)
    if (row % 2 === 1) frac = 1 - frac        // snake back the other way
    points.push({ x: padX + frac * usableW, y: topY + row * rowGap })
  }
  return { points, width: MAP_W, height }
}

/* Dashed trail through the pin centres. */
function trailPath(points) {
  if (!points.length) return ''
  return points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ')
}

export default function IslandGame() {
  // Two modes share this screen: solo practice (/play/island/:islandId) and a
  // hosted, PIN-gated session the instructor started (/play/map/:pin).
  const { islandId, pin } = useParams()
  const session = !!pin
  const navigate = useNavigate()
  const storageKey = `qp_island_${pin || islandId}`

  const [loading, setLoading]   = useState(true)
  const [error, setError]       = useState('')
  const [quiz, setQuiz]         = useState(null)
  const [study, setStudy]       = useState(null) // { content, file } reading material
  const [levels, setLevels]     = useState([])
  const [levelConfig, setLevelConfig] = useState([]) // per-level titles/types (hosted)
  const [passRatio, setPassRatio] = useState(0.6)
  const [acMaxWarnings, setAcMaxWarnings] = useState(null) // per-island warning allowance (null = client default)

  const [passed, setPassed]       = useState({})  // { [levelIdx]: true }
  const [totalScore, setTotalScore] = useState(0)

  const [view, setView]           = useState('map') // map | level | result | done
  const [activeLevel, setActive]  = useState(0)
  const [qIdx, setQIdx]           = useState(0)
  const [phase, setPhase]         = useState('question') // question | feedback
  const [last, setLast]           = useState(null)
  const [levelCorrect, setLevelCorrect] = useState(0)
  const [levelGraded, setLevelGraded]   = useState(0)
  const [levelResults, setLevelResults] = useState([]) // [{ question_id, correct }] for current level
  const [earnedAch, setEarnedAch] = useState([])       // all achievements collected across the island
  const [streak, setStreak]       = useState(0)
  const [grading, setGrading]     = useState(false)
  const [result, setResult]       = useState(null)
  const [studyRead, setStudyRead] = useState(false)   // has the first-level content been opened?
  const [studyReturnTo, setStudyReturnTo] = useState('map') // where the study screen's button leads
  const [player, setPlayer]       = useState(() => loadPlayer())
  const [customPins, setCustomPins] = useState(null) // instructor-placed [{x,y}] or null
  const [mapImage, setMapImage]   = useState(null)   // custom map background { url, ... } or null
  const [mapTheme, setMapTheme]   = useState(ISLAND_MAPS[0].id) // chosen preset map (themes the background)
  const [hovered, setHovered]     = useState(null)
  const [tf, setTf]               = useState({ s: 1, x: 0, y: 0 }) // map pan/zoom
  const startRef = useRef(0)
  const viewportRef = useRef(null)
  const panRef = useRef({ active: false, sx: 0, sy: 0, ox: 0, oy: 0, moved: false })
  const fittedRef = useRef(false)

  /* ── Anti-cheat (exam mode) ──────────────────────────────
     Active only while a level is being played (view === 'level'); the map,
     study, and result screens are free navigation. Fullscreen is entered when a
     level starts (startLevel). Leaving the tab warns once, then auto-submits;
     exiting fullscreen re-prompts. Keyboard shortcuts / clipboard / right-click
     are blocked while armed. */
  const [terminated, setTerminated]   = useState(null)  // reason once auto-submitted
  const [acWarning, setAcWarning]     = useState(false) // first tab-switch warning
  const [needFullscreen, setNeedFs]   = useState(false) // prompt to (re)enter fullscreen
  const terminatedRef  = useRef(false)
  const tabSwitchesRef = useRef(0)
  const fsExitsRef     = useRef(0)
  // Per-island warning allowance (instructor-set); falls back to client default.
  const maxWarningsRef = useRef(MAX_WARNINGS)
  maxWarningsRef.current = acMaxWarnings ?? MAX_WARNINGS

  const acTerminate = useCallback((reason) => {
    if (terminatedRef.current) { return }
    terminatedRef.current = true
    setTerminated(reason)
    exitFullscreen()
  }, [])

  // Islands have no server-side violation endpoint, so blocked keys/clipboard
  // events are simply prevented (in useAntiCheat) without being logged.
  const acReport = useCallback(() => {}, [])

  const onTabSwitch = useCallback(() => {
    if (terminatedRef.current) { return }
    tabSwitchesRef.current += 1
    // Warn up to the allowed number of times; auto-submit once it's exceeded.
    if (tabSwitchesRef.current > maxWarningsRef.current) { acTerminate('tab_switch') } else { setAcWarning(true) }
  }, [acTerminate])

  const onFullscreenExit = useCallback(() => {
    if (terminatedRef.current) { return }
    fsExitsRef.current += 1
    // Re-prompt up to the allowed number of times; auto-submit once exceeded.
    if (fsExitsRef.current > maxWarningsRef.current) { acTerminate('fullscreen') } else { setNeedFs(true) }
  }, [acTerminate])

  // Re-enter fullscreen after an exit or first-strike warning (needs a tap).
  // Only dismiss the overlay once fullscreen actually engaged, so a rejected
  // request keeps prompting instead of leaving the student outside fullscreen.
  const resumeFullscreen = useCallback(async () => {
    await enterFullscreen()
    const supported = !!(document.documentElement.requestFullscreen || document.documentElement.webkitRequestFullscreen)
    if (isFullscreen() || !supported) {
      setNeedFs(false)
      setAcWarning(false)
    } else {
      setAcWarning(false)
      setNeedFs(true)
    }
  }, [])

  useAntiCheat({
    active: view === 'level' && !terminated,
    report: acReport,
    onTabSwitch,
    onFullscreenExit,
  })

  /* Start (or resume) the island once we have a player identity. */
  const beginIsland = (p) => {
    setLoading(true); setError('')
    const loader = session
      ? joinIslandSession(pin, { playerUid: p.uid, nickname: p.nickname, avatar: p.avatar })
      : startIsland(islandId, { playerUid: p.uid, nickname: p.nickname, avatar: p.avatar })
    loader.then(d => {
      setQuiz(d.island)
      const studyMaterial = { content: d.island?.study_content || '', file: d.island?.study_file || null }
      const hasStudy = !!(studyMaterial.content || studyMaterial.file)
      setStudy(hasStudy ? studyMaterial : null)
      const grouped = groupLevels(d.questions, d.levelSize, d.totalLevels)
      setLevels(grouped)
      setLevelConfig(d.levelConfig || [])
      setPassRatio(d.passRatio)
      setAcMaxWarnings(typeof d.anticheatMaxWarnings === 'number' ? d.anticheatMaxWarnings : null)
      setCustomPins(Array.isArray(d.pins) && d.pins.length ? d.pins : null)
      setMapImage(d.island?.map_image || null)
      if (d.island?.environment) setMapTheme(d.island.environment)
      const run = d.run
      if (run) {
        // Map the server's "levels passed" count onto the first N playable
        // (non-empty) level indices, skipping any unbuilt levels.
        const playable = grouped.reduce((acc, lvl, i) => (lvl.length ? [...acc, i] : acc), [])
        const pc = run.levels_passed || 0
        const pmap = {}
        for (let k = 0; k < pc && k < playable.length; k++) pmap[playable[k]] = true
        setPassed(pmap)
        setTotalScore(run.score || 0)
      }
      // Show the map first; the first level pin opens the study content (below).
      setView('map'); setLoading(false)
    }).catch(() => {
      setError(session
        ? 'Could not join this game. The PIN may be wrong or the session has ended.'
        : 'Could not load this island. Check the island link.')
      setLoading(false)
    })
  }

  useEffect(() => {
    if (player) beginIsland(player)
    else setLoading(false)   // show the name gate
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [islandId, pin])

  /* Derived progress + gating. Empty (unbuilt) levels are shown on the map but
     can't be entered; gating chains through the playable levels only, so an
     unbuilt level in the middle never soft-locks the ones after it. */
  const playableLevels = levels.reduce((acc, lvl, i) => (lvl.length ? [...acc, i] : acc), [])
  const firstPlayable = playableLevels[0] ?? 0
  const lastPlayable = playableLevels[playableLevels.length - 1]
  const isLevelUnlocked = (i) => {
    if (!levels[i]?.length) return false                 // unbuilt → not enterable
    const pos = playableLevels.indexOf(i)
    if (pos <= 0) return true                            // first playable always open
    return !!passed[playableLevels[pos - 1]]             // open once the previous playable is cleared
  }
  const currentLevelIdx = playableLevels.find(i => !passed[i]) // the next level to play (undefined when all cleared)
  const clearedCount = playableLevels.filter(i => passed[i]).length
  const progressPct = playableLevels.length ? Math.round((clearedCount / playableLevels.length) * 100) : 0

  /* Persist locally (instant resume) + sync to the server (instructor view).
     Hosted sessions persist authoritatively via level-complete, so skip the
     solo progress endpoint there. */
  useEffect(() => {
    if (loading || !player || !levels.length) return
    localStorage.setItem(storageKey, JSON.stringify({ passed, totalScore }))
    if (session) return
    updateIslandProgress(islandId, {
      playerUid: player.uid,
      currentLevel: view === 'done' ? levels.length : clearedCount,
      levelsPassed: clearedCount,
      score: totalScore,
      completed: view === 'done',
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clearedCount, totalScore, view])

  const startLevel = idx => {
    // Enter fullscreen now, while we still have the user's tap gesture (browsers
    // reject requestFullscreen later). Powers exam-mode anti-cheat for the level.
    enterFullscreen()
    setNeedFs(false)
    setActive(idx); setQIdx(0); setLevelCorrect(0); setLevelGraded(0); setStreak(0)
    setLevelResults([])
    setPhase('question'); setLast(null); setView('level'); startRef.current = Date.now()
  }

  const enterLevel = idx => {
    if (!isLevelUnlocked(idx)) return
    // The first playable node doubles as the "content" stage: show the study
    // material before its questions the first time the student opens it.
    if (idx === firstPlayable && study && !studyRead) { setStudyReturnTo('level0'); setView('study'); return }
    startLevel(idx)
  }

  const onAnswer = async answer => {
    if (grading || phase !== 'question') return
    setGrading(true)
    const q = levels[activeLevel][qIdx]
    try {
      const gradeArgs = {
        questionId: q.id, answerValue: answer,
        responseTimeMs: Math.max(0, Date.now() - startRef.current), streak,
      }
      const res = session
        ? await gradeIslandSessionAnswer(pin, gradeArgs)
        : await gradeIslandAnswer(islandId, gradeArgs)
      setLast(res)
      setTotalScore(s => s + (res.points_earned || 0))
      if (res.is_scored) {
        setLevelGraded(g => g + 1)
        if (res.is_correct) { setLevelCorrect(c => c + 1); setStreak(s => s + 1) } else setStreak(0)
        // Track per-question outcome (graded only) for the instructor's stuck analytics.
        setLevelResults(r => [...r, { question_id: q.id, correct: !!res.is_correct }])
      }
      setPhase('feedback')
    } catch {
      setLast({ is_correct: false, is_scored: false, points_earned: 0, _err: true })
      setPhase('feedback')
    } finally {
      setGrading(false)
    }
  }

  const advance = async () => {
    const level = levels[activeLevel]
    if (qIdx + 1 < level.length) {
      setQIdx(qIdx + 1); setPhase('question'); setLast(null); startRef.current = Date.now()
      return
    }
    const isLast = activeLevel === lastPlayable
    // The next level to play is the next *playable* one (skipping unbuilt levels),
    // labelled with the title the instructor gave it.
    const nextPlayableIdx = playableLevels.find(i => i > activeLevel)
    const nextLevelPtr = nextPlayableIdx !== undefined
      ? { index: nextPlayableIdx, title: (levelConfig[nextPlayableIdx]?.title || '').trim() || null }
      : null

    // Hosted session: the server validates the pass and awards achievements.
    if (session) {
      // A level made entirely of ungraded questions always passes (send 1/1).
      const total = levelGraded === 0 ? 1 : levelGraded
      const correct = levelGraded === 0 ? 1 : levelCorrect
      let srv = null
      try {
        srv = await completeIslandLevel(pin, {
          playerUid: player.uid, level: activeLevel, correct, total,
          score: totalScore, questionResults: levelResults,
        })
      } catch { srv = null }
      // Strict gate: a level is cleared only when every graded question was correct.
      // Clearing it unlocks the next playable level (derived from `passed`).
      const pass = srv ? !!srv.passed : (levelGraded === 0 ? true : levelCorrect === levelGraded)
      if (pass) {
        setPassed(p => ({ ...p, [activeLevel]: true }))
        if (srv?.achievements?.length) setEarnedAch(a => mergeAch(a, srv.achievements))
      }
      if (srv && typeof srv.score === 'number') setTotalScore(srv.score)
      setResult({
        pass, correct: levelCorrect, graded: levelGraded, isLast,
        achievements: srv?.achievements || [], nextLevel: pass ? nextLevelPtr : null,
      })
      setView(pass && isLast ? 'done' : 'result')
      return
    }

    // Solo practice: the server enforces the strict 100% gate, awards the same
    // achievements as hosted play, records analytics, and returns the next level.
    const total = levelGraded === 0 ? 1 : levelGraded
    const correct = levelGraded === 0 ? 1 : levelCorrect
    let srv = null
    try {
      srv = await completeIslandSolo(islandId, {
        playerUid: player.uid, level: activeLevel, correct, total,
        score: totalScore, questionResults: levelResults,
      })
    } catch { srv = null }
    // Fallback to the same all-correct rule if the request failed offline.
    const pass = srv ? !!srv.passed : (levelGraded === 0 ? true : levelCorrect === levelGraded)
    if (pass) {
      setPassed(p => ({ ...p, [activeLevel]: true }))
      if (srv?.achievements?.length) setEarnedAch(a => mergeAch(a, srv.achievements))
    }
    if (srv && typeof srv.score === 'number') setTotalScore(srv.score)
    setResult({
      pass, correct: levelCorrect, graded: levelGraded, isLast,
      achievements: srv?.achievements || [], nextLevel: pass ? nextLevelPtr : null,
    })
    setView(pass && isLast ? 'done' : 'result')
  }

  /* ── Interactive map: pan / zoom (Google-Maps-style) ── */
  // Use instructor-placed pins when they match the level count, else auto-layout.
  const map = (customPins && customPins.length === levels.length)
    ? { points: customPins.map(p => ({ x: p.x * MAP_W, y: p.y * 640 })), width: MAP_W, height: 640 }
    : layoutNodes(levels.length)

  const fitMap = () => {
    const vp = viewportRef.current
    if (!vp) return
    const vw = vp.clientWidth
    const s = clamp(vw / MAP_W, 0.45, 1)
    setTf({ s, x: (vw - MAP_W * s) / 2, y: 12 })
  }

  // Fit once when the map first becomes available.
  useEffect(() => {
    if (view === 'map' && levels.length && !fittedRef.current) {
      fittedRef.current = true
      requestAnimationFrame(fitMap)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view, levels.length])

  const zoomAt = (cx, cy, factor) => setTf(t => {
    const s = clamp(t.s * factor, 0.45, 2.6)
    const k = s / t.s
    return { s, x: cx - k * (cx - t.x), y: cy - k * (cy - t.y) }
  })

  const onMapWheel = (e) => {
    const r = viewportRef.current.getBoundingClientRect()
    zoomAt(e.clientX - r.left, e.clientY - r.top, e.deltaY < 0 ? 1.12 : 1 / 1.12)
  }
  const onMapPointerDown = (e) => {
    // Note: no setPointerCapture — it would swallow the click on pin hotspots.
    panRef.current = { active: true, sx: e.clientX, sy: e.clientY, ox: tf.x, oy: tf.y, moved: false }
  }
  const onMapPointerMove = (e) => {
    const p = panRef.current
    if (!p.active) return
    const dx = e.clientX - p.sx, dy = e.clientY - p.sy
    if (Math.abs(dx) + Math.abs(dy) > 4) p.moved = true
    setTf(t => ({ ...t, x: p.ox + dx, y: p.oy + dy }))
  }
  const onMapPointerUp = () => { panRef.current.active = false }
  const zoomBtn = (factor) => {
    const vp = viewportRef.current
    zoomAt(vp.clientWidth / 2, vp.clientHeight / 2, factor)
  }

  /* ── Render helpers ── */
  const Shell = ({ children }) => (
    <div style={{ minHeight:'100vh', background:BG, display:'flex', flexDirection:'column', fontFamily:'Lexend, sans-serif', color:'#fff' }}>
      <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', padding:'14px 20px', background:'rgba(0,0,0,.22)' }}>
        <div style={{ fontWeight:800, fontSize:16 }}>🏝️ {quiz?.title || 'Island'}</div>
        <div style={{ display:'flex', alignItems:'center', gap:8 }}>
          {!!playableLevels.length && <div style={{ fontWeight:800, fontSize:13, background:'rgba(18,183,106,.3)', padding:'6px 12px', borderRadius:100 }}>🏝️ {clearedCount}/{playableLevels.length}</div>}
          <div style={{ fontWeight:800, fontSize:14, background:'rgba(255,255,255,.18)', padding:'6px 14px', borderRadius:100 }}>⭐ {totalScore.toLocaleString()}</div>
        </div>
      </div>
      <div style={{ flex:1, display:'flex', flexDirection:'column' }}>{children}</div>
    </div>
  )

  /* ── NAME GATE (identity for instructor-visible progress) ── */
  if (!player && !loading) {
    return <NameGate onStart={(p) => { localStorage.setItem(PLAYER_KEY, JSON.stringify(p)); setPlayer(p); beginIsland(p) }} onExit={() => navigate(-1)} />
  }

  if (loading) return <Shell><Center>Loading island…</Center></Shell>
  if (error)   return <Shell><Center>{error}</Center></Shell>

  // Anti-cheat overlays take precedence: an auto-submitted student sees the
  // terminal screen; a first tab-switch shows a warning; losing fullscreen
  // prompts a re-entry (a user gesture is required to go back into fullscreen).
  if (terminated)     return <AutoSubmitScreen reason={terminated} score={totalScore} onExit={() => { exitFullscreen(); navigate(-1) }} />
  if (acWarning)      return <AntiCheatWarning onContinue={resumeFullscreen} />
  if (needFullscreen) return <AntiCheatGate onStart={resumeFullscreen} />

  /* ── STUDY (reading material to study before answering) ── */
  if (view === 'study' && study) {
    return (
      <Shell>
        <div style={{ flex:1, overflowY:'auto', padding:'18px 16px 28px' }}>
          <div style={{ maxWidth:760, margin:'0 auto', background:'rgba(255,255,255,.97)', color:'#0f172a', borderRadius:16, padding:'24px 26px' }}>
            <div style={{ fontWeight:800, fontSize:'clamp(20px,5vw,26px)', marginBottom:12 }}>📖 {quiz?.title || 'Study material'}</div>
            {study.content && (
              <div style={{ whiteSpace:'pre-wrap', lineHeight:1.7, fontSize:15 }}>{study.content}</div>
            )}
            {study.file?.url && (
              <div style={{ marginTop:18 }}>
                {String(study.file.mime || '').startsWith('image/')
                  ? <img src={study.file.url} alt={study.file.name || 'study material'} style={{ maxWidth:'100%', borderRadius:12, display:'block' }} />
                  : (String(study.file.mime || '').includes('pdf')
                      ? <iframe title="study-file" src={study.file.url} style={{ width:'100%', height:'70vh', border:'1px solid #e2e8f0', borderRadius:12 }} />
                      : null)}
                <a href={study.file.url} target="_blank" rel="noreferrer" style={{ display:'inline-block', marginTop:10, fontWeight:700, color:'#1368CE' }}>📎 Open {study.file.name || 'attachment'}</a>
              </div>
            )}
          </div>
        </div>
        <div style={{ display:'flex', justifyContent:'center', gap:10, padding:'12px 16px', background:'rgba(0,0,0,.22)' }}>
          <button onClick={() => { setStudyReturnTo('map'); setView('map') }} style={btnGhost}>← Back to map</button>
          <button
            onClick={() => {
              if (studyReturnTo === 'level0') { setStudyRead(true); setStudyReturnTo('map'); startLevel(firstPlayable) }
              else setView('map')
            }}
            style={btnPrimary} disabled={!playableLevels.length}>
            {!playableLevels.length ? 'No questions yet' : (studyReturnTo === 'level0' ? `Start Level ${firstPlayable + 1} →` : 'Open the map ▶')}
          </button>
        </div>
      </Shell>
    )
  }

  if (!playableLevels.length) return <Shell><Center>This island has no questions yet.</Center></Shell>

  /* ── MAP (interactive island, pan/zoom, H5P hotspots) ── */
  if (view === 'map') {
    const theme = ISLAND_MAP_BY_ID[mapTheme] || ISLAND_MAPS[0]
    const [seaTop, seaMid, seaBottom] = theme.colors
    return (
      <Shell>
        <style>{`@keyframes islandPulse{0%,100%{box-shadow:0 6px 14px rgba(0,0,0,.4),0 0 0 0 rgba(255,183,3,.55)}50%{box-shadow:0 6px 14px rgba(0,0,0,.4),0 0 0 14px rgba(255,183,3,0)}}`}</style>
        <div
          ref={viewportRef}
          onWheel={onMapWheel}
          onPointerDown={onMapPointerDown}
          onPointerMove={onMapPointerMove}
          onPointerUp={onMapPointerUp}
          onPointerLeave={onMapPointerUp}
          style={{ position:'relative', flex:1, overflow:'hidden', touchAction:'none', cursor:'grab' }}>

          {/* Pan/zoom layer */}
          <div style={{ position:'absolute', left:0, top:0, width:map.width, height:map.height, transformOrigin:'0 0', transform:`translate(${tf.x}px,${tf.y}px) scale(${tf.s})` }}>
            {/* Illustrated map background: the instructor's chosen map scene,
                or their own uploaded image when provided. */}
            <div style={{ position:'absolute', inset:0, width:map.width, height:map.height, background:`linear-gradient(180deg, ${seaTop}, ${seaMid} 50%, ${seaBottom})`, pointerEvents:'none' }} />
            <img src={mapImage?.url || theme.img} alt="" draggable={false}
              style={{ position:'absolute', inset:0, width:map.width, height:map.height, objectFit:'cover', pointerEvents:'none', userSelect:'none' }} />
            <svg width={map.width} height={map.height} style={{ position:'absolute', inset:0, display:'block' }}>
              {/* journey trail through the pins */}
              <path d={trailPath(map.points)} fill="none" stroke="rgba(255,255,255,.9)" strokeWidth={10} strokeLinecap="round" strokeDasharray="2 28" />
            </svg>

            {/* level pins = H5P-style hotspots */}
            {map.points.map((pt, i) => {
              const isEmpty = !levels[i]?.length          // configured but no questions yet
              const isPassed = passed[i]
              const isUnlocked = isLevelUnlocked(i)
              const isCurrent = i === currentLevelIdx
              const isLast = i === lastPlayable
              const isContent = i === firstPlayable && study && !studyRead && !isPassed
              const bg = isEmpty ? 'rgba(40,48,58,.8)' : isPassed ? '#12B76A' : isContent ? '#7c3aed' : isCurrent ? '#FFB703' : isUnlocked ? '#1f8ad6' : 'rgba(55,65,75,.9)'
              const lvTitle = (levelConfig[i]?.title || '').trim()
              const caption = lvTitle ? `${i + 1}. ${lvTitle}` : `Level ${i + 1}`
              const statusLabel = isEmpty ? '🚧 Coming soon' : isContent ? '📖 Read first' : isPassed ? '✓ Cleared' : isCurrent ? '▶ Play now' : isUnlocked ? '↻ Replay' : '🔒 Locked'
              return (
                <div key={i} style={{ position:'absolute', left:pt.x, top:pt.y, transform:'translate(-50%,-50%)' }}>
                  <button
                    disabled={!isUnlocked}
                    onMouseEnter={() => setHovered(i)}
                    onMouseLeave={() => setHovered(h => (h === i ? null : h))}
                    onClick={() => { if (!panRef.current.moved && isUnlocked) enterLevel(i) }}
                    style={{ width:66, height:66, borderRadius:'50%', border:`4px solid ${(isCurrent || isContent) ? '#fff' : 'rgba(255,255,255,.75)'}`, background:bg, color:'#fff', fontFamily:'Lexend', fontWeight:800, fontSize:21, cursor:isUnlocked ? 'pointer' : 'not-allowed', opacity:isEmpty ? 0.85 : 1, display:'flex', alignItems:'center', justifyContent:'center', boxShadow:'0 6px 14px rgba(0,0,0,.4)', animation:(isCurrent || isContent) ? 'islandPulse 1.4s ease-in-out infinite' : 'none' }}>
                    {isEmpty ? '🚧' : isPassed ? '✓' : isContent ? '📖' : isUnlocked ? (isLast ? '🏆' : i + 1) : '🔒'}
                  </button>
                  {/* Always-visible level caption (number · title · status) — H5P-style clarity. */}
                  <div style={{ position:'absolute', top:72, left:'50%', transform:'translateX(-50%)', textAlign:'center', pointerEvents:'none', width:140 }}>
                    <div style={{ display:'inline-block', maxWidth:140, background:'rgba(0,0,0,.72)', color:'#fff', padding:'3px 9px', borderRadius:8, fontSize:12, fontWeight:800, whiteSpace:'nowrap', overflow:'hidden', textOverflow:'ellipsis' }}>
                      {caption}
                    </div>
                    <div style={{ marginTop:3, fontSize:10, fontWeight:700, color:'#fff', textShadow:'0 1px 2px rgba(0,0,0,.85)' }}>{statusLabel}</div>
                  </div>
                  {hovered === i && (
                    <div style={{ position:'absolute', bottom:78, left:'50%', transform:'translateX(-50%)', background:'rgba(0,0,0,.85)', color:'#fff', padding:'7px 12px', borderRadius:10, whiteSpace:'nowrap', fontSize:12, fontWeight:700, pointerEvents:'none' }}>
                      {isEmpty
                        ? '🚧 No questions added to this level yet'
                        : isContent
                          ? '📖 Read the content first'
                          : `Level ${i + 1} · ${levels[i].length} Q · ${isPassed ? 'cleared' : isCurrent ? 'play now' : isUnlocked ? 'replay' : 'locked'}`}
                    </div>
                  )}
                </div>
              )
            })}
          </div>

          {/* Fixed overlays (not panned) */}
          <div style={{ position:'absolute', top:12, left:0, right:0, textAlign:'center', pointerEvents:'none' }}>
            <span style={{ display:'inline-block', background:'rgba(0,0,0,.4)', padding:'8px 18px', borderRadius:100, fontWeight:800, fontSize:14 }}>
              🗺️ {clearedCount}/{playableLevels.length} cleared · {progressPct}% · all correct to pass
            </span>
          </div>
          {study && (
            <button onClick={() => { setStudyReturnTo('map'); setView('study') }} title="Review the study material"
              style={{ position:'absolute', top:12, left:14, ...mapCtrl, width:'auto', padding:'0 14px', height:40, fontSize:13, fontWeight:800 }}>
              📖 Study
            </button>
          )}
          <div style={{ position:'absolute', bottom:14, right:14, display:'flex', flexDirection:'column', gap:8 }}>
            <button onClick={() => zoomBtn(1.25)} style={mapCtrl}>＋</button>
            <button onClick={() => zoomBtn(1 / 1.25)} style={mapCtrl}>－</button>
            <button onClick={fitMap} style={mapCtrl} title="Recenter">⤢</button>
          </div>
          <div style={{ position:'absolute', bottom:14, left:14, fontSize:11, opacity:.75, pointerEvents:'none' }}>Drag to pan · scroll to zoom · tap a pin</div>
        </div>
      </Shell>
    )
  }

  /* ── DONE ── */
  if (view === 'done') {
    return (
      <Shell>
        <IslandCompleteScreen
          earned={earnedAch}
          totalScore={totalScore}
          levels={playableLevels.length}
          onBack={() => setView('map')}
          onFinish={() => navigate(-1)}
        />
      </Shell>
    )
  }

  /* ── RESULT (per-level pass/fail + achievements/rewards) ── */
  if (view === 'result' && result) {
    // A passed level gets the full celebratory reward screen; a failed level
    // stays put with a "try again" prompt (the next pin remains locked).
    if (result.pass) {
      return (
        <Shell>
          <RewardOverlay
            correct={result.correct}
            graded={result.graded}
            totalScore={totalScore}
            achievements={result.achievements || []}
            nextLevel={result.nextLevel}
            onContinue={() => setView('map')}
          />
        </Shell>
      )
    }
    return (
      <Shell>
        <Center>
          <div style={{ fontSize:60 }}>💪</div>
          <div style={{ fontWeight:800, fontSize:'clamp(24px,6vw,34px)' }}>Almost there!</div>
          {result.graded > 0 && (
            <div style={{ opacity:.85, marginTop:6 }}>{result.correct}/{result.graded} correct</div>
          )}
          <div style={{ opacity:.8, fontSize:13, marginTop:4 }}>Answer <b>every</b> question correctly to unlock the next level.</div>

          <div style={{ display:'flex', gap:10, marginTop:22 }}>
            <button onClick={() => enterLevel(activeLevel)} style={btnPrimary}>Try again</button>
            <button onClick={() => setView('map')} style={btnGhost}>Map</button>
          </div>
        </Center>
      </Shell>
    )
  }

  /* ── LEVEL (question runner) ── */
  const level = levels[activeLevel]
  const q = level[qIdx]
  return (
    <Shell>
      <div style={{ padding:'10px 20px', display:'flex', alignItems:'center', justifyContent:'space-between', fontSize:13, opacity:.9 }}>
        <span>Level {activeLevel + 1}</span>
        <span>Question {qIdx + 1} / {level.length}</span>
      </div>

      <div style={{ flex:1, display:'flex', flexDirection:'column', padding:'8px 18px 24px', gap:16 }}>
        <div style={{ background:'rgba(255,255,255,.95)', color:'#0f172a', borderRadius:18, padding:'22px 24px', textAlign:'center', fontWeight:800, fontSize:'clamp(17px,3.4vw,24px)' }}>
          {q.text}
          {q.media?.url && <img src={q.media.url} alt="" style={{ display:'block', margin:'14px auto 0', maxHeight:160, maxWidth:'100%', borderRadius:12 }} />}
        </div>

        {phase === 'question' && (
          <div style={{ flex:1, opacity: grading ? .6 : 1, pointerEvents: grading ? 'none' : 'auto' }}>
            <AnswerPanel q={q} onAnswer={onAnswer} variant="island" />
          </div>
        )}

        {phase === 'feedback' && last && (
          <div style={{ flex:1, display:'flex', flexDirection:'column', alignItems:'center', justifyContent:'center', gap:14, textAlign:'center' }}>
            <div style={{ fontSize:60 }}>{!last.is_scored ? '📝' : last.is_correct ? '✅' : '❌'}</div>
            <div style={{ fontWeight:800, fontSize:'clamp(24px,6vw,34px)' }}>
              {last._err ? 'Saved' : !last.is_scored ? 'Recorded!' : last.is_correct ? 'Correct!' : 'Not quite'}
            </div>
            {last.is_scored && last.is_correct && last.points_earned > 0 && (
              <div style={{ background:'rgba(255,255,255,.2)', borderRadius:100, padding:'10px 28px', fontWeight:800, fontSize:22 }}>+{last.points_earned} pts</div>
            )}
            <button onClick={advance} style={btnPrimary}>
              {qIdx + 1 < level.length ? 'Next question →' : 'Finish level →'}
            </button>
          </div>
        )}
      </div>
    </Shell>
  )
}

function Center({ children }) {
  return (
    <div style={{ flex:1, display:'flex', flexDirection:'column', alignItems:'center', justifyContent:'center', gap:8, padding:24, textAlign:'center' }}>
      {children}
    </div>
  )
}

/* Newly-unlocked achievements (+ their reward) shown after clearing a level. */
function AchievementBanner({ items }) {
  return (
    <div style={{ marginTop:16, width:'100%', maxWidth:360, display:'flex', flexDirection:'column', gap:8 }}>
      <style>{`@keyframes achPop{0%{transform:scale(.6);opacity:0}60%{transform:scale(1.06)}100%{transform:scale(1);opacity:1}}`}</style>
      <div style={{ fontWeight:800, fontSize:13, letterSpacing:.4, opacity:.85 }}>🎖️ ACHIEVEMENT{items.length > 1 ? 'S' : ''} UNLOCKED</div>
      {items.map((a, i) => (
        <div key={a.key || a.id || i}
          style={{ display:'flex', alignItems:'center', gap:12, background:'rgba(255,255,255,.16)', border:'1px solid rgba(255,255,255,.28)', borderRadius:14, padding:'10px 14px', animation:`achPop .4s ease ${i * 0.08}s both` }}>
          <div style={{ fontSize:30 }}>{a.icon || '🏅'}</div>
          <div style={{ textAlign:'left', flex:1, minWidth:0 }}>
            <div style={{ fontWeight:800, fontSize:15 }}>{a.title}</div>
            {a.reward && <div style={{ fontSize:12, opacity:.85 }}>🎁 {a.reward}</div>}
          </div>
          {a.bonus > 0 && <div style={{ fontWeight:800, fontSize:14, background:'rgba(255,215,0,.25)', borderRadius:100, padding:'4px 12px', whiteSpace:'nowrap' }}>+{a.bonus}</div>}
        </div>
      ))}
    </div>
  )
}

/* Count a number up to `target` over `ms` for a satisfying score tally. */
function useCountUp(target, ms = 900) {
  const [val, setVal] = useState(0)
  useEffect(() => {
    let raf
    const start = performance.now()
    const from = 0
    const tick = now => {
      const t = Math.min(1, (now - start) / ms)
      const eased = 1 - Math.pow(1 - t, 3)
      setVal(Math.round(from + (target - from) * eased))
      if (t < 1) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [target, ms])
  return val
}

const CONFETTI_COLORS = ['#FFD700', '#12B76A', '#1368CE', '#ff7e79', '#a855f7', '#f97316']

/* Reusable celebration backdrop: rotating golden light rays, a pulsing glow
   halo, and falling confetti — the "lights" reinforcement shared by the
   level-clear and island-complete screens. Sits behind the content (zIndex 0). */
function CelebrationFX({ confetti = 34 }) {
  const pieces = Array.from({ length: confetti }, (_, i) => i)
  return (
    <div style={{ position:'absolute', inset:0, pointerEvents:'none', overflow:'hidden', zIndex:0 }}>
      <style>{`
        @keyframes rfall{0%{transform:translateY(-30px) rotate(0);opacity:1}100%{transform:translateY(680px) rotate(680deg);opacity:.12}}
        @keyframes rspin{to{transform:rotate(360deg)}}
        @keyframes rpulse{0%,100%{transform:scale(.82);opacity:.4}50%{transform:scale(1.12);opacity:.85}}
      `}</style>
      {/* radiant light rays + glow halo */}
      <div style={{ position:'absolute', inset:0, display:'flex', alignItems:'center', justifyContent:'center' }}>
        <div style={{
          width:'150vmax', height:'150vmax', borderRadius:'50%',
          background:'repeating-conic-gradient(rgba(255,215,0,.14) 0deg 9deg, rgba(255,215,0,0) 9deg 18deg)',
          WebkitMaskImage:'radial-gradient(circle, #000 8%, transparent 55%)',
          maskImage:'radial-gradient(circle, #000 8%, transparent 55%)',
          animation:'rspin 16s linear infinite',
        }} />
        <div style={{
          position:'absolute', width:320, height:320, borderRadius:'50%',
          background:'radial-gradient(circle, rgba(255,215,0,.32), rgba(255,215,0,0) 70%)',
          animation:'rpulse 2.4s ease-in-out infinite',
        }} />
      </div>
      {/* confetti */}
      {pieces.map(i => {
        const left = (i * 37) % 100
        const delay = (i % 10) * 0.12
        const dur = 1.7 + (i % 5) * 0.25
        const size = 7 + (i % 4) * 3
        return (
          <span key={i} style={{
            position:'absolute', top:0, left:`${left}%`, width:size, height:size * 1.4,
            background: CONFETTI_COLORS[i % CONFETTI_COLORS.length], borderRadius:2,
            animation:`rfall ${dur}s linear ${delay}s infinite`,
          }} />
        )
      })}
    </div>
  )
}

/* Celebratory level-clear screen: light show, a popping trophy, an animated
   score tally, any unlocked achievements, and a glowing Continue CTA. */
function RewardOverlay({ correct, graded, totalScore, achievements, nextLevel, onContinue }) {
  const score = useCountUp(totalScore || 0)
  return (
    <div style={{ flex:1, display:'flex', flexDirection:'column', alignItems:'center', justifyContent:'center', gap:8, padding:24, textAlign:'center', position:'relative', overflow:'hidden' }}>
      <style>{`
        @keyframes rpop{0%{transform:scale(.3);opacity:0}55%{transform:scale(1.18)}100%{transform:scale(1);opacity:1}}
        @keyframes rglow{0%,100%{box-shadow:0 0 0 0 rgba(255,215,0,.4)}50%{box-shadow:0 0 38px 12px rgba(255,215,0,.55)}}
        @keyframes rrise{0%{transform:translateY(14px);opacity:0}100%{transform:translateY(0);opacity:1}}
      `}</style>
      <CelebrationFX />

      <div style={{ position:'relative', zIndex:1, width:104, height:104, borderRadius:'50%', display:'flex', alignItems:'center', justifyContent:'center', fontSize:54, background:'radial-gradient(circle at 50% 35%, #ffe680, #f5a623)', animation:'rpop .5s cubic-bezier(.34,1.56,.64,1) both, rglow 1.8s ease-in-out .5s infinite' }}>🏆</div>

      <div style={{ position:'relative', zIndex:1, fontWeight:900, fontSize:'clamp(26px,7vw,38px)', animation:'rrise .4s ease .15s both' }}>Level Cleared!</div>
      {graded > 0 && (
        <div style={{ position:'relative', zIndex:1, opacity:.9, animation:'rrise .4s ease .22s both' }}>Perfect — {correct}/{graded} correct ✨</div>
      )}

      <div style={{ position:'relative', zIndex:1, marginTop:8, fontWeight:800, fontSize:20, background:'rgba(255,255,255,.16)', border:'1px solid rgba(255,255,255,.28)', borderRadius:100, padding:'8px 22px', animation:'rrise .4s ease .3s both' }}>
        ⭐ {score.toLocaleString()} pts
      </div>

      {achievements.length > 0 && <AchievementBanner items={achievements} />}

      {nextLevel && (
        <div style={{ position:'relative', zIndex:1, marginTop:14, opacity:.95, fontSize:14, fontWeight:700, animation:'rrise .4s ease .38s both' }}>
          ⛳ Up next: Level {nextLevel.index + 1}{nextLevel.title ? ` · ${nextLevel.title}` : ''}
        </div>
      )}

      <div style={{ position:'relative', zIndex:1, display:'flex', gap:10, marginTop:22 }}>
        <button onClick={onContinue} style={{ ...btnPrimary, animation:'rglow 1.8s ease-in-out infinite' }}>
          {nextLevel ? 'Continue →' : 'Back to map →'}
        </button>
      </div>
    </div>
  )
}

/* Merge newly-awarded achievements into the running list, deduped by unique key. */
function mergeAch(existing, incoming) {
  const seen = new Set(existing.map(a => a.key))
  return [...existing, ...incoming.filter(a => a && !seen.has(a.key))]
}

/* Group earned achievements by type (with a count) for the end-of-island grid. */
function groupAchievements(earned) {
  const g = {}
  for (const a of earned) {
    const id = a.id || a.key || a.title
    if (!g[id]) { g[id] = { ...a, count: 0 } }
    g[id].count++
  }
  return Object.values(g)
}

/* Gamified island-complete screen: trophy + light show, an animated score, and
   an interactive grid of every achievement collected across the whole island. */
function IslandCompleteScreen({ earned, totalScore, levels, onBack, onFinish }) {
  const score = useCountUp(totalScore || 0, 1200)
  const badges = groupAchievements(earned)
  return (
    <div style={{ flex:1, display:'flex', flexDirection:'column', alignItems:'center', justifyContent:'center', gap:10, padding:'24px 18px', textAlign:'center', position:'relative', overflow:'hidden' }}>
      <style>{`
        @keyframes rpop{0%{transform:scale(.3);opacity:0}55%{transform:scale(1.2)}100%{transform:scale(1);opacity:1}}
        @keyframes rglow{0%,100%{box-shadow:0 0 0 0 rgba(255,215,0,.4)}50%{box-shadow:0 0 46px 14px rgba(255,215,0,.6)}}
        @keyframes badgeIn{0%{transform:scale(.4) translateY(10px);opacity:0}60%{transform:scale(1.12)}100%{transform:scale(1) translateY(0);opacity:1}}
      `}</style>
      <CelebrationFX confetti={46} />

      <div style={{ position:'relative', zIndex:1, width:120, height:120, borderRadius:'50%', display:'flex', alignItems:'center', justifyContent:'center', fontSize:64, background:'radial-gradient(circle at 50% 35%, #ffe680, #f5a623)', animation:'rpop .55s cubic-bezier(.34,1.56,.64,1) both, rglow 2s ease-in-out .5s infinite' }}>🏆</div>

      <div style={{ position:'relative', zIndex:1, fontWeight:900, fontSize:'clamp(28px,8vw,44px)' }}>Island Complete!</div>
      <div style={{ position:'relative', zIndex:1, opacity:.9 }}>You cleared all {levels} levels 🎉</div>
      <div style={{ position:'relative', zIndex:1, marginTop:6, fontWeight:800, fontSize:24, background:'rgba(255,255,255,.16)', border:'1px solid rgba(255,255,255,.28)', borderRadius:100, padding:'10px 30px' }}>⭐ {score.toLocaleString()} pts</div>

      {badges.length > 0 && (
        <div style={{ position:'relative', zIndex:1, width:'100%', maxWidth:520, marginTop:10 }}>
          <div style={{ fontWeight:800, fontSize:13, letterSpacing:.5, opacity:.85, marginBottom:10 }}>🏅 ACHIEVEMENTS COLLECTED</div>
          <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fit, minmax(148px,1fr))', gap:10 }}>
            {badges.map((b, i) => (
              <div key={b.id || i} title={b.reward || b.title} style={{ display:'flex', flexDirection:'column', alignItems:'center', gap:4, padding:'14px 10px', borderRadius:16, background:'rgba(255,255,255,.12)', border:'1px solid rgba(255,215,0,.4)', animation:`badgeIn .5s cubic-bezier(.34,1.56,.64,1) ${i * 0.1}s both` }}>
                <div style={{ fontSize:34, filter:'drop-shadow(0 3px 8px rgba(0,0,0,.4))' }}>{b.icon || '🏅'}</div>
                <div style={{ fontWeight:800, fontSize:13 }}>{b.title}{b.count > 1 ? ` ×${b.count}` : ''}</div>
                {b.reward && <div style={{ fontSize:11, opacity:.85, color:'#FFE08A' }}>🎁 {b.reward}</div>}
              </div>
            ))}
          </div>
        </div>
      )}

      <div style={{ position:'relative', zIndex:1, display:'flex', gap:10, marginTop:22 }}>
        <button onClick={onBack} style={btnGhost}>Back to map</button>
        <button onClick={onFinish} style={{ ...btnPrimary, animation:'rglow 1.8s ease-in-out infinite' }}>Finish 🎓</button>
      </div>
    </div>
  )
}

/* Lightweight identity screen so progress can be attributed for the instructor view. */
function NameGate({ onStart, onExit }) {
  const [name, setName] = useState('')
  const [character, setCharacter] = useState(CHARACTERS[0])

  const begin = () => {
    const nickname = name.trim()
    if (!nickname) return
    const uid = `p_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`
    onStart({ uid, nickname, avatar: { character, accessory: '', bg: '#0057B8' } })
  }

  return (
    <div style={{ minHeight:'100vh', background:BG, display:'flex', flexDirection:'column', alignItems:'center', justifyContent:'center', gap:18, padding:24, fontFamily:'Lexend, sans-serif', color:'#fff', textAlign:'center' }}>
      <div style={{ fontSize:52 }}>🏝️</div>
      <div style={{ fontWeight:800, fontSize:'clamp(22px,6vw,30px)' }}>Island Challenge</div>
      <div style={{ opacity:.85, fontSize:13, marginTop:-6 }}>Pick a name and a buddy to begin.</div>

      <input value={name} onChange={e => setName(e.target.value)} maxLength={30} placeholder="Your nickname"
        onKeyDown={e => e.key === 'Enter' && begin()}
        style={{ width:'100%', maxWidth:300, padding:'13px 16px', borderRadius:12, border:'none', fontSize:16, fontFamily:'Lexend', textAlign:'center', outline:'none' }} />

      <div style={{ display:'flex', flexWrap:'wrap', gap:8, justifyContent:'center', maxWidth:320 }}>
        {CHARACTERS.map(c => (
          <button key={c} onClick={() => setCharacter(c)}
            style={{ fontSize:26, width:48, height:48, borderRadius:12, cursor:'pointer',
              border: character === c ? '3px solid #FFD700' : '2px solid rgba(255,255,255,.25)',
              background: character === c ? 'rgba(255,215,0,.2)' : 'rgba(255,255,255,.1)' }}>{c}</button>
        ))}
      </div>

      <div style={{ display:'flex', gap:10, marginTop:8 }}>
        <button onClick={onExit} style={btnGhost}>← Exit</button>
        <button onClick={begin} disabled={!name.trim()} style={{ ...btnPrimary, opacity: name.trim() ? 1 : .5 }}>Start →</button>
      </div>
    </div>
  )
}

const btnPrimary = { background:'#FFD700', color:'#0f172a', border:'none', borderRadius:12, padding:'13px 26px', fontFamily:'Lexend', fontWeight:800, fontSize:15, cursor:'pointer' }
const btnGhost   = { background:'rgba(255,255,255,.15)', color:'#fff', border:'1px solid rgba(255,255,255,.3)', borderRadius:10, padding:'9px 16px', fontFamily:'Lexend', fontWeight:700, fontSize:13, cursor:'pointer' }
const mapCtrl    = { width:40, height:40, borderRadius:10, border:'none', background:'rgba(255,255,255,.92)', color:'#0f172a', fontWeight:800, fontSize:20, cursor:'pointer', boxShadow:'0 3px 8px rgba(0,0,0,.3)' }
