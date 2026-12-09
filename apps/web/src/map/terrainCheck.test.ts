import { describe, expect, it } from 'vitest'
import { elevationMismatch, ELEVATION_TOLERANCE_M } from './terrainCheck'

describe('elevationMismatch', () => {
  it('accepts a threshold on the ground (El Dorado: Z0 2548, terrain 2569 ellipsoidal, N 21)', () => {
    expect(elevationMismatch(2548, 2569, 21)).toBeNull()
  })

  it('flags Z0 2548 m over the Llanos at ~200 m', () => {
    expect(elevationMismatch(2548, 210, 15)).toEqual({ thresholdM: 2548, terrainM: 195 })
  })

  it('uses the geoid: without N the same ground would look 21 m higher', () => {
    const atLimit = 2548 + ELEVATION_TOLERANCE_M - 1
    expect(elevationMismatch(2548, atLimit + 21, 21)).toBeNull()
    expect(elevationMismatch(2548, atLimit + 21 + 2, 21)).not.toBeNull()
  })

  it('ignores non-finite inputs', () => {
    expect(elevationMismatch(Number.NaN, 100, 0)).toBeNull()
    expect(elevationMismatch(2548, Number.NaN, 0)).toBeNull()
  })
})
