/**
 * src/utils/gameSession.js
 * API-backed session store — replaces localStorage with real HTTP calls.
 */

import { useEffect, useRef } from 'react'
import api from '../lib/api'
import { getEcho } from '../lib/echo'

export const POLL_MS = 1500

/* ── Data normalization ─────────────────────────────────── */
export function normalizeQuestion(q) {
  if (!q) return null
  return {
    id: q.id,
    text: q.text,
    type: q.type,
    level: Number.isInteger(q.level) ? q.level : null,
    question_type: q.question_type || 'graded',
    options: q.options || [],
    correct: parseInt(q.correct_answer ?? '0', 10),
    correct_answer: q.correct_answer ?? null,
    timeLimit: q.time_limit || 30,
    pointsMode: q.points_mode || 'standard',
    maxPoints: typeof q.max_points === 'number' ? q.max_points : 100,
    answerMode: q.answer_mode || 'single',
    answer_mode: q.answer_mode || 'single',
    meta: q.meta || null,
    media: q.media || null,
  }
}

function normalizePlayer(p) {
  return {
    id: p.id,
    name: p.name,
    avatar: p.avatar || { character: '🦊', accessory: '🎩', bg: '#0057B8' },
    score: p.score || 0,
    streak: p.streak || 0,
    lastCorrect: p.last_correct || false,
  }
}

export function normalizeSession(data) {
  if (!data) return null
  return {
    pin: data.pin,
    env: data.env,
    quizTitle: data.quiz_title,
    quizId: data.quiz_id,
    anticheatMaxWarnings: typeof data.anticheat_max_warnings === 'number' ? data.anticheat_max_warnings : null,
    status: data.status,
    currentQ: data.current_question_index || 0,
    questionStart: data.question_start || null,
    totalQuestions: data.total_questions || 0,
    questions: (data.all_questions || []).map(normalizeQuestion),
    currentQuestion: normalizeQuestion(data.current_question),
    players: (data.players || []).map(normalizePlayer),
    playerCount: data.player_count || 0,
    voteCounts: data.vote_counts || {},
    answersMap: data.answers_map || {},
    metadata: data.metadata || {},
    recentReactions: (data.recent_reactions || []).map(r => ({
      playerName: r.player_name || r.playerName || '',
      emoji: r.emoji || '',
      ts: r.created_at || r.ts || '',
    })),
  }
}

/* ── Instructor API ─────────────────────────────────────── */
// Note: session endpoints use response()->json(new SessionResource(...)) which
// does NOT wrap in "data", so we normalise the body directly.

export async function createSession({ quizId, env }) {
  const { data } = await api.post('/sessions', { quiz_id: quizId, environment: env })
  return normalizeSession(data)
}

export async function pushQuestion(pin) {
  const { data } = await api.post(`/sessions/${pin}/next-question`)
  return normalizeSession(data)
}

export async function revealResults(pin) {
  const { data } = await api.post(`/sessions/${pin}/reveal-results`)
  return normalizeSession(data)
}

export async function showLeaderboard(pin) {
  const { data } = await api.post(`/sessions/${pin}/show-leaderboard`)
  return normalizeSession(data)
}

export async function endSession(pin) {
  if (!pin) return null
  try {
    const { data } = await api.post(`/sessions/${pin}/end`)
    return normalizeSession(data)
  } catch {
    return null
  }
}

export async function getSession(pin) {
  const { data } = await api.get(`/sessions/${pin}`)
  return normalizeSession(data)
}

/* ── Student API ────────────────────────────────────────── */
export async function joinSession(pin, name, avatar) {
  const playerUid = `p_${Date.now()}_${Math.random().toString(36).slice(2)}`
  const { data } = await api.post(`/sessions/${pin}/join`, {
    player_uid: playerUid,
    nickname: name,
    avatar,
  })
  const session = normalizeSession(data.session)
  const raw = data.player
  const player = {
    id: raw.id,
    name: raw.name,
    avatar: raw.avatar || avatar,
    score: raw.score || 0,
    streak: raw.streak || 0,
  }
  return { ok: true, session, player }
}

