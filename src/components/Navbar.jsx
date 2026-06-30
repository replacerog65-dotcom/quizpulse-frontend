import { useState, useEffect } from 'react'
import { useNavigate, useLocation, Link } from 'react-router-dom'
import './Navbar.css'

export default function Navbar() {
  const [scrolled, setScrolled] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const navigate  = useNavigate()
  const { pathname } = useLocation()

  useEffect(() => {
    const fn = () => setScrolled(window.scrollY > 50)
    window.addEventListener('scroll', fn)
    return () => window.removeEventListener('scroll', fn)
  }, [])

  useEffect(() => setMenuOpen(false), [pathname])

  const scrollTo = (id) => {
    setMenuOpen(false)
    if (pathname !== '/') {
      navigate('/')
      setTimeout(() => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' }), 350)
    } else {
      document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' })
    }
  }

  const isHome = pathname === '/'

  return (
    <header className={`navbar ${scrolled || !isHome ? 'scrolled' : ''}`}>
      <div className="nav-inner">
        <Link to="/" className="nav-logo">
          <span className="logo-bolt">⚡</span>
          <span className="logo-text">Gamified<strong>Quiz</strong></span>
        </Link>

        <nav className="nav-links">
          <button className="nav-link" onClick={() => scrollTo('how')}>How It Works</button>
          <button className="nav-link" onClick={() => scrollTo('quizzes')}>Quiz Types</button>
          <button className="nav-link" onClick={() => scrollTo('faq')}>FAQ</button>
        </nav>

        <div className="nav-actions">
          <Link to="/play"   className="nav-btn-join">Join Quiz</Link>
          <Link to="/signup" className="nav-btn-signup">Sign Up</Link>
        </div>

        <button className={`hamburger ${menuOpen ? 'ham-open' : ''}`} onClick={() => setMenuOpen(o => !o)} aria-label="Menu">
          <span className="hb1" /><span className="hb2" /><span className="hb3" />
        </button>
      </div>

      {menuOpen && (
        <div className="mobile-menu">
          <button className="mob-link" onClick={() => scrollTo('how')}>How It Works</button>
          <button className="mob-link" onClick={() => scrollTo('quizzes')}>Quiz Types</button>
          <button className="mob-link" onClick={() => scrollTo('faq')}>FAQ</button>
          <div className="mob-actions">
            <Link to="/play"      className="btn btn-primary btn-full" onClick={() => setMenuOpen(false)}>Join a Quiz</Link>
            <Link to="/login"     className="btn btn-outline btn-full" onClick={() => setMenuOpen(false)}>Login</Link>
            <Link to="/signup"    className="btn btn-blue btn-full"    onClick={() => setMenuOpen(false)}>Sign Up</Link>
          </div>
        </div>
      )}
    </header>
  )
}
