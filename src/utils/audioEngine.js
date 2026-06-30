/**
 * src/utils/audioEngine.js
 * Synthesized audio using Web Audio API.
 * All sounds generated in real-time — no audio files required.
 */

let ctx = null
let masterGain = null
let bgInterval = null
let bgNodes = []

function getCtx() {
  if (!ctx || !masterGain) {
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)()
      masterGain = ctx.createGain()
      masterGain.gain.value = 0.65
      masterGain.connect(ctx.destination)
    } catch { ctx = null; masterGain = null; return null }
  }
  if (ctx.state === 'suspended') ctx.resume().catch(() => {})
  return ctx
}

/* ── Core primitive builders ────────────────────────────── */

function osc(freq, start, dur, type = 'sine', vol = 0.18, out = null) {
  const c = getCtx(); if (!c || !masterGain) return null
  const o = c.createOscillator()
  const g = c.createGain()
  const dest = out || masterGain
  o.connect(g); g.connect(dest)
  o.type = type; o.frequency.value = freq
  const now = c.currentTime + start
  g.gain.setValueAtTime(0, now)
  g.gain.linearRampToValueAtTime(vol, now + 0.01)
  g.gain.exponentialRampToValueAtTime(0.001, now + dur)
  o.start(now); o.stop(now + dur + 0.05)
  return o
}

function oscSweep(freqStart, freqEnd, start, dur, type = 'sine', vol = 0.18, out = null) {
  const c = getCtx(); if (!c || !masterGain) return null
  const o = c.createOscillator()
  const g = c.createGain()
  const dest = out || masterGain
  o.connect(g); g.connect(dest)
  o.type = type
  const now = c.currentTime + start
  o.frequency.setValueAtTime(freqStart, now)
  o.frequency.linearRampToValueAtTime(freqEnd, now + dur)
  g.gain.setValueAtTime(0, now)
  g.gain.linearRampToValueAtTime(vol, now + 0.015)
  g.gain.exponentialRampToValueAtTime(0.001, now + dur)
  o.start(now); o.stop(now + dur + 0.05)
  return o
}

function filtered(freq, start, dur, type, vol, cutoff = 2000, out = null) {
  const c = getCtx(); if (!c || !masterGain) return
  const o = c.createOscillator()
  const g = c.createGain()
  const f = c.createBiquadFilter()
  const dest = out || masterGain
  f.type = 'lowpass'; f.frequency.value = cutoff
  o.connect(f); f.connect(g); g.connect(dest)
  o.type = type; o.frequency.value = freq
  const now = c.currentTime + start
  g.gain.setValueAtTime(0, now)
  g.gain.linearRampToValueAtTime(vol, now + 0.01)
  g.gain.exponentialRampToValueAtTime(0.001, now + dur)
  o.start(now); o.stop(now + dur + 0.05)
}

function noise(start, dur, vol = 0.05, bandFreq = 800, out = null) {
  const c = getCtx(); if (!c) return
  const buf = c.createBuffer(1, Math.ceil(c.sampleRate * dur), c.sampleRate)
  const data = buf.getChannelData(0)
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
  const src = c.createBufferSource()
  const g   = c.createGain()
  const f   = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = bandFreq
  const dest = out || masterGain
  src.buffer = buf; src.connect(f); f.connect(g); g.connect(dest)
  const now = c.currentTime + start
  g.gain.setValueAtTime(vol, now)
  g.gain.exponentialRampToValueAtTime(0.001, now + dur)
  src.start(now); src.stop(now + dur)
}

function kick(start, out = null) {
  const c = getCtx(); if (!c) return
  const o = c.createOscillator()
  const g = c.createGain()
  const dest = out || masterGain
  o.connect(g); g.connect(dest)
  const now = c.currentTime + start
  o.frequency.setValueAtTime(160, now)
  o.frequency.exponentialRampToValueAtTime(40, now + 0.18)
  g.gain.setValueAtTime(0.55, now)
  g.gain.exponentialRampToValueAtTime(0.001, now + 0.2)
  o.start(now); o.stop(now + 0.25)
}

function snare(start) {
  noise(start, 0.07, 0.14, 2200)
  noise(start, 0.07, 0.07, 400)
}

function hihat(start, open = false) {
  noise(start, open ? 0.14 : 0.05, 0.04, 8000)
}

