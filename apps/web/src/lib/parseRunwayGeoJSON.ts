import type { Pt, RunwayInput } from '@ols/geometry'
import { thresholdSide } from '@ols/geometry'

interface GeoJSONFeatureCollection {
  type: 'FeatureCollection'
  crs?: { type: string; properties: { name: string } }
  features: GeoJSONFeature[]
}

interface GeoJSONFeature {
  type: 'Feature'
  geometry: GeoJSONGeometry
  properties: Record<string, unknown> | null
}

type GeoJSONGeometry =
  | { type: 'LineString'; coordinates: number[][] }
  | { type: 'MultiLineString'; coordinates: number[][][] }
  | { type: 'Point'; coordinates: number[] }

export interface ParseResult {
  runway: Omit<RunwayInput, 'direction'>
  detectedWkid: number | null
}

/** Extract EPSG code from a QGIS-style CRS URN like "urn:ogc:def:crs:EPSG::32618" */
function extractWkid(crs: GeoJSONFeatureCollection['crs']): number | null {
  if (!crs) return null
  const name = crs.properties?.name ?? ''
  const m = name.match(/EPSG::(\d+)/)
  return m ? parseInt(m[1], 10) : null
}

const toPt = (coords: number[]): Pt => ({ x: coords[0], y: coords[1], z: coords[2] ?? 0 })

function longestPart(coords: number[][][]): number[][] {
  return coords.reduce((best, part) => {
    const len = (p: number[][]): number => {
      let d = 0
      for (let i = 1; i < p.length; i++) {
        const dx = p[i][0] - p[i - 1][0]
        const dy = p[i][1] - p[i - 1][1]
        d += Math.hypot(dx, dy)
      }
      return d
    }
    return len(part) > len(best) ? part : best
  }, coords[0])
}

/**
 * `threshold.z` of the result is the elevation of the START end (Z0) and `runwayEndElevation` that
 * of the END (ZE). Elevations come from the file when it has Z; otherwise the defaults are kept.
 */
export function parseRunwayGeoJSON(
  raw: unknown,
  arpElevation: number,
  runwayEndElevation: number,
  startElevation = arpElevation,
): ParseResult {
  const fc = raw as GeoJSONFeatureCollection
  if (fc.type !== 'FeatureCollection') throw new Error('Expected a GeoJSON FeatureCollection')

  let linePts: number[][] | null = null
  let thresholdCoords: number[] | null = null

  for (const f of fc.features) {
    const g = f.geometry
    if (!g) continue
    if (g.type === 'LineString') {
      linePts = g.coordinates
    } else if (g.type === 'MultiLineString') {
      linePts = longestPart(g.coordinates)
    } else if (g.type === 'Point' && !thresholdCoords) {
      thresholdCoords = g.coordinates
    }
  }

  if (!linePts || linePts.length < 2) throw new Error('No LineString found for runway centerline')
  if (!thresholdCoords) throw new Error('No Point found for threshold')

  const first = linePts[0]
  const last = linePts[linePts.length - 1]
  const centerlineStart = toPt(first)
  const centerlineEnd = toPt(last)
  const threshold = toPt(thresholdCoords)
  const side = thresholdSide({
    centerlineStart, centerlineEnd, threshold, runwayEndElevation, arpElevation, direction: 0,
  })
  const thresholdZ = thresholdCoords[2]
  const z0 = (side === 0 ? thresholdZ : undefined) ?? first[2] ?? startElevation
  const ze = (side === -1 ? thresholdZ : undefined) ?? last[2] ?? runwayEndElevation

  return {
    runway: {
      centerlineStart,
      centerlineEnd,
      threshold: { ...threshold, z: z0 },
      runwayEndElevation: ze,
      arpElevation,
    },
    detectedWkid: extractWkid(fc.crs),
  }
}
