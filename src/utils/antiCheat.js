// src/utils/antiCheat.js
// Exam-mode anti-cheat for live student sessions: fullscreen enforcement,
// keyboard-shortcut / clipboard / right-click blocking, and tab-switch +
// fullscreen-exit detection. Violations are reported via the caller; tab
// switches trigger auto-submission. Backend recognises these violation types:
//   tab_switch, window_blur, shortcut, copy, paste, context_menu, devtools
import { useEffect, useRef } from 'react'

/* Number of warnings a student gets before a tab-switch / fullscreen-exit
   violation auto-submits the quiz. Configurable at build time via the
   VITE_ANTICHEAT_MAX_WARNINGS env var; defaults to 1 (warn once, then
   auto-submit on the 2nd offense). 0 means auto-submit on the very first. */
export const MAX_WARNINGS = (() => {
  const v = Number(import.meta.env?.VITE_ANTICHEAT_MAX_WARNINGS)
  return Number.isInteger(v) && v >= 0 ? v : 1
})()

/* ── Fullscreen helpers (cross-browser, best-effort) ────────── */
export async function enterFullscreen() {
  const el = document.documentElement
  try {
    if (el.requestFullscreen) await el.requestFullscreen()
    else if (el.webkitRequestFullscreen) await el.webkitRequestFullscreen()
  } catch (_) {
    // Denied or unsupported (e.g. some mobile browsers) — the quiz still runs;
    // tab-switch detection via visibilitychange works regardless of fullscreen.
  }
}

export function exitFullscreen() {
  try {
    if (document.fullscreenElement && document.exitFullscreen) document.exitFullscreen()
    else if (document.webkitFullscreenElement && document.webkitExitFullscreen) document.webkitExitFullscreen()
  } catch (_) { /* noop */ }
}

export function isFullscreen() {
  return !!(document.fullscreenElement || document.webkitFullscreenElement)
}

/* Whether the event happened inside a field the student types answers into.
   Clipboard + select-all shortcuts are allowed there so answers can be edited
   normally; everywhere else they stay blocked. */
function isEditableTarget(el) {
  if (!el) { return false }
  const tag = el.tagName
  return tag === 'INPUT' || tag === 'TEXTAREA' || el.isContentEditable === true
}

/* Clipboard / select-all keys permitted while typing an answer (no Shift, so
   Ctrl+Shift+C etc. still classify as devtools). */
const TYPING_SHORTCUT_KEYS = new Set(['c', 'x', 'v', 'a'])

/* Classify a keydown into a blockable violation type, or null to allow it. */
function classifyKey(e) {
  const k = (e.key || '').toLowerCase()
  const mod = e.ctrlKey || e.metaKey

  // DevTools / view-source.
  if (e.key === 'F12') return 'devtools'
  if (e.ctrlKey && e.shiftKey && ['i', 'j', 'c'].includes(k)) return 'devtools'
  if (mod && k === 'u') return 'devtools'

  // Clipboard.
  if (mod && k === 'c') return 'copy'
  if (mod && k === 'x') return 'copy'
  if (mod && k === 'v') return 'paste'

  // Other risky shortcuts: print, save, select-all, find, new/close tab.
  if (mod && ['p', 's', 'a', 'f', 't', 'n', 'w'].includes(k)) return 'shortcut'

  return null
}

/**
 * Activates anti-cheat listeners while `active` is true.
 *
 * @param {object} o
 * @param {boolean} o.active                 master on/off (e.g. armed && !terminated)
 * @param {(type:string, detail?:string)=>void} o.report   record a violation
 * @param {()=>void} o.onTabSwitch           tab hidden / minimised -> auto-submit
 * @param {()=>void} o.onFullscreenExit      left fullscreen while still on the tab
 */
export function useAntiCheat({ active, report, onTabSwitch, onFullscreenExit }) {
  const lastByType = useRef({})

  useEffect(() => {
    if (!active) return

    // Throttle repeats of the same type so a held key / rapid taps don't spam
    // the endpoint (which is also server-rate-limited).
    const throttledReport = (type, detail) => {
      const now = Date.now()
      if (now - (lastByType.current[type] || 0) < 1200) return
      lastByType.current[type] = now
      report(type, detail)
    }

    const onKeyDown = (e) => {
      // Permit copy/cut/paste/select-all while typing an answer in a text field.
      const k = (e.key || '').toLowerCase()
      const mod = e.ctrlKey || e.metaKey
      if (mod && !e.shiftKey && TYPING_SHORTCUT_KEYS.has(k) && isEditableTarget(e.target)) {
        return
      }
      const type = classifyKey(e)
      if (type) {
        e.preventDefault()
        e.stopPropagation()
        throttledReport(type, e.key)
      }
    }
    const onContextMenu = (e) => { e.preventDefault(); throttledReport('context_menu') }
    // Allow clipboard operations inside answer fields; block them elsewhere.
    const onCopy = (e) => { if (isEditableTarget(e.target)) { return } e.preventDefault(); throttledReport('copy') }
    const onCut = (e) => { if (isEditableTarget(e.target)) { return } e.preventDefault(); throttledReport('copy') }
    const onPaste = (e) => { if (isEditableTarget(e.target)) { return } e.preventDefault(); throttledReport('paste') }

    // Tab switch / minimise — the strict trigger that auto-submits.
    const onVisibility = () => { if (document.hidden) onTabSwitch() }

    // Fullscreen exit (e.g. Esc) while the tab is still visible -> re-prompt.
    // If the tab is hidden, the visibility handler owns it (avoids double-firing).
    const onFsChange = () => { if (!isFullscreen() && !document.hidden) onFullscreenExit() }

    window.addEventListener('keydown', onKeyDown, true)
    window.addEventListener('contextmenu', onContextMenu, true)
    window.addEventListener('copy', onCopy, true)
    window.addEventListener('cut', onCut, true)
    window.addEventListener('paste', onPaste, true)
    document.addEventListener('visibilitychange', onVisibility)
    document.addEventListener('fullscreenchange', onFsChange)
    document.addEventListener('webkitfullscreenchange', onFsChange)

    return () => {
      window.removeEventListener('keydown', onKeyDown, true)
      window.removeEventListener('contextmenu', onContextMenu, true)
      window.removeEventListener('copy', onCopy, true)
      window.removeEventListener('cut', onCut, true)
      window.removeEventListener('paste', onPaste, true)
      document.removeEventListener('visibilitychange', onVisibility)
      document.removeEventListener('fullscreenchange', onFsChange)
      document.removeEventListener('webkitfullscreenchange', onFsChange)
    }
  }, [active, report, onTabSwitch, onFullscreenExit])
}