export async function submitAnswer(pin, playerId, answerValue, responseTimeMs = 0) {
  // answerValue may be a number (MCQ index) or a string (any other type).
  // Backend always reads it as a string — see QuestionTypeHandler for encoding.
  // Returns {is_correct, points_earned, time_factor, score, streak} directly.
  const { data } = await api.post(`/sessions/${pin}/answer`, {
    player_uid: playerId,
    answer_value: String(answerValue),
    response_time_ms: responseTimeMs,
  })
  return data
}

/**
 * Reports an anti-cheat violation (tab switch, blocked shortcut, etc.).
 * `playerUid` is the player.id returned by joinSession (SessionPlayerResource.id).
 * Fire-and-forget — failures (offline, rate-limit) must never break the quiz.
 * Returns { violation_count, penalty_applied, score, is_eliminated, max_violations } or null.
 */
export async function recordViolation(pin, playerUid, type, detail = null, questionIndex = null) {
  if (!pin || !playerUid || !type) return null
  try {
    const { data } = await api.post(`/sessions/${pin}/violation`, {
      player_uid: playerUid,
      type,
      detail,
      question_index: questionIndex,
    })
    return data
  } catch (_) {
    return null
  }
}

/* ── Island management (instructor CRUD) ────────────────── */
// Islands are independent of quizzes: each has its own environment, map size
// and study content (it may optionally borrow a linked quiz's questions).

export async function listIslands() {
  const { data } = await api.get('/islands')
  return data.data || []
}

export async function getIslandAdmin(islandId) {
  const { data } = await api.get(`/islands/${islandId}`)
  return data.data || data
}

export async function createIsland(payload) {
  const { data } = await api.post('/islands', payload)
  return data.data || data
}

export async function updateIsland(islandId, payload) {
  const { data } = await api.put(`/islands/${islandId}`, payload)
  return data.data || data
}

export async function deleteIsland(islandId) {
  await api.delete(`/islands/${islandId}`)
}

/* ── Island (self-paced solo practice) ──────────────────── */
function normalizeIsland(data) {
  return {
    run: data.run,
    session: data.session || null,
    island: data.island,
    levelSize: data.level_size || 3,
    levelConfig: Array.isArray(data.level_config) ? data.level_config : [],
    passRatio: typeof data.pass_ratio === 'number' ? data.pass_ratio : 0.6,
    anticheatMaxWarnings: typeof data.anticheat_max_warnings === 'number' ? data.anticheat_max_warnings : null,
    totalLevels: data.total_levels || 0,
    pins: Array.isArray(data.pins) ? data.pins : null,
    questions: (data.questions || []).map(normalizeQuestion),
  }
}

export async function getIsland(islandId) {
  const { data } = await api.get(`/island/${islandId}`)
  return normalizeIsland(data)
}

export async function startIsland(islandId, { playerUid, nickname, avatar }) {
  const { data } = await api.post(`/island/${islandId}/start`, { player_uid: playerUid, nickname, avatar })
  return normalizeIsland(data)
}

export async function saveIslandPins(islandId, pins) {
  const { data } = await api.put(`/islands/${islandId}/pins`, { pins })
  return data.pins
}

export async function updateIslandProgress(islandId, { playerUid, currentLevel, levelsPassed, score, completed }) {
  try {
    await api.post(`/island/${islandId}/progress`, {
      player_uid: playerUid,
      current_level: currentLevel,
      levels_passed: levelsPassed,
      score,
      completed,
    })
  } catch { /* fire-and-forget: local play must never block on the network */ }
}

export async function getIslandRuns(islandId) {
  const { data } = await api.get(`/islands/${islandId}/runs`)
  return data.runs || []
}

// Instructor struggle analytics: hardest level + most-missed questions.
export async function getIslandAnalytics(islandId) {
  const { data } = await api.get(`/islands/${islandId}/analytics`)
  return data // { levels, questions, hardest_level, player_count }
}

