// src/pages/student/StudentFinal.jsx  →  /play/final
// Animated beach podium — CENTERED on screen like image 1
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { getSession } from '../../utils/gameSession'
import { playWinner, stopBg } from '../../utils/audioEngine'
import '../../styles/Student.css'

const CF_COLORS = ['#FFD700','#FF6B6B','#4ECDC4','#45B7D1','#DDA0DD','#96CEB4','#FFEAA7','#98FB98','#FF9FF3','#F5A623']
function Confetti() {
  return (
    <div className="confetti-wrap">
      {Array.from({length:80}).map((_,i)=>(
        <div key={i} className="confetti-piece" style={{
          left:Math.random()*100+'%', width:7+Math.random()*10, height:Math.random()>.6?5+Math.random()*6:7+Math.random()*10,
          background:CF_COLORS[i%CF_COLORS.length], borderRadius:Math.random()>.6?'50%':2,
          '--cx':(Math.random()-.5)*260+'px','--cr':Math.random()*1440-720+'deg',
          animationDuration:2+Math.random()*2.5+'s', animationDelay:Math.random()*2+'s',
        }}/>
      ))}
    </div>
  )
}

const RANK_MSG = [
  '🎉 Champion! You topped the board!',
  '🥈 Awesome — 2nd place!',
  '🥉 Great — 3rd place!',
  '💪 Well played!',
  '🎮 Good game!',
]

