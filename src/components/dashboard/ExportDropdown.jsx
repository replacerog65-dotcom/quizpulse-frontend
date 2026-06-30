import { useState, useRef, useEffect } from 'react'

export default function ExportDropdown({ onPDF, onExcel }) {
  const [open, setOpen] = useState(false)
  const ref = useRef(null)

  useEffect(() => {
    const fn = e => { if (ref.current && !ref.current.contains(e.target)) setOpen(false) }
    document.addEventListener('mousedown', fn)
    return () => document.removeEventListener('mousedown', fn)
  }, [])

  return (
    <div className="export-dropdown" ref={ref}>
      <button className="export-btn" onClick={() => setOpen(o => !o)}>
        Export ▾
      </button>
      {open && (
        <div className="export-menu">
          <button onClick={() => { setOpen(false); onPDF() }}>
            📄 Export PDF
          </button>
          <button onClick={() => { setOpen(false); onExcel() }}>
            📊 Export Excel
          </button>
        </div>
      )}
    </div>
  )
}
