import { describe, expect, it } from 'vitest'
import { conicalAboveInnerHorizontal, landingRunway, ofzRunway, takeOffRunway, thresholdSide } from '../src/runway.ts'
import { calcApproach } from '../src/approach.ts'
import { calcOFZ } from '../src/ofz.ts'
import { calcTakeOff } from '../src/takeOff.ts'
import type { RunwayInput } from '../src/types.ts'

// North-south runway: start (0,0) at 100 m, end (0,3000) at 90 m. Single threshold at the END.
const stored: RunwayInput = {
  centerlineStart: { x: 0, y: 0, z: 0 },
  centerlineEnd: { x: 0, y: 3000, z: 0 },
  threshold: { x: 0, y: 2800, z: 100 }, // displaced 200 m inwards; z = start elevation (Z0)
  runwayEndElevation: 90, // ZE
  arpElevation: 95,
  direction: 0,
}
const approach = {
  approachWidthM: 280, thresholdOffsetM: 60, divergencePct: 15, firstSectionLengthM: 3000,
  firstSectionSlopePct: 2, secondSectionLengthM: 0, secondSectionSlopePct: 0, horizontalSectionLengthM: 0,
}
const ys = (ring: { y: number }[]) => ring.map((p) => p.y)

describe('landingRunway', () => {
  it('knows which side the threshold is on', () => {
    expect(thresholdSide(stored)).toBe(-1)
    expect(thresholdSide({ ...stored, threshold: { x: 0, y: 10, z: 0 } })).toBe(0)
  })

  it('keeps the given threshold, displaced or not, when landing toward it', () => {
    const r = landingRunway({ ...stored, direction: -1 })
    expect(r.threshold).toMatchObject({ x: 0, y: 2800, z: 90 })
    expect(r.runwayEndElevation).toBe(100)
  })

  it('uses the other runway end when landing the opposite way', () => {
    const r = landingRunway(stored)
    expect(r.threshold).toMatchObject({ x: 0, y: 0, z: 100 })
    expect(r.runwayEndElevation).toBe(90)
  })

  it.each([0, -1] as const)('puts approach and inner approach outside the runway (direction %i)', (direction) => {
    const app = calcApproach({ runway: landingRunway({ ...stored, direction }), ...approach })
    const [, inner] = calcOFZ({
      runway: ofzRunway({ ...stored, direction }), widthM: 120, ihSlopePct: 33.3, innerApproachWidthM: 120,
      innerApproachDistFromThrM: 60, innerApproachLengthM: 900, innerApproachSlopePct: 2,
      balkedWidthM: 120, balkedDistFromThrM: 1800, balkedDivergencePct: 10, balkedSlopePct: 3.33,
    })
    for (const ring of [app[0].geometry[0], inner.geometry[0]]) {
      // Landing Start to End: both lie before the start. End to Start: past the displaced threshold.
      for (const y of ys(ring)) expect(direction === 0 ? y < 0 : y > 2800).toBe(true)
    }
  })
})

describe('takeOffRunway', () => {
  it.each([
    [0, 3000, 90, (y: number) => y > 3000],
    [-1, 0, 100, (y: number) => y < 0],
  ] as const)('departing %i starts at the departure end and climbs away', (departure, derY, derZ, outside) => {
    const r = takeOffRunway(stored, departure)
    expect(r.threshold).toMatchObject({ y: derY, z: derZ })
    const [f] = calcTakeOff({
      runway: r, initialWidthM: 180, maxWidthM: 1800, slopePct: 2, divergencePct: 12.5,
      surfaceLengthM: 15000, startDistanceM: 60, clearwayLengthM: 0,
    })
    for (const y of ys(f.geometry[0])) expect(outside(y)).toBe(true)
    expect(Math.min(...f.geometry[0].map((p) => p.z))).toBe(derZ)
  })
})

describe('conicalAboveInnerHorizontal', () => {
  // qOLS: radius = height / slope + inner radius; top = datum + 45 + height.
  it('derives the radius and the absolute height', () => {
    expect(conicalAboveInnerHorizontal({ arpElevation: 2550, innerRadiusM: 4000, heightM: 100, slopePct: 5 }))
      .toEqual({ radiusM: 6000, topElevationM: 2695 })
    expect(conicalAboveInnerHorizontal({ arpElevation: 10, innerRadiusM: 2000, heightM: 35, slopePct: 5 }))
      .toEqual({ radiusM: 2700, topElevationM: 90 })
  })
})
