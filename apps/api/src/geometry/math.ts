export interface Pt {
  x: number
  y: number
  z: number
}

export function project(pt: Pt, dist: number, azDeg: number): Pt {
  const azRad = (azDeg * Math.PI) / 180
  return {
    x: pt.x + dist * Math.sin(azRad),
    y: pt.y + dist * Math.cos(azRad),
    z: pt.z,
  }
}

export function azimuthDeg(a: Pt, b: Pt): number {
  const dx = b.x - a.x
  const dy = b.y - a.y
  return ((Math.atan2(dx, dy) * 180) / Math.PI + 360) % 360
}

export function dist2d(a: Pt, b: Pt): number {
  const dx = b.x - a.x
  const dy = b.y - a.y
  return Math.sqrt(dx * dx + dy * dy)
}

export function arcPoints(
  center: Pt,
  radius: number,
  fromAzDeg: number,
  spanDeg: number,
  z: number,
  segments = 64,
): Pt[] {
  const pts: Pt[] = []
  for (let i = 0; i <= segments; i++) {
    const azDeg = fromAzDeg + (spanDeg * i) / segments
    const azRad = (azDeg * Math.PI) / 180
    pts.push({
      x: center.x + radius * Math.sin(azRad),
      y: center.y + radius * Math.cos(azRad),
      z,
    })
  }
  return pts
}

export function racetrackRing(startPt: Pt, endPt: Pt, radius: number, z: number, arcSegments = 64): Pt[] {
  const fwd = azimuthDeg(startPt, endPt)
  const arcStart = arcPoints(startPt, radius, fwd + 90, 180, z, arcSegments)
  const arcEnd = arcPoints(endPt, radius, fwd - 90, 180, z, arcSegments)
  return [...arcStart, ...arcEnd]
}