// Solo level completion: server validates the strict 100% gate, awards
// achievements/score, records stuck analytics, and returns the next level.
export async function completeIslandSolo(islandId, { playerUid, level, correct, total, score, questionResults = [] }) {
  const { data } = await api.post(`/island/${islandId}/level-complete`, {
    player_uid: playerUid,
    level,
    correct,
    total,
    score,
    question_results: questionResults,
  })
  return data // { passed, level, score, levels_passed, current_level, completed, achievements, next_level }
}

export async function gradeIslandAnswer(islandId, { questionId, answerValue, responseTimeMs = 0, streak = 0 }) {
  const { data } = await api.post(`/island/${islandId}/grade`, {
    question_id: questionId,
    answer_value: String(answerValue),
    response_time_ms: responseTimeMs,
    streak,
  })
  return data // { is_correct, is_scored, points_earned }
}

/* ── AI generation per configured level type (instructor) ── */
export async function generateLevelQuestions(islandId, { level, material, difficulty = 'medium', language = 'en' } = {}) {
  const body = { difficulty, language }
  if (typeof level === 'number') body.level = level
  if (material) body.material = material
  const { data } = await api.post(`/islands/${islandId}/generate-level-questions`, body)
  return data.questions || [] // AI-shape questions, each tagged with `level`
}

/* ── Hosted Island sessions (PIN + QR, self-paced) ──────── */
// Instructor: open a session and get a PIN + QR-able join URL.
export async function hostIslandSession(islandId) {
  const { data } = await api.post(`/islands/${islandId}/host`)
  return data // { id, pin, status, join_url, island, ... }
}

export async function endIslandSession(sessionId) {
  if (!sessionId) return null
  try {
    const { data } = await api.post(`/island-sessions/${sessionId}/end`)
    return data
  } catch {
    return null
  }
}

// Instructor live monitor: { session, runs: [...] }
export async function getIslandSessionRuns(sessionId) {
  const { data } = await api.get(`/island-sessions/${sessionId}/runs`)
  return data
}

// Student: join via PIN, returns run + the full island play payload.
export async function joinIslandSession(pin, { playerUid, nickname, avatar }) {
  const { data } = await api.post(`/play/${pin}/join`, { player_uid: playerUid, nickname, avatar })
  return normalizeIsland(data)
}

// Student: resolve a PIN to the island map without joining.
export async function getPlaySession(pin) {
  const { data } = await api.get(`/play/${pin}`)
  return normalizeIsland(data)
}

export async function gradeIslandSessionAnswer(pin, { questionId, answerValue, responseTimeMs = 0, streak = 0 }) {
  const { data } = await api.post(`/play/${pin}/grade`, {
    question_id: questionId,
    answer_value: String(answerValue),
    response_time_ms: responseTimeMs,
    streak,
  })
  return data // { is_correct, is_scored, points_earned }
}

// Student: report a finished level — server validates, awards achievements,
// returns { passed, achievements:[...], next_level, score, completed, ... }.
export async function completeIslandLevel(pin, { playerUid, level, correct, total, score, questionResults = [] }) {
  const { data } = await api.post(`/play/${pin}/level-complete`, {
    player_uid: playerUid,
    level,
    correct,
    total,
    score,
    question_results: questionResults,
  })
  return data
}

export async function sendReaction(pin, playerId, emoji) {
  await api.post(`/sessions/${pin}/reaction`, {
    player_uid: playerId,
    emoji,
  }).catch(() => {})
}

// Alias kept for backward compat
export async function pollSession(pin) {
  return getSession(pin)
}

/* ── React Hooks ────────────────────────────────────────── */

/* Session lifecycle events the host broadcasts on the public `session.{pin}`
   channel. Any of them means the shared state changed and students should pull
   fresh state. (Reactions have their own channel — see useReactionPoll.) */
const SESSION_PUSH_EVENTS = [
  'QuestionStarted', 'ResultsRevealed', 'LeaderboardUpdated', 'SessionEnded', 'SessionPlayerJoined',
]

