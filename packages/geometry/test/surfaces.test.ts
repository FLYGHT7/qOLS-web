import { describe, it, expect } from 'vitest'
import { calcConical } from '../src/conical.ts'
import { calcInnerHorizontal } from '../src/innerHorizontal.ts'
import { calcTakeOff } from '../src/takeOff.ts'
import { calcTransitional } from '../src/transitional.ts'
import { calcOFZ } from '../src/ofz.ts'
import { calcOuterHorizontal } from '../src/outerHorizontal.ts'
import type { RunwayInput } from '../src/types.ts'

const runway: RunwayInput = {
  centerlineStart: { x: 0, y: 0, z: 0 },
  centerlineEnd: { x: 0, y: 2400, z: 0 },
  threshold: { x: 0, y: 2400, z: 45 },
  runwayEndElevation: 43,
  arpElevation: 43,
  direction: 0,
}

// ── Conical ───────────────────────────────────────────────────────────────────
describe('calcConical', () => {
  it('returns 1 feature', () => {
    const features = calcConical({ runway, radiusM: 6000, heightM: 100 })
    expect(features).toHaveLength(1)
  })

  it('all ring points are at z = heightM', () => {
    const [f] = calcConical({ runway, radiusM: 6000, heightM: 100 })
    for (const pt of f.geometry[0]) {
      expect(pt.z).toBe(100)
    }
  })

  it('ring points are approximately at radius from runway spine', () => {
    const r = 6000
    const [f] = calcConical({ runway, radiusM: r, heightM: 100 })
    const ring = f.geometry[0]
    // First point should be right-of-start at radius distance East
    expect(ring[0].x).toBeCloseTo(r, 0)
  })
})

// ── Inner Horizontal ──────────────────────────────────────────────────────────
describe('calcInnerHorizontal', () => {
  it('returns 1 feature labelled correctly', () => {
    const [f] = calcInnerHorizontal({ runway, radiusM: 4000, heightM: 45 })
    expect(f.label).toBe('Inner Horizontal Surface')
  })

  it('all points at z = heightM', () => {
    const [f] = calcInnerHorizontal({ runway, radiusM: 4000, heightM: 45 })
    for (const pt of f.geometry[0]) {
      expect(pt.z).toBe(45)
    }
  })
})

// ── Take-Off ─────────────────────────────────────────────────────────────────
describe('calcTakeOff', () => {
  const params = {
    runway,
    initialWidthM: 180,
    maxWidthM: 1800,
    slopePct: 2,
    divergencePct: 12.5,
    surfaceLengthM: 15000,
    startDistanceM: 60,
    clearwayLengthM: 0,
  }

  it('returns 1 feature', () => {
    expect(calcTakeOff(params)).toHaveLength(1)
  })

  it('ring has 6 vertices', () => {
    const [f] = calcTakeOff(params)
    expect(f.geometry[0]).toHaveLength(6)
  })

  it('far end elevation = ZE + surfaceLength * slope', () => {
    const [f] = calcTakeOff(params)
    const ring = f.geometry[0]
    // pt03R is ring[0], pt03L is ring[1] — both should be at same z
    const expected = runway.runwayEndElevation + 15000 * 0.02
    expect(ring[0].z).toBeCloseTo(expected, 3)
  })

  it('near edge half-width = initialWidthM / 2', () => {
    const [f] = calcTakeOff(params)
    const ring = f.geometry[0]
    // pt01L = ring[3], pt01R = ring[4]
    expect(Math.abs(ring[3].x)).toBeCloseTo(90, 0)  // 180 / 2
    expect(Math.abs(ring[4].x)).toBeCloseTo(90, 0)
  })
})

// ── Transitional ──────────────────────────────────────────────────────────────
describe('calcTransitional', () => {
  const params = {
    runway,
    approachWidthM: 280,
    approachSlopePct: 2,
    approachDivergencePct: 15,
    transitionSlopePct: 14.3,
  }

  it('returns 2 features (left + right)', () => {
    const features = calcTransitional(params)
    expect(features).toHaveLength(2)
    expect(features[0].label).toBe('Transitional Left')
    expect(features[1].label).toBe('Transitional Right')
  })

  it('each ring has 5 vertices', () => {
    const [left, right] = calcTransitional(params)
    expect(left.geometry[0]).toHaveLength(5)
    expect(right.geometry[0]).toHaveLength(5)
  })

  it('top edge points have z = ZIH', () => {
    const ZIH = 45 + runway.arpElevation  // 45 + 43 = 88
    const [left] = calcTransitional(params)
    const ring = left.geometry[0]
    // pt08L (ring[0]), pt01TL (ring[1]), pt02TL (ring[2]) should be at ZIH
    expect(ring[0].z).toBeCloseTo(ZIH, 3)
    expect(ring[1].z).toBeCloseTo(ZIH, 3)
    expect(ring[2].z).toBeCloseTo(ZIH, 3)
  })
})

