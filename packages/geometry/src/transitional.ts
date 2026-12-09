import { project, azimuthDeg } from './math.ts'
import type { RunwayInput, SurfaceFeature, Pt } from './types.ts'

export interface TransitionalParams {
  runway: RunwayInput
  approachWidthM: number        // Width of approach surface at threshold
  approachSlopePct: number      // Section 1 slope of approach surface (%)
  approachDivergencePct: number // Per-side divergence of approach surface (%)
  transitionSlopePct: number    // Transitional surface slope (%)
}

/**
 * ICAO Annex 14 Transitional Surface.
 * Two sloped surfaces (left + right) connecting the approach/strip edge to the
 * Inner Horizontal surface edge at ZIH = 45 m + ARP elevation.
 */
export function calcTransitional(p: TransitionalParams): SurfaceFeature[] {
  const { runway, approachWidthM, approachSlopePct, approachDivergencePct, transitionSlopePct } = p

  const TslopeR = transitionSlopePct / 100
  const appSlopeR = approachSlopePct / 100
  const appDivR = approachDivergencePct / 100

  // Python uses opposite orientation: start = far end, end = threshold end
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

  // Point 60 m from threshold along outward direction
  const pt01: Pt = { ...project(pt0, 60, az), z: Z0 }
  const pt01AL: Pt = { ...project(pt01, halfW, az + 90), z: Z0 }
  const pt01AR: Pt = { ...project(pt01, halfW, az - 90), z: Z0 }

  // Transitional outer edge near threshold (at ZIH)
  const distToIH_Z0 = TslopeR > 0 ? (ZIH - Z0) / TslopeR : 0
  const pt01TL: Pt = { ...project(pt01, halfW + distToIH_Z0, az + 90), z: ZIH }
  const pt01TR: Pt = { ...project(pt01, halfW + distToIH_Z0, az - 90), z: ZIH }

  // Point along approach where elevation = ZIH
  const dIH = appSlopeR > 0 ? (ZIH - Z0) / appSlopeR : 0
  const pt08: Pt = { ...project(pt01, dIH, az), z: ZIH }
  const hw_at_dIH = halfW + dIH * appDivR
  const pt08L: Pt = { ...project(pt08, hw_at_dIH, az + 90), z: ZIH }
  const pt08R: Pt = { ...project(pt08, hw_at_dIH, az - 90), z: ZIH }

  // Far runway end (60 m inward from it)
  const pt02T: Pt = { ...project(startPt, 60, bazimuth), z: ZE }
  const distToIH_ZE = TslopeR > 0 ? (ZIH - ZE) / TslopeR : 0
  const pt02L: Pt = { ...project(pt02T, halfW, bazimuth - 90), z: ZE }
  const pt02R: Pt = { ...project(pt02T, halfW, bazimuth + 90), z: ZE }
  const pt02TL: Pt = { ...project(pt02T, halfW + distToIH_ZE, bazimuth - 90), z: ZIH }
  const pt02TR: Pt = { ...project(pt02T, halfW + distToIH_ZE, bazimuth + 90), z: ZIH }

  // Left surface polygon (mirrors Python ordering)
  const leftRing: Pt[] = [pt08L, pt01TL, pt02TL, pt02L, pt01AL]
  // Right surface polygon
  const rightRing: Pt[] = [pt08R, pt01TR, pt02TR, pt02R, pt01AR]

  return [
    { geometry: [leftRing], label: 'Transitional Left' },
    { geometry: [rightRing], label: 'Transitional Right' },
  ]
}
