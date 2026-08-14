import { project, azimuthDeg } from './math'
import type { RunwayInput, SurfaceFeature, Pt } from './types'

export interface TransitionalParams {
  runway: RunwayInput
  approachWidthM: number
  approachSlopePct: number
  approachDivergencePct: number
  transitionSlopePct: number
}

export function calcTransitional(p: TransitionalParams): SurfaceFeature[] {
  const { runway, approachWidthM, approachSlopePct, approachDivergencePct, transitionSlopePct } = p

  const TslopeR = transitionSlopePct / 100
  const appSlopeR = approachSlopePct / 100
  const appDivR = approachDivergencePct / 100

  let startPt: Pt, endPt: Pt
  if (runway.direction === -1) {
    startPt = runway.centerlineStart
    endPt = runway.centerlineEnd
  } else {
    startPt = runway.centerlineEnd
    endPt = runway.centerlineStart
  }

  const az = azimuthDeg(startPt, endPt)
  const bazimuth = (az + 180) % 360

  const Z0 = runway.threshold.z
  const ZE = runway.runwayEndElevation
  const ZIH = 45 + runway.arpElevation

  const pt0: Pt = runway.threshold
  const halfW = approachWidthM / 2

  const pt01: Pt = { ...project(pt0, 60, az), z: Z0 }
  const pt01AL: Pt = { ...project(pt01, halfW, az + 90), z: Z0 }
  const pt01AR: Pt = { ...project(pt01, halfW, az - 90), z: Z0 }

  const distToIH_Z0 = TslopeR > 0 ? (ZIH - Z0) / TslopeR : 0
  const pt01TL: Pt = { ...project(pt01, halfW + distToIH_Z0, az + 90), z: ZIH }
  const pt01TR: Pt = { ...project(pt01, halfW + distToIH_Z0, az - 90), z: ZIH }

  const dIH = appSlopeR > 0 ? (ZIH - Z0) / appSlopeR : 0
  const pt08: Pt = { ...project(pt01, dIH, az), z: ZIH }
  const hw_at_dIH = halfW + dIH * appDivR
  const pt08L: Pt = { ...project(pt08, hw_at_dIH, az + 90), z: ZIH }
  const pt08R: Pt = { ...project(pt08, hw_at_dIH, az - 90), z: ZIH }

  const pt02T: Pt = { ...project(startPt, 60, bazimuth), z: ZE }
  const distToIH_ZE = TslopeR > 0 ? (ZIH - ZE) / TslopeR : 0
  const pt02L: Pt = { ...project(pt02T, halfW, bazimuth - 90), z: ZE }
  const pt02R: Pt = { ...project(pt02T, halfW, bazimuth + 90), z: ZE }
  const pt02TL: Pt = { ...project(pt02T, halfW + distToIH_ZE, bazimuth - 90), z: ZIH }
  const pt02TR: Pt = { ...project(pt02T, halfW + distToIH_ZE, bazimuth + 90), z: ZIH }

  const leftRing: Pt[] = [pt08L, pt01TL, pt02TL, pt02L, pt01AL]
  const rightRing: Pt[] = [pt08R, pt01TR, pt02TR, pt02R, pt01AR]

  return [
    { geometry: [leftRing], label: 'Transitional Left' },
    { geometry: [rightRing], label: 'Transitional Right' },
  ]
}
