import { racetrackRing } from './math.ts'
import type { RunwayInput, SurfaceFeature, Pt } from './types.ts'

export interface InnerHorizontalParams {
  runway: RunwayInput
  radiusM: number
  heightM: number
}

/**
 * ICAO Annex 14 Inner Horizontal Surface.
 * Flat racetrack at 45 m above ARP elevation, at the ICAO-defined radius.
 */
export function calcInnerHorizontal(p: InnerHorizontalParams): SurfaceFeature[] {
  const { runway, radiusM, heightM } = p

  let start: Pt = runway.centerlineStart
  let end: Pt = runway.centerlineEnd
  if (runway.direction === -1) {
    ;[start, end] = [end, start]
  }

  const ring = racetrackRing(start, end, radiusM, heightM)
  return [{ geometry: [ring], label: 'Inner Horizontal Surface' }]
}
