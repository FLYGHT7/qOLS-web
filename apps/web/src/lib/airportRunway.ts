import { dist2d, type RunwayInput } from '@ols/geometry'
import { wgs84ToUTM } from '@/map/projection'

export interface AirportEnd {
  ident: string
  lat: number
  lon: number
  elevationM: number | null
  displacedM: number
}

export interface Airport {
  icao: string
  name: string
  country: string
  iata: string
  elevationM: number | null
  source: string
  date: string
  runways: { ends: [AirportEnd, AirportEnd] }[]
}

/** Where a runway came from, while its points are the ones loaded from the airport data. */
export interface RunwaySource {
  icao: string
  name: string
  /** Designators of the START and END of the centerline. */
  idents: [string, string]
  /** Displacement of the threshold at the START and END of the centerline (m). */
  displaced: [number, number]
  /** Elevations as loaded (NaN when the data has none). */
  elevations: { start: number; end: number; arp: number }
}

/**
 * Runway landing on `landing` (0 = first end, 1 = second). The centerline runs between the runway
 * ends; the threshold is the landing end, moved inwards when it is displaced.
 */
export function airportRunway(airport: Airport, runwayIndex: number, landing: 0 | 1) {
  const [a, b] = airport.runways[runwayIndex].ends
  // Both ends in the UTM zone of the first, even across a zone boundary.
  const p = wgs84ToUTM(a.lon, a.lat)
  const q = wgs84ToUTM(b.lon, b.lat, p.wkid)
  const start = { x: p.x, y: p.y, z: 0 }
  const end = { x: q.x, y: q.y, z: 0 }
  const z = [a.elevationM ?? NaN, b.elevationM ?? NaN]

  const from = landing === 0 ? start : end
  const to = landing === 0 ? end : start
  const displacedM = (landing === 0 ? a : b).displacedM
  const t = displacedM / dist2d(start, end)
  const point = { x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t }
  // A displaced threshold sits part of the way up (or down) the runway.
  if (t > 0) z[landing] += (z[1 - landing] - z[landing]) * t || 0
  const [z0, ze] = z.map((v) => Math.round(v * 10) / 10)

  const input: RunwayInput = {
    centerlineStart: start,
    centerlineEnd: end,
    threshold: { ...point, z: z0 },
    runwayEndElevation: ze,
    arpElevation: airport.elevationM ?? NaN,
    direction: landing === 0 ? 0 : -1,
  }
  const source: RunwaySource = {
    icao: airport.icao,
    name: airport.name,
    idents: [a.ident, b.ident],
    displaced: [Math.round(a.displacedM), Math.round(b.displacedM)],
    elevations: { start: z0, end: ze, arp: input.arpElevation },
  }
  return { wkid: p.wkid, input, source }
}
