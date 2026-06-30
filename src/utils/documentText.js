// src/utils/documentText.js
// Client-side text extraction from instructor-uploaded lesson files.
// Supports modern formats: .txt, .pdf, .docx, .pptx.
// Legacy binary .doc/.ppt are detected and rejected with a friendly message,
// since parsing them requires server-side tooling that isn't available.
//
// All extraction runs in the browser; only the resulting plain text is sent
// to the AI generation endpoint, so no file ever leaves the client.

import mammoth from 'mammoth/mammoth.browser'
import JSZip from 'jszip'

export const MAX_DOC_BYTES = 25 * 1024 * 1024 // 25 MB upload guard

// Accept attribute for the <input type="file"> — declared types + extensions.
export const DOC_ACCEPT = [
  '.txt', 'text/plain',
  '.pdf', 'application/pdf',
  '.docx', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  '.pptx', 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
].join(',')

function extOf(name) {
  const i = (name || '').lastIndexOf('.')
  return i >= 0 ? name.slice(i).toLowerCase() : ''
}

function bytesMatch(buf, sig, offset = 0) {
  for (let i = 0; i < sig.length; i++) {
    if (buf[offset + i] !== sig[i]) return false
  }
  return true
}

/**
 * Inspect the leading bytes to tell apart real formats from mislabelled or
 * legacy files. Returns one of: 'pdf' | 'zip' | 'ole' | 'unknown'.
 * - PDF starts with "%PDF"
 * - .docx/.pptx are ZIP archives → "PK\x03\x04"
 * - legacy .doc/.ppt are OLE compound files → D0 CF 11 E0 A1 B1 1A E1
 */
async function sniffKind(file) {
  const head = new Uint8Array(await file.slice(0, 8).arrayBuffer())
  if (bytesMatch(head, [0x25, 0x50, 0x44, 0x46])) return 'pdf' // %PDF
  if (bytesMatch(head, [0x50, 0x4b, 0x03, 0x04])) return 'zip' // PK..
  if (bytesMatch(head, [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1])) return 'ole'
  return 'unknown'
}

const LEGACY_MSG =
  'Old .doc/.ppt files aren’t supported. Please re-save as .docx, .pptx, or PDF and try again.'

async function readPlainText(file) {
  return (await file.text())
}

// A page is treated as "no text layer" when its embedded text is essentially
// empty — the trigger for the OCR fallback on scanned/image-only PDFs.
const MIN_TEXT_PER_PAGE = 8
const OCR_MAX_PAGES = 15 // cap OCR work so huge scans don't hang the browser
const OCR_RENDER_SCALE = 2 // upscale render → sharper glyphs → better OCR

async function readPdf(file, onProgress) {
  // Lazy-loaded so pdf.js (and its worker) only ship when actually needed.
  const pdfjs = await import('pdfjs-dist')
  const workerUrl = (await import('pdfjs-dist/build/pdf.worker.min.mjs?url')).default
  pdfjs.GlobalWorkerOptions.workerSrc = workerUrl

  const data = new Uint8Array(await file.arrayBuffer())
  const pdf = await pdfjs.getDocument({ data }).promise

  const parts = []
  let textChars = 0
  for (let p = 1; p <= pdf.numPages; p++) {
    const page = await pdf.getPage(p)
    const content = await page.getTextContent()
    const pageText = content.items.map((it) => it.str).join(' ')
    parts.push(pageText)
    textChars += pageText.trim().length
  }

  // Embedded text found → use it (fast path).
  if (textChars >= MIN_TEXT_PER_PAGE) return parts.join('\n\n')

  // Image-only / scanned PDF → OCR the rendered pages.
  return ocrPdf(pdf, onProgress)
}

/**
 * Render each PDF page to a canvas and OCR it with Tesseract.
 * Heavy + lazy-loaded; only runs when a PDF has no extractable text layer.
 */
async function ocrPdf(pdf, onProgress) {
  const { createWorker } = await import('tesseract.js')
  const pageCount = Math.min(pdf.numPages, OCR_MAX_PAGES)
  onProgress?.({ phase: 'ocr', page: 0, total: pageCount })

  const worker = await createWorker('eng')
  try {
    const out = []
    for (let p = 1; p <= pageCount; p++) {
      onProgress?.({ phase: 'ocr', page: p, total: pageCount })
      const page = await pdf.getPage(p)
      const viewport = page.getViewport({ scale: OCR_RENDER_SCALE })
      const canvas = document.createElement('canvas')
      canvas.width = Math.ceil(viewport.width)
      canvas.height = Math.ceil(viewport.height)
      const canvasContext = canvas.getContext('2d')
      await page.render({ canvasContext, viewport }).promise
      const { data } = await worker.recognize(canvas)
      out.push((data.text || '').trim())
      // free the bitmap before the next (potentially large) page
      canvas.width = canvas.height = 0
    }
    return out.join('\n\n')
  } finally {
    await worker.terminate()
  }
}

async function readDocx(file) {
  const arrayBuffer = await file.arrayBuffer()
  const { value } = await mammoth.extractRawText({ arrayBuffer })
  return value || ''
}

