import { useEffect, useState } from 'react'
import { ISLAND_MAPS, ISLAND_MAP_BY_ID } from '../../utils/quizData'
import { listIslands, deleteIsland } from '../../utils/gameSession'
import IslandMapEditor from './IslandMapEditor'
import IslandEditor from './IslandEditor'
import HostIslandModal from './HostIslandModal'

/* ── Island Hub ───────────────────────────────────────────
   The home for self-paced Islands — independent of the quizzes built in
   Create Quiz. Instructors create islands (environment + map + content),
   then play / design the map / monitor progress from here. */
export default function IslandHub({ toast }) {
  const [islands, setIslands]   = useState([])
  const [loading, setLoading]   = useState(true)
  const [editor, setEditor]     = useState(null)   // { island } | { island: null } for new
  const [mapIsland, setMapIsland]           = useState(null)
  const [hostIsland, setHostIsland]         = useState(null)

  const load = () => {
    setLoading(true)
    listIslands()
      .then(list => setIslands(list))
      .catch(() => toast?.('Could not load islands.'))
      .finally(() => setLoading(false))
  }

  useEffect(load, [])

  const handleDelete = async (island) => {
    try {
      await deleteIsland(island.id)
      setIslands(list => list.filter(i => i.id !== island.id))
      toast?.('Island deleted.')
    } catch {
      toast?.('Could not delete the island.')
    }
  }

  const handleSaved = (saved) => {
    setIslands(list => {
      const i = list.findIndex(x => x.id === saved.id)
      return i >= 0 ? list.map(x => (x.id === saved.id ? saved : x)) : [saved, ...list]
    })
    setEditor(null)
  }

  return (
    <>
      {/* ── Page header ──────────────────────────────────── */}
      <div className="dash-page-header fade-up">
        <div>
          <div className="dash-page-title">🏝️ Islands</div>
          <div className="dash-page-sub">{islands.length} island{islands.length === 1 ? '' : 's'} · self-paced study adventures</div>
        </div>
        <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
          <button className="btn btn-primary btn-sm" onClick={() => setEditor({ island: null })}>➕ Create Island</button>
        </div>
      </div>

      {loading && <div style={{ padding: 30, color: 'var(--muted)', textAlign: 'center' }}>Loading islands…</div>}

      {!loading && islands.length === 0 && (
        <div className="fade-up" style={{ padding: '48px 24px', textAlign: 'center', color: 'var(--muted)' }}>
          <div style={{ fontSize: 52 }}>🏝️</div>
          <div style={{ fontWeight: 800, fontSize: 18, color: 'var(--text)', marginTop: 8 }}>No islands yet</div>
          <div style={{ marginTop: 6 }}>Create an island to give students a self-paced, gamified study session.</div>
          <button className="btn btn-primary btn-sm" style={{ marginTop: 16 }} onClick={() => setEditor({ island: null })}>➕ Create your first island</button>
        </div>
      )}

      {/* ── Island cards grid ────────────────────────────── */}
      <div className="myq-grid">
        {islands.map((isl, i) => {
          const map = ISLAND_MAP_BY_ID[isl.environment] || ISLAND_MAPS[0]
          const hasCustomMap = !!isl.map_image
          const mapName = hasCustomMap ? '🖼️ Custom map' : map.label
          return (
            <div key={isl.id} className={`myq-card fade-up fade-up-${(i % 6) + 1}`}>
              <div className="myq-top">
                <div className="myq-icon">{hasCustomMap ? '🖼️' : map.emoji}</div>
                <span className="myq-status st-ready">{mapName}</span>
              </div>
              <div className="myq-title">{isl.title}</div>
              <div className="myq-meta">
                🗺️ Map: <strong>{mapName}</strong>
              </div>
              <div className="myq-meta">
                {(isl.question_count ?? 0)} questions · {isl.levels} levels
                {isl.quiz_id ? ' · 🔗 linked quiz' : ''}
              </div>
              <div className="myq-meta" style={{ color: 'var(--blue-lt)' }}>
                👥 {isl.run_count ?? 0} player{(isl.run_count ?? 0) === 1 ? '' : 's'}
              </div>
              <div className="myq-actions">
                <button className="myq-btn start" onClick={() => setHostIsland(isl)} title="Host a live session — students join by PIN/QR">🚀 Host</button>
                <button className="myq-btn edit" onClick={() => setMapIsland(isl)} title="Design the island map">🗺️ Map</button>
                <button className="myq-btn edit" onClick={() => setEditor({ island: isl })}>✏ Edit</button>
                <button className="myq-btn del" onClick={() => handleDelete(isl)}>🗑</button>
              </div>
            </div>
          )
        })}
      </div>

      {editor && <IslandEditor island={editor.island} toast={toast} onClose={() => setEditor(null)} onSaved={handleSaved} />}
      {mapIsland && <IslandMapEditor island={mapIsland} toast={toast} onClose={() => setMapIsland(null)} />}
      {hostIsland && <HostIslandModal island={hostIsland} toast={toast} onClose={() => setHostIsland(null)} />}
    </>
  )
}
