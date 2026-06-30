// src/components/dashboard/MediaPickerModal.jsx
// Shared image picker (device upload + Unsplash search) and the inline MediaZone
// wrapper. Extracted from CreateQuiz so both the quiz and island question editors
// can attach media to image questions.
import { useState, useRef } from 'react'
import api from '../../lib/api'
import { validateImageFile } from '../../utils/fileValidation'

const UNSPLASH_TOPICS = [
  { label:'Nature', q:'nature' }, { label:'Science', q:'science lab' },
  { label:'History', q:'history museum' }, { label:'Technology', q:'technology' },
  { label:'Animals', q:'animals' }, { label:'Maps', q:'world map' },
  { label:'Math', q:'mathematics' }, { label:'Space', q:'space galaxy' },
]

export function MediaPickerModal({ onInsert, onClose }) {
  const [tab,       setTab]      = useState('device')
  const [search,    setSearch]   = useState('')
  const [topic,     setTopic]    = useState('nature')
  const [results,   setResults]  = useState([])
  const [loading,   setLoading]  = useState(false)
  const [loadIdx,   setLoadIdx]  = useState(null)
  const [uploading, setUploading] = useState(false)
  const [uploadErr, setUploadErr] = useState('')
  const fileRef = useRef(null)

  const doSearch = async (q) => {
    setLoading(true)
    try {
      const { data } = await api.get('/unsplash/search', { params: { query: q, per_page: 12 } })
      setResults(data.results || [])
    } catch {
      setResults([])
    } finally {
      setLoading(false)
    }
  }

  const pickTopic = (q) => { setTopic(q); doSearch(q) }

  const uploadFile = async (file) => {
    setUploadErr('')
    const check = await validateImageFile(file)
    if (!check.ok) { setUploadErr(check.error); return }
    setUploading(true)
    try {
      const formData = new FormData()
      formData.append('file', file)
      const { data } = await api.post('/media/upload', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })
      onInsert({ type: 'upload', url: data.url, name: file.name })
    } catch {
      // fallback to blob URL so the image is at least visible in this session
      onInsert({ type: 'local', url: URL.createObjectURL(file), name: file.name })
    } finally {
      setUploading(false)
      onClose()
    }
  }

  const onFile = e => { const f = e.target.files?.[0]; if (f) uploadFile(f) }

  const pickImg = async (photo, i) => {
    setLoadIdx(i)
    try {
      await api.post('/unsplash/download', { download_location: photo.download_location })
    } catch { /* attribution best-effort */ }
    onInsert({ type:'unsplash', url: photo.url, thumb: photo.thumb, alt: photo.alt, author: photo.author })
    onClose()
  }

  return (
    <div className="modal-ov" onClick={e => e.target===e.currentTarget && onClose()}>
      <div style={{ background:'#fff', borderRadius:'var(--r-xl)', padding:28,
        width:520, maxWidth:'96vw', boxShadow:'var(--sh-xl)',
        animation:'popIn .25s cubic-bezier(.34,1.56,.64,1)',
        maxHeight:'88vh', overflowY:'auto' }}>
        <div style={{ fontFamily:'var(--font-disp)', fontSize:18, fontWeight:800, marginBottom:14, color:'var(--text)' }}>📷 Insert Media</div>
        <div style={{ display:'flex', gap:4, background:'var(--bg2)', borderRadius:'var(--r-sm)', padding:4, marginBottom:16 }}>
          {[['device','📁 From Device'],['unsplash','🖼️ Image Search']].map(([id,lbl])=>(
            <button key={id} onClick={()=>setTab(id)}
              style={{ flex:1, padding:9, borderRadius:7, border:'none', cursor:'pointer',
                fontFamily:'var(--font-disp)', fontWeight:700, fontSize:13,
                background:tab===id?'#fff':'transparent', color:tab===id?'var(--blue)':'var(--muted)',
                boxShadow:tab===id?'var(--sh)':'none', transition:'all .18s' }}>
              {lbl}
            </button>
          ))}
        </div>
        {tab==='device' && (
          <div>
            <div onClick={()=>!uploading && fileRef.current?.click()}
              onDragOver={e=>e.preventDefault()}
              onDrop={e=>{ e.preventDefault(); const f=e.dataTransfer.files?.[0]; if(f) uploadFile(f) }}
              style={{ border:'2.5px dashed var(--border2)', borderRadius:'var(--r-lg)', padding:'32px 24px', textAlign:'center', cursor: uploading ? 'wait' : 'pointer', background:'var(--bg2)', transition:'all .22s' }}
              onMouseEnter={e=>{ e.currentTarget.style.background='var(--blue-pale)'; e.currentTarget.style.borderColor='var(--blue)' }}
              onMouseLeave={e=>{ e.currentTarget.style.background='var(--bg2)'; e.currentTarget.style.borderColor='var(--border2)' }}>
              <div style={{ fontSize:36, marginBottom:10 }}>{uploading ? '⏳' : '🖼️'}</div>
              <div style={{ fontFamily:'var(--font-disp)', fontWeight:700, fontSize:15, color:'var(--text)', marginBottom:6 }}>
                {uploading ? 'Uploading…' : 'Click to upload or drag & drop'}
              </div>
              <div style={{ fontSize:13, color:'var(--muted)', marginBottom:16 }}>PNG, JPG, GIF · Max 10 MB</div>
              {!uploading && <button className="btn btn-blue btn-sm" onClick={e=>{e.stopPropagation();fileRef.current?.click()}}>Browse Files</button>}
            </div>
            <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/gif,image/webp" style={{display:'none'}} onChange={e=>{ onFile(e); e.target.value='' }}/>
            {uploadErr && <div style={{ color:'var(--danger, #d92d20)', fontSize:13, marginTop:10, textAlign:'center' }}>{uploadErr}</div>}
          </div>
        )}
        {tab==='unsplash' && (
          <div>
            <div style={{ display:'flex', gap:8, marginBottom:12 }}>
              <input className="input" style={{ flex:1 }} placeholder="Search images…"
                value={search} onChange={e=>setSearch(e.target.value)}
                onKeyDown={e=>e.key==='Enter'&&doSearch(search.trim()||topic)}/>
              <button className="btn btn-blue btn-sm" onClick={()=>doSearch(search.trim()||topic)}>Search</button>
            </div>
            <div style={{ display:'flex', gap:6, flexWrap:'wrap', marginBottom:14 }}>
              {UNSPLASH_TOPICS.map(t=>(
                <button key={t.q} onClick={()=>pickTopic(t.q)}
                  style={{ padding:'5px 12px', borderRadius:100, border:'1.5px solid', cursor:'pointer',
                    fontSize:12, fontWeight:700, transition:'all .15s',
                    borderColor:topic===t.q?'var(--blue)':'var(--border)',
                    background:topic===t.q?'var(--blue-pale)':'#fff',
                    color:topic===t.q?'var(--blue)':'var(--muted)' }}>
                  {t.label}
                </button>
              ))}
            </div>
            {loading ? (
              <div style={{ textAlign:'center', padding:'32px 0', color:'var(--muted)', fontSize:14 }}>Loading images…</div>
            ) : results.length === 0 ? (
              <div style={{ textAlign:'center', padding:'24px 0', color:'var(--muted)', fontSize:14 }}>
                Select a topic or search to browse images
              </div>
            ) : (
              <div style={{ display:'grid', gridTemplateColumns:'repeat(3,1fr)', gap:8 }}>
                {results.map((photo, i)=>(
                  <div key={photo.id} onClick={()=>pickImg(photo,i)}
                    style={{ position:'relative', height:110, borderRadius:'var(--r-sm)',
                      overflow:'hidden', cursor:'pointer',
                      border: loadIdx===i ? '2.5px solid var(--blue)' : '2.5px solid transparent',
                      transition:'all .18s', boxShadow: loadIdx===i ? 'var(--sh)' : 'none' }}
                    onMouseEnter={e=>e.currentTarget.style.borderColor='var(--blue)'}
                    onMouseLeave={e=>{ if(loadIdx!==i) e.currentTarget.style.borderColor='transparent' }}>
                    <img src={photo.thumb} alt={photo.alt || ''} loading="lazy"
                      style={{ width:'100%', height:'100%', objectFit:'cover', display:'block' }}/>
                    {loadIdx===i && (
                      <div style={{ position:'absolute', inset:0, background:'rgba(0,87,184,.55)', display:'flex', alignItems:'center', justifyContent:'center', color:'#fff', fontSize:22 }}>✓</div>
                    )}
                  </div>
                ))}
              </div>
            )}
            <div style={{ fontSize:11, color:'var(--light)', textAlign:'right', marginTop:10 }}>Photos by Unsplash contributors</div>
          </div>
        )}
        <div style={{ display:'flex', justifyContent:'flex-end', marginTop:18 }}>
          <button className="btn btn-sm" style={{ background:'var(--bg2)', color:'var(--muted)', border:'1px solid var(--border)' }} onClick={onClose}>Cancel</button>
        </div>
      </div>
    </div>
  )
}

