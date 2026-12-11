/**
 * Latitude / longitude as written in aeronautical publications: degrees-minutes-seconds with a
 * hemisphere letter (`14°03'10.4"N`, `14 03 10.4 N`, compact `140310.4N` / `0871312W`), or signed
 * decimal degrees. Returns decimal degrees (south and west negative), or null if not understood.
 */
export function parseAngle(text: string, axis: 'lat' | 'lon'): number | null {
  const upper = text.trim().toUpperCase().replace(/,/g, '.')
  const letters = upper.match(/[NSEW]/g) ?? []
  const allowed = axis === 'lat' ? 'NS' : 'EW'
  if (letters.length > 1 || (letters[0] && !allowed.includes(letters[0]))) return null

  const body = upper.replace(/[NSEW]/, '').trim()
  const negative = body.startsWith('-')
  if (negative && letters.length) return null
  const unsigned = negative ? body.slice(1) : body
  if (!/^[\d.\s°º'’′"”″]+$/.test(unsigned)) return null

  let parts = unsigned.split(/[\s°º'’′"”″]+/).filter(Boolean)
  // Compact DDMMSS.s (latitude) or DDDMMSS.s (longitude).
  const degreeDigits = axis === 'lat' ? 2 : 3
  if (parts.length === 1 && new RegExp(`^\\d{${degreeDigits + 4}}(\\.\\d+)?$`).test(parts[0])) {
    const s = parts[0]
    parts = [s.slice(0, degreeDigits), s.slice(degreeDigits, degreeDigits + 2), s.slice(degreeDigits + 2)]
  }
  if (parts.length < 1 || parts.length > 3 || !parts.every((p) => /^\d+(\.\d+)?$/.test(p))) return null

  const [deg, min = 0, sec = 0] = parts.map(Number)
  if (min >= 60 || sec >= 60) return null
  const value = deg + min / 60 + sec / 3600
  if (value > (axis === 'lat' ? 90 : 180)) return null
  return negative || letters[0] === 'S' || letters[0] === 'W' ? -value : value
}

/** Degrees-minutes-seconds with hemisphere, e.g. 087°13'12.0"W. */
export function formatAngle(deg: number, axis: 'lat' | 'lon'): string {
  const tenths = Math.round(Math.abs(deg) * 36_000)
  const d = String(Math.floor(tenths / 36_000)).padStart(axis === 'lat' ? 2 : 3, '0')
  const m = String(Math.floor((tenths % 36_000) / 600)).padStart(2, '0')
  const s = ((tenths % 600) / 10).toFixed(1).padStart(4, '0')
  const hemisphere = axis === 'lat' ? (deg < 0 ? 'S' : 'N') : deg < 0 ? 'W' : 'E'
  return `${d}°${m}'${s}"${hemisphere}`
}
