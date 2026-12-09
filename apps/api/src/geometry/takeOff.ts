import { project, azimuthDeg } from './math'
import type { RunwayInput, SurfaceFeature, Pt } from './types'

export interface TakeOffParams {
  runway: RunwayInput
  initialWidthM: number
  maxWidthM: number
  slopePct: number
  divergencePct: number
  surfaceLengthM: number
  startDistanceM: number
  clearwayLengthM: number
}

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
  const az = runway.direction === 0 ? fwd : (fwd + 180) % 360

  const ZE = runway.runwayEndElevation
  const dStart = Math.max(startDistanceM, clearwayLengthM)

  const pt01: Pt = { ...project(runway.threshold, dStart, az), z: ZE }
  const hw0 = initialWidthM / 2
  const pt01L: Pt = { ...project(pt01, hw0, az + 90), z: ZE }
  const pt01R: Pt = { ...project(pt01, hw0, az - 90), z: ZE }

  const distToMaxW = divR !== 0 ? (maxWidthM / 2 - hw0) / divR : 0
  const z02 = ZE + distToMaxW * slopeR
  const pt02: Pt = { ...project(pt01, distToMaxW, az), z: z02 }
  const maxHW = maxWidthM / 2
  const pt02L: Pt = { ...project(pt02, maxHW, az + 90), z: z02 }
  const pt02R: Pt = { ...project(pt02, maxHW, az - 90), z: z02 }

  const z03 = ZE + surfaceLengthM * slopeR
  const pt03: Pt = { ...project(pt01, surfaceLengthM, az), z: z03 }
  const pt03L: Pt = { ...project(pt03, maxHW, az + 90), z: z03 }
  const pt03R: Pt = { ...project(pt03, maxHW, az - 90), z: z03 }

  const ring: Pt[] = [pt03R, pt03L, pt02L, pt01L, pt01R, pt02R]

  return [{ geometry: [ring], label: 'Take-Off Climb Surface' }]
}
