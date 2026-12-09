import { racetrackRing } from './math.ts'
import type { RunwayInput, SurfaceFeature, Pt } from './types.ts'

export interface ConicalParams {
  runway: RunwayInput
  radiusM: number
  heightM: number
}

/**
 * ICAO Annex 14 Conical Surface.
 * Represented as a flat racetrack polygon at the outer-edge elevation.
 * The inner boundary is the Inner Horizontal surface (separate layer).
 */
export function calcConical(p: ConicalParams): SurfaceFeature[] {
  const { runway, radiusM, heightM } = p

  let start: Pt = runway.centerlineStart
  let end: Pt = runway.centerlineEnd
  if (runway.direction === -1) {
    ;[start, end] = [end, start]
  }

  const ring = racetrackRing(start, end, radiusM, heightM)
  return [{ geometry: [ring], label: 'Conical Surface' }]
}
