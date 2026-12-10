import { describe, expect, it } from 'vitest'
import { implausibleReason, isSupportedWkid, projectedToWGS84, wgs84ToUTM } from './projection'

// El Dorado ARP (AIP: 04°42'05.76"N 074°08'49.00"W), in each CRS (values from proj/projinfo).
const SKBO = { lng: -74.147, lat: 4.7016 }

describe('projection', () => {
  it('supports UTM WGS84 and MAGNA-SIRGAS, rejects anything else', () => {
    for (const w of [32618, 32718, 3114, 3115, 3116, 3117, 3118, 9377]) expect(isSupportedWkid(w)).toBe(true)
    for (const w of [4326, 3857, 32600, 32661, 31983]) expect(isSupportedWkid(w)).toBe(false)
  })

  it('round-trips El Dorado through UTM 18N', () => {
    const { x, y, wkid } = wgs84ToUTM(SKBO.lng, SKBO.lat)
    expect(wkid).toBe(32618)
    const [lng, lat] = projectedToWGS84(x, y, wkid)
    expect(lng).toBeCloseTo(SKBO.lng, 7)
    expect(lat).toBeCloseTo(SKBO.lat, 7)
  })

  it('places El Dorado correctly in MAGNA-SIRGAS Bogota zone and CTM12', () => {
    const [lng1, lat1] = projectedToWGS84(992301, 1011656, 3116)
    expect(lng1).toBeCloseTo(SKBO.lng, 3)
    expect(lat1).toBeCloseTo(SKBO.lat, 3)
    const [lng2, lat2] = projectedToWGS84(4872848, 2077626, 9377)
    expect(lng2).toBeCloseTo(SKBO.lng, 3)
    expect(lat2).toBeCloseTo(SKBO.lat, 3)
  })

  it('accepts points inside the CRS area', () => {
    expect(implausibleReason(594615, 519738, 32618)).toBeNull()
    expect(implausibleReason(992301, 1011656, 3116)).toBeNull()
  })

  it('rejects coordinates labelled with the wrong CRS (old test-runway: x=991500 is no UTM easting)', () => {
    expect(implausibleReason(991500, 556000, 32618)).toMatch(/outside the area of EPSG:32618/)
    // UTM 18N coordinates read as Bogota zone land in the Pacific.
    expect(implausibleReason(594615, 519738, 3116)).toMatch(/outside the area of EPSG:3116/)
  })

  it('explains an unsupported CRS instead of throwing', () => {
    expect(implausibleReason(0, 0, 3857)).toMatch(/not supported/)
  })
})

describe('wgs84ToUTM across a zone boundary', () => {
  it('can keep every runway point in one zone', () => {
    const west = wgs84ToUTM(-72.01, 4.7)
    const east = wgs84ToUTM(-71.99, 4.7, west.wkid)
    expect(east.wkid).toBe(west.wkid)
    expect(east.x - west.x).toBeGreaterThan(2000)
    expect(east.x - west.x).toBeLessThan(2400)
  })
})
