// src/components/student/EnvironmentScene.jsx
// Renders a real illustrated CSS environment behind the quiz UI.
import '../../styles/Environments.css'

function ClassroomScene() {
  const dusts = Array.from({length:12},(_,i)=>({
    id:i, left:10+i*7+'%', top:10+Math.sin(i)*20+'%',
    size:2+i%3+'px', delay:i*0.8+'s', dur:6+i*0.5+'s'
  }))
  return (
    <div className="env-classroom" style={{position:'absolute',inset:0}}>
      <div className="env-bg"/>
      <div className="window window-l"/>
      <div className="window window-r"/>
      <div className="light-ray light-ray-l"/>
      <div className="light-ray light-ray-r"/>
      <div className="chalkboard"/>
      <div className="desks">
        {[0,1,2,3,4].map(i=><div key={i} className="desk"/>)}
      </div>
      <div className="floor"/>
      {dusts.map(d=>(
        <div key={d.id} className="dust" style={{
          left:d.left, top:d.top, width:d.size, height:d.size,
          animationDelay:d.delay, animationDuration:d.dur
        }}/>
      ))}
    </div>
  )
}

function TempleScene() {
  const petals = Array.from({length:20},(_,i)=>({
    id:i, left:Math.random()*100+'%', delay:Math.random()*6+'s',
    dur:4+Math.random()*4+'s', size:5+Math.random()*6+'px'
  }))
  return (
    <div className="env-temple" style={{position:'absolute',inset:0}}>
      <div className="env-bg"/>
      <div className="sky"/>
      <div className="sun"/>
      <div className="roof"/>
      <div className="roof roof-2"/>
      <div className="temple-body">
        <div className="door"/>
      </div>
      <div className="col col-l"/>
      <div className="col col-r"/>
      <div className="lantern lantern-l"/>
      <div className="lantern lantern-r"/>
      <div className="path"/>
      <div className="ground"/>
      {petals.map(p=>(
        <div key={p.id} className="petal" style={{
          left:p.left, top:'-10px', width:p.size, height:p.size,
          animationDelay:p.delay, animationDuration:p.dur
        }}/>
      ))}
    </div>
  )
}

function MilitaryScene() {
  return (
    <div className="env-military" style={{position:'absolute',inset:0}}>
      <div className="env-bg"/>
      <div className="sky"/>
      <div className="star-field"/>
      <div className="moon"/>
      <div className="spotlight spotlight-1"/>
      <div className="spotlight spotlight-2"/>
      <div className="tent"/>
      <div className="tower"/>
      <div className="tower-top"/>
      <div className="sandbag-row">
        {[0,1,2,3,4].map(i=><div key={i} className="sandbag"/>)}
      </div>
      <div className="sandbag-row" style={{bottom:'34%',left:'55%'}}>
        {[0,1,2].map(i=><div key={i} className="sandbag"/>)}
      </div>
      <div className="wire"/>
      <div className="ground"/>
      <div className="fire fire-1">🔥</div>
      <div className="fire fire-2" style={{animationDelay:'.3s'}}>🔥</div>
    </div>
  )
}

function SpaceScene() {
  return (
    <div className="env-space" style={{position:'absolute',inset:0}}>
      <div className="env-bg"/>
      <div className="stars"/>
      <div className="milky-way"/>
      <div className="nebula neb-1"/>
      <div className="nebula neb-2"/>
      <div className="planet-big"/>
      <div className="planet-sm"/>
      <div className="saturn"/>
      <div className="asteroid ast-1"/>
      <div className="asteroid ast-2"/>
      <div className="rocket">🚀</div>
    </div>
  )
}

function OceanScene() {
  const bubbles = Array.from({length:18},(_,i)=>({
    id:i, left:5+i*5+'%', bottom:i%3*8+'%',
    size:5+i%4*4+'px', delay:i*0.6+'s', dur:5+i%3*2+'s'
  }))
  const corals = ['🪸','🌿','🪸','🌊','🪸','🌿','🪸']
  return (
    <div className="env-ocean" style={{position:'absolute',inset:0}}>
      <div className="env-bg"/>
      <div className="surface"/>
      {[1,2,3,4].map(i=><div key={i} className={`ray ray-${i}`}/>)}
      <div className="fish fish-1">🐠</div>
      <div className="fish fish-2">🐟</div>
      <div className="fish fish-3">🐡</div>
      <div className="fish" style={{top:'35%',fontSize:'clamp(28px,4vw,48px)',animation:'fishSwim 22s linear infinite',animationDelay:'-14s'}}>🦈</div>
      {bubbles.map(b=>(
        <div key={b.id} className="bubble" style={{
          left:b.left, bottom:b.bottom, width:b.size, height:b.size,
          animationDelay:b.delay, animationDuration:b.dur
        }}/>
      ))}
      <div className="deep-glow"/>
      <div className="seabed"/>
      <div className="sand"/>
      {corals.map((c,i)=>(
        <div key={i} className="coral" style={{left:5+i*13+'%',animationDelay:i*.4+'s',fontSize:'clamp(22px,3.5vw,40px)'}}>{c}</div>
      ))}
    </div>
  )
}

