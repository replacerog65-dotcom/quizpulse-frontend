// src/utils/questionTransforms.js
// Shared converters between the UI question shape and the API payload shape.
// Used by both CreateQuiz (quizzes) and IslandEditor (islands) so the two stay
// in lockstep. Keep behaviour identical to the original CreateQuiz-local versions.

export const COLLECTION_Q_TYPES = new Set(['poll', 'scale', 'brain', 'drop'])

/* ── Convert UI question → API payload ──────────────────── */
export function questionToApi(q, order) {
  const isCollection = COLLECTION_Q_TYPES.has(q.type)
  const base = {
    type: q.type,
    question_type: isCollection ? 'ungraded' : (q.question_type || 'graded'),
    text: q.text || 'Question',
    order,
    level: Number.isInteger(q.level) ? q.level : null,
    time_limit: q.timeLimit || (q.type === 'speed' ? 10 : 30),
    points_mode: isCollection ? 'none' : 'standard',
    max_points: isCollection ? 1 : Math.max(1, Math.min(100, q.maxPoints ?? 100)),
    answer_mode: q.answerMode || 'single',
    media: q.media || null,
    meta: null,
  }

  if (q.type === 'mcq' || q.type === 'speed') {
    const answers = q.answers || []
    const nonEmpty = answers.filter(a => a.t && a.t.trim())
    const options = nonEmpty.map(a => a.t)
    const correctIdx = nonEmpty.findIndex(a => a.c)
    return { ...base, options, correct_answer: String(Math.max(0, correctIdx)) }
  }
  if (q.type === 'image') {
    const answers = q.answers || []
    const options = answers.map(a => ({ url: a.url || '', name: a.name || '' }))
    const correctIdx = answers.findIndex(a => a.c)
    return { ...base, options, correct_answer: String(Math.max(0, correctIdx)) }
  }
  if (q.type === 'tf') {
    return { ...base, options: ['True', 'False'], correct_answer: q.correct !== false ? 'true' : 'false' }
  }
  if (q.type === 'type') {
    return { ...base, options: [], correct_answer: q.correctAnswer || '' }
  }
  if (q.type === 'fill_blank') {
    const answers = (q.blankAnswers || []).map(a => a.trim())
    return { ...base, options: [], correct_answer: answers.join('|') }
  }
  if (q.type === 'drag_text') {
    // Same storage as fill_blank (one answer per ___ blank), plus optional
    // distractor words for the draggable bank. The bank itself is built
    // server-side from these (see LiveQuestionResource) so it can be shuffled.
    const answers = (q.blankAnswers || []).map(a => a.trim())
    const distractors = (q.distractors || []).map(d => d.trim()).filter(Boolean)
    return { ...base, options: [], correct_answer: answers.join('|'), meta: { distractors } }
  }
  if (q.type === 'numeric') {
    return {
      ...base, options: [], correct_answer: String(q.correctAnswer || '0'),
      meta: { tolerance: parseFloat(q.tolerance) || 0 },
    }
  }
  if (q.type === 'puzzle') {
    const pieces = q.pieces || []
    return { ...base, options: pieces, correct_answer: pieces.map((_, i) => i).join(',') }
  }
  if (q.type === 'matching') {
    const pairs = q.pairs || []
    const leftCol  = pairs.map(p => p.left)
    const rightCol = pairs.map(p => p.right)
    const correctPairs = pairs.map((_, i) => `${i}:${i}`).join(',')
    return { ...base, options: { left: leftCol, right: rightCol }, correct_answer: correctPairs }
  }
  if (q.type === 'poll') {
    const options = (q.options || []).filter(o => o && String(o).trim())
    return { ...base, options, correct_answer: '' }
  }
  if (q.type === 'scale') {
    return {
      ...base, options: [], correct_answer: '',
      meta: { min: 1, max: q.steps || 5, steps: q.steps || 5, minLabel: q.minLabel || 'Strongly Disagree', maxLabel: q.maxLabel || 'Strongly Agree' },
    }
  }
  if (q.type === 'drop' || q.type === 'pin') {
    return {
      ...base, options: [], correct_answer: null,
      meta: { target: { x: parseFloat(q.pinX) || 50, y: parseFloat(q.pinY) || 50 }, radius: 8 },
    }
  }
  if (q.type === 'brain') {
    return { ...base, options: [], correct_answer: '' }
  }
  return { ...base, options: [], correct_answer: '' }
}

/* ── Convert API question → UI format ───────────────────── */
export function apiQuestionToUi(q) {
  const base = {
    id: q.id || Date.now() + Math.random(),
    _apiId: q.id,
    type: q.type || 'mcq',
    level: Number.isInteger(q.level) ? q.level : null,
    question_type: q.question_type || 'graded',
    text: q.text || '',
    media: q.media ? (Array.isArray(q.media) ? null : q.media) : null,
    timeLimit: q.time_limit || 30,
    pointsMode: q.points_mode || 'standard',
    maxPoints: typeof q.max_points === 'number' ? q.max_points : 100,
    answerMode: q.answer_mode || 'single',
  }

  if (q.type === 'mcq' || q.type === 'speed') {
    const options = Array.isArray(q.options) ? q.options : ['', '', '', '']
    const correctIdx = parseInt(q.correct_answer ?? '0', 10)
    return { ...base, answers: options.map((t, i) => ({ t: typeof t === 'string' ? t : '', c: i === correctIdx })) }
  }
  if (q.type === 'image') {
    const options = Array.isArray(q.options) ? q.options : [{}, {}, {}, {}]
    const correctIdx = parseInt(q.correct_answer ?? '0', 10)
    return {
      ...base,
      answers: options.map((opt, i) => ({
        url:  opt && typeof opt === 'object' ? (opt.url  || '') : (typeof opt === 'string' ? opt : ''),
        name: opt && typeof opt === 'object' ? (opt.name || '') : '',
        c: i === correctIdx,
      })),
    }
  }
  if (q.type === 'tf') {
    return { ...base, correct: q.correct_answer === 'true' }
  }
  if (q.type === 'type') {
    return { ...base, correctAnswer: q.correct_answer || '' }
  }
  if (q.type === 'fill_blank') {
    const blanks = (q.correct_answer || '').split('|')
    return { ...base, blankAnswers: blanks }
  }
  if (q.type === 'drag_text') {
    const blanks = (q.correct_answer || '').split('|')
    return { ...base, blankAnswers: blanks, distractors: Array.isArray(q.meta?.distractors) ? q.meta.distractors : [] }
  }
  if (q.type === 'numeric') {
    return { ...base, correctAnswer: q.correct_answer || '', tolerance: String(q.meta?.tolerance ?? 0) }
  }
  if (q.type === 'puzzle') {
    return { ...base, pieces: Array.isArray(q.options) ? q.options : ['', '', '', ''] }
  }
  if (q.type === 'matching') {
    const left  = q.options?.left  || []
    const right = q.options?.right || []
    return { ...base, pairs: left.map((l, i) => ({ left: l, right: right[i] || '' })) }
  }
  if (q.type === 'poll') {
    return { ...base, options: Array.isArray(q.options) ? q.options : ['', '', '', ''] }
  }
  if (q.type === 'scale') {
    const meta = q.meta || {}
    return { ...base, minLabel: meta.minLabel || 'Strongly Disagree', maxLabel: meta.maxLabel || 'Strongly Agree', steps: meta.steps || 5 }
  }
  if (q.type === 'drop' || q.type === 'pin') {
    const target = q.meta?.target || {}
    return { ...base, pinX: String(target.x ?? ''), pinY: String(target.y ?? '') }
  }
  return base
}