/* Expressive sustained tone with vibrato + soft attack and gentle release.
   Gives notes a warm, "human" feel — used for the emotional correct/wrong
   moments so they swell and breathe instead of just blipping. */
function voice(freq, start, dur, {
  type = 'sine', vol = 0.16, vibrato = 5, vibratoDepth = 4, attack = 0.05, out = null,
} = {}) {
  const c = getCtx(); if (!c || !masterGain) return
  const o = c.createOscillator()
  const g = c.createGain()
  const dest = out || masterGain
  o.type = type; o.frequency.value = freq
  const now = c.currentTime + start

  // Vibrato LFO gently modulates pitch for an emotive, vocal quality.
  if (vibrato > 0) {
    const lfo = c.createOscillator()
    const lfoG = c.createGain()
    lfo.frequency.value = vibrato
    lfoG.gain.value = vibratoDepth
    lfo.connect(lfoG); lfoG.connect(o.frequency)
    lfo.start(now); lfo.stop(now + dur + 0.05)
  }

  o.connect(g); g.connect(dest)
  const sustainUntil = now + Math.max(attack + 0.01, dur * 0.6)
  g.gain.setValueAtTime(0.0001, now)
  g.gain.linearRampToValueAtTime(vol, now + attack)   // soft swell in
  g.gain.setValueAtTime(vol, sustainUntil)            // hold
  g.gain.exponentialRampToValueAtTime(0.001, now + dur) // gentle release
  o.start(now); o.stop(now + dur + 0.05)
}

export function stopBg() {
  try {
    if (bgInterval) { clearInterval(bgInterval); bgInterval = null }
    bgNodes.forEach(n => { try { n.stop() } catch {} })
    bgNodes = []
  } catch {}
}

/* ── LOBBY MUSIC — upbeat, bouncy with percussion ──────── */
export function playLobbyMusic() {
  stopBg()
  const c = getCtx(); if (!c) return
  const bgG = c.createGain(); bgG.gain.value = 0.10; bgG.connect(masterGain)

  const chords  = [[261, 329, 392], [293, 369, 440], [349, 440, 523], [329, 415, 523]]
  const melody  = [523, 659, 784, 880, 784, 659, 784, 1047, 880, 784, 659, 523, 659, 784, 880, 1047]
  const bass    = [130, 196, 165, 196, 174, 196, 165, 130]

  let t = 0
  const playBar = () => {
    // Kick on beat 1 and 3
    kick(t); kick(t + 0.5)
    // Snare on beat 2 and 4
    snare(t + 0.25); snare(t + 0.75)
    // Hi-hat 8ths
    for (let i = 0; i < 8; i++) hihat(t + i * 0.125)
    // Bass
    bass.forEach((f, i) => filtered(f, t + i * 0.25, 0.28, 'triangle', 0.14, 420))
    // Chord stabs on 2 and 4
    chords.forEach((chord, ci) => {
      chord.forEach(f => filtered(f, t + ci * 0.5, 0.18, 'sine', 0.05, 1400, bgG))
    })
    // Melody
    melody.forEach((f, i) => osc(f, t + i * 0.125, 0.11, 'sine', 0.09, bgG))
    t += 2
  }
  playBar()
  bgInterval = setInterval(playBar, 2050)
}

/* ── QUESTION TENSION MUSIC — energetic with full drum kit ── */
export function playQuestionMusic() {
  stopBg()
  const c = getCtx(); if (!c) return
  const bgG = c.createGain(); bgG.gain.value = 0.08; bgG.connect(masterGain)

  // Tension chord loop
  const tensionNotes = [110, 138, 164, 184]

  let t = 0
  const playBeat = () => {
    // Four-on-the-floor kick
    kick(t); kick(t + 0.25); kick(t + 0.5); kick(t + 0.75)
    // Snare on 2 & 4
    snare(t + 0.25); snare(t + 0.75)
    // 16th hi-hats
    for (let i = 0; i < 8; i++) hihat(t + i * 0.125, i % 4 === 0)
    // Staccato bass stabs
    tensionNotes.forEach((f, i) => filtered(f, t + i * 0.25, 0.08, 'sawtooth', 0.07, 320))
    // High shimmer
    osc(880, t, 0.05, 'sine', 0.04, bgG)
    osc(1320, t + 0.5, 0.05, 'sine', 0.03, bgG)
    t += 1
  }
  playBeat()
  bgInterval = setInterval(playBeat, 1050)
}

