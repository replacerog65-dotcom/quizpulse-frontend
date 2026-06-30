import { useState, useEffect } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { joinSession, getPlaySession } from '../../utils/gameSession'
import { enterFullscreen } from '../../utils/antiCheat'
import { playJoinPing, playTap, playLobbyMusic, playAvatarSelect, playBgSelect, playPINDigit } from '../../utils/audioEngine'
import '../../styles/Student.css'
import '../../styles/global.css'

/* ── Avatar data ─────────────────────────────────────────── */
const CHARACTERS = [
  { emoji: '🐯', name: 'Tiger' },   { emoji: '🐨', name: 'Koala' },
  { emoji: '🦊', name: 'Fox' },     { emoji: '🐺', name: 'Wolf' },
  { emoji: '🦄', name: 'Unicorn' }, { emoji: '🐲', name: 'Dragon' },
  { emoji: '🦝', name: 'Raccoon' }, { emoji: '🐸', name: 'Frog' },
  { emoji: '🐼', name: 'Panda' },   { emoji: '🦁', name: 'Lion' },
  { emoji: '🐮', name: 'Cow' },     { emoji: '🦋', name: 'Butterfly' },
  { emoji: '🦖', name: 'Dino' },    { emoji: '🐙', name: 'Octopus' },
  { emoji: '🦅', name: 'Eagle' },   { emoji: '🐬', name: 'Dolphin' },
  { emoji: '🦔', name: 'Hedgehog' },{ emoji: '🦓', name: 'Zebra' },
]
const ACCESSORIES = [
  { emoji: '🎩', name: 'Top Hat' },   { emoji: '🎪', name: 'Party Hat' },
  { emoji: '🎓', name: 'Grad Cap' },  { emoji: '🧢', name: 'Cap' },
  { emoji: '👑', name: 'Crown' },     { emoji: '🕶️', name: 'Sunglasses' },
  { emoji: '🎭', name: 'Mask' },      { emoji: '🎤', name: 'Mic' },
  { emoji: '🪄', name: 'Wand' },      { emoji: '⭐', name: 'Star' },
  { emoji: '🔮', name: 'Crystal' },   { emoji: '🏆', name: 'Trophy' },
]
const BG_COLORS = [
  '#0057B8', '#003E85', '#1A72D4', '#F5A623',
  '#12B76A', '#8B5CF6', '#E53935', '#0891B2',
]

/* ── Pixel-precise accessory positions ───────────────────── */
function getAccStyle(emoji, size) {
  const base = { position: 'absolute', lineHeight: 1, userSelect: 'none', pointerEvents: 'none' }
  const s = size
  switch (emoji) {
    // Hats — centered, sit above the top of the circle
    case '🎩': return { ...base, fontSize: Math.round(s * 0.50), top: -Math.round(s * 0.30), left: '50%', transform: 'translateX(-50%)' }
    case '🎪': return { ...base, fontSize: Math.round(s * 0.46), top: -Math.round(s * 0.27), left: '50%', transform: 'translateX(-50%)' }
    case '🎓': return { ...base, fontSize: Math.round(s * 0.50), top: -Math.round(s * 0.28), left: '50%', transform: 'translateX(-50%)' }
    case '🧢': return { ...base, fontSize: Math.round(s * 0.52), top: -Math.round(s * 0.26), left: '50%', transform: 'translateX(-50%)' }
    case '👑': return { ...base, fontSize: Math.round(s * 0.46), top: -Math.round(s * 0.28), left: '50%', transform: 'translateX(-50%)' }
    // Face — eyes/mid area
    case '🕶️': return { ...base, fontSize: Math.round(s * 0.52), top: '30%', left: '50%', transform: 'translateX(-50%)' }
    case '🎭': return { ...base, fontSize: Math.round(s * 0.50), top: '24%', left: '50%', transform: 'translateX(-50%)' }
    // Mouth — lower face
    case '🎤': return { ...base, fontSize: Math.round(s * 0.38), bottom: -Math.round(s * 0.06), left: '58%', transform: 'rotate(-15deg)' }
    // Hand/side
    case '🪄': return { ...base, fontSize: Math.round(s * 0.40), bottom: Math.round(s * 0.04), right: -Math.round(s * 0.18), transform: 'rotate(35deg)' }
    // Floating decorations — top right
    case '⭐': return { ...base, fontSize: Math.round(s * 0.36), top: -Math.round(s * 0.15), right: -Math.round(s * 0.12) }
    case '🔮': return { ...base, fontSize: Math.round(s * 0.38), top: -Math.round(s * 0.17), right: -Math.round(s * 0.14) }
    case '🏆': return { ...base, fontSize: Math.round(s * 0.40), top: -Math.round(s * 0.20), right: -Math.round(s * 0.14) }
    default:   return { ...base, fontSize: Math.round(s * 0.36), top: -Math.round(s * 0.14), right: -Math.round(s * 0.12) }
  }
}

