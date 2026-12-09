import { racetrackRing } from './math'
import type { RunwayInput, SurfaceFeature, Pt } from './types'

export interface ConicalParams {
  runway: RunwayInput
  radiusM: number
  heightM: number
}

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
