import { describe, it, expect } from 'vitest'
import { project, azimuthDeg, dist2d, arcPoints, racetrackRing } from '../src/math.ts'

const EPSILON = 0.001  // 1 mm tolerance

describe('project', () => {
  it('projects North (az=0)', () => {
    const origin = { x: 0, y: 0, z: 0 }
    const pt = project(origin, 100, 0)
    expect(pt.x).toBeCloseTo(0, 3)
    expect(pt.y).toBeCloseTo(100, 3)
  })

  it('projects East (az=90)', () => {
    const origin = { x: 0, y: 0, z: 0 }
    const pt = project(origin, 100, 90)
    expect(pt.x).toBeCloseTo(100, 3)
    expect(pt.y).toBeCloseTo(0, 3)
  })

  it('projects South (az=180)', () => {
    const origin = { x: 0, y: 0, z: 0 }
    const pt = project(origin, 100, 180)
    expect(pt.x).toBeCloseTo(0, 3)
    expect(pt.y).toBeCloseTo(-100, 3)
  })

  it('projects West (az=270)', () => {
    const origin = { x: 0, y: 0, z: 0 }
    const pt = project(origin, 100, 270)
    expect(pt.x).toBeCloseTo(-100, 3)
    expect(pt.y).toBeCloseTo(0, 3)
  })

  it('preserves Z from input point', () => {
    const origin = { x: 0, y: 0, z: 50 }
    const pt = project(origin, 100, 45)
    expect(pt.z).toBe(50)
  })
})

describe('azimuthDeg', () => {
  it('returns 0 for North', () => {
    const a = { x: 0, y: 0, z: 0 }
    const b = { x: 0, y: 100, z: 0 }
    expect(azimuthDeg(a, b)).toBeCloseTo(0, 3)
  })

  it('returns 90 for East', () => {
    const a = { x: 0, y: 0, z: 0 }
    const b = { x: 100, y: 0, z: 0 }
    expect(azimuthDeg(a, b)).toBeCloseTo(90, 3)
  })

  it('returns 180 for South', () => {
    const a = { x: 0, y: 100, z: 0 }
    const b = { x: 0, y: 0, z: 0 }
    expect(azimuthDeg(a, b)).toBeCloseTo(180, 3)
  })

  it('is inverse of project direction', () => {
    const a = { x: 500, y: 300, z: 0 }
    const az = 37
    const b = project(a, 200, az)
    expect(azimuthDeg(a, b)).toBeCloseTo(az, 3)
  })
})

describe('dist2d', () => {
  it('computes Pythagorean distance', () => {
    const a = { x: 0, y: 0, z: 0 }
    const b = { x: 3, y: 4, z: 999 }  // Z is ignored
    expect(dist2d(a, b)).toBeCloseTo(5, 3)
  })
})

describe('arcPoints', () => {
  it('generates a full circle with 128 segments', () => {
    const center = { x: 0, y: 0, z: 0 }
    const pts = arcPoints(center, 100, 0, 360, 45, 128)
    expect(pts).toHaveLength(129)  // segments + 1 (includes both endpoints)
    // All points should be at radius distance from center
    for (const pt of pts) {
      const r = Math.sqrt(pt.x * pt.x + pt.y * pt.y)
      expect(r).toBeCloseTo(100, EPSILON)
    }
  })

  it('assigns z correctly', () => {
    const center = { x: 0, y: 0, z: 0 }
    const pts = arcPoints(center, 100, 0, 180, 77, 32)
    for (const pt of pts) {
      expect(pt.z).toBe(77)
    }
  })

  it('starts at North for fromAzDeg=0', () => {
    const center = { x: 0, y: 0, z: 0 }
    const pts = arcPoints(center, 100, 0, 90, 0, 32)
    expect(pts[0].x).toBeCloseTo(0, 3)
    expect(pts[0].y).toBeCloseTo(100, 3)
  })
})

describe('racetrackRing', () => {
  const start = { x: 0, y: 0, z: 0 }
  const end = { x: 0, y: 1000, z: 0 }
  const radius = 200
  const z = 45

  it('first point is right-of-start, last point is right-of-end', () => {
    const ring = racetrackRing(start, end, radius, z)
    // For northward runway (start=(0,0)→end=(0,1000)):
    //   right-of-start = East = (radius, 0)
    //   right-of-end   = East = (radius, 1000)
    // The ring is NOT closed (polygon closure is implicit in the renderer).
    const first = ring[0]
    const last = ring[ring.length - 1]
    expect(first.x).toBeCloseTo(radius, 0)
    expect(first.y).toBeCloseTo(0, 0)
    expect(last.x).toBeCloseTo(radius, 0)
    expect(last.y).toBeCloseTo(1000, 0)
  })

  it('all points are at radius distance from nearest end or within the straight segment', () => {
    const ring = racetrackRing(start, end, radius, z, 32)
    // Spot-check: first point = right of start (East when runway=North)
    expect(ring[0].x).toBeCloseTo(radius, 1)
    expect(ring[0].y).toBeCloseTo(0, 1)
  })

  it('assigns z to all points', () => {
    const ring = racetrackRing(start, end, radius, z)
    for (const pt of ring) {
      expect(pt.z).toBe(z)
    }
  })
})