/* ── QUESTION START — energetic fanfare ─────────────────── */
export function playQuestionStart() {
  const c = getCtx(); if (!c) return
  // Rising 3-note launch
  [[440, 0], [587, 0.1], [880, 0.2]].forEach(([f, t]) => {
    osc(f, t, 0.22, 'sine', 0.28)
    filtered(f / 2, t, 0.22, 'triangle', 0.12, 800)
  })
  // Bright sparkle shimmer
  for (let i = 0; i < 5; i++) {
    osc(1200 + i * 180, 0.28 + i * 0.04, 0.1, 'sine', 0.06)
  }
  // Kick accent
  kick(0)
  noise(0.22, 0.1, 0.12, 2200)
}

/* ── COUNTDOWN TICK — escalating urgency ────────────────── */
export function playCountdown(secondsLeft) {
  const c = getCtx(); if (!c) return
  if (secondsLeft > 5) {
    // Calm metronome click
    osc(440, 0, 0.04, 'square', 0.06)
  } else if (secondsLeft > 2) {
    // Urgent double beep
    osc(660, 0, 0.04, 'square', 0.10)
    osc(880, 0.07, 0.04, 'square', 0.08)
  } else {
    // Alarm burst — fast repeating pulse
    for (let i = 0; i < 3; i++) {
      osc(1100, i * 0.07, 0.05, 'square', 0.14)
      osc(880, i * 0.07 + 0.03, 0.03, 'square', 0.08)
    }
  }
}

/* ── ANSWER BUTTON TAP — 4 distinct personalities ──────── */
export function playTap(colorIndex = 0) {
  const c = getCtx(); if (!c) return
  switch (colorIndex % 4) {
    case 0: // Blue — deep, confident sine
      osc(220, 0, 0.15, 'sine', 0.26)
      osc(330, 0.02, 0.10, 'sine', 0.14)
      filtered(110, 0, 0.12, 'triangle', 0.10, 500)
      break
    case 1: // Dark — punchy, low square
      osc(180, 0, 0.12, 'square', 0.18)
      osc(270, 0.03, 0.08, 'square', 0.10)
      noise(0, 0.05, 0.08, 600)
      break
    case 2: // Red — sharp sawtooth burst
      osc(440, 0, 0.10, 'sawtooth', 0.22)
      oscSweep(660, 330, 0, 0.12, 'sawtooth', 0.12)
      noise(0, 0.04, 0.10, 1200)
      break
    case 3: // Yellow — bright, warm triangle
      osc(550, 0, 0.14, 'triangle', 0.24)
      osc(825, 0.02, 0.10, 'sine', 0.14)
      osc(1100, 0.05, 0.07, 'sine', 0.07)
      break
  }
}

/* ── AVATAR CHARACTER/ACCESSORY SELECT — sparkle ───────── */
export function playAvatarSelect() {
  const c = getCtx(); if (!c) return
  // Rising sparkle sweep
  const freqs = [800, 1000, 1260, 1587, 2000, 2520]
  freqs.forEach((f, i) => {
    osc(f, i * 0.04, 0.12, 'sine', 0.10 - i * 0.012)
    osc(f * 1.5, i * 0.04 + 0.02, 0.07, 'sine', 0.05 - i * 0.006)
  })
  // Warm chord underneath
  ;[440, 554, 659].forEach(f => filtered(f, 0, 0.25, 'sine', 0.05, 1200))
}

/* ── BACKGROUND COLOR SELECT — warm chord pop ──────────── */
export function playBgSelect() {
  const c = getCtx(); if (!c) return
  // Soft chord pop
  [330, 415, 523, 659].forEach((f, i) => {
    osc(f, i * 0.02, 0.18, 'sine', 0.10 - i * 0.015)
    filtered(f / 2, 0, 0.15, 'triangle', 0.04, 600)
  })
  noise(0.04, 0.05, 0.06, 1600)
}

/* ── PIN DIGIT INPUT — subtle typewriter click ──────────── */
export function playPINDigit() {
  const c = getCtx(); if (!c) return
  osc(1200, 0, 0.03, 'square', 0.07)
  noise(0, 0.025, 0.04, 3000)
}

