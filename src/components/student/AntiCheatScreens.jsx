// src/components/student/AntiCheatScreens.jsx
// Shared exam-mode anti-cheat overlays used by both the live host game
// (StudentGame) and the self-paced Island game (IslandGame):
//   • AntiCheatGate     — prompt to (re)enter fullscreen (needs a user gesture)
//   • AntiCheatWarning  — first tab-switch strike before auto-submission
//   • AutoSubmitScreen  — terminal screen after auto-submit / removal
// Pair these with the listeners in utils/antiCheat.js (useAntiCheat).

const ACO_overlay = { position: 'fixed', inset: 0, zIndex: 9000, display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#001440', padding: 20 }
const ACO_card = { maxWidth: 430, width: '100%', background: 'rgba(255,255,255,.06)', border: '1px solid rgba(255,255,255,.15)', borderRadius: 20, padding: '32px 28px', textAlign: 'center', display: 'flex', flexDirection: 'column', gap: 14, alignItems: 'center' }
const ACO_btn = { marginTop: 6, padding: '13px 22px', borderRadius: 12, border: 'none', background: '#F5A623', color: '#1a1200', fontFamily: 'Lexend', fontWeight: 800, fontSize: 15, cursor: 'pointer' }
const ACO_title = { fontFamily: 'Lexend', fontWeight: 800, fontSize: 22, color: '#fff' }
const ACO_text = { color: 'rgba(255,255,255,.8)', fontSize: 14, lineHeight: 1.6, fontFamily: 'Lexend', margin: 0 }

/* Shown whenever the quiz isn't in fullscreen (browsers need a tap/gesture to
   (re)enter). Fullscreen is normally entered when the quiz starts, so this only
   appears if it was lost (Esc, refresh, …). */
export function AntiCheatGate({ onStart }) {
  return (
    <div style={ACO_overlay}>
      <div style={ACO_card}>
        <div style={{ fontSize: 46 }}>🛡️</div>
        <div style={ACO_title}>Fullscreen required</div>
        <p style={ACO_text}>This quiz runs in <strong>fullscreen</strong>. To keep it fair:</p>
        <ul style={{ textAlign: 'left', color: 'rgba(255,255,255,.85)', fontSize: 13.5, lineHeight: 1.9, fontFamily: 'Lexend', margin: 0, paddingLeft: 18 }}>
          <li>🚫 Leaving this tab <strong>auto-submits</strong> your quiz.</li>
          <li>⛶ Exiting fullscreen pauses you until you return.</li>
          <li>⌨️ Copy, paste and shortcuts are disabled.</li>
        </ul>
        <button onClick={onStart} style={ACO_btn}>Enter Fullscreen</button>
      </div>
    </div>
  )
}

/* First-strike warning shown when a student returns after one tab switch. */
export function AntiCheatWarning({ onContinue }) {
  return (
    <div style={ACO_overlay}>
      <div style={{ ...ACO_card, border: '1.5px solid rgba(245,166,35,.6)' }}>
        <div style={{ fontSize: 46 }}>⚠️</div>
        <div style={ACO_title}>Stay on the quiz</div>
        <p style={ACO_text}>
          You left the quiz tab — that's a warning and a points penalty.
          <br /><strong>If you leave again, your quiz will be auto-submitted.</strong>
        </p>
        <button onClick={onContinue} style={ACO_btn}>Back to fullscreen &amp; continue</button>
      </div>
    </div>
  )
}

/* Terminal screen shown once a student is auto-submitted / removed. */
export function AutoSubmitScreen({ reason, score, onExit }) {
  const msg = reason === 'tab_switch'
    ? 'You left the quiz tab, so your quiz was automatically submitted.'
    : reason === 'fullscreen'
      ? 'You exited fullscreen more than once, so your quiz was automatically submitted.'
      : reason === 'eliminated'
        ? 'You were removed from the quiz after too many anti-cheat violations.'
        : 'Your quiz was automatically submitted.'
  return (
    <div style={ACO_overlay}>
      <div style={ACO_card}>
        <div style={{ fontSize: 46 }}>🚫</div>
        <div style={ACO_title}>Quiz auto-submitted</div>
        <p style={ACO_text}>{msg}</p>
        <div style={{ background: 'rgba(245,166,35,.2)', border: '1.5px solid rgba(245,166,35,.45)', borderRadius: 100, padding: '8px 18px', fontFamily: 'Lexend', fontWeight: 800, fontSize: 14, color: '#FFD700' }}>
          ⭐ Final score: {Number(score || 0).toLocaleString()}
        </div>
        <button onClick={onExit} style={ACO_btn}>Exit</button>
      </div>
    </div>
  )
}
