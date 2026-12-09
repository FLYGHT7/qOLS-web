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
  // Full 360° arc approximated with 128 segments
  const ring = arcPoints(arpPoint, radiusM, 0, 360, heightM, 128)
  return [{ geometry: [ring], label: 'Outer Horizontal Surface' }]
}