/* ── Inline MediaZone ────────────────────────────────────── */
export function MediaZone({ media, onInsert, onRemove }) {
  const [showPicker, setShowPicker] = useState(false)
  const [hovering, setHovering]     = useState(false)
  return (
    <>
      {media ? (
        <div style={{ position:'relative', borderRadius:'var(--r-lg)', overflow:'hidden',
          width:260, height:260, flexShrink:0, alignSelf:'center' }}
          onMouseEnter={()=>setHovering(true)} onMouseLeave={()=>setHovering(false)}>
          <img src={media.url} alt="media"
            style={{ position:'absolute', inset:0, width:'100%', height:'100%', objectFit:'cover', display:'block' }}/>
          {hovering && (
            <div style={{ position:'absolute', top:8, right:8, display:'flex', flexDirection:'column', gap:4,
              background:'rgba(0,0,0,.6)', borderRadius:'var(--r-sm)', padding:'6px 8px', animation:'fadeIn .15s ease' }}>
              <button title="Replace image" onClick={()=>setShowPicker(true)}
                style={{ background:'none', border:'none', cursor:'pointer', color:'#fff', fontSize:12, padding:'2px 6px', borderRadius:4 }}>
                🔄 Replace
              </button>
              <button title="Delete image" onClick={onRemove}
                style={{ background:'none', border:'none', cursor:'pointer', color:'#FCA5A5', fontSize:12, padding:'2px 6px', borderRadius:4 }}>
                🗑️ Delete
              </button>
            </div>
          )}
        </div>
      ) : (
        <div onClick={()=>setShowPicker(true)}
          style={{ background:'rgba(255,255,255,.10)', border:'2px dashed rgba(255,255,255,.35)',
            borderRadius:'var(--r-lg)', width:260, height:260, flexShrink:0, alignSelf:'center',
            display:'flex', flexDirection:'column',
            alignItems:'center', justifyContent:'center', gap:8, cursor:'pointer', transition:'all .22s' }}
          onMouseEnter={e=>{e.currentTarget.style.background='rgba(255,255,255,.18)';e.currentTarget.style.borderColor='rgba(255,255,255,.55)'}}
          onMouseLeave={e=>{e.currentTarget.style.background='rgba(255,255,255,.10)';e.currentTarget.style.borderColor='rgba(255,255,255,.35)'}}>
          <div style={{ fontSize:30, color:'rgba(255,255,255,.55)', lineHeight:1 }}>🖼️</div>
          <div style={{ fontSize:22, fontWeight:300, color:'rgba(255,255,255,.65)' }}>+</div>
          <div style={{ fontSize:12, fontWeight:700, color:'rgba(255,255,255,.82)', textAlign:'center' }}>Find and insert media</div>
        </div>
      )}
      {showPicker && <MediaPickerModal onInsert={m=>{onInsert(m);setShowPicker(false)}} onClose={()=>setShowPicker(false)}/>}
    </>
  )
}
