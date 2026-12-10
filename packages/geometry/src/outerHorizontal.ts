import { arcPoints } from './math.ts'
import type { Pt, SurfaceFeature } from './types.ts'

export interface OuterHorizontalParams {
  /** Aerodrome Reference Point (centre of the circle). Z = ARP elevation. */
  arpPoint: Pt
  radiusM: number
  heightM: number
}

/**
 * ICAO Annex 14 Outer Horizontal Surface.
 * Full-circle polygon centred on the Aerodrome Reference Point.
 * Per ICAO: radius 15 000 m, height 45 m above ARP.
 */
export function calcOuterHorizontal(p: OuterHorizontalParams): SurfaceFeature[] {
  const { arpPoint, radiusM, heightM } = p
  // 360 segments, as outer-horizontal.py: under 0.6 m from the true circle at 15 km
  const ring = arcPoints(arpPoint, radiusM, 0, 360, heightM, 360)
  return [{ geometry: [ring], label: 'Outer Horizontal Surface' }]
}
