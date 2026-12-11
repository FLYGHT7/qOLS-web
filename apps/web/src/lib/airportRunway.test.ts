import { describe, expect, it } from 'vitest'
import { dist2d, thresholdSide } from '@ols/geometry'
import { airportRunway, type Airport } from './airportRunway'

// Toncontín (MHTG) as OurAirports publishes it: threshold 02 displaced 670 ft.
const mhtg: Airport = {
  icao: 'MHTG', name: 'Toncontín', country: 'HN', iata: 'TGU', elevationM: 1004, source: 'OurAirports', date: '2026-12-09',
  runways: [{ ends: [
    { ident: '02', lat: 14.0529, lon: -87.22, elevationM: 1017.1, displacedM: 204.2 },
    { ident: '20', lat: 14.0688, lon: -87.2144, elevationM: 996.1, displacedM: 0 },
  ] }],
}

describe('airportRunway', () => {
  it('puts the threshold on the displaced landing end, with its interpolated height', () => {
    const { input, source, wkid } = airportRunway(mhtg, 0, 0)
    expect(wkid).toBe(32616)
    expect(input.direction).toBe(0)
    expect(thresholdSide(input)).toBe(0)
    expect(dist2d(input.threshold, input.centerlineStart)).toBeCloseTo(204.2, 1)
    expect(input.threshold.z).toBeLessThan(1017.1)
    expect(input.threshold.z).toBeGreaterThan(1014)
    expect(input.runwayEndElevation).toBe(996.1)
    expect(source.idents).toEqual(['02', '20'])
  })

  it('lands the other way on the other end, without displacement', () => {
    const { input } = airportRunway(mhtg, 0, 1)
    expect(input.direction).toBe(-1)
    expect(thresholdSide(input)).toBe(-1)
    expect(dist2d(input.threshold, input.centerlineEnd)).toBeCloseTo(0, 3)
    expect(input.threshold.z).toBe(1017.1)
    expect(input.runwayEndElevation).toBe(996.1)
  })

  it('leaves missing elevations to be measured', () => {
    const bare = structuredClone(mhtg)
    bare.elevationM = null
    for (const end of bare.runways[0].ends) end.elevationM = null
    const { input } = airportRunway(bare, 0, 0)
    expect([input.threshold.z, input.runwayEndElevation, input.arpElevation]).toEqual([NaN, NaN, NaN])
  })
})
