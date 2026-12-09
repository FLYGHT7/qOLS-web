import { describe, it, expect } from 'vitest'
import { calcApproach } from '../src/approach.ts'
import type { RunwayInput } from '../src/types.ts'

// Runway pointing North: start=(0,0), end=(0,3000)
const runway: RunwayInput = {
  centerlineStart: { x: 0, y: 0, z: 0 },
  centerlineEnd: { x: 0, y: 3000, z: 0 },
  threshold: { x: 0, y: 3000, z: 50 },  // Threshold at north end, elevation 50 m
  runwayEndElevation: 48,
  arpElevation: 48,
  direction: 0,
}

const baseParams = {
  runway,
  approachWidthM: 280,
  thresholdOffsetM: 60,
  divergencePct: 15,
  firstSectionLengthM: 3000,
  firstSectionSlopePct: 2,
  secondSectionLengthM: 0,
  secondSectionSlopePct: 0,
  horizontalSectionLengthM: 0,
}

describe('calcApproach', () => {
  it('returns 1 feature when only section 1 is active', () => {
    const features = calcApproach(baseParams)
    expect(features).toHaveLength(1)
    expect(features[0].label).toBe('Approach Section 1')
  })

  it('section 1 ring has 4 vertices', () => {
    const [f] = calcApproach(baseParams)
    expect(f.geometry[0]).toHaveLength(4)
  })

  it('section 1 near edge has correct half-width', () => {
    const [f] = calcApproach(baseParams)
    const ring = f.geometry[0]
    // Near edge is at threshold + 60m offset, half-width = 280/2 = 140 m
    const nearLeft = ring[0]
    const nearRight = ring[1]
    expect(Math.abs(nearLeft.x)).toBeCloseTo(140, 0)  // left: x = +140 (East)
    expect(Math.abs(nearRight.x)).toBeCloseTo(140, 0) // right: x = -140 (West)
  })

  it('section 1 far edge elevation = Z0 + L1 * slope', () => {
    const [f] = calcApproach(baseParams)
    const ring = f.geometry[0]
    const farLeft = ring[3]
    const expected = 50 + 3000 * 0.02  // = 110
    expect(farLeft.z).toBeCloseTo(expected, 3)
  })

  it('section 1 far edge half-width = 140 + 3000 * 0.15', () => {
    const [f] = calcApproach(baseParams)
    const ring = f.geometry[0]
    const farLeft = ring[3]
    expect(Math.abs(farLeft.x)).toBeCloseTo(140 + 3000 * 0.15, 0)
  })

  it('approach extends outward (North) from threshold for direction=0', () => {
    const [f] = calcApproach(baseParams)
    const ring = f.geometry[0]
    // Runway start=(0,0) → end=(0,3000) points North.
    // Threshold is at north end (y=3000). direction=0 → surface extends further North.
    // Near edge = threshold + 60m offset in fwd (North) direction → y ≈ 3060.
    const nearLeft = ring[0]
    expect(nearLeft.y).toBeCloseTo(3060, 0)
  })

  it('returns 2 features when section 2 is active', () => {
    const features = calcApproach({
      ...baseParams,
      secondSectionLengthM: 3600,
      secondSectionSlopePct: 2.5,
    })
    expect(features).toHaveLength(2)
    expect(features[1].label).toBe('Approach Section 2')
  })

  it('returns 3 features for full 3-section approach', () => {
    const features = calcApproach({
      ...baseParams,
      secondSectionLengthM: 3600,
      secondSectionSlopePct: 2.5,
      horizontalSectionLengthM: 8400,
    })
    expect(features).toHaveLength(3)
    expect(features[2].label).toBe('Approach Section 3')
  })

  it('returns 0 features when L1=0', () => {
    const features = calcApproach({ ...baseParams, firstSectionLengthM: 0 })
    expect(features).toHaveLength(0)
  })
})

// Threshold at the START (south) end — this is the case the old buggy formula got wrong
const runwayThrAtStart: RunwayInput = {
  centerlineStart:    { x: 0, y: 0, z: 0 },
  centerlineEnd:      { x: 0, y: 3000, z: 0 },
  threshold:          { x: 0, y: 0, z: 50 },  // threshold at south end (start)
  runwayEndElevation: 48,
  arpElevation:       48,
  direction:          0,
}

describe('calcApproach — threshold at centerlineStart', () => {
  it('extends South (negative Y) when threshold is at start, direction=0', () => {
    const features = calcApproach({ ...baseParams, runway: runwayThrAtStart })
    expect(features).toHaveLength(1)
    // pt01 = threshold(0,0) + 60 m in az=180° (South) → y = -60
    const nearLeft = features[0].geometry[0][0]
    expect(nearLeft.y).toBeCloseTo(-60, 0)
  })

  it('far edge is further South than near edge', () => {
    const features = calcApproach({ ...baseParams, runway: runwayThrAtStart })
    const ring = features[0].geometry[0]
    // near edge y ≈ -60, far edge y ≈ -3060 (both negative; near is less negative)
    expect(ring[0].y).toBeGreaterThan(ring[2].y)
  })
})
