export interface Pt {
  x: number
  y: number
  z: number
}

/** Project a point at a given azimuth (degrees, clockwise from North) for dist metres. */
export function project(pt: Pt, dist: number, azDeg: number): Pt {
  const azRad = (azDeg * Math.PI) / 180
  return {
    x: pt.x + dist * Math.sin(azRad),
    y: pt.y + dist * Math.cos(azRad),
    z: pt.z,
  }
}

/** Azimuth in degrees (clockwise from North) from `a` to `b`. */
export function azimuthDeg(a: Pt, b: Pt): number {
  const dx = b.x - a.x
  const dy = b.y - a.y
  return ((Math.atan2(dx, dy) * 180) / Math.PI + 360) % 360
}

/** 2D distance between two points (ignores Z). */
export function dist2d(a: Pt, b: Pt): number {
  const dx = b.x - a.x
  const dy = b.y - a.y
  return Math.sqrt(dx * dx + dy * dy)
}

/**
 * Generate points along a circular arc.
 * @param center - arc center
 * @param radius - arc radius in metres
 * @param fromAzDeg - starting azimuth (degrees from North)
 * @param spanDeg - angular span (positive = clockwise, negative = counter-clockwise)
 * @param z - Z elevation for all output points
 * @param segments - number of line segments to approximate the arc
 */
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

/**
 * Build a racetrack ring (two semicircular caps joined by straight sides).
 * The ring traces clockwise when the forward direction points North.
 */
export function racetrackRing(startPt: Pt, endPt: Pt, radius: number, z: number, arcSegments = 180): Pt[] {
  const fwd = azimuthDeg(startPt, endPt)
  // Semicircle at start: from right-of-start (+90°), 180° clockwise through back → left
  const arcStart = arcPoints(startPt, radius, fwd + 90, 180, z, arcSegments)
  // Semicircle at end: from left-of-end (fwd-90°), 180° clockwise through front → right
  const arcEnd = arcPoints(endPt, radius, fwd - 90, 180, z, arcSegments)
  return [...arcStart, ...arcEnd]
}
