import { useState, useEffect, useRef } from 'react'
import api from '../../lib/api'
import { useLang } from '../../contexts/LanguageContext'
import { validateImageFile } from '../../utils/fileValidation'

const LANGUAGES = [
  { code:'en', label:'English',    flag:'🇬🇧' },
  { code:'sw', label:'Kiswahili',  flag:'🇹🇿' },
  { code:'fr', label:'Français',   flag:'🇫🇷' },
  { code:'es', label:'Español',    flag:'🇪🇸' },
  { code:'ar', label:'العربية',    flag:'🇸🇦' },
  { code:'pt', label:'Português',  flag:'🇧🇷' },
]

function Toggle({ on, onToggle }) {
  return (
    <button onClick={onToggle} style={{
      width:44, height:24, borderRadius:100, border:'none', cursor:'pointer',
      background: on ? 'var(--blue)' : '#d1d5db', position:'relative',
      transition:'background .2s', flexShrink:0,
    }}>
      <div style={{
        width:18, height:18, borderRadius:'50%', background:'#fff',
        position:'absolute', top:3, left: on ? 23 : 3,
        transition:'left .2s', boxShadow:'0 1px 4px rgba(0,0,0,.25)',
      }} />
    </button>
  )
}

function Seg({ options, value, onChange }) {
  return (
    <div style={{ display:'flex', background:'#f1f5f9', borderRadius:8, padding:3, gap:2 }}>
      {options.map(([v, label]) => (
        <button key={v} onClick={() => onChange(v)} style={{
          flex:1, padding:'6px 4px', borderRadius:6, border:'none', cursor:'pointer',
          fontFamily:'var(--font-disp)', fontWeight:700, fontSize:12, transition:'all .15s',
          background: value === v ? '#fff' : 'transparent',
          color:      value === v ? 'var(--blue)' : 'var(--muted)',
          boxShadow:  value === v ? '0 1px 4px rgba(0,0,0,.12)' : 'none',
        }}>{label}</button>
      ))}
    </div>
  )
}

function SecLabel({ children }) {
  return (
    <div style={{
      fontSize:10, fontWeight:800, color:'var(--muted)', textTransform:'uppercase',
      letterSpacing:'.08em', marginBottom:8, marginTop:4,
    }}>{children}</div>
  )
}

function Row({ label, sub, children }) {
  return (
    <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:14 }}>
      <div>
        <div style={{ fontSize:13, fontWeight:600, color:'var(--text)' }}>{label}</div>
        {sub && <div style={{ fontSize:11, color:'var(--muted)', marginTop:1 }}>{sub}</div>}
      </div>
      {children}
    </div>
  )
}

function applySettings(s) {
  const root = document.documentElement
  root.dataset.theme    = s.theme    || 'light'
  root.dataset.fontsize = s.fontSize || 'normal'
  document.body.classList.toggle('hc-mode', !!s.highContrast)
  root.lang = s.language || 'en'
  root.dir  = s.language === 'ar' ? 'rtl' : 'ltr'
}

function loadSettings() {
  try { return JSON.parse(localStorage.getItem('qp_settings') || '{}') } catch { return {} }
}

// ── Main export ────────────────────────────────────────────────────────────────