/* Safety-net poll interval. Real-time updates come from WebSocket push below;
   this slow poll only covers missed events while the socket is healthy.
   (Was 1.5s of constant polling — the per-student load that didn't scale.) */
const FALLBACK_POLL_MS = 10000

/* Degraded-mode poll interval, used while the WebSocket is NOT connected
   (Reverb down, blocked by a proxy, or still connecting). Fast enough that
   students still see the instructor advance in near-real-time. */
const DISCONNECTED_POLL_MS = 2000

/* True when the underlying Pusher/Reverb socket is currently connected. */
function echoConnected() {
  try { return getEcho().connector?.pusher?.connection?.state === 'connected' }
  catch (_) { return false }
}

/**
 * Keeps session state fresh, driven primarily by WebSocket push.
 *
 * Students subscribe to the public `session.{pin}` channel and re-fetch the
 * (server-authoritative, answer-stripped) session whenever the host advances a
 * phase, instead of polling every 1.5s. A small random delay spreads 100+
 * students' re-fetches so an event doesn't stampede the API all at once. A slow
 * fallback poll remains as a safety net. onUpdate fires only when
 * status/question/player-count actually changes (deduped by hash).
 */
export function useSessionPoll(pin, onUpdate) {
  const onUpdateRef = useRef(onUpdate)
  onUpdateRef.current = onUpdate
  const prevHashRef = useRef(null)

  useEffect(() => {
    if (!pin) return
    let cancelled = false

    const refresh = async () => {
      try {
        const s = await getSession(pin)
        if (cancelled || !s) return
        const hash = `${s.status}:${s.currentQ}:${s.playerCount}`
        if (hash !== prevHashRef.current) {
          prevHashRef.current = hash
          onUpdateRef.current(s)
        }
      } catch (_) {
        // ignore transient network errors — the fallback poll will retry
      }
    }

    // Initial load.
    refresh()

    // PUSH: re-fetch when the host advances the session. Jitter (0–400ms) keeps
    // a roomful of students from hitting the API at the same instant.
    const channelName = `session.${pin}`
    const channel = getEcho().channel(channelName)
    const onPush = () => { if (!cancelled) setTimeout(refresh, Math.random() * 400) }
    SESSION_PUSH_EVENTS.forEach(evt => channel.listen(`.${evt}`, onPush))

    // FALLBACK: self-scheduling poll. Slow while the socket is healthy (it only
    // covers missed events), fast while the socket is down/connecting so the
    // session still feels real-time when push isn't available.
    let timeoutId = null
    const loop = async () => {
      if (cancelled) return
      await refresh()
      if (cancelled) return
      timeoutId = setTimeout(loop, echoConnected() ? FALLBACK_POLL_MS : DISCONNECTED_POLL_MS)
    }
    timeoutId = setTimeout(loop, echoConnected() ? FALLBACK_POLL_MS : DISCONNECTED_POLL_MS)

    return () => {
      cancelled = true
      clearTimeout(timeoutId)
      try { getEcho().leaveChannel(channelName) } catch (_) { /* noop */ }
    }
  }, [pin])
}

/**
 * Subscribes to the public reactions.{pin} Echo channel.
 * Works for both students (reads pin from sessionStorage) and the host (pass pin directly).
 */
export function useReactionPoll(onReaction, channelPin = null) {
  const effectivePin = channelPin || sessionStorage.getItem('qp_pin')
  const cbRef = useRef(onReaction)
  cbRef.current = onReaction

  useEffect(() => {
    if (!effectivePin) return
    const channel = getEcho().channel(`reactions.${effectivePin}`)
    channel.listen('.ReactionReceived', r => {
      cbRef.current({
        playerName: r.player_name,
        emoji: r.emoji,
        avatar: r.avatar,
      })
    })
    return () => getEcho().leaveChannel(`reactions.${effectivePin}`)
  }, [effectivePin])
}
