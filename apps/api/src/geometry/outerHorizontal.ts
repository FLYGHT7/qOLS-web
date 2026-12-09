import { arcPoints } from './math'
import type { Pt, SurfaceFeature } from './types'

export interface OuterHorizontalParams {
  arpPoint: Pt
  radiusM: number
  heightM: number
}

export function calcOuterHorizontal(p: OuterHorizontalParams): SurfaceFeature[] {
  const { arpPoint, radiusM, heightM } = p
  const ring = arcPoints(arpPoint, radiusM, 0, 360, heightM, 128)
  return [{ geometry: [ring], label: 'Outer Horizontal Surface' }]
}