export default function ProfileDropdown({ profile, onUpdate, onClose, onLogout, onSettingsSave, toast = () => {} }) {
  const { lang, changeLang, t } = useLang()
  const [view,   setView]   = useState('main')
  const [form,   setForm]   = useState({ ...profile })
  const [saving, setSaving] = useState(false)
  const set = k => e => setForm(f => ({ ...f, [k]: e.target.value }))

  // ── Settings state ──────────────────────────────────────────
  const [settings, setSettings] = useState(() => ({
    theme:'light', highContrast:false, fontSize:'normal',
    language:'en', notifications:true, sound:true, autoLeaderboard:true,
    ...loadSettings(),
  }))

  useEffect(() => { applySettings(settings) }, [])

  const setSetting = (k, v) => {
    const next = { ...settings, [k]: v }
    setSettings(next)
    applySettings(next)
    localStorage.setItem('qp_settings', JSON.stringify(next))
    if (k === 'language') changeLang(v)
    if (onSettingsSave) onSettingsSave(next)
  }

  // ── Profile save ────────────────────────────────────────────
  const saveProfile = async () => {
    setSaving(true)
    try {
      const { data } = await api.put('/profile', {
        name: form.name, email: form.email,
        institution: form.institution, subject: form.subject,
      })
      onUpdate({ ...form, ...data })
      toast(t('profile_updated'))
      setView('main')
    } catch (err) {
      toast(err.response?.data?.message || 'Failed to update profile.')
    } finally {
      setSaving(false)
    }
  }

  // ── Avatar upload ───────────────────────────────────────────
  const fileRef     = useRef(null)
  const [avatarUrl, setAvatarUrl] = useState(profile.avatarUrl || null)
  const [uploading, setUploading] = useState(false)

  const handleAvatarChange = async (e) => {
    const file = e.target.files?.[0]
    e.target.value = '' // allow re-selecting the same file after an error
    if (!file) return
    const check = await validateImageFile(file)
    if (!check.ok) { toast(check.error); return }
    setUploading(true)
    toast(t('avatar_uploading'))
    const fd = new FormData()
    fd.append('avatar', file)
    try {
      const { data } = await api.post('/profile/avatar', fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })
      const url = data.avatar_url
      setAvatarUrl(url)
      onUpdate({ ...form, avatarUrl: url })
      // Persist to localStorage so it survives refresh
      const stored = JSON.parse(localStorage.getItem('qp_user') || '{}')
      localStorage.setItem('qp_user', JSON.stringify({ ...stored, avatar_url: url }))
      toast(t('avatar_updated'))
    } catch {
      toast(t('avatar_error'))
    } finally {
      setUploading(false)
    }
  }

  const removeAvatar = async () => {
    setAvatarUrl(null)
    onUpdate({ ...form, avatarUrl: null })
    const stored = JSON.parse(localStorage.getItem('qp_user') || '{}')
    localStorage.setItem('qp_user', JSON.stringify({ ...stored, avatar_url: null }))
  }

  const panelWidth = view === 'settings' ? 340 : 300

  // ── Avatar display helper ───────────────────────────────────
  const AvatarBig = () => (
    <div className="prof-av-big" style={{
      overflow:'hidden', padding:0,
      background: avatarUrl ? 'transparent' : 'rgba(255,255,255,.2)',
    }}>
      {avatarUrl
        ? <img src={avatarUrl} alt="avatar" style={{ width:'100%', height:'100%', objectFit:'cover', borderRadius:'50%' }} />
        : profile.name.charAt(0)
      }
    </div>
  )

  return (
    <div className="prof-dd" style={{ width: panelWidth, transition:'width .2s var(--ease)', overflow:'visible' }}>

      {/* ── Header ── */}
      <div className="prof-hd" style={{ position:'relative' }}>
        {view !== 'main' && (
          <button onClick={() => setView('main')} style={{
            position:'absolute', left:14, top:'50%', transform:'translateY(-50%)',
            background:'rgba(255,255,255,.15)', border:'none', borderRadius:8,
            color:'#fff', cursor:'pointer', fontSize:16,
            width:30, height:30, display:'flex', alignItems:'center', justifyContent:'center',
          }}>←</button>
        )}
        <div style={{ marginLeft: view !== 'main' ? 36 : 0 }}>
          <AvatarBig />
        </div>
        <div>
          <div className="prof-name">{profile.name}</div>
          <div className="prof-role">{profile.role} · {profile.institution}</div>
        </div>
        <button onClick={onClose} style={{
          marginLeft:'auto', background:'rgba(255,255,255,.15)', border:'none', borderRadius:8,
          color:'#fff', cursor:'pointer', fontSize:16, width:30, height:30,
          display:'flex', alignItems:'center', justifyContent:'center', flexShrink:0,
        }}>✕</button>
      </div>

      {/* ── Main view ── */}
      {view === 'main' && (
        <div className="prof-body">
          <div style={{ fontSize:13, color:'var(--muted)', marginBottom:12, lineHeight:1.9 }}>
            <div>✉️ <strong style={{ color:'var(--text)' }}>{profile.email}</strong></div>
            <div>🏫 {profile.institution || '—'}</div>
            <div>📚 {profile.subject || '—'}</div>
          </div>
          <button className="btn btn-blue btn-sm" style={{ width:'100%' }} onClick={() => setView('edit')}>
            ✏️ {t('edit_profile')}
          </button>
          <div className="prof-divider" />
          <div className="prof-mi" onClick={() => setView('settings')}>
            {t('settings')} <span style={{ marginLeft:'auto', fontSize:11, color:'var(--muted)' }}>›</span>
          </div>
          <div className="prof-mi" onClick={() => setView('password')}>
            {t('change_password')} <span style={{ marginLeft:'auto', fontSize:11, color:'var(--muted)' }}>›</span>
          </div>
          <div className="prof-mi" onClick={() => { window.open('mailto:support@quizpulse.app'); onClose() }}>
            {t('help_support')}
          </div>
          <div className="prof-divider" />
          <div className="prof-mi danger" onClick={onLogout}>{t('sign_out')}</div>
        </div>
      )}

      {/* ── Edit Profile view ── */}
      {view === 'edit' && (
        <div className="prof-body">
          <div style={{ fontFamily:'var(--font-disp)', fontWeight:800, fontSize:15, color:'var(--text)', marginBottom:14 }}>
            ✏️ {t('edit_profile')}
          </div>

          {/* Avatar upload area */}
          <div style={{ display:'flex', alignItems:'center', gap:14, marginBottom:18, padding:'12px 0', borderBottom:'1px solid var(--border)' }}>
            <div style={{
              width:60, height:60, borderRadius:'50%', overflow:'hidden',
              background: avatarUrl ? 'transparent' : 'var(--blue-pale)',
              border:'2px solid var(--border2)', display:'flex', alignItems:'center', justifyContent:'center',
              fontFamily:'var(--font-disp)', fontWeight:800, fontSize:22, color:'var(--blue)', flexShrink:0,
            }}>
              {avatarUrl
                ? <img src={avatarUrl} alt="avatar" style={{ width:'100%', height:'100%', objectFit:'cover' }} />
                : profile.name.charAt(0)
              }
            </div>
            <div style={{ flex:1 }}>
              <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp"
                style={{ display:'none' }} onChange={handleAvatarChange} />
              <button
                className="btn btn-sm"
                style={{ background:'var(--blue)', color:'#fff', marginBottom:4, width:'100%' }}
                onClick={() => fileRef.current?.click()}
                disabled={uploading}
              >
                {uploading ? '⏳…' : avatarUrl ? `📷 ${t('change_photo')}` : `📷 ${t('upload_photo')}`}
              </button>
              {avatarUrl && (
                <button
                  className="btn btn-sm"
                  style={{ background:'var(--bg2)', color:'var(--red)', border:'1px solid var(--border)', width:'100%' }}
                  onClick={removeAvatar}
                >
                  🗑️ {t('remove_photo')}
                </button>
              )}
            </div>
          </div>

          {/* Profile fields */}
          {[
            [t('full_name'),  'name'],
            [t('email'),      'email'],
            [t('institution'),'institution'],
            [t('department'), 'subject'],
          ].map(([l, k]) => (
            <div key={k} className="prof-field">
              <div className="prof-lbl">{l}</div>
              <input className="prof-inp" value={form[k] || ''} onChange={set(k)} />
            </div>
          ))}

          <div style={{ display:'flex', gap:8, marginTop:4 }}>
            <button className="btn btn-blue btn-sm" style={{ flex:1 }} disabled={saving} onClick={saveProfile}>
              {saving ? '⏳…' : t('save_changes')}
            </button>
            <button className="btn btn-sm"
              style={{ background:'var(--bg2)', color:'var(--muted)', border:'1px solid var(--border)' }}
              onClick={() => { setForm({ ...profile }); setView('main') }}>
              {t('cancel')}
            </button>
          </div>
        </div>
      )}

      {/* ── Settings view ── */}
      {view === 'settings' && (
        <div className="prof-body" style={{ maxHeight:'72vh', overflowY:'auto' }}>
          <div style={{ fontFamily:'var(--font-disp)', fontWeight:800, fontSize:15, color:'var(--text)', marginBottom:16 }}>
            {t('settings')}
          </div>

          <SecLabel>{t('appearance')}</SecLabel>
          <div style={{ marginBottom:14 }}>
            <div style={{ fontSize:13, fontWeight:600, color:'var(--text)', marginBottom:6 }}>{t('theme')}</div>
            <Seg
              options={[['light', t('theme_light')], ['dark', t('theme_dark')], ['auto', t('theme_auto')]]}
              value={settings.theme}
              onChange={v => setSetting('theme', v)}
            />
          </div>

          <Row label={t('high_contrast')} sub={t('high_contrast_sub')}>
            <Toggle on={settings.highContrast} onToggle={() => setSetting('highContrast', !settings.highContrast)} />
          </Row>

          <div style={{ marginBottom:16 }}>
            <div style={{ fontSize:13, fontWeight:600, color:'var(--text)', marginBottom:6 }}>{t('text_size')}</div>
            <Seg
              options={[['normal', t('size_normal')], ['large', t('size_large')], ['xlarge', t('size_xlarge')]]}
              value={settings.fontSize}
              onChange={v => setSetting('fontSize', v)}
            />
          </div>

          <div className="prof-divider" />
          <SecLabel>{t('language')}</SecLabel>
          <div style={{ display:'grid', gridTemplateColumns:'repeat(2,1fr)', gap:6, marginBottom:16 }}>
            {LANGUAGES.map(l => (
              <button key={l.code} onClick={() => setSetting('language', l.code)} style={{
                padding:'8px 10px', borderRadius:8, border:'2px solid',
                borderColor: settings.language === l.code ? 'var(--blue)' : 'var(--border)',
                background:  settings.language === l.code ? 'var(--blue-pale)' : 'transparent',
                color:       settings.language === l.code ? 'var(--blue)' : 'var(--text)',
                fontFamily:'var(--font-disp)', fontWeight:700, fontSize:12, cursor:'pointer', transition:'all .15s',
                display:'flex', alignItems:'center', gap:6,
              }}>
                <span>{l.flag}</span>{l.label}
              </button>
            ))}
          </div>

          <div className="prof-divider" />
          <SecLabel>{t('classroom')}</SecLabel>
          <Row label={t('auto_leaderboard')} sub={t('auto_leaderboard_sub')}>
            <Toggle on={settings.autoLeaderboard} onToggle={() => setSetting('autoLeaderboard', !settings.autoLeaderboard)} />
          </Row>
          <Row label={t('sound_effects')} sub={t('sound_sub')}>
            <Toggle on={settings.sound} onToggle={() => setSetting('sound', !settings.sound)} />
          </Row>
          <Row label={t('notifications')} sub={t('notifications_sub')}>
            <Toggle on={settings.notifications} onToggle={() => setSetting('notifications', !settings.notifications)} />
          </Row>

          <div className="prof-divider" />
          <SecLabel>{t('security')}</SecLabel>
          <div className="prof-mi"
            style={{ marginBottom:4, borderRadius:8, border:'1px solid var(--border)', background:'var(--bg2)' }}
            onClick={() => setView('password')}
          >
            🔑 {t('change_password')}
            <span style={{ marginLeft:'auto', fontSize:11, color:'var(--muted)' }}>›</span>
          </div>
          <div style={{
            fontSize:11, color:'var(--muted)', background:'#f0fdf4',
            border:'1px solid #bbf7d0', borderRadius:8, padding:'8px 12px', lineHeight:1.6,
          }}>
            ⏱️ {t('session_info')} <strong>1 min</strong> {t('min_inactivity')}
          </div>
        </div>
      )}

      {/* ── Change Password view ── */}
      {view === 'password' && <PasswordView t={t} toast={toast} onBack={() => setView('main')} />}
    </div>
  )
}

