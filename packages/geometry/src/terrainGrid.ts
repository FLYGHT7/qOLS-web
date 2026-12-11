/**
 * A grid of points over calculated surfaces, with the surface height at each one, to compare with
 * terrain (or obstacles) and find where they rise above the surface.
 */
import type { Pt, SurfaceFeature } from './types.ts'

export interface GridCell {
  /** Centre of the cell. */
  x: number
  y: number
  /** Lowest surface height there (m AMSL). */
  z: number
}

/** The conical is drawn as a flat disc at its outer height; this is its real, sloping shape. */
export interface ConicalShape {
  axis: [Pt, Pt]
  innerRadiusM: number
  radiusM: number
  topM: number
  slopePct: number
}

const GROUND_LABELS = new Set(['Runway Inner Strip'])

type Triangle = [Pt, Pt, Pt]

const cross = (a: Pt, b: Pt, c: { x: number; y: number }) => (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x)

/** Barycentric height of (x, y) in the triangle, or null if it is outside. */
function heightIn([a, b, c]: Triangle, x: number, y: number): number | null {
  const area = cross(a, b, c)
  const wa = cross(b, c, { x, y }) / area
  const wb = cross(c, a, { x, y }) / area
  const wc = 1 - wa - wb
  const e = -1e-9
  return wa >= e && wb >= e && wc >= e ? wa * a.z + wb * b.z + wc * c.z : null
}

/** Ear clipping, in plan view. */
function triangulate(ring: Pt[]): Triangle[] {
  const pts = ring.filter((p, i) => {
    const q = ring[(i + 1) % ring.length]
    return Math.hypot(p.x - q.x, p.y - q.y) > 1e-6
  })
  const sign = Math.sign(pts.reduce((s, p, i) => {
    const q = pts[(i + 1) % pts.length]
    return s + p.x * q.y - q.x * p.y
  }, 0))
  const out: Triangle[] = []
  while (pts.length >= 3) {
    const n = pts.length
    const i = pts.findIndex((b, i) => {
      const a = pts[(i + n - 1) % n]
      const c = pts[(i + 1) % n]
      if (Math.sign(cross(a, b, c)) !== sign) return false
      return !pts.some((p) => p !== a && p !== b && p !== c && heightIn([a, b, c], p.x, p.y) !== null)
    })
    if (i < 0) break // collinear leftovers
    out.push([pts[(i + n - 1) % n], pts[i], pts[(i + 1) % n]])
    pts.splice(i, 1)
  }
  return out
}

function distanceToAxis([a, b]: [Pt, Pt], x: number, y: number): number {
  const dx = b.x - a.x
  const dy = b.y - a.y
  const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (y - a.y) * dy) / (dx * dx + dy * dy)))
  return Math.hypot(x - a.x - t * dx, y - a.y - t * dy)
}

/**
 * @returns cells of side `spacingM`: at least `minSpacingM`, larger when the surfaces are so big
 * that they would need more than about `maxCells`.
 */
export function surfaceGrid(
  features: SurfaceFeature[],
  { maxCells = 4000, minSpacingM = 40, conical }: { maxCells?: number; minSpacingM?: number; conical?: ConicalShape },
): { cells: GridCell[]; spacingM: number } {
  const triangles = features.filter((f) => !GROUND_LABELS.has(f.label)).flatMap((f) => triangulate(f.geometry[0]))
  const area = triangles.reduce((s, [a, b, c]) => s + Math.abs(cross(a, b, c)) / 2, 0)
  const spacingM = Math.max(minSpacingM, Math.ceil(Math.sqrt(area / maxCells)))
  const cells = new Map<string, GridCell>()

  for (const t of triangles) {
    const xs = t.map((p) => p.x)
    const ys = t.map((p) => p.y)
    for (let i = Math.floor(Math.min(...xs) / spacingM); i * spacingM <= Math.max(...xs); i++) {
      for (let j = Math.floor(Math.min(...ys) / spacingM); j * spacingM <= Math.max(...ys); j++) {
        const x = (i + 0.5) * spacingM
        const y = (j + 0.5) * spacingM
        let z = heightIn(t, x, y)
        if (z === null) continue
        if (conical) {
          const d = distanceToAxis(conical.axis, x, y)
          if (d < conical.innerRadiusM || d > conical.radiusM) continue
          z = conical.topM - (conical.radiusM - d) * (conical.slopePct / 100)
        }
        const key = `${i},${j}`
        const seen = cells.get(key)
        if (!seen || z < seen.z) cells.set(key, { x, y, z })
      }
    }
  }
  return { cells: [...cells.values()], spacingM }
}