/* ── Avatar composite ────────────────────────────────────── */
function AvatarComposite({ character, accessory, bg, size = 80 }) {
  return (
    <div style={{
      position: 'relative',
      width: size, height: size,
      borderRadius: '50%',
      background: bg || '#0057B8',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      fontSize: Math.round(size * 0.56),
      boxShadow: `0 ${Math.round(size * 0.08)}px ${Math.round(size * 0.28)}px rgba(0,0,0,.28)`,
      flexShrink: 0,
    }}>
      <span style={{ lineHeight: 1, userSelect: 'none' }}>{character}</span>
      {accessory && <span style={getAccStyle(accessory, size)}>{accessory}</span>}
    </div>
  )
}

/* ── Confetti ────────────────────────────────────────────── */
const CF = ['#F5A623','#0057B8','#12B76A','#E53935','#8B5CF6','#FFD700','#FF6B6B','#4ECDC4']
function Confetti({ active }) {
  if (!active) return null
  return (
    <div className="confetti-wrap">
      {Array.from({ length: 60 }).map((_, i) => (
        <div key={i} className="confetti-piece" style={{
          left: Math.random() * 100 + '%',
          width: 7 + Math.random() * 9, height: 7 + Math.random() * 9,
          background: CF[i % CF.length],
          borderRadius: Math.random() > .5 ? '50%' : 2,
          '--cx': (Math.random() - .5) * 220 + 'px',
          '--cr': Math.random() * 1440 - 720 + 'deg',
          animationDuration: 1.8 + Math.random() * 1.4 + 's',
          animationDelay: Math.random() * 0.5 + 's',
        }} />
      ))}
    </div>
  )
}

/* ── Background blobs ────────────────────────────────────── */
function PageBg() {
  return (
    <div className="play-page-bg">
      <div className="play-bg-blob" style={{ width: 500, height: 500, background: '#003E85', top: '-10%', left: '-10%' }} />
      <div className="play-bg-blob" style={{ width: 400, height: 400, background: '#0057B8', bottom: '-5%', right: '-8%', animationDelay: '2s' }} />
      <div className="play-bg-blob" style={{ width: 280, height: 280, background: '#F5A623', top: '40%', left: '55%', animationDelay: '4s', opacity: .18 }} />
    </div>
  )
}

/* ── Logo ────────────────────────────────────────────────── */
function Logo() {
  return (
    <div className="play-logo">
      <span className="play-logo-icon">⚡</span>
      <div className="play-logo-text" style={{ color: '#fff' }}>
        Gamified<span style={{ color: '#F5A623' }}>Quiz</span>
      </div>
    </div>
  )
}