function SavannaScene() {
  const dusts = Array.from({length:14}, (_,i) => ({
    id:i, left:4+i*6.5+'%', top:12+Math.sin(i)*22+'%',
    size:3+i%4+'px', delay:i*0.75+'s', dur:9+i*0.6+'s',
  }))
  return (
    <div className="env-savanna" style={{position:'absolute',inset:0}}>
      <div className="env-bg"/>
      <div className="sky"/>
      <div className="sun"/>
      {/* Acacia trees — crown first (top), trunk below */}
      <div className="acacia" style={{left:'7%'}}>
        <div className="acacia-crown" style={{width:64,height:18}}/>
        <div className="acacia-trunk" style={{height:38,width:7}}/>
      </div>
      <div className="acacia" style={{left:'60%'}}>
        <div className="acacia-crown" style={{width:86,height:24}}/>
        <div className="acacia-trunk" style={{height:50,width:8}}/>
      </div>
      <div className="acacia" style={{right:'6%'}}>
        <div className="acacia-crown" style={{width:52,height:14}}/>
        <div className="acacia-trunk" style={{height:28,width:6}}/>
      </div>
      {/* Wildlife silhouettes on the horizon */}
      <div className="animal" style={{left:'16%', animationDelay:'0s'}}>🦁</div>
      <div className="animal" style={{left:'30%', animationDelay:'.8s'}}>🦒</div>
      <div className="animal" style={{left:'50%', animationDelay:'1.6s', fontSize:'clamp(22px,3vw,40px)'}}>🐘</div>
      <div className="animal" style={{left:'72%', animationDelay:'2.4s'}}>🦒</div>
      <div className="animal" style={{right:'14%', animationDelay:'3.2s'}}>🦓</div>
      <div className="dust-haze"/>
      <div className="horizon"/>
      <div className="ground"/>
      {dusts.map(d => (
        <div key={d.id} className="dust" style={{
          left:d.left, top:d.top, width:d.size, height:d.size,
          animationDelay:d.delay, animationDuration:d.dur,
        }}/>
      ))}
    </div>
  )
}

function KilimanjaroScene() {
  const wisps = Array.from({length:8}, (_,i) => ({
    id:i, left:8+i*10+'%', top:5+i%4*8+'%',
    size:4+i%3*3+'px', delay:i*1.2+'s', dur:10+i*0.9+'s',
  }))
  return (
    <div className="env-kili" style={{position:'absolute',inset:0}}>
      <div className="env-bg"/>
      <div className="sky"/>
      <div className="cloud cloud-1"/>
      <div className="cloud cloud-2"/>
      <div className="mountain-l"/>
      <div className="mountain-r"/>
      <div className="mountain"/>
      <div className="snow"/>
      <div className="terrain"/>
      <div className="plain"/>
      <div className="animal" style={{left:'12%', animationDelay:'0s', fontSize:'clamp(20px,2.8vw,36px)'}}>🐘</div>
      <div className="animal" style={{left:'28%', animationDelay:'1s'}}>🦒</div>
      <div className="animal" style={{left:'75%', animationDelay:'2s'}}>🦓</div>
      <div className="animal" style={{right:'10%', animationDelay:'3s'}}>🐘</div>
      <div className="bird bird-1">🦅</div>
      <div className="bird bird-2">🦅</div>
      {wisps.map(w => (
        <div key={w.id} className="wisp" style={{
          left:w.left, top:w.top, width:w.size, height:w.size,
          animationDelay:w.delay, animationDuration:w.dur,
        }}/>
      ))}
    </div>
  )
}

function ZanzibarScene() {
  return (
    <div className="env-zanzibar" style={{position:'absolute',inset:0}}>
      <div className="env-bg"/>
      <div className="sky"/>
      <div className="sun"/>
      <div className="ocean"/>
      <div className="ocean-surface"/>
      {[1,2,3,4].map(i => <div key={i} className={`ray ray-${i}`}/>)}
      <div className="dhow" style={{bottom:'20%', left:'18%'}}>⛵</div>
      <div className="dhow" style={{bottom:'19%', right:'22%', animationDelay:'1.2s', fontSize:'clamp(18px,2.5vw,34px)'}}>⛵</div>
      <div className="wave wave-1"/>
      <div className="wave wave-2"/>
      <div className="beach"/>
      <div className="palm" style={{left:'4%',  animationDelay:'0s'}}>🌴</div>
      <div className="palm" style={{left:'14%', animationDelay:'.8s', fontSize:'clamp(22px,3vw,44px)'}}>🌴</div>
      <div className="palm" style={{right:'5%', animationDelay:'1.5s'}}>🌴</div>
    </div>
  )
}

const SCENES = {
  classroom: ClassroomScene,
  temple:    TempleScene,
  military:  MilitaryScene,
  space:     SpaceScene,
  ocean:     OceanScene,
  savanna:   SavannaScene,
  kili:      KilimanjaroScene,
  zanzibar:  ZanzibarScene,
}

export default function EnvironmentScene({ env }) {
  const Scene = SCENES[env] || SCENES.classroom
  return <Scene />
}