/* ── STREAK MILESTONE — escalating celebration ──────────── */
export function playStreakMilestone(streak) {
  const c = getCtx(); if (!c) return
  if (streak === 2) {
    // Double chime
    osc(880, 0, 0.18, 'sine', 0.20)
    osc(1100, 0.14, 0.18, 'sine', 0.18)
    filtered(440, 0, 0.2, 'triangle', 0.08, 800)
  } else if (streak === 3) {
    // Triple chime ascending
    [[880, 0], [1100, 0.12], [1320, 0.24]].forEach(([f, t]) => {
      osc(f, t, 0.18, 'sine', 0.20)
      filtered(f / 2, t, 0.18, 'triangle', 0.08, 800)
    })
  } else if (streak >= 4 && streak <= 6) {
    // Fire arpeggio
    const notes = [523, 659, 784, 1047, 880, 1047, 1175]
    notes.forEach((f, i) => {
      osc(f, i * 0.07, 0.15, 'sawtooth', 0.15)
      filtered(f / 2, i * 0.07, 0.15, 'triangle', 0.07, 900)
    })
    noise(0.45, 0.12, 0.14, 2400)
    kick(0); kick(0.21); kick(0.42)
  } else if (streak >= 7) {
    // MEGA fanfare
    [[523, 0], [659, 0.1], [784, 0.2], [1047, 0.32], [880, 0.48], [1175, 0.6], [1047, 0.76], [1319, 0.9]].forEach(([f, t]) => {
      osc(f, t, 0.22, 'sine', 0.22)
      filtered(f / 2, t, 0.22, 'triangle', 0.10, 900)
    })
    // Harmony
    ;[[330, 0], [415, 0.2], [523, 0.4], [659, 0.6]].forEach(([f, t]) => filtered(f, t, 0.3, 'sine', 0.06, 1200))
    // Drum punctuation
    kick(0); kick(0.32); kick(0.64)
    snare(0.16); snare(0.48); snare(0.8)
    // Cymbal crash end
    noise(0.9, 0.35, 0.20, 6000)
    for (let i = 0; i < 8; i++) osc(1800 + i * 200, 0.9 + i * 0.03, 0.10, 'sine', 0.04)
  }
}

/* ── REVEAL STINGER — drum roll transition ──────────────── */
export function playRevealStinger() {
  const c = getCtx(); if (!c) return
  // Accelerating drum roll
  let t = 0
  const spacings = [0.12, 0.10, 0.08, 0.07, 0.06, 0.05, 0.04, 0.03, 0.025, 0.02]
  spacings.forEach(gap => {
    noise(t, 0.04, 0.09, 1800)
    t += gap
  })
  // Crash accent
  noise(t, 0.25, 0.18, 5000)
  osc(220, t, 0.15, 'sine', 0.14)
}

/* ── CORRECT ANSWER — joyful triumph that grows with the streak ──
 * @param {number} streak  The student's current streak; the higher it is, the
 *                         bigger, brighter and prouder the celebration becomes.
 */
