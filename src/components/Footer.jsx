import { Link, useNavigate } from 'react-router-dom'

export default function Footer() {
  const navigate = useNavigate()
  const goTo = (path) => { navigate(path); window.scrollTo({ top: 0 }) }
  const scrollTo = (id) => {
    navigate('/')
    setTimeout(() => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' }), 350)
  }

  return (
    <footer style={{ width:'100%', background:'var(--blue-dk)', padding:'64px 0 0' }}>
      <div className="container">
        <div style={{ display:'grid', gridTemplateColumns:'1.6fr repeat(3,1fr)', gap:44, paddingBottom:52 }}>
          {/* Brand */}
          <div>
            <div onClick={() => goTo('/')}
              style={{ display:'flex', alignItems:'center', gap:8, cursor:'pointer', marginBottom:14, fontFamily:'var(--font-disp)', fontSize:20, fontWeight:700, color:'#fff' }}>
              ⚡ Quiz<strong style={{ color:'var(--gold)' }}>Pulse</strong>
            </div>
            <p style={{ fontSize:14, color:'rgba(255,255,255,.58)', maxWidth:260, lineHeight:1.7, marginBottom:20 }}>
              Free gamified quizzes for every classroom. Students join with a PIN — no account ever needed.
            </p>
          </div>

          {[
            { title:'Platform', links:[['Browse Quizzes',null,'quizzes'],['Create Quiz','/signup',null],['Live Sessions',null,'how'],['Analytics',null,null]] },
            { title:'Account',  links:[['Join a Quiz','/join',null],['Teacher Login','/login',null],['Sign Up Free','/signup',null],['FAQ',null,'faq']] },
            { title:'Company',  links:[['About Us',null,null],['Blog',null,null],['Contact',null,null],['Privacy',null,null]] },
          ].map(({ title, links }) => (
            <div key={title} style={{ display:'flex', flexDirection:'column', gap:12 }}>
              <h4 style={{ fontFamily:'var(--font-disp)', fontSize:12, fontWeight:800, color:'rgba(255,255,255,.38)', textTransform:'uppercase', letterSpacing:'.10em', marginBottom:4 }}>
                {title}
              </h4>
              {links.map(([label, path, section]) => (
                <button key={label}
                  onClick={() => path ? goTo(path) : section ? scrollTo(section) : null}
                  style={{ fontSize:14, color:'rgba(255,255,255,.62)', background:'none', border:'none', textAlign:'left', cursor:'pointer', fontFamily:'var(--font-body)', fontWeight:500, transition:'color .18s', padding:0 }}
                  onMouseEnter={e => e.target.style.color='#fff'}
                  onMouseLeave={e => e.target.style.color='rgba(255,255,255,.62)'}
                >
                  {label}
                </button>
              ))}
            </div>
          ))}
        </div>

        {/* Bottom */}
        <div style={{ borderTop:'1px solid rgba(255,255,255,.08)', padding:'20px 0', display:'flex', alignItems:'center', justifyContent:'space-between', flexWrap:'wrap', gap:12 }}>
          <span style={{ fontSize:13, color:'rgba(255,255,255,.38)' }}>© 2026 GamifiedQuiz · Free forever · No subscriptions</span>
          <div style={{ display:'flex', gap:20, flexWrap:'wrap' }}>
            {['✅ No Student Registration', '♾️ Unlimited Quizzes', '📱 All Devices'].map(b => (
              <span key={b} style={{ fontSize:12, fontWeight:600, color:'rgba(255,255,255,.50)' }}>{b}</span>
            ))}
          </div>
        </div>
      </div>
    </footer>
  )
}