// ── OFZ ───────────────────────────────────────────────────────────────────────
describe('calcOFZ', () => {
  const params = {
    runway,
    widthM: 120,
    ihSlopePct: 33.3,
    innerApproachWidthM: 120,
    innerApproachDistFromThrM: 60,
    innerApproachLengthM: 900,
    innerApproachSlopePct: 2,
    balkedWidthM: 120,
    balkedDistFromThrM: 1800,
    balkedDivergencePct: 10,
    balkedSlopePct: 3.33,
  }

  it('returns 5 features', () => {
    expect(calcOFZ(params)).toHaveLength(5)
  })

  it('features have correct labels', () => {
    const features = calcOFZ(params)
    expect(features[0].label).toBe('Runway Inner Strip')
    expect(features[1].label).toBe('Inner Approach Surface')
    expect(features[2].label).toBe('Balked Landing Surface')
    expect(features[3].label).toBe('Inner Transitional Right')
    expect(features[4].label).toBe('Inner Transitional Left')
  })

  it('inner approach end elevation = Z0 + iaLen * iaSlope', () => {
    const features = calcOFZ(params)
    const iaRing = features[1].geometry[0]
    const expected = runway.threshold.z + 900 * 0.02  // 45 + 18 = 63
    // pt02 is in the middle of the ring
    const pt02 = iaRing[3]  // [pt01, pt01L, pt02L, pt02, pt02R, pt01R]
    expect(pt02.z).toBeCloseTo(expected, 3)
  })

  it('inner approach extends outward past threshold (not into runway)', () => {
    // direction=0: approach is North, threshold at y=2400 (centerlineEnd)
    // pt01 should be NORTH of threshold (y > 2400)
    const features = calcOFZ(params)
    const iaRing = features[1].geometry[0]
    const pt01 = iaRing[0]
    expect(pt01.y).toBeGreaterThan(runway.threshold.y)
  })

  it('balked landing extends into runway (south of threshold)', () => {
    // pt03 should be SOUTH of threshold (y < 2400) — 1800m into runway
    const features = calcOFZ(params)
    const blRing = features[2].geometry[0]
    const pt03 = blRing[3]  // [pt04, pt04L, pt03L, pt03, pt03R, pt04R]
    expect(pt03.y).toBeLessThan(runway.threshold.y)
    expect(pt03.y).toBeCloseTo(runway.threshold.y - 1800, 0)
  })
})

// ── Outer Horizontal ──────────────────────────────────────────────────────────
describe('calcOuterHorizontal', () => {
  const arpPoint = { x: 0, y: 1200, z: 43 }

  it('returns 1 feature', () => {
    expect(calcOuterHorizontal({ arpPoint, radiusM: 15000, heightM: 45 })).toHaveLength(1)
  })

  it('ring has 129 vertices (128 segments + 1)', () => {
    const [f] = calcOuterHorizontal({ arpPoint, radiusM: 15000, heightM: 45 })
    expect(f.geometry[0]).toHaveLength(129)
  })

  it('all points at z = heightM', () => {
    const [f] = calcOuterHorizontal({ arpPoint, radiusM: 15000, heightM: 45 })
    for (const pt of f.geometry[0]) {
      expect(pt.z).toBe(45)
    }
  })

  it('all points at radius distance from arpPoint', () => {
    const r = 15000
    const [f] = calcOuterHorizontal({ arpPoint, radiusM: r, heightM: 45 })
    for (const pt of f.geometry[0]) {
      const dx = pt.x - arpPoint.x
      const dy = pt.y - arpPoint.y
      expect(Math.sqrt(dx * dx + dy * dy)).toBeCloseTo(r, 0)
    }
  })
})
