import { describe, expect, it } from 'vitest'
import { runwaySummary } from './runwaySummary'

const runway = {
  centerlineStart: { x: 500000, y: 1550000, z: 0 },
  centerlineEnd: { x: 500000, y: 1552000, z: 0 },
  threshold: { x: 500000, y: 1550000, z: 0 },
  runwayEndElevation: 0,
  arpElevation: 0,
}

describe('runwaySummary', () => {
  it('gives the length and the true bearing of the landing direction', () => {
    // On the central meridian grid north is true north.
    expect(runwaySummary({ ...runway, direction: 0 }, 32616)).toEqual({ lengthM: 2000, bearingDeg: 0 })
    expect(runwaySummary({ ...runway, direction: -1 }, 32616)).toEqual({ lengthM: 2000, bearingDeg: 180 })
  })
})
