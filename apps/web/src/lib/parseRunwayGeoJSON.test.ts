import { describe, expect, it } from 'vitest'
import { parseRunwayGeoJSON } from './parseRunwayGeoJSON'

/** North-south runway, one threshold; coordinates may or may not carry Z. */
function collection(start: number[], end: number[], thr: number[]) {
  return {
    type: 'FeatureCollection',
    features: [
      { type: 'Feature', properties: null, geometry: { type: 'LineString', coordinates: [start, end] } },
      { type: 'Feature', properties: null, geometry: { type: 'Point', coordinates: thr } },
    ],
  }
}
const parse = (s: number[], e: number[], t: number[]) => parseRunwayGeoJSON(collection(s, e, t), 2548, 2546.5).runway

describe('parseRunwayGeoJSON elevations', () => {
  it('keeps the defaults when the file has no Z, instead of dropping to sea level', () => {
    const r = parse([0, 0], [0, 3000], [0, 0])
    expect(r.threshold.z).toBe(2548)
    expect(r.runwayEndElevation).toBe(2546.5)
    expect(r.arpElevation).toBe(2548)
  })

  it('reads start (Z0) and end (ZE) elevations from the centerline', () => {
    const r = parse([0, 0, 100], [0, 3000, 90], [0, 3000])
    expect(r.threshold.z).toBe(100)
    expect(r.runwayEndElevation).toBe(90)
  })

  it('the threshold Z overrides the elevation of the end it sits on', () => {
    const r = parse([0, 0, 100], [0, 3000, 90], [0, 2900, 91])
    expect(r.threshold.z).toBe(100)
    expect(r.runwayEndElevation).toBe(91)
  })
})
