/**
 * Parity with the qOLS QGIS plugin. The reference polygons come from running the real qOLS
 * scripts (see test/oracle/qols_oracle.py); parameters mirror what its dock widget sends.
 */
import { describe, expect, it } from 'vitest'
import { calculateSurface } from '../src/calculate.ts'
import type { Pt, RunwayInput, SurfaceFeature } from '../src/types.ts'
import fx from './oracle/qols-fixtures.json' with { type: 'json' }

type Ref = (number | null)[][]
const { start, end, zStart, zEnd, arph, arp } = fx.runway

const pt = ([x, y]: number[], z = 0): Pt => ({ x, y, z })

/** `s` and the threshold as the qOLS script receives them; elevations swapped for End to Start. */
function runway(s: 0 | -1, thr: number[], z0 = s === 0 ? zStart : zEnd, ze = s === 0 ? zEnd : zStart): RunwayInput {
  return {
    centerlineStart: pt(start),
    centerlineEnd: pt(end),
    threshold: pt(thr, z0),
    runwayEndElevation: ze,
    arpElevation: arph,
    direction: s,
  }
}

const sameVertex = (p: Pt, [x, y, z]: (number | null)[]) =>
  Math.abs(p.x - x!) < 0.005 && Math.abs(p.y - y!) < 0.005 &&
  // qOLS leaves some construction points without Z (its OFZ strip); nothing to compare there.
  (z === null || Math.abs(p.z - z) < 0.005)

/** Same ring, to within half a centimetre; it may start at another corner or run the other way. */
function sameRing(ring: Pt[], ref: Ref): boolean {
  const n = ring.length
  if (n !== ref.length) return false
  return [1, -1].some((step) =>
    ref.some((_, offset) => ring.every((p, i) => sameVertex(p, ref[(((offset + step * i) % n) + n) % n]))))
}

function expectSame(ours: SurfaceFeature[], ref: Ref[]) {
  expect(ours).toHaveLength(ref.length)
  ours.forEach((feature, i) => {
    const ring = feature.geometry[0]
    expect(sameRing(ring, ref[i]), `${feature.label}: ${JSON.stringify(ring)} vs ${JSON.stringify(ref[i])}`).toBe(true)
  })
}

function distanceToRing(p: Pt, ring: Ref): number {
  let best = Infinity
  for (let i = 0; i < ring.length; i++) {
    const [ax, ay] = ring[i] as number[]
    const [bx, by] = ring[(i + 1) % ring.length] as number[]
    const dx = bx - ax
    const dy = by - ay
    const len2 = dx * dx + dy * dy
    const t = len2 ? Math.max(0, Math.min(1, ((p.x - ax) * dx + (p.y - ay) * dy) / len2)) : 0
    best = Math.min(best, Math.hypot(p.x - ax - t * dx, p.y - ay - t * dy))
  }
  return best
}

/** Curved outlines: same boundary to within half a metre, whatever the segmentation. */
function expectSameOutline(ours: SurfaceFeature, ref: Ref, z: number) {
  const ring = ours.geometry[0]
  const mine: Ref = ring.map((p) => [p.x, p.y, p.z])
  for (const p of ring) {
    expect(distanceToRing(p, ref)).toBeLessThan(0.5)
    expect(p.z).toBeCloseTo(z, 2)
  }
  for (const [x, y, rz] of ref) {
    expect(distanceToRing({ x: x!, y: y!, z: 0 }, mine)).toBeLessThan(0.5)
    expect(rz).toBeCloseTo(z, 2)
  }
}

const CAT_I_4 = {
  approachWidthM: 280, thresholdOffsetM: 60, divergencePct: 15,
  firstSectionLengthM: 3000, firstSectionSlopePct: 2,
  secondSectionLengthM: 3600, secondSectionSlopePct: 2.5,
  horizontalSectionLengthM: 8400,
}
const NI_2 = {
  approachWidthM: 80, thresholdOffsetM: 60, divergencePct: 10,
  firstSectionLengthM: 2500, firstSectionSlopePct: 4,
  secondSectionLengthM: 0, secondSectionSlopePct: 0, horizontalSectionLengthM: 0,
}

describe('parity with qOLS', () => {
  it.each([
    ['CAT I 4, Start to End', runway(0, start), CAT_I_4, fx.approach_catI4_s0],
    ['CAT I 4, End to Start', runway(-1, end), CAT_I_4, fx.approach_catI4_s1],
    ['Non-instrument 2', runway(0, start), NI_2, fx.approach_ni2_s0],
  ])('approach %s', (_, rwy, params, ref) => {
    expectSame(calculateSurface({ surface: 'approach', params: { runway: rwy, ...params } }), ref)
  })

  it.each([
    ['Start to End', runway(0, start), fx.transitional_s0],
    ['End to Start', runway(-1, end), fx.transitional_s1],
  ])('transitional %s', (_, rwy, ref) => {
    expectSame(calculateSurface({
      surface: 'transitional',
      params: { runway: rwy, approachWidthM: 280, approachSlopePct: 2, approachDivergencePct: 15, transitionSlopePct: 14.3 },
    }), ref)
  })

  it.each([
    ['direction 0', runway(0, start, 2531, 2531), fx.takeoff_s0],
    ['direction -1', runway(-1, end, 2531, 2531), fx.takeoff_s1],
  ])('take-off climb %s', (_, rwy, ref) => {
    expectSame(calculateSurface({
      surface: 'takeOff',
      params: {
        runway: rwy, initialWidthM: 180, maxWidthM: 1800, slopePct: 2, divergencePct: 12.5,
        surfaceLengthM: 15000, startDistanceM: 60, clearwayLengthM: 0,
      },
    }), ref)
  })

  // The OFZ script reads the direction the other way round: its s=0 goes toward the runway end.
  it.each([
    ['s=0', runway(0, end, zStart, zEnd), fx.ofz_s0],
    ['s=-1', runway(-1, start, zStart, zEnd), fx.ofz_s1],
  ])('OFZ %s', (_, rwy, ref) => {
    expectSame(calculateSurface({
      surface: 'ofz',
      params: {
        runway: rwy, widthM: 120, ihSlopePct: 33.3,
        innerApproachWidthM: 120, innerApproachDistFromThrM: 60, innerApproachLengthM: 900, innerApproachSlopePct: 2,
        balkedWidthM: 120, balkedDistFromThrM: 1800, balkedDivergencePct: 10, balkedSlopePct: 3.33,
      },
    }), ref)
  })

  it('inner horizontal and conical racetracks', () => {
    const [ih, conical] = calculateSurface({
      surface: 'innerHorizontalConical',
      params: { runway: runway(0, start), ihRadiusM: 4000, ihHeightM: arph + 45, conicRadiusM: 6000, conicHeightM: arph + 145 },
    })
    expectSameOutline(ih, fx.innerHorizontal[0], arph + 45)
    expectSameOutline(conical, fx.conical[0], arph + 145)
  })

  it('outer horizontal circle', () => {
    const [oh] = calculateSurface({
      surface: 'outerHorizontal',
      params: { arpPoint: pt(arp, arph), radiusM: 15000, heightM: arph + 150 },
    })
    expectSameOutline(oh, fx.outerHorizontal[0], arph + 150)
  })
})
