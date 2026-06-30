import { useState, useRef } from 'react'
import { validateImageFile } from '../../utils/fileValidation'

const UNSPLASH_TOPICS = [
  { label:'Nature',q:'nature' },{ label:'Science',q:'science+laboratory' },
  { label:'History',q:'history+museum' },{ label:'Technology',q:'technology' },
  { label:'Animals',q:'animals' },{ label:'Maps',q:'map+world' },
  { label:'Math',q:'mathematics' },{ label:'Sports',q:'sports' },
]

function unsplashSrc(q, i) {
  return `https://source.unsplash.com/featured/500x320/?${encodeURIComponent(q)}&sig=${i}`
}

// Crop modal (simulated — real crop requires canvas API)
function CropModal({ src, onSave, onClose }) {
  const [crop, setCrop] = useState({ x:10, y:10, w:80, h:80 })
  return (
    <div className="modal-ov">
      <div className="modal-box" style={{ maxWidth:500 }}>
        <div className="modal-title">✂️ Crop Image</div>
        <div className="modal-sub">Drag the handles to set the crop area, then click Apply.</div>
        <div style={{ position:'relative', borderRadius:'var(--r)', overflow:'hidden', marginBottom:16, border:'3px dashed var(--blue)' }}>
          <img src={src} alt="crop" style={{ width:'100%', display:'block', maxHeight:280, objectFit:'cover' }} />
          {/* Simulated crop overlay */}
          <div style={{
            position:'absolute', border:'2px solid var(--blue)',
            left:crop.x+'%', top:crop.y+'%', width:crop.w+'%', height:crop.h+'%',
            background:'rgba(0,87,184,.12)', cursor:'move',
          }} />
          <div style={{ position:'absolute', inset:0, background:'rgba(0,0,0,.35)',
            clipPath:`polygon(0 0, 100% 0, 100% ${crop.y}%, 0 ${crop.y}%, 0 ${crop.y+crop.h}%, ${crop.x}% ${crop.y+crop.h}%, ${crop.x}% ${crop.y}%, ${crop.x+crop.w}% ${crop.y}%, ${crop.x+crop.w}% ${crop.y+crop.h}%, 0 ${crop.y+crop.h}%, 0 100%, 100% 100%, 100% 0)` }}
          />
        </div>
        <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:12, marginBottom:16 }}>
          {[['X offset',crop.x,'x',0,90],['Y offset',crop.y,'y',0,90],['Width',crop.w,'w',10,100],['Height',crop.h,'h',10,100]].map(([l,v,k,mn,mx])=>(
            <div key={k}>
              <div style={{ fontSize:12, fontWeight:700, color:'var(--muted)', marginBottom:4 }}>{l}: {v}%</div>
              <input type="range" min={mn} max={mx} value={v} style={{ width:'100%' }}
                onChange={e => setCrop(c => ({...c, [k]: Number(e.target.value)}))} />
            </div>
          ))}
        </div>
        <div className="modal-actions">
          <button className="btn btn-blue btn-full" onClick={() => { onSave(src); onClose() }}>✅ Apply Crop</button>
          <button className="btn btn-sm" style={{ background:'var(--bg2)', color:'var(--muted)', border:'1px solid var(--border)' }} onClick={onClose}>Cancel</button>
        </div>
      </div>
    </div>
  )
}