// ── Password sub-view ──────────────────────────────────────────────────────────

function PasswordView({ t, toast, onBack }) {
  const [form,   setForm]   = useState({ current_password:'', password:'', password_confirmation:'' })
  const [saving, setSaving] = useState(false)
  const [show,   setShow]   = useState({ current:false, next:false, confirm:false })
  const set = k => e => setForm(f => ({ ...f, [k]: e.target.value }))

  const strength = (pw) => {
    if (!pw) return 0
    let s = 0
    if (pw.length >= 8)          s++
    if (/[A-Z]/.test(pw))        s++
    if (/[0-9]/.test(pw))        s++
    if (/[^A-Za-z0-9]/.test(pw)) s++
    return s
  }
  const str = strength(form.password)
  const strColors = ['#ef4444','#f97316','#eab308','#22c55e']
  const strLabels = [t('pw_weak'), t('pw_fair'), t('pw_good'), t('pw_strong')]

  const submit = async () => {
    if (!form.current_password || !form.password) { toast(t('fill_all_fields')); return }
    if (form.password !== form.password_confirmation) { toast(t('passwords_no_match')); return }
    if (form.password.length < 8) { toast(t('password_min')); return }
    setSaving(true)
    try {
      await api.put('/profile/password', form)
      toast(t('password_changed'))
      onBack()
    } catch (err) {
      toast(
        err.response?.data?.errors?.current_password?.[0]
        || err.response?.data?.message
        || 'Failed to change password.'
      )
    } finally {
      setSaving(false)
    }
  }

  const fields = [
    { key:'current_password',      label:t('current_password'), showKey:'current' },
    { key:'password',              label:t('new_password'),      showKey:'next'    },
    { key:'password_confirmation', label:t('confirm_password'),  showKey:'confirm' },
  ]

  return (
    <div className="prof-body">
      <div style={{ fontFamily:'var(--font-disp)', fontWeight:800, fontSize:15, color:'var(--text)', marginBottom:16 }}>
        🔑 {t('change_password').replace('🔑 ','').replace('🔑', '')}
      </div>

      {fields.map(({ key, label, showKey }) => (
        <div key={key} className="prof-field">
          <div className="prof-lbl">{label}</div>
          <div style={{ position:'relative' }}>
            <input
              type={show[showKey] ? 'text' : 'password'}
              className="prof-inp"
              value={form[key]}
              onChange={set(key)}
              placeholder={label + '…'}
              style={{ paddingRight:38 }}
            />
            <button type="button"
              onClick={() => setShow(s => ({ ...s, [showKey]: !s[showKey] }))}
              style={{
                position:'absolute', right:10, top:'50%', transform:'translateY(-50%)',
                background:'none', border:'none', cursor:'pointer', fontSize:14, color:'var(--muted)',
              }}
            >
              {show[showKey] ? '🙈' : '👁️'}
            </button>
          </div>
        </div>
      ))}

      {form.password.length > 0 && (
        <div style={{ marginBottom:14 }}>
          <div style={{ display:'flex', gap:4, marginBottom:4 }}>
            {[0,1,2,3].map(i => (
              <div key={i} style={{
                flex:1, height:4, borderRadius:2,
                background: i < str ? strColors[str - 1] : '#e5e7eb',
                transition:'background .2s',
              }} />
            ))}
          </div>
          <div style={{ fontSize:11, color: str > 0 ? strColors[str-1] : 'var(--muted)', fontWeight:700 }}>
            {str > 0 ? strLabels[str-1] : ''} {t('pw_password')}
          </div>
        </div>
      )}

      <div style={{ display:'flex', gap:8, marginTop:4 }}>
        <button className="btn btn-blue btn-sm" style={{ flex:1 }} onClick={submit} disabled={saving}>
          {saving ? t('saving') : t('change_password_btn')}
        </button>
        <button className="btn btn-sm"
          style={{ background:'var(--bg2)', color:'var(--muted)', border:'1px solid var(--border)' }}
          onClick={onBack}>
          {t('cancel')}
        </button>
      </div>
    </div>
  )
}
