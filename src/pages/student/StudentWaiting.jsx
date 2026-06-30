// src/pages/student/StudentWaiting.jsx
import { useState, useCallback, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useSessionPoll } from '../../utils/gameSession'
import { playLobbyMusic, stopBg } from '../../utils/audioEngine'
import EnvironmentScene from '../../components/student/EnvironmentScene'
import '../../styles/Student.css'
import '../../styles/Environments.css'

const ENV_EMOJI = { classroom:'🏫', temple:'🏛️', military:'🎖️', space:'🚀', ocean:'🌊', savanna:'🌅', kili:'🏔️', zanzibar:'🏝️' }
const ENV_NAME  = { classroom:'Classroom', temple:'Ancient Temple', military:'Military Camp', space:'Outer Space', ocean:'Ocean Deep', savanna:'African Savanna', kili:'Kilimanjaro', zanzibar:'Zanzibar Beach' }

export default function StudentWaiting() {
  const navigate = useNavigate()
  const player   = JSON.parse(sessionStorage.getItem('qp_player') || 'null')
  const pin      = sessionStorage.getItem('qp_pin')
  const [session, setSession] = useState(null)

  useEffect(() => { playLobbyMusic(); return () => stopBg() }, [])

  const onUpdate = useCallback(s => {
    setSession(s)
    if (s.status === 'question') {
      navigate('/play/game')
    }
    if (s.status === 'finished') navigate('/play/final')
  }, [navigate])

  useSessionPoll(pin, onUpdate)

  if (!player || !pin) {
    return (
      <div style={{minHeight:'100vh',background:'linear-gradient(135deg,#002D70,#0057B8)',display:'flex',alignItems:'center',justifyContent:'center'}}>
        <div style={{background:'rgba(255,255,255,.12)',borderRadius:24,padding:32,textAlign:'center',color:'#fff'}}>
          <div style={{fontSize:40,marginBottom:12}}>⚠️</div>
          <div style={{fontFamily:'Lexend',fontWeight:800,fontSize:20,marginBottom:8}}>Session not found</div>
          <a href="/play" className="btn btn-primary" style={{display:'inline-block',marginTop:12}}>← Rejoin</a>
        </div>
      </div>
    )
  }

  const env     = session?.env || 'classroom'
  const players = session?.players || []

  return (
    <div style={{position:'relative',width:'100vw',height:'100vh',overflow:'hidden',display:'flex',flexDirection:'column'}}>
      {/* Real environment scene */}
      <EnvironmentScene env={env}/>

      {/* Content overlay */}
      <div className="env-content-overlay">
        {/* Topbar */}
        <div className="student-topbar">
          <div className="topbar-player">
            <div className="topbar-avatar" style={{background:player.avatar?.bg||'#0057B8'}}>{player.avatar?.character||'🦊'}</div>
            <div>
              <div className="topbar-name">{player.name}</div>
              <div style={{fontSize:11,color:'rgba(255,255,255,.55)',marginTop:1}}>PIN: {pin}</div>
            </div>
          </div>
          <div style={{fontSize:13,color:'rgba(255,255,255,.8)',fontWeight:700,display:'flex',alignItems:'center',gap:6}}>
            {ENV_EMOJI[env]} {ENV_NAME[env]}
          </div>
        </div>

        {/* Lobby content — centered */}
        <div style={{flex:1,display:'flex',flexDirection:'column',alignItems:'center',justifyContent:'center',gap:20,padding:24,textAlign:'center'}}>
          {/* Glass card */}
          <div style={{background:'rgba(0,0,0,.45)',backdropFilter:'blur(16px)',borderRadius:24,padding:'28px 32px',maxWidth:420,width:'100%',border:'1px solid rgba(255,255,255,.2)',boxShadow:'0 20px 60px rgba(0,0,0,.4)'}}>
            <div style={{fontSize:48,marginBottom:10,animation:'float 3s ease-in-out infinite'}}>{ENV_EMOJI[env]}</div>
            <div style={{fontFamily:'Lexend',fontSize:clamp(18,4,28),fontWeight:800,color:'#fff',marginBottom:6}}>
              Get ready to play!
            </div>
            <div style={{fontFamily:'Lexend',fontSize:16,fontWeight:700,color:'#F5A623',marginBottom:4}}>
              {session?.quizTitle || 'Loading quiz…'}
            </div>
            <div style={{fontSize:13,color:'rgba(255,255,255,.65)',marginBottom:16}}>
              {session?.totalQuestions || session?.questions?.length || '—'} questions · {ENV_NAME[env]} environment
            </div>
            {/* Player count */}
            <div style={{display:'flex',alignItems:'center',justifyContent:'center',gap:10,background:'rgba(18,183,106,.18)',border:'1px solid rgba(18,183,106,.4)',borderRadius:100,padding:'10px 24px',marginBottom:16}}>
              <div style={{width:10,height:10,background:'#12B76A',borderRadius:'50%',animation:'pulse 1.5s ease infinite'}}/>
              <span style={{fontFamily:'Lexend',fontWeight:800,fontSize:16,color:'#fff'}}>{players.length} player{players.length!==1?'s':''} joined</span>
            </div>
            <div style={{fontSize:14,color:'rgba(255,255,255,.7)'}}>Waiting for your instructor to start…</div>
            <div className="waiting-dots" style={{marginTop:12}}>
              <div className="waiting-dot"/><div className="waiting-dot"/><div className="waiting-dot"/>
            </div>
          </div>

          {/* Player chips */}
          {players.length > 0 && (
            <div className="players-row">
              {players.slice(0,10).map(p=>(
                <div key={p.id} className={`player-chip ${p.id===player.id?'me':''}`}>
                  <span>{p.avatar?.character||'🦊'}</span>
                  <span>{p.name}</span>
                </div>
              ))}
              {players.length > 10 && (
                <div className="player-chip" style={{background:'rgba(255,255,255,.08)'}}>+{players.length-10} more</div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

function clamp(min, val, max){ return Math.min(max, Math.max(min, val)) }