export function playCorrect(streak = 0) {
  stopBg()
  const s = Math.max(0, Math.floor(streak))
  const boost = Math.min(s, 6) / 6     // 0 → 1 as the streak climbs to 6+
  const gain = 1 + boost * 0.3         // louder on a hot streak, but stays under clipping
  const vib = 6 + boost * 4            // a little more shimmer/excitement

  // Warm rising major arpeggio — each note swells with vibrato, doubled by a
  // slightly detuned partner for a rich, joyful chorus that feels alive. The
  // run reaches higher the longer the streak, literally climbing for the sky.
  const arpeggio = [[523, 0], [659, 0.09], [784, 0.18], [1047, 0.28], [1319, 0.4]]
  if (s >= 3) arpeggio.push([1568, 0.5])
  if (s >= 5) arpeggio.push([2093, 0.6])
  arpeggio.forEach(([f, t]) => {
    voice(f, t, 0.5, { type: 'sine', vol: 0.22 * gain, vibrato: vib, vibratoDepth: f * 0.008 })
    voice(f * 1.005, t, 0.5, { type: 'triangle', vol: 0.07 * gain, vibrato: vib - 1, vibratoDepth: 3 })
    filtered(f / 2, t, 0.4, 'triangle', 0.10 * gain, 900)
    // Octave-up sheen adds brilliance once a streak is going.
    if (s >= 2) voice(f * 2, t, 0.35, { type: 'sine', vol: 0.05 * boost, vibrato: vib, vibratoDepth: 4 })
  })

  // Emotional pad swell underneath — a major chord that crescendos in slowly,
  // the "passion" rising behind the arpeggio. Fuller and louder on a streak.
  const pad = s >= 4 ? [392, 494, 587, 784, 880] : [392, 494, 587, 784]
  pad.forEach(f => voice(f, 0.1, 1.2, { type: 'sine', vol: 0.06 * gain, vibrato: 4, vibratoDepth: 3, attack: 0.45 }))

  // Triumphant major-7 bloom — the added 7th gives that uplifting, heartfelt lift.
  ;[523, 659, 784, 988, 1175].forEach((f, i) => {
    voice(f, 0.55, 0.85, { type: 'sine', vol: (0.13 - i * 0.012) * gain, vibrato: 5, vibratoDepth: 4 })
  })

  // Sparkle shimmer cascade — longer and brighter the hotter the streak.
  const sparkles = 10 + Math.round(boost * 8)
  for (let i = 0; i < sparkles; i++) {
    osc(1200 + i * 170, 0.55 + i * 0.04, 0.13, 'sine', Math.max(0.012, 0.06 - i * 0.003) * gain)
  }

  // Warm body: kick + a gentle sub note so the moment lands with weight. Big
  // streaks earn extra drum punctuation and a crash to crown the achievement.
  kick(0)
  osc(131, 0.02, 0.5, 'sine', 0.10 * gain)
  noise(0.04, 0.08, 0.13 * gain, 2000)
  noise(0.55, 0.06, 0.10, 2500)
  if (s >= 4) { kick(0.3); snare(0.45) }
  if (s >= 6) { noise(0.6, 0.4, 0.12, 6000) }   // cymbal crash crowns the big streak
}

/* ── WRONG ANSWER — a heartfelt sigh that resolves into hope ── */
export function playWrong() {
  stopBg()
  const c = getCtx(); if (!c || !masterGain) return

  // A sighing fall — the lead *glides* downward like a real human sigh (not
  // stepped notes), doubled an octave below for warmth.
  oscSweep(466, 311, 0, 0.7, 'sine', 0.16)        // Bb → Eb: the sigh
  oscSweep(233, 155, 0, 0.7, 'triangle', 0.07)    // octave-down body
  oscSweep(392, 277, 0.42, 0.6, 'sine', 0.11)     // a softer answering sigh

  // Warm minor-9 pad swelling underneath — the emotional weight, breathing in
  // slowly then fading. Each voice wavers a little for a living, string-like feel.
  ;[156, 233, 311, 392, 440].forEach((f, i) =>
    voice(f, 0.05, 1.5, { type: 'sine', vol: 0.052 - i * 0.004, vibrato: 3.5, vibratoDepth: 2.5, attack: 0.5 })
  )

  // Gentle downward filtered "aww" wah.
  const wo = c.createOscillator()
  const wg = c.createGain()
  const wf = c.createBiquadFilter()
  wf.type = 'bandpass'; wf.Q.value = 3
  wf.frequency.setValueAtTime(700, c.currentTime + 0.1)
  wf.frequency.exponentialRampToValueAtTime(170, c.currentTime + 1.0)
  wo.type = 'triangle'; wo.frequency.value = 200
  wo.connect(wf); wf.connect(wg); wg.connect(masterGain)
  wg.gain.setValueAtTime(0.07, c.currentTime + 0.1)
  wg.gain.exponentialRampToValueAtTime(0.001, c.currentTime + 1.1)
  wo.start(c.currentTime + 0.1); wo.stop(c.currentTime + 1.15)

  // A soft, slow heartbeat underneath for gravity — two gentle low pulses.
  osc(98, 0.15, 0.3, 'sine', 0.10)
  osc(98, 0.5, 0.3, 'sine', 0.08)

  // ...then a warm, consoling resolve UP into a full F-major bloom — a genuine
  // "it's okay, you'll get the next one." Hopeful, never defeated.
  ;[349, 440, 523].forEach((f, i) =>             // F major: F A C
    voice(f, 1.15, 0.8, { type: 'sine', vol: 0.12 - i * 0.015, vibrato: 6, vibratoDepth: 5, attack: 0.08 })
  )
  // a small rising sparkle on the resolve — a little ray of light.
  for (let i = 0; i < 4; i++) {
    osc(700 + i * 175, 1.2 + i * 0.05, 0.12, 'sine', 0.05 - i * 0.008)
  }
}

