import { project, azimuthDeg } from './math.ts'
import type { RunwayInput, SurfaceFeature, Pt } from './types.ts'

export interface TakeOffParams {
  runway: RunwayInput
  initialWidthM: number    // Width at DER (departure end of runway)
  maxWidthM: number        // Maximum width (reached via divergence)
  slopePct: number         // Climb slope (%)
  divergencePct: number    // Per-side lateral divergence (%)
  surfaceLengthM: number   // Total length from section origin
  startDistanceM: number   // Distance from DER to section start
  clearwayLengthM: number  // Clearway length (0 if none); used instead of startDistance if larger
}

/**
 * ICAO Annex 14 Take-Off Climb Surface.
 * Trapezoidal surface that expands laterally until maxWidthM, then continues constant-width.
 */
export function calcTakeOff(p: TakeOffParams): SurfaceFeature[] {
  const {
    runway,
    initialWidthM,
    maxWidthM,
    slopePct,
    divergencePct,
    surfaceLengthM,
    startDistanceM,
    clearwayLengthM,
  } = p

  const slopeR = slopePct / 100
  const divR = divergencePct / 100

  const fwd = azimuthDeg(runway.centerlineStart, runway.centerlineEnd)
  // As take-off-surface_UTM.py: 0 = climb beyond the start of the centerline, -1 = beyond its end.
  // `runway.threshold` is the departure end of runway (DER).
  const az = runway.direction === 0 ? (fwd + 180) % 360 : fwd

  const ZE = runway.runwayEndElevation   // DER elevation (Z0 in take-off context)
  const dStart = Math.max(startDistanceM, clearwayLengthM)

  // pt_01D — section origin (DER + start distance)
  const pt01: Pt = { ...project(runway.threshold, dStart, az), z: ZE }
  const hw0 = initialWidthM / 2
  const pt01L: Pt = { ...project(pt01, hw0, az + 90), z: ZE }
  const pt01R: Pt = { ...project(pt01, hw0, az - 90), z: ZE }

  // pt_02D — where maximum width is reached
  const distToMaxW = divR !== 0 ? (maxWidthM / 2 - hw0) / divR : 0
  const z02 = ZE + distToMaxW * slopeR
  const pt02: Pt = { ...project(pt01, distToMaxW, az), z: z02 }
  const maxHW = maxWidthM / 2
  const pt02L: Pt = { ...project(pt02, maxHW, az + 90), z: z02 }
  const pt02R: Pt = { ...project(pt02, maxHW, az - 90), z: z02 }

  // pt_03D — end of surface
  const z03 = ZE + surfaceLengthM * slopeR
  const pt03: Pt = { ...project(pt01, surfaceLengthM, az), z: z03 }
  const pt03L: Pt = { ...project(pt03, maxHW, az + 90), z: z03 }
  const pt03R: Pt = { ...project(pt03, maxHW, az - 90), z: z03 }

  // Polygon order mirrors qOLS source: far-right → far-left → mid-left → near-left → near-right → mid-right
  const ring: Pt[] = [pt03R, pt03L, pt02L, pt01L, pt01R, pt02R]

  return [{ geometry: [ring], label: 'Take-Off Climb Surface' }]
}
