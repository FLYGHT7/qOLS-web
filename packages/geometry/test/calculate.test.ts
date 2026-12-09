import { describe, it, expect } from 'vitest'
import { calculateSurface, type SurfaceRequest } from '../src/calculate.ts'
import { calcApproach } from '../src/approach.ts'
import { calcConical } from '../src/conical.ts'
import { calcInnerHorizontal } from '../src/innerHorizontal.ts'
import { calcOuterHorizontal } from '../src/outerHorizontal.ts'
import { calcTakeOff } from '../src/takeOff.ts'
import { calcTransitional } from '../src/transitional.ts'
import { calcOFZ } from '../src/ofz.ts'
import type { RunwayInput, SurfaceFeature } from '../src/types.ts'

// True N–S runway, same baseline as the other geometry tests.
const runway: RunwayInput = {
  centerlineStart: { x: 0, y: 0, z: 0 },
  centerlineEnd: { x: 0, y: 2400, z: 0 },
  threshold: { x: 0, y: 2400, z: 45 },
  runwayEndElevation: 43,
  arpElevation: 43,
  direction: 0,
}

const approach = {
  runway, approachWidthM: 280, thresholdOffsetM: 60, divergencePct: 15,
  firstSectionLengthM: 3000, firstSectionSlopePct: 2,
  secondSectionLengthM: 3600, secondSectionSlopePct: 2.5, horizontalSectionLengthM: 8400,
}
const conical = { runway, radiusM: 6000, heightM: 100 }
const innerHorizontal = { runway, radiusM: 4000, heightM: 45 }
const outerHorizontal = { arpPoint: { x: 0, y: 1200, z: 43 }, radiusM: 15000, heightM: 193 }
const takeOff = {
  runway, initialWidthM: 180, maxWidthM: 1800, slopePct: 2, divergencePct: 12.5,
  surfaceLengthM: 15000, startDistanceM: 60, clearwayLengthM: 0,
}
const transitional = { runway, approachWidthM: 280, approachSlopePct: 2, approachDivergencePct: 15, transitionSlopePct: 14.3 }
const ofz = {
  runway, widthM: 120, ihSlopePct: 33.3, innerApproachWidthM: 120, innerApproachDistFromThrM: 60,
  innerApproachLengthM: 900, innerApproachSlopePct: 2, balkedWidthM: 120, balkedDistFromThrM: 1800,
  balkedDivergencePct: 10, balkedSlopePct: 3.33,
}

const cases: Array<[SurfaceRequest, SurfaceFeature[]]> = [
  [{ surface: 'approach', params: approach }, calcApproach(approach)],
  [{ surface: 'conical', params: conical }, calcConical(conical)],
  [{ surface: 'innerHorizontal', params: innerHorizontal }, calcInnerHorizontal(innerHorizontal)],
  [
    { surface: 'innerHorizontalConical', params: { runway, ihRadiusM: 4000, ihHeightM: 45, conicRadiusM: 6000, conicHeightM: 100 } },
    [...calcInnerHorizontal(innerHorizontal), ...calcConical(conical)],
  ],
  [{ surface: 'outerHorizontal', params: outerHorizontal }, calcOuterHorizontal(outerHorizontal)],
  [{ surface: 'takeOff', params: takeOff }, calcTakeOff(takeOff)],
  [{ surface: 'transitional', params: transitional }, calcTransitional(transitional)],
  [{ surface: 'ofz', params: ofz }, calcOFZ(ofz)],
]

describe('calculateSurface', () => {
  it.each(cases)('$surface matches the direct calculation', (req, expected) => {
    const got = calculateSurface(req)
    expect(got.length).toBeGreaterThan(0)
    expect(got).toEqual(expected)
  })
})
