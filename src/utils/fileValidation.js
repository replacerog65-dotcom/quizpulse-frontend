// src/utils/fileValidation.js
// Client-side validation for user-uploaded files.
// NOTE: This is defense-in-depth for UX and to cut obvious abuse early.
// The server MUST re-validate every upload — client checks are bypassable.

export const MAX_IMAGE_BYTES = 10 * 1024 * 1024 // 10 MB (matches the UI copy)

export const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/gif', 'image/webp']

// Magic-number signatures, so a renamed `.exe` claiming image/png is rejected.
const SIGNATURES = [
  { type: 'image/jpeg', bytes: [0xff, 0xd8, 0xff] },
  { type: 'image/png',  bytes: [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a] },
  { type: 'image/gif',  bytes: [0x47, 0x49, 0x46, 0x38] }, // "GIF8"
  // WEBP: "RIFF"???? "WEBP" — checked specially below (bytes 0-3 and 8-11)
]

function matches(buf, bytes, offset = 0) {
  for (let i = 0; i < bytes.length; i++) {
    if (buf[offset + i] !== bytes[i]) return false
  }
  return true
}

async function sniffImageType(file) {
  const header = new Uint8Array(await file.slice(0, 12).arrayBuffer())
  for (const sig of SIGNATURES) {
    if (matches(header, sig.bytes)) return sig.type
  }
  // WEBP = "RIFF" .... "WEBP"
  if (matches(header, [0x52, 0x49, 0x46, 0x46]) && matches(header, [0x57, 0x45, 0x42, 0x50], 8)) {
    return 'image/webp'
  }
  return null
}

/**
 * Validate an image upload by size, declared MIME type, and actual file
 * signature. Returns { ok: true } or { ok: false, error: '<message>' }.
 */
export async function validateImageFile(file, {
  maxBytes = MAX_IMAGE_BYTES,
  allowedTypes = ALLOWED_IMAGE_TYPES,
} = {}) {
  if (!file) return { ok: false, error: 'No file selected.' }

  if (file.size === 0) return { ok: false, error: 'File is empty.' }
  if (file.size > maxBytes) {
    return { ok: false, error: `File too large (max ${Math.round(maxBytes / 1024 / 1024)} MB).` }
  }

  if (file.type && !allowedTypes.includes(file.type)) {
    return { ok: false, error: 'Unsupported file type. Use PNG, JPG, GIF, or WEBP.' }
  }

  const sniffed = await sniffImageType(file)
  if (!sniffed || !allowedTypes.includes(sniffed)) {
    return { ok: false, error: 'File does not look like a valid image.' }
  }

  return { ok: true, type: sniffed }
}
