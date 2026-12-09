import { project, azimuthDeg, dist2d } from './math.ts'
import type { RunwayInput, SurfaceFeature, Pt } from './types.ts'

export interface OFZParams {
  runway: RunwayInput
  widthM: number                     // OFZ strip width
  ihSlopePct: number                 // Inner transitional slope (%)
  innerApproachWidthM: number
  innerApproachDistFromThrM: number  // Distance from threshold to IA origin
  innerApproachLengthM: number
  innerApproachSlopePct: number
  balkedWidthM: number
  balkedDistFromThrM: number         // 1800 m typically
  balkedDivergencePct: number
  balkedSlopePct: number
}

/**
 * ICAO Annex 14 Obstacle-Free Zone (OFZ).
 * Returns 5 surface features:
 *   [0] Runway Inner Strip
 *   [1] Inner Approach Surface
 *   [2] Balked Landing Surface
 *   [3] Inner Transitional Right
 *   [4] Inner Transitional Left
 */
export function calcOFZ(p: OFZParams): SurfaceFeature[] {
  const {
    runway,
    widthM,
    ihSlopePct,
    innerApproachWidthM: iaW,
    innerApproachDistFromThrM: iaDist,
    innerApproachLengthM: iaLen,
    innerApproachSlopePct,
    balkedWidthM: blW,
    balkedDistFromThrM: blDist,
    balkedDivergencePct,
    balkedSlopePct,
  } = p

  const ihSlopeR = ihSlopePct / 100
  const iaSlopeR = innerApproachSlopePct / 100
  const blSlopeR = balkedSlopePct / 100
  const blDivR = balkedDivergencePct / 100

  const fwdAz = azimuthDeg(runway.centerlineStart, runway.centerlineEnd)
  const az = runway.direction === 0 ? fwdAz : (fwdAz + 180) % 360  // outward (into approach)
  const bkAz = (az + 180) % 360  // inward (into runway)

  const Z0 = runway.threshold.z
  const ZE = runway.runwayEndElevation
  const ZIH = 45 + runway.arpElevation
  const runwayLen = dist2d(runway.centerlineStart, runway.centerlineEnd)
  if (runwayLen === 0) return []

  const pt0: Pt = runway.threshold
  const halfW = widthM / 2
  const iaHalfW = iaW / 2
  const blHalfW = blW / 2

  // ── Runway inner strip edge at threshold ─────────────────────────────────
  const pt0L: Pt = { ...project(pt0, halfW, az + 90), z: Z0 }
  const pt0R: Pt = { ...project(pt0, halfW, az - 90), z: Z0 }

  // ── Inner Approach origin ─────────────────────────────────────────────────
  const pt01: Pt = { ...project(pt0, iaDist, az), z: Z0 }
  const pt01L: Pt = { ...project(pt01, iaHalfW, az + 90), z: Z0 }
  const pt01R: Pt = { ...project(pt01, iaHalfW, az - 90), z: Z0 }

  // ── Inner Approach end ────────────────────────────────────────────────────
  const z02 = Z0 + iaLen * iaSlopeR
  const pt02: Pt = { ...project(pt01, iaLen, az), z: z02 }
  const pt02L: Pt = { ...project(pt02, iaHalfW, az + 90), z: z02 }
  const pt02R: Pt = { ...project(pt02, iaHalfW, az - 90), z: z02 }

  // ── Balked Landing origin (backward into runway from threshold) ───────────
  // Elevation interpolated along runway at blDist from threshold
  const ZIHs = Z0 + (ZE - Z0) * (blDist / runwayLen)
  const pt03: Pt = { ...project(pt0, blDist, bkAz), z: ZIHs }
  const pt03L: Pt = { ...project(pt03, blHalfW, az + 90), z: ZIHs }
  const pt03R: Pt = { ...project(pt03, blHalfW, az - 90), z: ZIHs }

  // ── Balked Landing end ────────────────────────────────────────────────────
  // Distance along balked slope to reach ZIH from ZIHs
  const blLenToIH = blSlopeR > 0 ? (ZIH - ZIHs) / blSlopeR : 0
  const pt04: Pt = { ...project(pt03, blLenToIH, bkAz), z: ZIH }
  // Balked width expands with divergence from pt03
  const pt04L: Pt = { ...project(pt04, blHalfW + blLenToIH * blDivR, az + 90), z: ZIH }
  const pt04R: Pt = { ...project(pt04, blHalfW + blLenToIH * blDivR, az - 90), z: ZIH }

  // ── Inner Transitional outer edges (at ZIH) ───────────────────────────────
  // From threshold strip edge: slope outward at ihSlopeR until ZIH
  const distIH_Z0 = ihSlopeR > 0 ? (ZIH - Z0) / ihSlopeR : 0
  const ptI0L: Pt = { ...project(pt0L, distIH_Z0, az + 90), z: ZIH }
  const ptI0R: Pt = { ...project(pt0R, distIH_Z0, az - 90), z: ZIH }

  const ptI01L: Pt = { ...project(pt01L, distIH_Z0, az + 90), z: ZIH }
  const ptI01R: Pt = { ...project(pt01R, distIH_Z0, az - 90), z: ZIH }

  const distIH_z02 = ihSlopeR > 0 ? (ZIH - z02) / ihSlopeR : 0
  const ptI02L: Pt = { ...project(pt02L, distIH_z02, az + 90), z: ZIH }
  const ptI02R: Pt = { ...project(pt02R, distIH_z02, az - 90), z: ZIH }

  const distIH_ZIHs = ihSlopeR > 0 ? (ZIH - ZIHs) / ihSlopeR : 0
  const ptI03L: Pt = { ...project(pt03L, distIH_ZIHs, az + 90), z: ZIH }
  const ptI03R: Pt = { ...project(pt03R, distIH_ZIHs, az - 90), z: ZIH }

  // ── 1. Runway Inner Strip ─────────────────────────────────────────────────
  const stripRing: Pt[] = [pt03, pt03L, pt0L, pt01L, pt01, pt01R, pt0R, pt03R]

  // ── 2. Inner Approach Surface ─────────────────────────────────────────────
  const iaRing: Pt[] = [pt01, pt01L, pt02L, pt02, pt02R, pt01R]

  // ── 3. Balked Landing Surface ─────────────────────────────────────────────
  const blRing: Pt[] = [pt04, pt04L, pt03L, pt03, pt03R, pt04R]

  // ── 4. Inner Transitional Right ───────────────────────────────────────────
  const itRightRing: Pt[] = [pt04R, pt03R, pt0R, pt01R, pt02R, ptI02R, ptI01R, ptI0R, ptI03R]

  // ── 5. Inner Transitional Left ────────────────────────────────────────────
  const itLeftRing: Pt[] = [pt04L, pt03L, pt0L, pt01L, pt02L, ptI02L, ptI01L, ptI0L, ptI03L]

  return [
    { geometry: [stripRing], label: 'Runway Inner Strip' },
    { geometry: [iaRing], label: 'Inner Approach Surface' },
    { geometry: [blRing], label: 'Balked Landing Surface' },
    { geometry: [itRightRing], label: 'Inner Transitional Right' },
    { geometry: [itLeftRing], label: 'Inner Transitional Left' },
  ]
}