export default function StudentFinal() {
  const navigate = useNavigate()
  const player   = JSON.parse(sessionStorage.getItem('qp_player')||'null')
  const pin      = sessionStorage.getItem('qp_pin')

  const [session,  setSession]  = useState(null)
  const [podium,   setPodium]   = useState([])
  const [myScore,  setMyScore]  = useState(0)
  const [myRank,   setMyRank]   = useState(null)
  const [ready,    setReady]    = useState(false)
  const [showConf, setShowConf] = useState(false)
  const [countdown, setCountdown] = useState(30)

  useEffect(()=>{
    stopBg()
    if (!pin) return
    getSession(pin).then(s => {
      if (!s) return
      setSession(s)
      const sorted = [...(s.players||[])].sort((a,b)=>(b.score||0)-(a.score||0))
      setPodium(sorted.slice(0,3))
      const me = sorted.find(p=>p.id===player?.id)
      if (me) { setMyScore(me.score||0); setMyRank(sorted.findIndex(p=>p.id===player.id)+1) }
      setTimeout(()=>{ setReady(true); playWinner() }, 400)
      setTimeout(()=>setShowConf(true), 800)
    }).catch(()=>{
      setTimeout(()=>{ setReady(true); playWinner() }, 400)
      setTimeout(()=>setShowConf(true), 800)
    })
  },[pin, player?.id])

  // ── 30-second auto-redirect to home ──────────────────────
  // State updaters must be pure — navigate() cannot be called inside one.
  // Tick the counter down to 0 in the interval, then navigate in a separate effect.
  useEffect(()=>{
    const interval = setInterval(()=>{
      setCountdown(n => (n <= 1 ? 0 : n - 1))
    }, 1000)
    return () => clearInterval(interval)
  }, [])

  useEffect(()=>{
    if (countdown === 0) {
      sessionStorage.removeItem('qp_player')
      sessionStorage.removeItem('qp_pin')
      navigate('/')
    }
  }, [countdown, navigate])

  // Podium order: 2nd | 1st | 3rd
  const podiumOrder = [podium[1], podium[0], podium[2]]

  return (
    <div style={{
      position:'fixed', inset:0, overflow:'hidden',
      display:'flex', flexDirection:'column',
    }}>
      {/* ── BEACH / SKY background ── */}
      {/* Sky */}
      <div style={{position:'absolute',inset:0,background:'linear-gradient(180deg,#87CEEB 0%,#B8E4F9 42%)',zIndex:0}}/>
      {/* Sea */}
      <div style={{position:'absolute',top:'42%',left:0,right:0,height:'14%',background:'linear-gradient(180deg,#1E90FF,#0066BB)',zIndex:1,animation:'surfaceWave 4s ease-in-out infinite'}}/>
      {/* Sand */}
      <div style={{position:'absolute',top:'56%',left:0,right:0,bottom:0,background:'linear-gradient(180deg,#D2B48C 0%,#C19A6B 100%)',zIndex:1}}/>

      {/* Cherry blossom trees */}
      <div style={{position:'absolute',top:0,left:0,right:0,display:'flex',justifyContent:'space-between',zIndex:3,pointerEvents:'none'}}>
        <div style={{fontSize:'clamp(80px,13vw,130px)',animation:'treeSway 4s ease-in-out infinite alternate',transformOrigin:'bottom center',userSelect:'none'}}>🌸</div>
        <div style={{fontSize:'clamp(80px,13vw,130px)',animation:'treeSway 4s ease-in-out infinite alternate-reverse',transformOrigin:'bottom center',userSelect:'none'}}>🌸</div>
      </div>

      {/* Falling petals */}
      {Array.from({length:12}).map((_,i)=>(
        <div key={i} style={{
          position:'absolute',zIndex:4,pointerEvents:'none',
          left:Math.random()*100+'%',top:-20,
          fontSize:14+Math.random()*8+'px',color:'#FFB7C5',
          animation:`confettiFall ${4+Math.random()*4}s linear infinite`,
          animationDelay:Math.random()*6+'s',
          '--cx':0,'--cr':Math.random()*360+'deg',
        }}>🌸</div>
      ))}

      {showConf && <Confetti/>}

      {/* ── Quiz title badge (top center) ── */}
      <div style={{
        position:'absolute',top:16,left:'50%',transform:'translateX(-50%)',
        background:'#fff',borderRadius:100,padding:'10px 28px',zIndex:20,
        fontFamily:'Lexend',fontSize:'clamp(14px,3vw,20px)',fontWeight:800,color:'#222',
        boxShadow:'0 4px 16px rgba(0,0,0,.25)',whiteSpace:'nowrap',
        animation:'fadeUp .5s cubic-bezier(.22,1,.36,1) both',
      }}>
        {session?.quizTitle || 'Quiz Complete!'}
      </div>

      {/* ── PODIUM — CENTERED ── */}
      <div style={{
        position:'absolute', top:'50%', left:'50%',
        transform:'translate(-50%, -55%)',
        zIndex:10, display:'flex', flexDirection:'column', alignItems:'center',
      }}>
        {/* Players above platforms */}
        <div style={{display:'flex',alignItems:'flex-end',justifyContent:'center',gap:0,width:'100%',marginBottom:0}}>
          {podiumOrder.map((p,idx)=>{
            if(!p) return <div key={idx} style={{width:'clamp(90px,18vw,130px)'}}/>
            const rank = idx===1?1:idx===0?2:3
            const isMe = p.id===player?.id
            const sizes = {1:'clamp(50px,10vw,70px)',2:'clamp(38px,8vw,54px)',3:'clamp(34px,7vw,48px)'}
            return (
              <div key={p.id} style={{display:'flex',flexDirection:'column',alignItems:'center',width:'clamp(90px,18vw,130px)'}}>
                {/* Avatar above podium */}
                <div style={{
                  fontSize:sizes[rank],
                  animation:rank===1?'winnerBounce 1s cubic-bezier(.34,1.56,.64,1) .3s both':'float 3s ease-in-out infinite',
                  animationDelay: rank===1?'.3s':`${idx*.2}s`,
                  textAlign:'center',marginBottom:4,
                  filter:isMe?'drop-shadow(0 0 8px rgba(245,166,35,.8))':'none',
                }}>
                  {p.avatar?.character||'🦊'}
                </div>
                {/* Accessory on avatar */}
                {p.avatar?.accessory && (
                  <div style={{fontSize:'clamp(14px,3vw,22px)',marginTop:-12,marginBottom:4,animation:'float 2s ease-in-out infinite',animationDelay:idx*.3+'s'}}>
                    {p.avatar.accessory}
                  </div>
                )}
                {/* Player name */}
                <div style={{
                  fontFamily:'Lexend',fontSize:'clamp(10px,2vw,14px)',fontWeight:800,
                  color:isMe?'#F5A623':'#fff',textShadow:'0 2px 6px rgba(0,0,0,.6)',
                  textAlign:'center',maxWidth:'clamp(80px,16vw,120px)',
                  marginBottom:4,lineHeight:1.2,
                }}>
                  {p.name}{isMe?' ★':''}
                </div>
              </div>
            )
          })}
        </div>

        {/* Podium platforms */}
        <div style={{display:'flex',alignItems:'flex-end',justifyContent:'center',gap:0}}>
          {podiumOrder.map((p,idx)=>{
            const rank = idx===1?1:idx===0?2:3
            const heights  = {1:'clamp(90px,16vw,140px)', 2:'clamp(68px,12vw,105px)', 3:'clamp(50px,9vw,80px)'}
            const widths   = {1:'clamp(100px,20vw,150px)',2:'clamp(90px,18vw,135px)', 3:'clamp(85px,17vw,125px)'}
            const colors   = {1:'linear-gradient(180deg,#9B7040,#7A5428)', 2:'linear-gradient(180deg,#8A6030,#6A4820)', 3:'linear-gradient(180deg,#8A6030,#6A4820)'}
            const medals   = [{bg:'linear-gradient(135deg,#FFD700,#FFA500)',color:'#7B4200'},{bg:'linear-gradient(135deg,#C0C0C0,#909090)',color:'#333'},{bg:'linear-gradient(135deg,#CD7F32,#A05A20)',color:'#fff'}]
            const medal    = medals[rank-1]
            return (
              <div key={idx} style={{
                width:widths[rank], height:heights[rank],
                background:colors[rank],
                borderRadius:'8px 8px 0 0',
                display:'flex',flexDirection:'column',alignItems:'center',justifyContent:'center',gap:8,
                animation:`podiumRise .8s cubic-bezier(.34,1.56,.64,1) ${rank===1?.2:rank===2?.4:.6}s both`,
                boxShadow:'0 8px 32px rgba(0,0,0,.4)',
              }}>
                {/* Medal badge */}
                <div style={{
                  width:'clamp(40px,8vw,58px)',height:'clamp(40px,8vw,58px)',borderRadius:'50%',
                  background:medal.bg,display:'flex',alignItems:'center',justifyContent:'center',
                  fontFamily:'Lexend',fontWeight:800,fontSize:'clamp(18px,4vw,26px)',color:medal.color,
                  clipPath:'polygon(50% 0%,61% 35%,98% 35%,68% 57%,79% 91%,50% 70%,21% 91%,32% 57%,2% 35%,39% 35%)',
                  boxShadow:'0 4px 12px rgba(0,0,0,.3)',
                }}>
                  {rank}
                </div>
                {/* Score */}
                {p&&<div style={{fontFamily:'Lexend',fontSize:'clamp(10px,2vw,13px)',fontWeight:800,color:'rgba(255,255,255,.9)'}}>
                  {(p.score||0).toLocaleString()}
                </div>}
              </div>
            )
          })}
        </div>
      </div>

      {/* ── My result card (bottom) ── */}
      <div style={{
        position:'absolute',bottom:0,left:0,right:0,zIndex:20,
        padding:'16px 20px 24px',
        background:'rgba(0,0,0,.4)',backdropFilter:'blur(12px)',
        borderTop:'1px solid rgba(255,255,255,.15)',
      }}>
        {myRank&&(
          <div style={{textAlign:'center',marginBottom:12}}>
            <div style={{fontFamily:'Lexend',fontSize:13,fontWeight:700,color:'rgba(255,255,255,.75)',marginBottom:4}}>
              {RANK_MSG[Math.min(myRank-1,RANK_MSG.length-1)]}
            </div>
            <div style={{fontFamily:'Lexend',fontSize:'clamp(28px,6vw,44px)',fontWeight:800,color:'#F5A623',animation:'correctBounce .5s .5s cubic-bezier(.34,1.56,.64,1) both',lineHeight:1}}>
              {myScore.toLocaleString()} pts
            </div>
            <div style={{fontSize:13,color:'rgba(255,255,255,.6)',marginTop:4}}>Final position: #{myRank}</div>
          </div>
        )}
        <div style={{
          textAlign:'center',marginBottom:10,
          fontFamily:'Lexend',fontSize:13,color:'rgba(255,255,255,.6)',
        }}>
          Returning to home in <span style={{
            fontWeight:800,
            color: countdown <= 5 ? '#ef4444' : 'rgba(255,255,255,.9)',
          }}>{countdown}s</span>
        </div>
        <div style={{display:'flex',gap:12,justifyContent:'center'}}>
          <button className="btn btn-primary" style={{borderRadius:14,fontSize:16,padding:'14px 32px'}}
            onClick={()=>{ sessionStorage.removeItem('qp_player'); sessionStorage.removeItem('qp_pin'); navigate('/play') }}>
            ⚡ Play Again
          </button>
          <button className="btn btn-ghost-white" style={{borderRadius:14,fontSize:16,padding:'14px 24px'}}
            onClick={()=>{ sessionStorage.removeItem('qp_player'); sessionStorage.removeItem('qp_pin'); navigate('/') }}>
            Home
          </button>
        </div>
      </div>

      <style>{`
        @keyframes treeSway{0%{transform:rotate(-4deg)}100%{transform:rotate(4deg)}}
        @keyframes surfaceWave{0%,100%{transform:scaleY(1)}50%{transform:scaleY(1.04)}}
        @keyframes podiumRise{from{transform:scaleY(0);transform-origin:bottom}to{transform:scaleY(1);transform-origin:bottom}}
        @keyframes winnerBounce{0%{transform:scale(0) translateY(60px)}70%{transform:scale(1.2) translateY(-10px)}100%{transform:scale(1) translateY(0)}}
        @keyframes fadeUp{from{opacity:0;transform:translate(-50%,10px)}to{opacity:1;transform:translate(-50%,0)}}
        @keyframes correctBounce{0%{transform:scale(.6);opacity:0}60%{transform:scale(1.15)}100%{transform:scale(1);opacity:1}}
        @keyframes float{0%,100%{transform:translateY(0)}50%{transform:translateY(-10px)}}
        @keyframes confettiFall{0%{transform:translateX(0) rotate(0deg) scale(1);opacity:1}100%{transform:translateX(var(--cx,50px)) translateY(110vh) rotate(var(--cr,720deg)) scale(.3);opacity:0}}
      `}</style>
    </div>
  )
}
