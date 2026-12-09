import { project, azimuthDeg } from './math.ts'
import type { RunwayInput, SurfaceFeature, Pt } from './types.ts'

export interface ApproachParams {
  runway: RunwayInput
  approachWidthM: number
  firstSectionLengthM: number
  firstSectionSlopePct: number
  secondSectionLengthM: number
  secondSectionSlopePct: number
  horizontalSectionLengthM: number
  divergencePct: number
  thresholdOffsetM: number
}

/**
 * ICAO Annex 14 Approach Surface — up to 3 trapezoidal sections.
 * Section 1: sloped. Section 2: second slope (optional). Section 3: horizontal (optional).
 * Returns one SurfaceFeature per active section.
 */
export function calcApproach(p: ApproachParams): SurfaceFeature[] {
  const {
    runway,
    approachWidthM: W,
    firstSectionLengthM: L1,
    firstSectionSlopePct,
    secondSectionLengthM: L2,
    secondSectionSlopePct,
    horizontalSectionLengthM: LH,
    divergencePct,
    thresholdOffsetM,
  } = p

  const slope1 = firstSectionSlopePct / 100
  const slope2 = secondSectionSlopePct / 100
  const divR = divergencePct / 100  // per side

  // Threshold nearest-end detection determines which way is "outward" (away from runway).
  // Then direction=0 reverses outwardAz to point PAST the threshold; direction=-1 keeps it.
  // Mirrors Python approach-surface-UTM.py lines 232-244.
  const fwd = azimuthDeg(runway.centerlineStart, runway.centerlineEnd)
  const distToStart = Math.hypot(
    runway.threshold.x - runway.centerlineStart.x,
    runway.threshold.y - runway.centerlineStart.y,
  )
  const distToEnd = Math.hypot(
    runway.threshold.x - runway.centerlineEnd.x,
    runway.threshold.y - runway.centerlineEnd.y,
  )
  const outwardAz = distToStart <= distToEnd ? fwd : (fwd + 180) % 360
  const az = runway.direction === 0 ? (outwardAz + 180) % 360 : outwardAz

  const Z0 = runway.threshold.z
  const pt0: Pt = { ...runway.threshold }

  // Section origin (threshold + offset)
  const pt01: Pt = { ...project(pt0, thresholdOffsetM, az), z: Z0 }

  // Half-width at distance d from pt01
  const hw = (d: number) => W / 2 + d * divR

  const features: SurfaceFeature[] = []
  let zEnd1 = Z0
  let ptEnd1 = pt01

  // Section 1
  if (L1 > 0) {
    zEnd1 = Z0 + L1 * slope1
    ptEnd1 = { ...project(pt01, L1, az), z: zEnd1 }
    const hw1 = hw(L1)
    const hw0 = hw(0)
    const ring: Pt[] = [
      { ...project(pt01, hw0, az + 90), z: Z0 },
      { ...project(pt01, hw0, az - 90), z: Z0 },
      { ...project(ptEnd1, hw1, az - 90), z: zEnd1 },
      { ...project(ptEnd1, hw1, az + 90), z: zEnd1 },
    ]
    features.push({ geometry: [ring], label: 'Approach Section 1' })
  }

  // Section 2 (requires L2 > 0)
  let zEnd2 = zEnd1
  let ptEnd2 = ptEnd1

  if (L2 > 0) {
    const dist2 = L1 + L2
    zEnd2 = zEnd1 + L2 * slope2
    ptEnd2 = { ...project(pt01, dist2, az), z: zEnd2 }
    const hw2 = hw(dist2)
    const hw1 = hw(L1)
    const ring: Pt[] = [
      { ...project(ptEnd1, hw1, az + 90), z: zEnd1 },
      { ...project(ptEnd1, hw1, az - 90), z: zEnd1 },
      { ...project(ptEnd2, hw2, az - 90), z: zEnd2 },
      { ...project(ptEnd2, hw2, az + 90), z: zEnd2 },
    ]
    features.push({ geometry: [ring], label: 'Approach Section 2' })
  }

  // Section 3 — horizontal (requires L2 > 0 AND LH > 0)
  if (L2 > 0 && LH > 0) {
    const dist3 = L1 + L2 + LH
    const ptEnd3: Pt = { ...project(pt01, dist3, az), z: zEnd2 }
    const hw3 = hw(dist3)
    const hw2 = hw(L1 + L2)
    const ring: Pt[] = [
      { ...project(ptEnd2, hw2, az + 90), z: zEnd2 },
      { ...project(ptEnd2, hw2, az - 90), z: zEnd2 },
      { ...project(ptEnd3, hw3, az - 90), z: zEnd2 },
      { ...project(ptEnd3, hw3, az + 90), z: zEnd2 },
    ]
    features.push({ geometry: [ring], label: 'Approach Section 3' })
  }

  return features
}