async function readPptx(file) {
  const zip = await JSZip.loadAsync(await file.arrayBuffer())
  // Slides live at ppt/slides/slideN.xml — order them numerically.
  const slideNames = Object.keys(zip.files)
    .filter((n) => /^ppt\/slides\/slide\d+\.xml$/.test(n))
    .sort((a, b) => {
      const na = parseInt(a.match(/slide(\d+)\.xml$/)[1], 10)
      const nb = parseInt(b.match(/slide(\d+)\.xml$/)[1], 10)
      return na - nb
    })

  const decodeEntities = (s) =>
    s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&')
      .replace(/&quot;/g, '"').replace(/&apos;/g, "'")

  const slides = []
  for (const name of slideNames) {
    const xml = await zip.files[name].async('string')
    // Text runs are inside <a:t>…</a:t>
    const runs = [...xml.matchAll(/<a:t>([\s\S]*?)<\/a:t>/g)].map((m) => decodeEntities(m[1]))
    if (runs.length) slides.push(runs.join(' '))
  }
  return slides.join('\n\n')
}

// ── Visual content extraction (so the AI can "see" the whole document) ────────
const DOC_IMAGE_MAX = 10        // cap images pulled from one document (payload/cost)
const PDF_RENDER_MAX_W = 1100   // downscale wide pages to keep the payload small
const PDF_JPEG_QUALITY = 0.7
// PDFs at or below this size are sent whole to the native (Gemini) route — it
// reads every page. ~13 MB raw → ~18 MB base64, under both the server's 30 MB
// POST limit and Gemini's ~20 MB inline cap. Larger PDFs fall back to compressed
// page images.
const NATIVE_PDF_MAX_BYTES = 13 * 1024 * 1024

function readAsDataURL(file) {
  return new Promise((resolve, reject) => {
    const r = new FileReader()
    r.onload = () => resolve(String(r.result || ''))
    r.onerror = reject
    r.readAsDataURL(file)
  })
}

/**
 * Read a PDF once and return both its text and a JPEG snapshot of each page, so
 * diagrams/charts (which text extraction misses) reach the multimodal model.
 * @returns {Promise<{ text: string, images: string[] }>}
 */
async function readPdfAssets(file, onProgress) {
  const pdfjs = await import('pdfjs-dist')
  const workerUrl = (await import('pdfjs-dist/build/pdf.worker.min.mjs?url')).default
  pdfjs.GlobalWorkerOptions.workerSrc = workerUrl

  const data = new Uint8Array(await file.arrayBuffer())
  const pdf = await pdfjs.getDocument({ data }).promise

  const parts = []
  let textChars = 0
  for (let p = 1; p <= pdf.numPages; p++) {
    const page = await pdf.getPage(p)
    const content = await page.getTextContent()
    const t = content.items.map((it) => it.str).join(' ')
    parts.push(t)
    textChars += t.trim().length
  }
  let text = parts.join('\n\n')

  // Render up to DOC_IMAGE_MAX pages to compressed JPEGs — the document "as it is".
  const images = []
  const pageCount = Math.min(pdf.numPages, DOC_IMAGE_MAX)
  for (let p = 1; p <= pageCount; p++) {
    onProgress?.({ phase: 'render', page: p, total: pageCount })
    const page = await pdf.getPage(p)
    const base = page.getViewport({ scale: 1 })
    const scale = Math.min(2, PDF_RENDER_MAX_W / base.width) || 1
    const viewport = page.getViewport({ scale })
    const canvas = document.createElement('canvas')
    canvas.width = Math.ceil(viewport.width)
    canvas.height = Math.ceil(viewport.height)
    await page.render({ canvasContext: canvas.getContext('2d'), viewport }).promise
    images.push(canvas.toDataURL('image/jpeg', PDF_JPEG_QUALITY))
    canvas.width = canvas.height = 0
  }

  // No text layer → scanned PDF: OCR for text (the page images still carry the visuals).
  if (textChars < MIN_TEXT_PER_PAGE) {
    text = await ocrPdf(pdf, onProgress)
  }

  return { text, images }
}

/**
 * Pull embedded images out of an Office Open XML zip (docx `word/media/*`,
 * pptx `ppt/media/*`).
 * @returns {Promise<string[]>} data URLs
 */
async function extractZipImages(file, dirRe) {
  const zip = await JSZip.loadAsync(await file.arrayBuffer())
  const names = Object.keys(zip.files)
    .filter((n) => dirRe.test(n) && /\.(png|jpe?g|gif|webp)$/i.test(n))
    .slice(0, DOC_IMAGE_MAX)

  const out = []
  for (const n of names) {
    const b64 = await zip.files[n].async('base64')
    const ext = n.split('.').pop().toLowerCase()
    const mime = ext === 'jpg' ? 'jpeg' : ext
    out.push(`data:image/${mime};base64,${b64}`)
  }
  return out
}