// Media picker modal
function MediaPickerModal({ onInsert, onClose }) {
  const [tab,       setTab]       = useState('device')
  const [search,    setSearch]    = useState('')
  const [topic,     setTopic]     = useState('nature')
  const [previews,  setPreviews]  = useState([])
  const [loadIdx,   setLoadIdx]   = useState(null)
  const [uploadErr, setUploadErr] = useState('')
  const fileRef = useRef(null)

  const acceptFile = async (f) => {
    setUploadErr('')
    if (!f) return
    const check = await validateImageFile(f)
    if (!check.ok) { setUploadErr(check.error); return }
    onInsert({ type:'local', url:URL.createObjectURL(f), name:f.name })
    onClose()
  }

  const buildPrev = q => Array.from({ length:6 }, (_,i) => unsplashSrc(q,i))

  const doSearch  = () => setPreviews(buildPrev(search.trim() || topic))
  const pickTopic = q  => { setTopic(q); setPreviews(buildPrev(q)) }

  const onFile = e => { const f = e.target.files?.[0]; e.target.value=''; acceptFile(f) }

  const pickImg = (url,i) => {
    setLoadIdx(i)
    setTimeout(() => { onInsert({ type:'unsplash', url }); onClose() }, 350)
  }

  return (
    <div className="modal-ov" onClick={e => e.target===e.currentTarget && onClose()}>
      <div className="mp-box">
        <div className="modal-title" style={{ marginBottom:14 }}>📷 Insert Media</div>

        {/* Tabs */}
        <div className="mp-tabs">
          {[['device','📁 From Device'],['unsplash','🖼️ Image Search']].map(([id,lbl]) => (
            <button key={id} className={`mp-tab ${tab===id?'on':''}`} onClick={() => setTab(id)}>{lbl}</button>
          ))}
        </div>

        {/* Device */}
        {tab === 'device' && (
          <div>
            <div className="mp-drop-zone"
              onClick={() => fileRef.current?.click()}
              onDragOver={e => e.preventDefault()}
              onDrop={e => { e.preventDefault(); acceptFile(e.dataTransfer.files?.[0]) }}
            >
              <div style={{ fontSize:48, marginBottom:12 }}>🖼️</div>
              <div style={{ fontFamily:'var(--font-disp)', fontWeight:700, fontSize:16, color:'var(--text)', marginBottom:6 }}>
                Click to upload or drag & drop
              </div>
              <div style={{ fontSize:13, color:'var(--muted)', marginBottom:16 }}>PNG, JPG, GIF, WEBP · Max 10 MB</div>
              <button className="btn btn-blue btn-sm" onClick={e => { e.stopPropagation(); fileRef.current?.click() }}>
                Browse Files
              </button>
            </div>
            <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/gif,image/webp" style={{ display:'none' }} onChange={onFile} />
            {uploadErr && <div style={{ color:'var(--danger, #d92d20)', fontSize:13, marginTop:10, textAlign:'center' }}>{uploadErr}</div>}
          </div>
        )}

        {/* Unsplash */}
        {tab === 'unsplash' && (
          <div>
            <div style={{ display:'flex', gap:8, marginBottom:12 }}>
              <input className="input" style={{ flex:1 }} placeholder="Search images…"
                value={search} onChange={e => setSearch(e.target.value)}
                onKeyDown={e => e.key==='Enter' && doSearch()} />
              <button className="btn btn-blue btn-sm" onClick={doSearch}>Search</button>
            </div>
            <div style={{ display:'flex', gap:6, flexWrap:'wrap', marginBottom:14 }}>
              {UNSPLASH_TOPICS.map(t => (
                <button key={t.q} onClick={() => pickTopic(t.q)}
                  style={{ padding:'5px 12px', borderRadius:100, border:'1.5px solid', cursor:'pointer', fontSize:12, fontWeight:700, transition:'all .15s',
                    borderColor: topic===t.q ? 'var(--blue)' : 'var(--border)',
                    background:  topic===t.q ? 'var(--blue-pale)' : '#fff',
                    color:       topic===t.q ? 'var(--blue)' : 'var(--muted)',
                  }}>{t.label}</button>
              ))}
            </div>
            {previews.length === 0 ? (
              <div style={{ textAlign:'center', padding:'32px 0', color:'var(--muted)', fontSize:14 }}>
                Select a topic above or search to browse images
              </div>
            ) : (
              <div className="img-grid">
                {previews.map((url,i) => (
                  <div key={i} className={`img-grid-item ${loadIdx===i?'img-grid-selected':''}`} onClick={() => pickImg(url,i)}>
                    <img src={url} alt="" loading="lazy" onError={e => { e.target.style.background='var(--bg2)' }} />
                    {loadIdx===i && (
                      <div style={{ position:'absolute', inset:0, background:'rgba(0,87,184,.6)', display:'flex', alignItems:'center', justifyContent:'center', color:'#fff', fontSize:24 }}>✓</div>
                    )}
                  </div>
                ))}
              </div>
            )}
            <div style={{ fontSize:11, color:'var(--light)', textAlign:'right', marginTop:10 }}>Images via Unsplash · free to use</div>
          </div>
        )}

        <div style={{ display:'flex', justifyContent:'flex-end', marginTop:18 }}>
          <button className="btn btn-sm" style={{ background:'var(--bg2)', color:'var(--muted)', border:'1px solid var(--border)' }} onClick={onClose}>
            Cancel
          </button>
        </div>
      </div>
    </div>
  )
}

// Main MediaZone component
export default function MediaZone({ media, onInsert, onRemove }) {
  const [showPicker, setShowPicker] = useState(false)
  const [showCrop,   setShowCrop]   = useState(false)
  const [hovering,   setHovering]   = useState(false)

  return (
    <>
      {media ? (
        /* ── Image preview with edit tools ── */
        <div
          className="cr-media-zone"
          style={{ padding:0, minHeight:160, position:'relative', overflow:'hidden' }}
          onMouseEnter={() => setHovering(true)}
          onMouseLeave={() => setHovering(false)}
        >
          <img
            src={media.url} alt="media"
            style={{ width:'100%', height:'100%', objectFit:'cover', display:'block', minHeight:160 }}
          />
          {/* Toolbar */}
          {hovering && (
            <div className="img-toolbar">
              <button className="img-tool-btn" title="Crop image"    onClick={() => setShowCrop(true)}>✂️ Crop</button>
              <button className="img-tool-btn" title="Replace image" onClick={() => setShowPicker(true)}>🔄 Replace</button>
              <button className="img-tool-btn" title="Delete image"  onClick={onRemove}
                style={{ color:'#FCA5A5' }}>🗑️ Delete</button>
            </div>
          )}
        </div>
      ) : (
        /* ── Empty drop zone ── */
        <div className="cr-media-zone" onClick={() => setShowPicker(true)}>
          <div className="cr-media-plus">+</div>
          <div className="cr-media-title">Find and insert media</div>
          <div className="cr-media-sub">Upload from device or search free images</div>
        </div>
      )}

      {showPicker && <MediaPickerModal onInsert={m => { onInsert(m); setShowPicker(false) }} onClose={() => setShowPicker(false)} />}
      {showCrop   && <CropModal src={media?.url} onSave={url => onInsert({ ...media, url })} onClose={() => setShowCrop(false)} />}
    </>
  )
}
