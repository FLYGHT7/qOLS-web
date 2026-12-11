/**
 * Where to write the height of a surface: one point per level edge height of each polygon (the end
 * of an approach section, the rim of a horizontal surface), on the longest edge at that height.
 */
import { dist2d } from './math.ts'
import type { Pt, SurfaceFeature } from './types.ts'

/** Ends of an edge this close in height make it level. */
const LEVEL_M = 0.5
/** The same height this close is the shared edge of two neighbouring polygons. */
const SAME_PLACE_M = 100
/** Drawn on the ground along the runway: its height says nothing about a limit. */
const SKIP = new Set(['Runway Inner Strip'])

export function levelLabels(features: SurfaceFeature[]): Pt[] {
  const labels: Pt[] = []
  for (const feature of features) {
    const ring = feature.geometry[0]
    if (!ring || SKIP.has(feature.label)) continue
    const best = new Map<number, { length: number; at: Pt }>()
    ring.forEach((a, i) => {
      const b = ring[(i + 1) % ring.length]
      const length = dist2d(a, b)
      if (length === 0 || Math.abs(a.z - b.z) > LEVEL_M) return
      const z = Math.round(a.z)
      if (length > (best.get(z)?.length ?? 0)) {
        best.set(z, { length, at: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, z: a.z } })
      }
    })
    for (const { at } of best.values()) {
      const repeated = labels.some((l) => Math.round(l.z) === Math.round(at.z) && dist2d(l, at) < SAME_PLACE_M)
      if (!repeated) labels.push(at)
    }
  }
  return labels
}