/* ══════════════════════════════════════════════════════════
   MAIN
══════════════════════════════════════════════════════════ */
export default function StudentJoin() {
  const navigate  = useNavigate()
  const location  = useLocation()
  const incoming  = location.state || {}

  const [step,      setStep]      = useState(incoming.pin && incoming.name ? 'avatar' : 'pin')
  const [pin,       setPin]       = useState(incoming.pin  || '')
  const [name,      setName]      = useState(incoming.name || '')
  const [error,     setError]     = useState('')
  const [loading,   setLoading]   = useState(false)
  const [confetti,  setConfetti]  = useState(false)
  const [avatarTab, setAvatarTab] = useState('character')
  const [avatar,    setAvatar]    = useState({ character: '🦊', accessory: '🎩', bg: '#0057B8' })

  useEffect(() => { playLobbyMusic() }, [])

  const handlePIN = e => {
    e.preventDefault()
    if (pin.length < 6) { setError('Please enter a valid 6-digit PIN.'); return }
    setError(''); setStep('name'); playTap(1)
  }

  const handleName = e => {
    e.preventDefault()
    if (!name.trim()) { setError('Please choose a nickname.'); return }
    setError(''); setStep('avatar'); playTap(2)
  }

  const handleJoin = async () => {
    // Enter fullscreen now, while we still have the user's tap gesture (browsers
    // reject requestFullscreen after the await below). Powers exam-mode anti-cheat.
    enterFullscreen()
    setLoading(true)
    setError('')
    try {
      const result = await joinSession(pin, name.trim(), avatar)
      if (!result.ok) {
        setError(result.error || 'Join failed.')
        setStep('pin')
        setPin('')
        return
      }
      sessionStorage.setItem('qp_player', JSON.stringify(result.player))
      sessionStorage.setItem('qp_pin', pin)
      setStep('youre-in')
      setConfetti(true)
      playJoinPing()
      setTimeout(() => navigate('/play/waiting'), 2800)
    } catch (err) {
      const status = err.response?.status

      // The same PIN box also accepts hosted Island sessions. If it isn't a live
      // quiz, see whether it's an island and, if so, hand off to the island map
      // (carrying the chosen name + avatar so the student doesn't re-enter them).
      if (status === 404) {
        try {
          await getPlaySession(pin)
          const uid = `p_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`
          localStorage.setItem('qp_island_player', JSON.stringify({ uid, nickname: name.trim(), avatar }))
          playJoinPing()
          navigate(`/play/map/${pin}`)
          return
        } catch { /* not an island either — fall through to the error below */ }
      }

      const msg = status === 404
        ? 'No active game with that PIN.'
        : err.response?.data?.message || 'Could not join. Check your PIN.'
      setError(msg)
      setStep('pin')
      setPin('')
    } finally {
      setLoading(false)
    }
  }

  /* ── Page wrapper ─────────────────────────────────────── */
  return (
    <div className="play-page"
      style={{ background: 'linear-gradient(135deg,#002D70 0%,#003E85 35%,#0057B8 70%,#1A72D4 100%)' }}>
      <PageBg />
      <Confetti active={confetti} />

      {/* ═══ YOU'RE IN ══════════════════════════════════════ */}
      {step === 'youre-in' && (
        <div className="youre-in-screen"
          style={{ background: 'linear-gradient(160deg,#002D70,#0057B8 60%,#1A72D4)' }}>
          <div className="youre-in-avatar-wrap">
            <AvatarComposite character={avatar.character} accessory={avatar.accessory} bg={avatar.bg} size={120} />
          </div>
          <div className="youre-in-name">{name}</div>
          <div className="youre-in-msg">You're in! 🎉 Wait for your teacher to start.</div>
          <div className="waiting-dots" style={{ marginTop: 10 }}>
            <div className="waiting-dot" /><div className="waiting-dot" /><div className="waiting-dot" />
          </div>
        </div>
      )}

      {/* ═══ PIN ════════════════════════════════════════════ */}
      {step === 'pin' && (
        <div className="play-pin-section">
          <Logo />
          <div className="pin-card">
            <div className="pin-card-title">Join a Quiz!</div>
            <div className="pin-card-sub">Enter the 6-digit game PIN shown on your teacher's screen.</div>
            <form onSubmit={handlePIN} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <input className="pin-input" type="text" inputMode="numeric" maxLength={6}
                placeholder="· · · · · ·" value={pin} autoFocus
                onChange={e => {
                  const next = e.target.value.replace(/\D/g, '').slice(0, 6)
                  if (next.length > pin.length) playPINDigit()
                  setPin(next); setError('')
                }}
                style={{ borderColor: pin.length === 6 ? '#0057B8' : '#e0d7f7', color: '#0057B8' }} />
              {error && <div className="play-error">{error}</div>}
              <button type="submit" disabled={pin.length < 6}
                className="btn btn-blue btn-lg btn-full"
                style={{ borderRadius: 14, fontSize: 18, padding: 16, opacity: pin.length < 6 ? .5 : 1 }}>
                Enter →
              </button>
            </form>
            <div style={{ textAlign: 'center', marginTop: 20, fontSize: 13, color: '#888' }}>
              Are you a teacher?{' '}
              <a href="/login" style={{ color: '#0057B8', fontWeight: 700 }}>Log in here</a>
            </div>
          </div>
        </div>
      )}

      {/* ═══ NICKNAME ═══════════════════════════════════════ */}
      {step === 'name' && (
        <div className="play-pin-section">
          <Logo />
          <div className="pin-card">
            <div className="pin-card-title">Choose a nickname!</div>
            <div className="pin-card-sub">
              Joining game{' '}
              <strong style={{ color: '#0057B8', fontFamily: 'Lexend', letterSpacing: 4 }}>{pin}</strong>
            </div>
            <form onSubmit={handleName} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <input className="name-input" type="text" placeholder="e.g. BrainStorm99"
                maxLength={20} autoFocus value={name}
                onChange={e => { setName(e.target.value); setError('') }} />
              {error && <div className="play-error">{error}</div>}
              <button type="submit" disabled={!name.trim()}
                className="btn btn-blue btn-lg btn-full"
                style={{ borderRadius: 14, fontSize: 18, padding: 16, opacity: !name.trim() ? .5 : 1 }}>
                OK →
              </button>
            </form>
            <button onClick={() => { setStep('pin'); setError('') }} style={{
              width: '100%', marginTop: 10, background: 'none', border: 'none',
              color: '#999', fontSize: 13, cursor: 'pointer', fontFamily: 'Lexend', fontWeight: 600,
            }}>← Change PIN</button>
          </div>
        </div>
      )}

      {/* ═══ AVATAR PICKER ══════════════════════════════════ */}
      {step === 'avatar' && (
        <div style={{
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          minHeight: '100vh', padding: '16px 12px', position: 'relative', zIndex: 2,
        }}>
          <div style={{
            background: '#fff', borderRadius: 28, width: '100%', maxWidth: 440,
            boxShadow: '0 24px 80px rgba(0,45,112,.45)',
            display: 'flex', flexDirection: 'column',
            overflow: 'hidden', maxHeight: 'calc(100vh - 32px)',
          }}>

            {/* ── Blue header: live avatar preview ──────── */}
            <div style={{
              background: 'linear-gradient(135deg,#002D70,#0057B8)',
              padding: '32px 24px 22px', textAlign: 'center', flexShrink: 0,
            }}>
              <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 14 }}>
                <div style={{ animation: 'avatarFloat 3s ease-in-out infinite' }}>
                  <AvatarComposite
                    character={avatar.character}
                    accessory={avatar.accessory}
                    bg={avatar.bg}
                    size={130}
                  />
                </div>
              </div>
              <div style={{
                fontFamily: 'Lexend', fontWeight: 800, fontSize: 19,
                color: '#fff', marginBottom: 16,
              }}>{name}</div>
              {/* Background colour dots */}
              <div style={{ display: 'flex', gap: 9, justifyContent: 'center', flexWrap: 'wrap' }}>
                {BG_COLORS.map(c => (
                  <button key={c} onClick={() => { setAvatar(av => ({ ...av, bg: c })); playBgSelect() }} style={{
                    width: 28, height: 28, borderRadius: '50%', background: c,
                    cursor: 'pointer', border: 'none', padding: 0,
                    outline: avatar.bg === c ? '3px solid #fff' : '2px solid rgba(255,255,255,.25)',
                    outlineOffset: 2,
                    transform: avatar.bg === c ? 'scale(1.28)' : 'none',
                    transition: 'all .18s cubic-bezier(.34,1.56,.64,1)',
                  }} />
                ))}
              </div>
            </div>

            {/* ── Tab bar ───────────────────────────────── */}
            <div style={{ display: 'flex', borderBottom: '2px solid #F0F0F0', flexShrink: 0 }}>
              {[
                { id: 'character', label: '🐾 Character' },
                { id: 'accessory', label: '🎭 Accessory' },
              ].map(t => (
                <button key={t.id} onClick={() => setAvatarTab(t.id)} style={{
                  flex: 1, padding: '13px 0',
                  fontFamily: 'Lexend', fontWeight: 700, fontSize: 13,
                  background: 'none', border: 'none', cursor: 'pointer',
                  color: avatarTab === t.id ? '#0057B8' : '#aaa',
                  borderBottom: avatarTab === t.id ? '3px solid #0057B8' : '3px solid transparent',
                  transition: 'color .15s',
                }}>{t.label}</button>
              ))}
            </div>

            {/* ── Emoji grid ────────────────────────────── */}
            <div style={{
              display: 'grid', gridTemplateColumns: 'repeat(4,1fr)', gap: 8,
              padding: '12px 12px', overflowY: 'auto', flex: 1,
            }}>
              {(avatarTab === 'character' ? CHARACTERS : ACCESSORIES).map((item, i) => {
                const isSel = avatarTab === 'character'
                  ? avatar.character === item.emoji
                  : avatar.accessory === item.emoji
                return (
                  <button key={i} onClick={() => {
                    setAvatar(av => avatarTab === 'character'
                      ? { ...av, character: item.emoji }
                      : { ...av, accessory: item.emoji })
                    playAvatarSelect()
                  }} title={item.name} style={{
                    display: 'flex', flexDirection: 'column', alignItems: 'center',
                    justifyContent: 'center', gap: 4,
                    borderRadius: 14, padding: '10px 4px 8px',
                    cursor: 'pointer', border: 'none',
                    background: isSel ? '#EEF4FF' : '#F8F8FA',
                    outline: isSel ? '2px solid #0057B8' : '2px solid transparent',
                    transform: isSel ? 'scale(1.06)' : 'none',
                    transition: 'all .15s cubic-bezier(.34,1.56,.64,1)',
                  }}>
                    {/* Mini preview showing accessory ON character */}
                    {avatarTab === 'accessory' ? (
                      <div style={{ position: 'relative', marginTop: 6, marginBottom: 2 }}>
                        <AvatarComposite
                          character={avatar.character}
                          accessory={item.emoji}
                          bg={avatar.bg}
                          size={46}
                        />
                      </div>
                    ) : (
                      <span style={{ fontSize: 40, lineHeight: 1 }}>{item.emoji}</span>
                    )}
                    <span style={{
                      fontSize: 10, fontFamily: 'Lexend', fontWeight: 600,
                      color: isSel ? '#0057B8' : '#888', textAlign: 'center',
                      whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis',
                      maxWidth: '100%',
                    }}>{item.name}</span>
                  </button>
                )
              })}
            </div>

            {/* ── Footer: join button ───────────────────── */}
            <div style={{ padding: '14px 20px 22px', flexShrink: 0, borderTop: '1px solid #F0F0F0' }}>
              {error && <div className="play-error" style={{ marginBottom: 12 }}>{error}</div>}
              <button onClick={handleJoin} disabled={loading}
                className="btn btn-blue btn-lg btn-full"
                style={{ borderRadius: 14, fontSize: 17, padding: 15 }}>
                {loading ? '⏳ Joining…' : '⚡ Join the Game!'}
              </button>
              <button onClick={() => setStep('name')} style={{
                width: '100%', marginTop: 10, background: 'none', border: 'none',
                color: '#999', fontSize: 13, cursor: 'pointer',
                fontFamily: 'Lexend', fontWeight: 600,
              }}>← Change nickname</button>
            </div>
          </div>
        </div>
      )}

      <style>{`
        @keyframes avatarFloat {
          0%,100% { transform: translateY(0) }
          50%      { transform: translateY(-8px) }
        }
      `}</style>
    </div>
  )
}