/**
 * Extract BOTH the text and the visual content of a lesson file so the whole
 * document — words and diagrams — can be sent to the multimodal AI.
 * @param {File} file
 * @param {{ maxBytes?: number, maxChars?: number, maxImages?: number, onProgress?: Function }} [opts]
 * @returns {Promise<{ ok: true, text: string, images: string[] } | { ok: false, error: string }>}
 */
export async function extractDocumentAssets(file, { maxBytes = MAX_DOC_BYTES, maxChars = 200000, maxImages = DOC_IMAGE_MAX, onProgress } = {}) {
  if (!file) return { ok: false, error: 'No file selected.' }
  if (file.size === 0) return { ok: false, error: 'File is empty.' }
  if (file.size > maxBytes) {
    return { ok: false, error: `File too large (max ${Math.round(maxBytes / 1024 / 1024)} MB).` }
  }

  const ext = extOf(file.name)
  if (ext === '.doc' || ext === '.ppt') return { ok: false, error: LEGACY_MSG }

  const kind = await sniffKind(file)
  if (kind === 'ole') return { ok: false, error: LEGACY_MSG }

  try {
    let text = ''
    let images = []
    let pdf = null

    if (ext === '.txt' || (kind === 'unknown' && file.type.startsWith('text/'))) {
      text = await readPlainText(file)
    } else if (ext === '.pdf' || kind === 'pdf') {
      if (file.size <= NATIVE_PDF_MAX_BYTES) {
        // Small enough to send the whole PDF natively. Extract text too as a
        // fallback for non-Gemini providers.
        pdf = await readAsDataURL(file)
        text = await readPdf(file, onProgress)
      } else {
        // Too large for one request — render compressed page images instead.
        ({ text, images } = await readPdfAssets(file, onProgress))
      }
    } else if (ext === '.docx') {
      text = await readDocx(file)
      images = await extractZipImages(file, /^word\/media\//)
    } else if (ext === '.pptx') {
      text = await readPptx(file)
      images = await extractZipImages(file, /^ppt\/media\//)
    } else if (kind === 'zip') {
      try {
        text = await readDocx(file)
        images = await extractZipImages(file, /^word\/media\//)
      } catch {
        text = await readPptx(file)
        images = await extractZipImages(file, /^ppt\/media\//)
      }
    } else {
      text = await readPlainText(file)
    }

    text = (text || '').replace(/\r\n/g, '\n').replace(/[ \t]+\n/g, '\n').trim()
    images = images.slice(0, maxImages)

    if (!text && images.length === 0 && !pdf) {
      return { ok: false, error: 'No readable content found in that file. It may be empty or corrupt.' }
    }
    return { ok: true, text: text.slice(0, maxChars), images, pdf }
  } catch (err) {
    return { ok: false, error: `Could not read that file (${err?.message || 'unknown error'}).` }
  }
}

/**
 * Extract plain text from a lesson file.
 * @param {File} file
 * @param {{ maxBytes?: number, maxChars?: number, onProgress?: (p: { phase: string, page: number, total: number }) => void }} [opts]
 * @returns {Promise<{ ok: true, text: string, ocr?: boolean } | { ok: false, error: string }>}
 */
export async function extractDocumentText(file, { maxBytes = MAX_DOC_BYTES, maxChars = 200000, onProgress } = {}) {
  if (!file) return { ok: false, error: 'No file selected.' }
  if (file.size === 0) return { ok: false, error: 'File is empty.' }
  if (file.size > maxBytes) {
    return { ok: false, error: `File too large (max ${Math.round(maxBytes / 1024 / 1024)} MB).` }
  }

  const ext = extOf(file.name)
  if (ext === '.doc' || ext === '.ppt') return { ok: false, error: LEGACY_MSG }

  const kind = await sniffKind(file)
  if (kind === 'ole') return { ok: false, error: LEGACY_MSG }

  try {
    let text = ''
    let usedOcr = false
    if (ext === '.txt' || (kind === 'unknown' && file.type.startsWith('text/'))) {
      text = await readPlainText(file)
    } else if (ext === '.pdf' || kind === 'pdf') {
      const before = onProgress
      let ocrTriggered = false
      text = await readPdf(file, (p) => { ocrTriggered = true; before?.(p) })
      usedOcr = ocrTriggered
    } else if (ext === '.docx') {
      text = await readDocx(file)
    } else if (ext === '.pptx') {
      text = await readPptx(file)
    } else if (kind === 'zip') {
      // Unknown extension but a ZIP — try docx then pptx.
      try { text = await readDocx(file) } catch { text = await readPptx(file) }
    } else {
      text = await readPlainText(file)
    }

    text = (text || '').replace(/\r\n/g, '\n').replace(/[ \t]+\n/g, '\n').trim()
    if (!text) {
      return { ok: false, error: 'No readable text found in that file. It may be blank, or a scan too low-quality to read.' }
    }
    return { ok: true, text: text.slice(0, maxChars), ocr: usedOcr }
  } catch (err) {
    return { ok: false, error: `Could not read that file (${err?.message || 'unknown error'}).` }
  }
}