/* ── LEADERBOARD REVEAL — dramatic drum roll + fanfare ──── */
export function playLeaderboard() {
  stopBg()
  const c = getCtx(); if (!c) return
  const bgG = c.createGain(); bgG.gain.value = 0.12; bgG.connect(masterGain)

  // Drum roll
  for (let i = 0; i < 20; i++) { noise(i * 0.038, 0.032, 0.09 - i * 0.003, 1800) }
  // Fanfare with harmony
  [[523, 0.78], [523, 0.92], [784, 1.08], [880, 1.26], [1047, 1.46], [1175, 1.68]].forEach(([f, t]) => {
    osc(f, t, 0.26, 'sine', 0.22, bgG)
    filtered(f / 2, t, 0.26, 'triangle', 0.09, 800)
  })
  ;[[330, 0.78], [415, 1.08], [523, 1.46]].forEach(([f, t]) => filtered(f, t, 0.3, 'sine', 0.06, 1200))
  // Bass stabs
  ;[[130, 0.78], [130, 0.92], [130, 1.08]].forEach(([f, t]) => filtered(f, t, 0.22, 'triangle', 0.22, 320))
  // Cymbal crash
  noise(1.68, 0.4, 0.20, 6000)
  // Ticker loop for bling effect
  bgInterval = setInterval(() => { noise(0, 0.03, 0.05, 2000); noise(0.1, 0.03, 0.04, 3000) }, 400)
}

/* ── WINNER PODIUM — Olympic-grade fanfare ───────────────── */
export function playWinner() {
  stopBg()
  ;[[523, 0], [659, 0.18], [784, 0.36], [1047, 0.58], [784, 0.78], [880, 0.96], [1047, 1.18], [1319, 1.42], [1047, 1.62]].forEach(([f, t]) => {
    osc(f, t, 0.32, 'sine', 0.22)
    filtered(f / 2, t, 0.32, 'triangle', 0.10, 800)
  })
  ;[[330, 0], [415, 0.18], [494, 0.36], [659, 0.58], [784, 1.18]].forEach(([f, t]) => filtered(f, t, 0.28, 'sine', 0.06, 1200))
  ;[[523, 1.8], [659, 1.8], [784, 1.8], [1047, 1.8]].forEach(([f, t]) => {
    osc(f, t, 0.9, 'sine', 0.14)
    filtered(f / 2, t, 0.9, 'triangle', 0.05, 700)
  })
  kick(0); kick(0.36); kick(0.78); kick(1.18); kick(1.8)
  snare(0.18); snare(0.58); snare(0.96); snare(1.42)
  noise(1.8, 0.5, 0.22, 6000)
}

/* ── JOIN PING — multi-stage celebration ────────────────── */
export function playJoinPing() {
  const c = getCtx(); if (!c) return
  // Stage 1: bounce up
  [[523, 0], [659, 0.07], [784, 0.14]].forEach(([f, t]) => {
    osc(f, t, 0.14, 'sine', 0.18)
  })
  // Stage 2: chord pop
  ;[[784, 0.25], [1047, 0.25], [1319, 0.25]].forEach(([f, t]) => {
    osc(f, t, 0.28, 'sine', 0.14)
    filtered(f / 2, t, 0.28, 'triangle', 0.06, 900)
  })
  // Stage 3: sparkle
  for (let i = 0; i < 6; i++) {
    osc(1200 + i * 200, 0.4 + i * 0.04, 0.12, 'sine', 0.07 - i * 0.008)
  }
  kick(0.25)
  noise(0.25, 0.08, 0.12, 2200)
}

/* ── TIMER TICK — backward-compat, now uses playCountdown ── */
export function playTick(urgent = false) {
  playCountdown(urgent ? 2 : 6)
}

/* ── EMOJI REACTION POP ──────────────────────────────────── */
export function playEmojiPop() {
  osc(1200, 0, 0.04, 'sine', 0.10)
  osc(1600, 0.03, 0.04, 'sine', 0.07)
  osc(2000, 0.06, 0.03, 'sine', 0.04)
}

/* ── VOLUME CONTROL ──────────────────────────────────────── */
export function setMasterVolume(v) {
  const c = getCtx(); if (!c) return
  masterGain.gain.setTargetAtTime(Math.max(0, Math.min(1, v)), c.currentTime, 0.1)
}
export function getMuted() { return (masterGain?.gain.value || 0) < 0.01 }
